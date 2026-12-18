#!/usr/bin/env python3
"""Stage 2 (Measure): read every frame, detect cuts, extract palette, audio RMS, words, and sheets."""
import argparse
import csv
import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


def hex_color(rgb_arr) -> str:
    r, g, b = [int(max(0, min(255, round(x)))) for x in rgb_arr]
    return f"#{r:02x}{g:02x}{b:02x}"


def dominant_palette(frames_rgb: np.ndarray, k: int = 5) -> list[str]:
    # Quantize to 16-level grid in RGB space for fast deterministic dominant swatches
    if len(frames_rgb) == 0:
        return ["#0b0b0b", "#ededed"]
    sample = frames_rgb[:: max(1, len(frames_rgb) // 40)].reshape(-1, 3)
    quant = (sample // 24) * 24 + 12
    vals, counts = np.unique(quant, axis=0, return_counts=True)
    order = np.argsort(-counts)[:k]
    return [hex_color(vals[idx]) for idx in order]


def analyze_video(video_path: Path, out_dir: Path, label: str) -> dict:
    ffprobe = shutil.which("ffprobe") or "/opt/homebrew/bin/ffprobe"
    ffmpeg = shutil.which("ffmpeg") or "/opt/homebrew/bin/ffmpeg"

    probe_raw = subprocess.check_output(
        [
            ffprobe,
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "frame=best_effort_timestamp_time:stream=width,height",
            "-of",
            "json",
            str(video_path),
        ],
        text=True,
    )
    probe = json.loads(probe_raw)
    frames_meta = probe.get("frames") or []
    pts = np.array([float(f.get("best_effort_timestamp_time", i / 30.0)) for i, f in enumerate(frames_meta)], dtype=np.float64)
    if len(pts) == 0:
        raise RuntimeError(f"No video frames decoded in {video_path}")

    stream = (probe.get("streams") or [{}])[0]
    src_w = int(stream.get("width") or 1080)
    src_h = int(stream.get("height") or 1920)
    tw = 108 if src_h >= src_w else 192
    th = 192 if src_h >= src_w else 108

    raw_rgb = subprocess.check_output(
        [
            ffmpeg,
            "-loglevel",
            "error",
            "-i",
            str(video_path),
            "-map",
            "0:v:0",
            "-vf",
            f"scale={tw}:{th}:flags=area",
            "-fps_mode",
            "passthrough",
            "-pix_fmt",
            "rgb24",
            "-f",
            "rawvideo",
            "-",
        ]
    )
    rgb = np.frombuffer(raw_rgb, np.uint8).reshape(-1, th, tw, 3)
    count = min(len(pts), len(rgb))
    pts = pts[:count]
    rgb = rgb[:count]

    try:
        raw_audio = subprocess.check_output(
            [ffmpeg, "-loglevel", "error", "-i", str(video_path), "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"]
        )
        audio = np.frombuffer(raw_audio, np.float32)
    except Exception:
        audio = np.zeros(0, dtype=np.float32)

    dt_med = float(np.median(np.diff(pts))) if len(pts) > 1 else 1 / 30.0
    end_s = float(pts[-1] + dt_med)
    last = None
    rows = []

    for i in range(count):
        t = float(pts[i])
        tt = float(pts[i + 1]) if i + 1 < count else end_s
        y = rgb[i].astype(np.float32)
        g = y.mean(axis=2)
        delta = np.abs(y - last).mean(axis=2) if last is not None else np.zeros_like(g)
        last = y
        wave = audio[round(16000 * t) : round(16000 * tt)] if len(audio) else np.zeros(0)
        rms_db = round(float(10 * np.log10(1e-10 + np.mean(wave**2))), 1) if len(wave) else -100.0
        rows.append(
            [
                i,
                round(t, 4),
                round(float(delta.mean()), 2),
                round(float((delta > 40).mean()), 3),
                round(float(g.mean()), 1),
                round(float((g < 38).mean()), 3),
                round(float((g > 220).mean()), 3),
                rms_db,
            ]
        )

    deltas = np.array([r[2] for r in rows])
    peaks: list[int] = []
    for ix in np.argsort(-deltas):
        if deltas[ix] < 17:
            break
        if all(abs(pts[ix] - pts[j]) > 0.18 for j in peaks):
            peaks.append(int(ix))
    peaks.sort()

    # Save per-frame CSV
    sheets_dir = out_dir / "sheets"
    sheets_dir.mkdir(parents=True, exist_ok=True)
    with (sheets_dir / f"{label}.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["frame", "pts_s", "delta_rgb", "changed_fraction", "brightness", "dark_fraction", "light_fraction", "audio_rms_dbfs", "transition_candidate"])
        for r in rows:
            w.writerow(r + [int(r[0] in peaks)])

    # Render cut contact sheet & timeline overview strip
    sel_frames = sorted(set([0, *peaks, *np.searchsorted(pts, np.arange(0.2, max(0.3, end_s - 0.1), max(0.5, end_s / 18))), count - 1]))
    sel_frames = [min(max(0, int(x)), count - 1) for x in sel_frames]

    cols = 6
    cell_w = tw * 2
    cell_h = th * 2 + 28
    rows_n = (len(sel_frames) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell_w, max(1, rows_n * cell_h)), "#0b0b0b")
    draw = ImageDraw.Draw(sheet)
    for idx, f_idx in enumerate(sel_frames):
        x = (idx % cols) * cell_w
        y = (idx // cols) * cell_h
        tile = Image.fromarray(rgb[f_idx]).resize((cell_w, th * 2), Image.Resampling.BILINEAR)
        sheet.paste(tile, (x, y))
        tag = f"{pts[f_idx]:.2f}s #{f_idx}" + (" CUT" if f_idx in peaks else "")
        draw.text((x + 6, y + th * 2 + 6), tag, fill="#fbbf24" if f_idx in peaks else "#ededed")
    cut_sheet_path = sheets_dir / f"{label}-cut-sheet.jpg"
    sheet.save(cut_sheet_path, quality=88)

    # Cut pacing summary
    cut_times = [0.0, *[float(pts[p]) for p in peaks], end_s]
    cut_lengths = [round(cut_times[i + 1] - cut_times[i], 3) for i in range(len(cut_times) - 1) if cut_times[i + 1] - cut_times[i] > 0.05]
    med_cut = round(float(np.median(cut_lengths)), 3) if cut_lengths else round(end_s, 3)

    # Optional faster-whisper transcription on audio
    transcript_words = []
    if len(audio) > 4000:
        try:
            from faster_whisper import WhisperModel  # type: ignore

            wav_tmp = sheets_dir / f"{label}-audio.wav"
            subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(video_path), "-vn", "-ac", "1", "-ar", "16000", str(wav_tmp)], check=True)
            model = WhisperModel("small", device="cpu", compute_type="int8")
            segs, _ = model.transcribe(str(wav_tmp), word_timestamps=True)
            for seg in segs:
                for w in seg.words or []:
                    transcript_words.append({"w": w.word.strip(), "s": round(w.start, 2), "e": round(w.end, 2)})
            wav_tmp.unlink(missing_ok=True)
        except Exception:
            pass

    return {
        "label": label,
        "width": src_w,
        "height": src_h,
        "aspect": "9:16" if src_h > src_w else "16:9",
        "frames": count,
        "duration_s": round(end_s, 3),
        "cut_count": len(peaks),
        "cuts_per_min": round((len(peaks) / max(1.0, end_s)) * 60.0, 1),
        "median_shot_s": med_cut,
        "mean_brightness": round(float(np.mean([r[4] for r in rows])), 1),
        "dark_ratio": round(float(np.mean([r[5] for r in rows])), 3),
        "light_ratio": round(float(np.mean([r[6] for r in rows])), 3),
        "mean_audio_dbfs": round(float(np.mean([r[7] for r in rows])), 1),
        "palette": dominant_palette(rgb, 5),
        "cut_timestamps": [round(float(pts[p]), 3) for p in peaks],
        "cut_sheet": str(cut_sheet_path),
        "word_count": len(transcript_words),
        "words_sample": transcript_words[:40],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--work-dir", required=True)
    args = ap.parse_args()

    work_dir = Path(args.work_dir).resolve()
    sources = json.loads((work_dir / "sources.json").read_text())["sources"]
    studies = []
    for s in sources:
        studies.append(analyze_video(Path(s["file"]), work_dir, f"ref-{s['index']}"))

    primary = studies[0]
    metrics = {
        "primary": primary,
        "all": studies,
        "aggregate": {
            "median_shot_s": round(float(np.median([x["median_shot_s"] for x in studies])), 3),
            "cuts_per_min": round(float(np.mean([x["cuts_per_min"] for x in studies])), 1),
            "mean_brightness": round(float(np.mean([x["mean_brightness"] for x in studies])), 1),
            "dark_ratio": round(float(np.mean([x["dark_ratio"] for x in studies])), 3),
            "light_ratio": round(float(np.mean([x["light_ratio"] for x in studies])), 3),
            "palette": primary["palette"],
            "recommended_base": (
                "eclipse"
                if primary["dark_ratio"] > 0.45
                else "lightbox"
                if primary["light_ratio"] > 0.45
                else "graphite"
            ),
        },
    }
    (work_dir / "metrics.json").write_text(json.dumps(metrics, indent=2))
    print(json.dumps({"ok": True, "metrics": metrics["aggregate"]}))


if __name__ == "__main__":
    main()

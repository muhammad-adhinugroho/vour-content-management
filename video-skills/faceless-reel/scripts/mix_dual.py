#!/usr/bin/env python3
"""
Mix voiceover + ducked background music + transient-aligned SFX and encode BOTH:
  - <out_dir>/final.mp4    (1080x1920 master, -movflags +faststart)
  - <out_dir>/final-wa.mp4 (720x1280, or 1280x720 for a landscape master; H.264 Main L4.0 AAC 44.1kHz faststart for instant WhatsApp upload)

Cues JSON format:
{
  "sfx_dir": "/path/to/71 SFX PACK",
  "bgm": "/path/to/bgm.mp3",
  "bgm_gain": 0.11,
  "duck_gain": 0.48,
  "vo_ranges": [[0.10, 5.80], ...],
  "cues": [
    { "file": "mixkit-cinematic-wind-swoosh-1471.wav", "at": 0.0, "gain": 0.55, "max_dur": 0.65 },
    ...
  ]
}
"""
import argparse
import json
import os
import struct
import subprocess
import sys

SKILL_SFX_CANDIDATES = [
    os.environ.get("FACELESS_SFX_DIR", ""),
    os.path.expanduser("~/.claude/skills/vour-editor/sfx/71 SFX PACK"),
    "/Users/zero/Projects/Vour-Content-Management/video-skills/VourEditor/skill/vour-editor/sfx/71 SFX PACK",
]
DEFAULT_SFX_DIR = next((p for p in SKILL_SFX_CANDIDATES if p and os.path.isdir(p)), SKILL_SFX_CANDIDATES[-1])
DEFAULT_BGM = os.path.join(
    DEFAULT_SFX_DIR,
    "Podcast Background Music While Talking Interview - Free Music to use, No Copyright - TALK#1.mp3",
)


def run(cmd):
    p = subprocess.run(cmd, text=True, capture_output=True)
    if p.returncode != 0:
        sys.stderr.write(p.stdout + "\n" + p.stderr + "\n")
        raise RuntimeError(f"Command failed ({p.returncode}): {' '.join(cmd[:6])}")
    return p


def check_moov_before_mdat(mp4_path):
    """Verify MP4 box ordering has moov before mdat for streaming / instant WhatsApp processing."""
    boxes = []
    size = os.path.getsize(mp4_path)
    with open(mp4_path, "rb") as f:
        pos = 0
        while pos + 8 <= size:
            f.seek(pos)
            raw = f.read(8)
            box_len, box_type = struct.unpack(">I4s", raw)
            name = box_type.decode("ascii", errors="replace")
            if box_len == 1:
                box_len = struct.unpack(">Q", f.read(8))[0]
            elif box_len == 0:
                box_len = size - pos
            boxes.append((name, pos))
            pos += box_len
    names = [n for n, _ in boxes]
    moov_idx = names.index("moov") if "moov" in names else 999
    mdat_idx = names.index("mdat") if "mdat" in names else 999
    return moov_idx < mdat_idx, names


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--video", required=True, help="Rendered silent video input MP4")
    ap.add_argument("--vo", required=True, help="Combined voiceover WAV/MP3")
    ap.add_argument("--cues", required=True, help="JSON SFX/BGM cue map")
    ap.add_argument("--out-dir", default="out", help="Output directory for final.mp4 & final-wa.mp4")
    ap.add_argument("--work-wav", default="work/final_mix.wav", help="Intermediate mixed WAV")
    args = ap.parse_args()

    cfg = json.loads(open(args.cues).read())
    sfx_dir = cfg.get("sfx_dir") or DEFAULT_SFX_DIR
    bgm_path = cfg.get("bgm") if "bgm" in cfg else DEFAULT_BGM
    bgm_gain = float(cfg.get("bgm_gain", 0.11))
    duck_gain = float(cfg.get("duck_gain", 0.45))
    vo_ranges = cfg.get("vo_ranges", [])
    cues = cfg.get("cues", [])

    dur = float(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", args.video],
            text=True,
        ).strip()
    )

    vw, vh = (
        int(x)
        for x in subprocess.check_output(
            ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", args.video],
            text=True,
        ).strip().splitlines()[0].split("x")[:2]
    )
    # landscape masters get a 1280x720 WhatsApp copy; portrait (the faceless-reel default) keeps 720x1280
    wa_scale = "scale=1280:720:flags=lanczos,setsar=1" if vw > vh else "scale=720:1280:flags=lanczos,setsar=1"

    os.makedirs(args.out_dir, exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(args.work_wav)), exist_ok=True)

    inputs = ["-i", args.vo]
    filter_parts = [f"[0:a]aresample=48000,apad=whole_dur={dur:.3f},atrim=0:{dur:.3f}[vo]"]
    mix_labels = ["[vo]"]
    idx = 1

    if bgm_path and os.path.exists(bgm_path):
        inputs.extend(["-stream_loop", "-1", "-i", bgm_path])
        if vo_ranges:
            duck_expr = "+".join(f"between(t,{max(0.0, s-0.08):.2f},{e+0.12:.2f})" for s, e in vo_ranges)
            bgm_vol = f"volume='if({duck_expr},{bgm_gain * duck_gain:.4f},{bgm_gain:.4f})':eval=frame"
        else:
            bgm_vol = f"volume={bgm_gain:.4f}"

        fade_out_start = max(0.0, dur - 0.8)
        filter_parts.append(
            f"[{idx}:a]aresample=48000,atrim=0:{dur:.3f},{bgm_vol},afade=t=in:st=0:d=0.35,afade=t=out:st={fade_out_start:.2f}:d=0.80[bgm]"
        )
        mix_labels.append("[bgm]")
        idx += 1
    for cue in cues:
        p = cue["file"] if os.path.isabs(cue["file"]) else os.path.join(sfx_dir, cue["file"])
        if not os.path.exists(p):
            print(f"WARN missing SFX skipped: {p}", file=sys.stderr)
            continue
        at_ms = max(0, int(round(float(cue["at"]) * 1000)))
        gain = float(cue.get("gain", 0.4))
        max_d = float(cue.get("max_dur", 1.2))
        lbl = f"[s{idx}]"
        inputs.extend(["-i", p])
        filter_parts.append(
            f"[{idx}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{max_d:.2f},"
            f"afade=t=out:st={max(0.05, max_d - 0.14):.2f}:d=0.14,volume={gain:.3f},"
            f"adelay={at_ms}|{at_ms}[s{idx}]"
        )
        mix_labels.append(lbl)
        idx += 1

    filter_parts.append(
        f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=longest:normalize=0,"
        f"loudnorm=I=-14:TP=-1.5:LRA=11[aout]"
    )

    run(["ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filter_parts), "-map", "[aout]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", args.work_wav])

    final_mp4 = os.path.join(args.out_dir, "final.mp4")
    final_wa = os.path.join(args.out_dir, "final-wa.mp4")

    run([
        "ffmpeg", "-y", "-i", args.video, "-i", args.work_wav,
        "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart", "-shortest", final_mp4,
    ])

    run([
        "ffmpeg", "-y", "-i", final_mp4,
        "-vf", wa_scale,
        "-c:v", "libx264", "-profile:v", "main", "-level", "4.0", "-pix_fmt", "yuv420p",
        "-preset", "medium", "-crf", "23", "-maxrate", "3500k", "-bufsize", "7000k",
        "-g", "60", "-keyint_min", "60", "-sc_threshold", "0",
        "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-ac", "2",
        "-movflags", "+faststart", final_wa,
    ])

    for path in (final_mp4, final_wa):
        ok, boxes = check_moov_before_mdat(path)
        mb = os.path.getsize(path) / (1024 * 1024)
        print(f"OUT: {path} ({mb:.2f} MB) faststart_moov_first={ok} boxes={boxes}")


if __name__ == "__main__":
    main()

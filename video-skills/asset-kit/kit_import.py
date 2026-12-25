#!/usr/bin/env python3
"""Build the asset kit from the creator's downloads: icon sheets, transition sheets, levelled sounds, manifest.json.

Called by `kit.mjs import`, which passes the catalog (catalog.mjs) as JSON on stdin. Existing outputs are kept
unless --force. Icons are black and teal lines on white; each sheet tile stores coverage as alpha and "is this the teal
line" as brightness, so the page can paint the two lines in any ink and accent."""
import argparse, json, math, os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image

TILE = 480
MAX_FPS = 30
TEAL = np.array([51.0, 203.0, 203.0])
RATE = 48000


def ffprobe(path, entries):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", entries, "-of", "json", str(path)],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def frames(path, vf, w, h, pix, fps):
    vf = f"fps={fps},{vf}" if fps else vf
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vf", vf, "-f", "rawvideo", "-pix_fmt", pix, "-"],
                         capture_output=True, check=True).stdout
    ch = 3 if pix == "rgb24" else 1
    n = len(raw) // (w * h * ch)
    return np.frombuffer(raw[: n * w * h * ch], np.uint8).reshape(n, h, w, ch)


def source_fps(path):
    a, b = ffprobe(path, "stream=r_frame_rate")["streams"][0]["r_frame_rate"].split("/")
    return float(a) / float(b)


def sheet(tiles, tw, th):
    cols = math.ceil(math.sqrt(len(tiles) * th / tw))
    rows = math.ceil(len(tiles) / cols)
    im = Image.new(tiles[0].mode, (cols * tw, rows * th))
    for i, t in enumerate(tiles):
        im.paste(t, (i % cols * tw, i // cols * th))
    return im, cols


def icon(src, dest):
    fps = min(MAX_FPS, round(source_fps(src)))
    rgb = frames(src, "null", 512, 512, "rgb24", fps).astype(np.float32)
    # pixel = white - ink*(255) - teal*(255 - TEAL): two unknown coverages from the red and green channels
    teal = np.clip((rgb[..., 1] - rgb[..., 0]) / (TEAL[1] - TEAL[0]), 0, 1)
    ink = np.clip((255 - rgb[..., 1] - teal * (255 - TEAL[1])) / 255, 0, 1)
    cover = np.clip((ink + teal - 0.05) / 0.9, 0, 1)
    # chroma is stored at half size, so the teal share is blurred at line edges: push it to one side
    share = np.clip((teal / np.maximum(ink + teal, 1e-3) - 0.3) / 0.3, 0, 1)
    ys, xs = np.where(cover.max(0) > 0.2)
    side = int(max(ys.max() - ys.min(), xs.max() - xs.min()) * 1.04) + 1
    cy, cx = (ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2
    box = (round(cx - side / 2), round(cy - side / 2), round(cx - side / 2) + side, round(cy - side / 2) + side)
    tiles = []
    for c, s in zip(cover, share):
        la = Image.merge("LA", [Image.fromarray((s * 255).astype(np.uint8)), Image.fromarray((c * 255).astype(np.uint8))])
        tiles.append(la.convert("RGBA").crop(box).resize((TILE, TILE), Image.LANCZOS))
    im, cols = sheet(tiles, TILE, TILE)
    im.save(dest, "WEBP", quality=82, alpha_quality=92, method=2)
    area = cover.mean((1, 2))
    return dict(cols=cols, w=TILE, h=TILE, frames=len(tiles), fps=fps,
                loop=bool(np.abs(rgb[0] - rgb[-1]).mean() < 2), hold=int(area.argmax()))


def transition(src, dest):
    s = ffprobe(src, "stream=width,height")["streams"][0]
    w, h = (960, 540) if s["width"] > s["height"] else (540, 960)
    fps = min(MAX_FPS, source_fps(src))
    g = frames(src, f"scale={w}:{h}", w, h, "gray", None)[..., 0]
    mean = g.mean((1, 2))
    peak = int(mean.argmax())
    # keep the lit part: at most 0.45 s before the brightest frame and 0.7 s after it
    a, b = max(0, peak - round(0.45 * fps)), min(len(g), peak + round(0.7 * fps) + 1)
    im, cols = sheet([Image.fromarray(x) for x in g[a:b]], w, h)
    im.save(dest, "WEBP", quality=80, method=4)
    return dict(cols=cols, w=w, h=h, frames=b - a, fps=round(fps, 3), peak=peak - a)


def sound(src, dest):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-vn", "-ac", "2", "-ar", str(RATE), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw[: len(raw) // 8 * 8], np.float32).reshape(-1, 2)
    step = RATE // 200
    env = np.sqrt((x[: len(x) // step * step].reshape(-1, step, 2) ** 2).mean((1, 2)))
    live = np.where(env > env.max() * 0.03)[0]
    start, end = live[0] * step, min(len(x), (live[-1] + 1) * step, live[0] * step + int(1.6 * RATE))
    x = x[start:end].copy()
    loud = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(RATE // 20) / (RATE // 20), "same")).max()
    x *= min(10 ** (-14 / 20) / loud, 10 ** (-1 / 20) / np.abs(x).max())
    n = min(len(x), int(0.06 * RATE))
    x[-n:] *= np.linspace(1, 0, n)[:, None]
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-", "-c:a", "pcm_s16le", str(dest)],
                   input=x.astype(np.float32).tobytes(), check=True)
    return dict(dur=round(len(x) / RATE, 3), hit=round(max(0, int(env.argmax()) - int(live[0])) * step / RATE, 3))


JOBS = {"icons": (icon, ".webp"), "transitions": (transition, ".webp"), "sfx": (sound, ".wav")}


def one(job):
    kind, item, src, dest = job
    try:
        return kind, item, JOBS[kind][0](src, dest), None
    except Exception as e:  # report the file and go on: one bad download must not stop the kit
        return kind, item, None, f"{src}: {e}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    for k in JOBS:
        ap.add_argument(f"--{k}")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    catalog = json.load(sys.stdin)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    mf = out / "manifest.json"
    manifest = json.loads(mf.read_text()) if mf.exists() else {}
    jobs, missing = [], []
    for kind, (_, ext) in JOBS.items():
        manifest.setdefault(kind, {})
        folder = getattr(args, kind)
        if not folder:
            continue
        (out / kind).mkdir(exist_ok=True)
        for item in catalog[kind]:
            src, dest = Path(folder) / item["src"], out / kind / (item["id"] + ext)
            if not src.exists():
                missing.append(f"{kind}/{item['id']}: {src}")
            elif args.force or not dest.exists() or item["id"] not in manifest[kind]:
                jobs.append((kind, item["id"], src, dest))
    failed = []
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 4) - 2)) as ex:
        for kind, item, meta, err in ex.map(one, jobs):
            if err:
                failed.append(err)
            else:
                manifest[kind][item] = meta
    mf.write_text(json.dumps(manifest, indent=1, sort_keys=True) + "\n")
    print("kit: " + ", ".join(f"{len(manifest[k])} {k}" for k in JOBS) + f" ({len(jobs) - len(failed)} built now) → {out}")
    for f in failed:
        print(f"kit: failed {f}", file=sys.stderr)
    if missing:
        more = f" and {len(missing) - 5} more" if len(missing) > 5 else ""
        print("kit: not in the given folders: " + "; ".join(missing[:5]) + more, file=sys.stderr)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()

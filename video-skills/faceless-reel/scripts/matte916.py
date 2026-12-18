#!/usr/bin/env python3
"""matte916.py — Deterministic 9:16 portrait/PiP subject matting & halftone cutout for faceless-reel.

Supports both video plates (-> VP9 yuva420p .webm) and single still images (-> RGBA .png),
with treatment looks tailored for Eclipse (raw / bw), Popout / Cobalt (raw), and Cortex (halftone).
Uses RobustVideoMatting (mobilenetv3) in the local ~/.cache/vour-editor PyTorch venv ($0, Apple MPS/CPU).
"""
import argparse
import subprocess
import sys
import numpy as np


def ordered_halftone(rgb: np.ndarray, dot_px: int = 5, neon_tint: bool = False) -> np.ndarray:
    """Apply crisp newspaper halftone dither on B&W luminance."""
    h, w, _ = rgb.shape
    luma = (0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]) / 255.0
    # Boost mid-contrast before screening
    luma = np.clip((luma - 0.12) / 0.78, 0.0, 1.0)
    yy, xx = np.mgrid[0:h, 0:w]
    cy = ((yy % dot_px) - dot_px * 0.5) / (dot_px * 0.5)
    cx = ((xx % dot_px) - dot_px * 0.5) / (dot_px * 0.5)
    dist = np.sqrt(cx * cx + cy * cy) / 1.414
    mask = (luma > dist * 0.92).astype(np.float32)
    if neon_tint:
        # Cortex-style dark charcoal + crisp pale green highlights
        out = np.zeros_like(rgb, dtype=np.uint8)
        out[..., 0] = (14 + mask * 212).astype(np.uint8)
        out[..., 1] = (20 + mask * 232).astype(np.uint8)
        out[..., 2] = (16 + mask * 216).astype(np.uint8)
        return out
    val = (14 + mask * 236).astype(np.uint8)
    return np.stack([val, val, val], axis=-1)


def apply_look(rgb: np.ndarray, look: str) -> np.ndarray:
    if look == "bw":
        luma = (0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]).astype(np.float32)
        hi = np.clip((luma - 28.0) * 1.32, 0, 255).astype(np.uint8)
        return np.stack([hi, hi, hi], axis=-1)
    if look == "halftone":
        return ordered_halftone(rgb, dot_px=5, neon_tint=False)
    if look == "halftone-neon":
        return ordered_halftone(rgb, dot_px=5, neon_tint=True)
    return rgb


def load_rvm(dev: str):
    import torch

    if dev == "auto":
        dev = "cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu")
    model = torch.hub.load("PeterL1n/RobustVideoMatting", "mobilenetv3", trust_repo=True).eval().to(dev)
    return model, dev


def apply_chromakey_green(rgb: np.ndarray, despilled_tol: float = 8.0, soft: float = 22.0) -> tuple[np.ndarray, np.ndarray]:
    """Key out uniform chroma-green backdrop with clean edge erosion and spill suppression."""
    from PIL import Image, ImageFilter

    arr = rgb.astype(np.float32)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    max_rb = np.maximum(r, b)
    green_excess = g - max_rb
    alpha = 1.0 - np.clip((green_excess - despilled_tol) / soft, 0.0, 1.0)
    # 1px edge tighten to eliminate hair/contour green fringe on compressed JPEGs
    alpha_im = Image.fromarray(np.clip(alpha * 255.0, 0, 255).astype(np.uint8), mode="L")
    alpha_im = alpha_im.filter(ImageFilter.MinFilter(3))
    alpha = np.asarray(alpha_im, dtype=np.float32) / 255.0

    g_clean = np.where(green_excess > 0, np.minimum(g, max_rb + 2.0), g)
    clean_rgb = np.stack([
        np.clip(r, 0, 255).astype(np.uint8),
        np.clip(g_clean, 0, 255).astype(np.uint8),
        np.clip(b, 0, 255).astype(np.uint8),
    ], axis=-1)
    return clean_rgb, alpha


def run_image(args) -> None:
    import torch
    from PIL import Image

    im = Image.open(args.image).convert("RGB")
    if args.width > 0 and args.height > 0:
        im = im.resize((args.width, args.height), Image.Resampling.LANCZOS)
    rgb = np.array(im, dtype=np.uint8, copy=True)

    if args.chromakey == "green":
        clean_rgb, al = apply_chromakey_green(rgb)
        styled = apply_look(clean_rgb, args.look)
        a8 = (al * 255.0 + 0.5).astype(np.uint8)
        Image.fromarray(np.dstack([styled, a8]), mode="RGBA").save(args.out)
        print(f"matte916: image {styled.shape[1]}x{styled.shape[0]} chromakey=green look={args.look} -> {args.out}")
        return

    model, dev = load_rvm(args.device)
    x = torch.from_numpy(rgb).to(dev).permute(2, 0, 1)[None].float() / 255.0
    rec = [None] * 4
    with torch.no_grad():
        for _ in range(4):
            _, pha, *rec = model(x, *rec, downsample_ratio=args.downsample)
    al = pha[0, 0].clamp(0, 1).cpu().numpy()
    if args.harden > 0:
        al = np.clip((al - args.harden) / (1.0 - 2.0 * args.harden), 0.0, 1.0)
    styled = apply_look(rgb, args.look)
    a8 = (al * 255.0 + 0.5).astype(np.uint8)
    Image.fromarray(np.dstack([styled, a8]), mode="RGBA").save(args.out)
    print(f"matte916: image {styled.shape[1]}x{styled.shape[0]} look={args.look} ({dev}) -> {args.out}")


def run_video(args) -> None:
    import torch

    W, H, FPS = (args.width or 1080), (args.height or 1920), args.fps
    model, dev = (None, "cpu") if args.chromakey == "green" else load_rvm(args.device)
    n = int(round(args.dur * FPS))

    if args.fit == "contain":
        vf = f"scale={W}:{H}:force_original_aspect_ratio=decrease,pad={W}:{H}:(ow-iw)/2:(oh-ih)/2"
    else:
        vf = f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}"

    dec = subprocess.Popen(
        [
            "ffmpeg", "-nostdin", "-v", "error",
            "-ss", f"{args.start:.4f}", "-i", args.plate,
            "-frames:v", str(n), "-vf", vf,
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
        ],
        stdout=subprocess.PIPE,
    )
    enc = subprocess.Popen(
        [
            "ffmpeg", "-nostdin", "-v", "error", "-y",
            "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
            "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "26",
            "-row-mt", "1", "-deadline", "good", "-cpu-used", "4", "-auto-alt-ref", "0", "-g", str(FPS),
            args.out,
        ],
        stdin=subprocess.PIPE,
    )

    rec = [None] * 4
    k = 0
    stride = W * H * 3
    with torch.no_grad():
        while True:
            buf = dec.stdout.read(stride)
            if len(buf) < stride:
                break
            rgb = np.array(np.frombuffer(buf, np.uint8).reshape(H, W, 3), copy=True)
            if args.chromakey == "green":
                clean_rgb, al = apply_chromakey_green(rgb)
                styled = apply_look(clean_rgb, args.look)
            else:
                x = torch.from_numpy(rgb).to(dev).permute(2, 0, 1)[None].float() / 255.0
                for _ in range(3 if k == 0 else 1):
                    _, pha, *rec = model(x, *rec, downsample_ratio=args.downsample)
                al = pha[0, 0].clamp(0, 1).cpu().numpy()
                if args.harden > 0:
                    al = np.clip((al - args.harden) / (1.0 - 2.0 * args.harden), 0.0, 1.0)
                styled = apply_look(rgb, args.look)
            a8 = (al * 255.0 + 0.5).astype(np.uint8)
            pre = (styled.astype(np.float32) * al[..., None] + 0.5).astype(np.uint8)
            enc.stdin.write(np.dstack([pre, a8]).tobytes())
            k += 1
            if k % 30 == 0:
                print(f"  matte916: {k}/{n} frames", file=sys.stderr)

    enc.stdin.close()
    enc.wait()
    dec.wait()
    print(f"matte916: {k} frames ({W}x{H}@{FPS}, look={args.look}, {dev}) -> {args.out}")


def main() -> None:
    ap = argparse.ArgumentParser(description="9:16 portrait/PiP subject matting & halftone helper.")
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--plate", help="Input video path")
    src.add_argument("--image", help="Single input image path (outputs RGBA .png)")
    ap.add_argument("--start", type=float, default=0.0, help="Start seconds in video plate")
    ap.add_argument("--dur", type=float, default=4.0, help="Duration in seconds for video plate")
    ap.add_argument("--out", required=True, help="Output .webm (video) or .png (image)")
    ap.add_argument("--width", type=int, default=0, help="0 preserves input size for --image (1080 default for video)")
    ap.add_argument("--height", type=int, default=0, help="0 preserves input size for --image (1920 default for video)")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--fit", default="cover", choices=["cover", "contain"])
    ap.add_argument("--look", default="raw", choices=["raw", "bw", "halftone", "halftone-neon"])
    ap.add_argument("--chromakey", default="none", choices=["none", "green"], help="Key out chroma-green backdrop cleanly")
    ap.add_argument("--downsample", type=float, default=0.32)
    ap.add_argument("--harden", type=float, default=0.05)
    ap.add_argument("--device", default="auto", choices=["auto", "cpu", "mps", "cuda"])
    args = ap.parse_args()

    if args.image:
        run_image(args)
    else:
        run_video(args)


if __name__ == "__main__":
    main()

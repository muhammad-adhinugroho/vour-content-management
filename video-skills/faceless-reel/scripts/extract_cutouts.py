#!/usr/bin/env python3
"""extract_cutouts.py — Extract transparent RGBA PNG cutouts from white, black,
fake-checkerboard (Pinterest/Rawpixel JPEG), or green-screen sources ($0 local CV + RVM).
"""
import argparse
import os
import cv2
import numpy as np
from PIL import Image


def load_rvm():
    import torch

    dev = "mps" if torch.backends.mps.is_available() else ("cuda" if torch.cuda.is_available() else "cpu")
    model = torch.hub.load("PeterL1n/RobustVideoMatting", "mobilenetv3", trust_repo=True).eval().to(dev)
    return model, dev


def rvm_alpha(model, dev, rgb: np.ndarray) -> np.ndarray:
    import torch

    x = torch.from_numpy(np.array(rgb, copy=True)).to(dev).permute(2, 0, 1)[None].float() / 255.0
    rec = [None] * 4
    with torch.no_grad():
        for _ in range(4):
            _, pha, *rec = model(x, *rec, downsample_ratio=0.35)
    return pha[0, 0].clamp(0, 1).cpu().numpy()


def border_connected(mask_bool: np.ndarray) -> np.ndarray:
    num, labels = cv2.connectedComponents(mask_bool.astype(np.uint8), connectivity=4)
    border_ids = set(np.unique(np.concatenate([
        labels[0, :], labels[-1, :], labels[:, 0], labels[:, -1]
    ]))) - {0}
    return np.isin(labels, list(border_ids))


def _rgb_sat_luma(rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    f = rgb.astype(np.float32)
    sat = f.max(axis=-1) - f.min(axis=-1)
    luma = 0.299 * f[..., 0] + 0.587 * f[..., 1] + 0.114 * f[..., 2]
    return sat, luma


def _finalize_alpha(fg_bool: np.ndarray) -> np.ndarray:
    num, labels = cv2.connectedComponents(fg_bool.astype(np.uint8), connectivity=4)
    if num > 2:
        areas = np.bincount(labels.ravel())
        if int(areas[1:].max()) > 1000:
            fg_bool = fg_bool & np.isin(labels, np.where(areas >= 80)[0])
    fg = fg_bool.astype(np.float32)
    fg_eroded = cv2.erode(fg, np.ones((3, 3), np.uint8), iterations=1)
    fg_blur = cv2.GaussianBlur(fg_eroded, (3, 3), 0.7)
    return np.clip(np.where(fg_eroded > 0.5, np.maximum(fg_eroded, fg_blur), fg_blur * 0.7), 0.0, 1.0)


def _grid_parity_maps(rgb: np.ndarray, gray_lo: float, gray_hi: float):
    h, w, _ = rgb.shape
    sat, luma = _rgb_sat_luma(rgb)
    gray_m = (sat <= 12) & (luma >= gray_lo) & (luma <= gray_hi)

    def scan_1d(is_row: bool):
        trans = []
        n = h if is_row else w
        indices = list(range(6, min(40, n))) + list(range(max(0, n - 40), max(0, n - 6)))
        for idx in indices:
            sig = gray_m[idx, :] if is_row else gray_m[:, idx]
            df = np.where(np.diff(sig.astype(np.int8)) != 0)[0] + 1
            if len(df) >= 6:
                sp = np.diff(df)
                med = np.median(sp)
                if 10 <= med <= 80 and (np.abs(sp - med) <= 4).mean() > 0.7:
                    trans.append(df)
        if not trans:
            return None
        all_sp = [d for arr in trans for d in np.diff(arr) if 10 <= d <= 80]
        if not all_sp:
            return None
        t_init = float(np.median(all_sp))
        slopes = [
            np.polyfit(np.round((a - a[0]) / t_init), a, 1)[0]
            for a in trans
            if np.round((a - a[0]) / t_init)[-1] >= 4
        ]
        t_ref = float(np.median(slopes)) if slopes else t_init
        phases = np.mod(np.concatenate(trans), t_ref)
        ang = 2 * np.pi * phases / t_ref
        ph = (np.arctan2(np.mean(np.sin(ang)), np.mean(np.cos(ang))) / (2 * np.pi) * t_ref) % t_ref
        return t_ref, ph

    rx, ry = scan_1d(True), scan_1d(False)
    if rx is None or ry is None:
        return None
    tx, ox = rx
    ty, oy = ry
    ys = np.arange(h, dtype=np.float32)[:, None]
    xs = np.arange(w, dtype=np.float32)[None, :]
    gx = (xs - ox) / tx
    gy = (ys - oy) / ty
    ix = np.floor(gx).astype(np.int32)
    iy = np.floor(gy).astype(np.int32)
    near_seam = (np.minimum(gx - ix, 1.0 - (gx - ix)) * tx <= 2.2) | (
        np.minimum(gy - iy, 1.0 - (gy - iy)) * ty <= 2.2
    )
    par = (ix + iy) & 1
    y0, y1 = min(10, h), min(36, h)
    b_p0 = gray_m[y0:y1, :][par[y0:y1, :] == 0].mean() if (par[y0:y1, :] == 0).any() else 0
    b_p1 = gray_m[y0:y1, :][par[y0:y1, :] == 1].mean() if (par[y0:y1, :] == 1).any() else 0
    gray_cell = par == (0 if b_p0 >= b_p1 else 1)
    b_gv = luma[y0:y1, :][(gray_cell[y0:y1, :]) & gray_m[y0:y1, :]]
    b_wv = luma[y0:y1, :][(~gray_cell[y0:y1, :]) & (sat[y0:y1, :] <= 8) & (luma[y0:y1, :] >= 242)]
    gc = float(np.median(b_gv)) if len(b_gv) else (gray_lo + gray_hi) / 2
    wc = float(np.median(b_wv)) if len(b_wv) else 254.0
    return tx, ty, gray_cell, ~gray_cell, near_seam, gc, wc, luma, sat


def extract_checker(
    rgb: np.ndarray,
    use_rvm_guard: bool = False,
    rvm_al: np.ndarray | None = None,
    luma_min: float = 224.0,
    gray_lo: float = 230.0,
    gray_hi: float = 246.0,
) -> np.ndarray:
    sat, luma = _rgb_sat_luma(rgb)
    c_gray = (sat <= 9) & (luma >= gray_lo) & (luma <= gray_hi)
    c_white = (sat <= 7) & (luma >= 248.0)

    neutral_bg = (sat <= 12) & (luma >= luma_min)
    if use_rvm_guard and rvm_al is not None:
        dg = cv2.boxFilter(c_gray.astype(np.float32), -1, (28, 28))
        dw = cv2.boxFilter(c_white.astype(np.float32), -1, (28, 28))
        checker_zone = (dg > 0.25) & (dw > 0.25)
        neutral_bg = (neutral_bg & ((rvm_al < 0.72) | checker_zone)) | (c_gray & (rvm_al < 0.90))

    bg = border_connected(neutral_bg)

    num, labels = cv2.connectedComponents(neutral_bg.astype(np.uint8), connectivity=4)
    for lid in range(1, num):
        comp = labels == lid
        if int(comp.sum()) > 120 and (comp & c_gray).sum() > 25 and (comp & c_white).sum() > 25:
            bg |= comp

    return _finalize_alpha(~bg)


def extract_checker_grid_bridge(rgb: np.ndarray, gray_lo: float = 228.0, gray_hi: float = 246.0) -> np.ndarray:
    """Grid-parity foreground bridging for bright/white heroes over crisp checkerboards."""
    res = _grid_parity_maps(rgb, gray_lo, gray_hi)
    if res is None:
        return extract_checker(rgb, luma_min=gray_lo - 4, gray_lo=gray_lo, gray_hi=gray_hi)
    tx, ty, gray_cell, white_cell, _, gc, wc, luma, sat = res
    is_cgray = (sat <= 7) & (np.abs(luma - gc) <= 6.5)
    is_cwhite = (sat <= 6) & (luma >= wc - 7.0)
    fg_seed = (gray_cell & (~is_cgray)) | ((~is_cgray) & (~is_cwhite))
    fg_seed_clean = cv2.morphologyEx(fg_seed.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0

    k = int(round(1.15 * max(tx, ty))) | 1
    ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    fg_bridged = cv2.morphologyEx(fg_seed_clean.astype(np.uint8), cv2.MORPH_CLOSE, ker) > 0

    bg_cand = (~fg_bridged) & (is_cgray | is_cwhite)
    num, labels = cv2.connectedComponents(bg_cand.astype(np.uint8), connectivity=4)
    b_ids = set(np.unique(np.concatenate([labels[0, :], labels[-1, :], labels[:, 0], labels[:, -1]]))) - {0}
    bg = np.isin(labels, list(b_ids))
    for lid in range(1, num):
        if lid in b_ids:
            continue
        comp = labels == lid
        if comp.sum() > 80 and (comp & gray_cell & is_cgray).sum() > 15 and (comp & white_cell & is_cwhite).sum() > 15:
            bg |= comp

    return _finalize_alpha(~bg)


def extract_checker_halftone(rgb: np.ndarray, gray_lo: float = 204.0, gray_hi: float = 224.0) -> np.ndarray:
    """Checkerboard extraction with watertight halftone barrier and grid-purity waist clearance."""
    res = _grid_parity_maps(rgb, gray_lo, gray_hi)
    if res is None:
        return extract_checker(rgb, luma_min=gray_lo, gray_lo=gray_lo, gray_hi=gray_hi)
    _, _, gray_cell, white_cell, near_seam, _, _, luma, sat = res
    neutral_bg = (sat <= 12) & (luma >= gray_lo)
    ink = (luma < 195.0).astype(np.uint8)
    closed_ink = cv2.morphologyEx(ink, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)) > 0
    bg_region = neutral_bg & (~closed_ink)

    num, labels = cv2.connectedComponents(bg_region.astype(np.uint8), connectivity=4)
    b_ids = set(np.unique(np.concatenate([labels[0, :], labels[-1, :], labels[:, 0], labels[:, -1]]))) - {0}
    bg = np.isin(labels, list(b_ids))

    c_gray = (sat <= 9) & (luma >= gray_lo) & (luma <= gray_hi)
    c_white = (sat <= 8) & (luma >= 244.0)
    for lid in range(1, num):
        if lid in b_ids:
            continue
        comp = labels == lid
        if int(comp.sum()) > 80:
            gc_m = comp & gray_cell & (~near_seam)
            wc_m = comp & white_cell & (~near_seam)
            if gc_m.sum() > 12 and wc_m.sum() > 12:
                if float(c_gray[gc_m].mean()) > 0.60 and float(c_white[wc_m].mean()) > 0.60:
                    bg |= comp

    thin_ink_dil = cv2.dilate(ink, np.ones((3, 3), np.uint8)) > 0
    bg_dil = cv2.dilate(bg.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    bg = bg | (neutral_bg & (~thin_ink_dil) & bg_dil)
    return _finalize_alpha(~bg)


def extract_sticker_dark(rgb: np.ndarray) -> np.ndarray:
    """Extract torn-paper halftone stickers surrounded by a dark checkerboard."""
    sat, luma = _rgb_sat_luma(rgb)
    dark_cand = (sat <= 14) & (luma <= 78.0)
    bg = border_connected(dark_cand)
    return _finalize_alpha(~bg)


def extract_white(rgb: np.ndarray, rvm_al: np.ndarray | None = None) -> np.ndarray:
    max_c = rgb.max(axis=-1).astype(np.int16)
    min_c = rgb.min(axis=-1).astype(np.int16)
    sat = max_c - min_c
    luma = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    white_cand = (sat <= 14) & (luma >= 242.0)
    if rvm_al is not None:
        white_cand = white_cand & (rvm_al < 0.68)
    bg = border_connected(white_cand)
    fg = (~bg).astype(np.float32)
    fg_eroded = cv2.erode(fg, np.ones((3, 3), np.uint8), iterations=1)
    fg_blur = cv2.GaussianBlur(fg_eroded, (3, 3), 0.7)
    return np.clip(fg_blur, 0.0, 1.0)


def extract_dark(rgb: np.ndarray, rvm_al: np.ndarray) -> np.ndarray:
    luma = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    dark_cand = luma <= 18.0
    bg_dark = border_connected(dark_cand)
    al = np.clip((rvm_al - 0.08) / 0.84, 0.0, 1.0)
    return np.where(bg_dark & (al < 0.75), 0.0, al)


def detect_mode(rgb: np.ndarray) -> str:
    h, w, _ = rgb.shape
    pts = [rgb[0, 0], rgb[0, w - 1], rgb[h - 1, 0], rgb[h - 1, w - 1]]
    avg_l = float(np.mean(pts))
    patch = rgb[: min(48, h), : min(48, w)]
    sat = patch.max(axis=-1).astype(np.int16) - patch.min(axis=-1).astype(np.int16)
    luma = 0.299 * patch[..., 0] + 0.587 * patch[..., 1] + 0.114 * patch[..., 2]
    if avg_l < 75.0:
        if ((sat <= 14) & (luma >= 20) & (luma <= 78)).sum() > 20:
            return "sticker_dark"
        return "dark_statue"
    if ((sat <= 8) & (luma >= 228) & (luma <= 245)).sum() > 20:
        return "checker"
    if ((sat <= 8) & (luma >= 204) & (luma <= 227)).sum() > 20:
        return "checker_soft"
    return "white"


def process_one(src: str, dst: str, kind: str, model=None, dev: str = "cpu") -> float:
    rgb = np.array(Image.open(src).convert("RGB"), dtype=np.uint8, copy=True)
    if kind == "auto":
        kind = detect_mode(rgb)
    if kind == "checker":
        al = extract_checker(rgb)
    elif kind == "checker_statue":
        ral = rvm_alpha(model, dev, rgb)
        al = extract_checker(rgb, use_rvm_guard=True, rvm_al=ral)
    elif kind == "checker_grid":
        al = extract_checker_grid_bridge(rgb)
    elif kind == "checker_soft":
        al = extract_checker_halftone(rgb)
    elif kind == "sticker_dark":
        al = extract_sticker_dark(rgb)
    elif kind == "white":
        al = extract_white(rgb)
    elif kind == "white_statue":
        ral = rvm_alpha(model, dev, rgb)
        al = extract_white(rgb, rvm_al=ral)
    elif kind == "dark_statue":
        ral = rvm_alpha(model, dev, rgb)
        al = extract_dark(rgb, ral)
    else:
        raise ValueError(f"Unknown mode: {kind}")

    rgba = np.dstack([rgb, np.clip(al * 255.0 + 0.5, 0, 255).astype(np.uint8)])
    Image.fromarray(rgba, mode="RGBA").save(dst)
    return 100.0 * float((al > 0.5).mean())


def main() -> None:
    ap = argparse.ArgumentParser(description="Extract transparent RGBA cutouts from solid/checkerboard JPEGs.")
    ap.add_argument("--src", help="Single source image (optional; omit to process _raw_sources batch)")
    ap.add_argument("--out", help="Output PNG path for --src")
    ap.add_argument("--mode", default="auto", choices=["auto", "checker", "checker_statue", "checker_grid", "checker_soft", "sticker_dark", "white", "white_statue", "dark_statue"])
    args = ap.parse_args()

    model, dev = load_rvm()
    if args.src:
        pct = process_one(args.src, args.out, args.mode, model, dev)
        print(f"Extracted {args.out} ({args.mode}) fg={pct:.1f}%")
        return

    src_dir = "/Users/zero/Projects/Vour-Content-Management/assets/Cutouts/_raw_sources"
    out_dir = "/Users/zero/Projects/Vour-Content-Management/assets/Cutouts"
    modes = {
        "prop-question-mark-black": "checker",
        "chess-king-black": "checker",
        "statue-greek-vr": "checker_statue",
        "statue-marble-phone": "checker_statue",
        "statue-david-cracked-light": "white_statue",
        "prop-hourglass-wood": "white",
        "prop-brain-realistic": "white",
        "prop-hourglass-obsidian": "white",
        "chess-king-gold": "checker",
        "shape-star4-black": "white",
        "chess-king-blue-glass": "checker",
        "shape-star4-chrome": "checker",
        "prop-crown-chrome": "checker",
        "statue-david-cracked-dark": "dark_statue",
        "statue-blindfolded-dark": "dark_statue",
        "shape-bolt-chrome": "checker",
        "chess-king-chrome": "white",
        "chess-pieces-floating": "white",
        "prop-crown-ring-chrome": "checker",
        "statue-half-face-marble": "white_statue",
        "hero-astronaut-laptop": "checker_grid",
        "hero-cyborg-thinker-blue": "checker_grid",
        "statue-sliced-collage": "checker_statue",
        "hero-astronaut-flower": "checker_grid",
        "hero-astronaut-sitting": "checker_grid",
        "statue-thumbs-up": "checker_statue",
        "prop-hourglass-halftone": "checker_soft",
        "sticker-clock-halftone": "sticker_dark",
        "sticker-megaphone-halftone": "sticker_dark",
        "sticker-brain-halftone": "sticker_dark",
        "sticker-hourglass-halftone": "sticker_dark",
        "sticker-dove-halftone": "sticker_dark",
        "sticker-apollo-bust-halftone": "sticker_dark",
        "sticker-bible-halftone": "sticker_dark",
    }
    for stem, kind in modes.items():
        in_path = os.path.join(src_dir, f"{stem}.jpg")
        out_path = os.path.join(out_dir, f"{stem}.png")
        pct = process_one(in_path, out_path, kind, model, dev)
        print(f"Extracted {stem}.png ({kind}) | fg={pct:.1f}%")


if __name__ == "__main__":
    main()

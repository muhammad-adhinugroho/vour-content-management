"""Contact sheet: every PNG in a folder composited over the Amethyst lavender page.

    python sheet.py <art dir> [out.png]
Page gradient #e7d6f3 (top) -> #dab7f4 (bottom). Needs numpy + Pillow.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

TOP = np.array([0xE7, 0xD6, 0xF3], np.float32)
BOT = np.array([0xDA, 0xB7, 0xF4], np.float32)


def page(w, h):
    t = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
    return np.broadcast_to(TOP * (1 - t) + BOT * t, (h, w, 3)).copy()


def main():
    src = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(src, "_sheet.png")
    files = sorted(f for f in os.listdir(src) if f.endswith(".png") and not f.startswith("_"))
    cell, cols = 560, 4
    rows = (len(files) + cols - 1) // cols
    W, H = cols * cell, rows * (cell + 40)
    bg = page(W, H)
    canvas = Image.fromarray(bg.astype(np.uint8))
    draw = ImageDraw.Draw(canvas)
    for i, f in enumerate(files):
        im = Image.open(os.path.join(src, f)).convert("RGBA")
        im.thumbnail((cell - 40, cell - 40), Image.LANCZOS)
        x = (i % cols) * cell + (cell - im.width) // 2
        y = (i // cols) * (cell + 40) + (cell - im.height) // 2
        canvas.alpha_composite(im, (x, y)) if canvas.mode == "RGBA" else canvas.paste(im, (x, y), im)
        draw.text(((i % cols) * cell + 12, (i // cols) * (cell + 40) + cell + 8), f, fill=(90, 40, 140))
    canvas.save(out)
    print(out)


if __name__ == "__main__":
    main()

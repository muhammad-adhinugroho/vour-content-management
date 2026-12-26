"""Lays the stills of a page out in rows, each under its label.

    python gallery.py <look-times.jpg> <labels.json> <out.jpg>
"""
import json, sys
from PIL import Image, ImageDraw, ImageFont

ACROSS, IN = 8, 6                                  # stills in a row here, and on the sheet of the `look` command
W, H, BAR, GAP = 260, 462, 34, 8


def main():
    sheet, labels, out = Image.open(sys.argv[1]), json.load(open(sys.argv[2], encoding='utf-8')), sys.argv[3]
    cw, ch = sheet.width / IN, sheet.height / -(-len(labels) // IN)
    page = Image.new('RGB', (ACROSS * (W + GAP) + GAP, -(-len(labels) // ACROSS) * (H + BAR + GAP) + GAP), (150, 150, 150))
    draw, font = ImageDraw.Draw(page), ImageFont.load_default(12)
    for i, label in enumerate(labels):
        x0, y0 = i % IN * cw, i // IN * ch
        cell = sheet.crop((int(x0 + 2), int(y0 + 2), int(x0 + cw - 6), int(y0 + ch - 6))).resize((W, H), Image.LANCZOS)
        x, y = GAP + i % ACROSS * (W + GAP), GAP + i // ACROSS * (H + BAR + GAP)
        draw.rectangle((x, y, x + W, y + BAR - 1), fill=(37, 37, 37))
        draw.text((x + 7, y + 10), label[:42], font=font, fill=(240, 240, 240))
        page.paste(cell, (x, y + BAR))
    page.save(out, quality=84)


if __name__ == '__main__':
    main()

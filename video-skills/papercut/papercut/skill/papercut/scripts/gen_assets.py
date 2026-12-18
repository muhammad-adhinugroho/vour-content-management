# Papercut assets: paper + black grid textures, dust, processed stills. Numbers from study-joshrenders.md.
import numpy as np, os, sys
from PIL import Image, ImageFilter, ImageDraw, ImageOps, ImageEnhance
P = os.environ.get('PAPERCUT_PROJECT', os.getcwd())
A = f'{P}/band/assets/img'; S = f'{P}/work/stills'
os.makedirs(A, exist_ok=True); os.makedirs(S, exist_ok=True)
W, H = 1920, 1080
rng = np.random.default_rng(7)
PAPER = 239            # #EFEFF0, study
GRID = 77 * W / 1080   # 137 px at 1920 (77 px on the 1080 band)
DOT = 5.5 * W / 1080   # halftone pitch ~9.8 px at 1920

def paper():
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    img = np.full((H, W), PAPER, np.float32)
    # slow paper unevenness
    n = rng.normal(0, 1, (H // 60 + 2, W // 60 + 2)).astype(np.float32)
    n = np.array(Image.fromarray(n).resize((W, H), Image.BICUBIC))
    img += n * 2.2
    # 45-degree halftone dots
    u = (x + y) / np.sqrt(2); v = (x - y) / np.sqrt(2)
    du = (u % DOT) - DOT / 2; dv = (v % DOT) - DOT / 2
    d = np.sqrt(du ** 2 + dv ** 2)
    img -= np.clip(1.7 - d, 0, 1) * 13
    # graph grid, soft 2 px lines
    for axis in (x, y):
        g = np.abs(((axis + 30) % GRID) - GRID / 2)
        img -= np.clip(1.6 - np.abs(g - GRID / 2 + 0.0), 0, 1) * 0  # placeholder keeps shape
        line = np.clip(1.5 - np.abs((axis + 30) % GRID - 0.75), 0, 1)
        img -= line * 13
    # fine grain
    img += rng.normal(0, 2.0, (H, W))
    out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).convert('RGB')
    # cool-neutral tint like #EFEFF0
    r, g, b = out.split(); b = b.point(lambda v: min(255, v + 1)); out = Image.merge('RGB', (r, g, b))
    out.save(f'{A}/paper.png')

def dust(k):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    r = np.random.default_rng(100 + k)
    for _ in range(14):
        cx, cy = r.uniform(0, W), r.uniform(0, H); s = r.uniform(2, 7)
        a = int(r.uniform(60, 150))
        d.ellipse([cx - s, cy - s * r.uniform(0.6, 1.4), cx + s, cy + s], fill=(60, 60, 60, a))
    for _ in range(3):
        cx, cy = r.uniform(0, W), r.uniform(0, H); L = r.uniform(30, 120); ang = r.uniform(0, np.pi)
        d.line([cx, cy, cx + L * np.cos(ang), cy + L * np.sin(ang)], fill=(80, 80, 80, int(r.uniform(40, 90))), width=2)
    im = im.filter(ImageFilter.GaussianBlur(1.1))
    im.save(f'{A}/dust{k}.png')

def black_grid():
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    img = np.full((H, W), 3.0, np.float32)
    G = 61.6 * W / 1080
    for axis in (x, y):
        img += np.clip(1.4 - np.abs((axis + 20) % G - 0.7), 0, 1) * 9
    # faint dither clusters like the reference's black card
    cl = np.zeros((H // 8, W // 8), np.float32)
    for _ in range(60):
        cy, cx = rng.integers(0, H // 8), rng.integers(0, W // 8)
        h, w = rng.integers(2, 7), rng.integers(3, 12)
        cl[cy:cy + h, cx:cx + w] = rng.uniform(2, 6) * (rng.random((min(h, H//8-cy), min(w, W//8-cx))) > 0.45)
    cl = np.array(Image.fromarray(cl).resize((W, H), Image.NEAREST))
    img += cl + rng.normal(0, 1.2, (H, W))
    v = 1 - 0.35 * (((x - W / 2) / (W / 2)) ** 2 + ((y - H / 2) / (H / 2)) ** 2)
    img *= v
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).convert('RGB').save(f'{A}/blackgrid.png')
    flat = np.full((H, W), 9.0, np.float32) + cl * 0.8 + rng.normal(0, 1.4, (H, W))
    Image.fromarray(np.clip(flat * v, 0, 255).astype(np.uint8)).convert('RGB').save(f'{A}/blackflat.png')

def bw(name, box, out, size, grain=10, contrast=1.45, dither=False):
    im = Image.open(f'{S}/{name}.png').convert('L')
    if box: im = im.crop(box)
    im = ImageOps.fit(im, size, Image.LANCZOS)
    im = ImageEnhance.Contrast(im).enhance(contrast)
    a = np.array(im).astype(np.float32)
    a += np.random.default_rng(len(out)).normal(0, grain, a.shape)
    if dither:  # coarse print grain like the running-man photo
        a = a + np.random.default_rng(3).uniform(-28, 28, a.shape)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert('RGB').save(f'{A}/{out}.jpg', quality=92)

def col(name, box, out, size, sat=1.15):
    im = Image.open(f'{S}/{name}.png').convert('RGB')
    if box: im = im.crop(box)
    im = ImageOps.fit(im, size, Image.LANCZOS)
    im = ImageEnhance.Color(im).enhance(sat)
    im.save(f'{A}/{out}.jpg', quality=92)

paper(); [dust(k) for k in range(4)]; black_grid()
# DECISIONS portal flicker: Jad's own frames, black and white
bw('v2_window', (120, 300, 1080, 1080), 'p_window', (560, 760))
bw('v2_desk', (900, 120, 1920, 1080), 'p_desk', (560, 760))
bw('v2_lamp', (300, 0, 1500, 1080), 'p_lamp', (560, 760))
bw('v2_caption', (500, 0, 1650, 1080), 'p_typing', (560, 760))
bw('v3_desk', (800, 0, 1920, 880), 'p_v3desk', (560, 760))
bw('v2_xray', (450, 0, 1600, 1080), 'p_cam', (560, 760))
bw('v3_teal', (500, 0, 1500, 860), 'p_teal', (560, 760))
# How long each shot lasts: portrait print with coarse grain
bw('v2_desk', (1050, 100, 1800, 1080), 'shot_print', (440, 640), grain=14, contrast=1.7, dither=True)
# color collage
col('v3_red', (450, 0, 1600, 860), 'c_red', (520, 560))
col('v3_blue', (450, 480, 1550, 1080), 'c_blue', (560, 470))
col('v3_teal', (500, 120, 1500, 820), 'c_teal', (600, 420))
col('v3_red2', (150, 0, 1700, 1080), 'c_chart', (520, 360))
col('v3_desk', (500, 60, 1600, 880), 'c_desk', (440, 340))
# caption card photo (colour, rounded in CSS)
col('v2_caption2', (0, 0, 1920, 1080), 'cap_photo', (760, 428), sat=1.05)
print('assets ok', sorted(os.listdir(A)))

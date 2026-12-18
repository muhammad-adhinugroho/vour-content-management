#!/usr/bin/env python3
"""Hormozi Papercut: card pictures from Wikimedia Commons (credits in work/dl/credits.json). Run with -I."""
import os
import numpy as np
from PIL import Image, ImageOps, ImageEnhance
P = os.environ.get('PAPERCUT_PROJECT', os.getcwd())
P1 = os.environ.get('PAPERCUT_PROJECT', os.getcwd())
D = f'{P}/work/dl'; D1 = f'{P1}/work/dl'; O = f'{P}/band/assets/img/web'; os.makedirs(O, exist_ok=True)
def load(name):
    for d in (D, D1):
        for ext in ('.jpg', '.jpeg', '.png', '.gif', '.tif', '.tiff', '.webp'):
            f = f'{d}/{name}{ext}'
            if os.path.exists(f):
                im = Image.open(f); im.seek(0); return im.convert('RGB')
    raise FileNotFoundError(name)
def bw(name, out, size, contrast=1.4, grain=8, centering=(0.5, 0.5)):
    im = ImageOps.fit(load(name).convert('L'), size, Image.LANCZOS, centering=centering)
    im = ImageEnhance.Contrast(im).enhance(contrast)
    a = np.array(im).astype(np.float32) + np.random.default_rng(len(out)).normal(0, grain, (size[1], size[0]))
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert('RGB').save(f'{O}/{out}.jpg', quality=90)
def col(name, out, size, sat=1.1, centering=(0.5, 0.5)):
    im = ImageOps.fit(load(name), size, Image.LANCZOS, centering=centering)
    ImageEnhance.Color(im).enhance(sat).save(f'{O}/{out}.jpg', quality=90)
def cut(name, out, size, grey=True):
    im = load(name); im = im.convert('L') if grey else im
    im = ImageOps.contain(im, size, Image.LANCZOS)
    if grey: im = ImageEnhance.Contrast(im).enhance(1.3)
    bg = Image.new(im.mode, size, 255 if grey else (255, 255, 255)); bg.paste(im, ((size[0] - im.width) // 2, (size[1] - im.height) // 2))
    bg.convert('RGB').save(f'{O}/{out}.jpg', quality=90)
pile = ['books_1', 'library_1', 'library_2', 'library_3', 'books_2', 'switchboard_0', 'salesman_1', 'books_3']
for n, src in enumerate(pile):
    bw(src, f'pile_{n}', (300, 220) if n % 2 == 0 else (220, 290))
cut('books_0', 'books_cut', (360, 360))
bw('salesman_1', 'salesman', (260, 300)); bw('handshake_1', 'handshake', (320, 240)); bw('handshake_3', 'handshake2', (300, 220))
cut('phone_3', 'phone_cut', (520, 520)); bw('switchboard_0', 'switchboard', (320, 230)); bw('switchboard_2', 'switchboard2', (220, 300))
cut('crumpled_0', 'crumple', (220, 220))
bw('sandow_0', 'sandow', (220, 300)); bw('sandow_2', 'sandow2', (220, 300)); bw('boxer_1', 'boxer', (230, 300)); bw('boxer_2', 'boxer2', (300, 220))
bw('thinker_2', 'thinker', (220, 290))
col('trophy_1', 'trophy', (240, 320)); bw('applause_3', 'applause', (320, 220)); bw('applause_1', 'applause2', (300, 210))
grid = ['books_1', 'salesman_1', 'switchboard_0', 'phone_0', 'handshake_1', 'sandow_0', 'boxer_2', 'crumpled_0', 'thinker_2', 'library_3', 'applause_3', 'sandow_2']
for n, src in enumerate(grid): bw(src, f'grid_{n}', (300, 200))
# Muybridge frames from the first project
import shutil
for f in sorted(os.listdir(f'{P1}/band/assets/img/web')):
    if f.startswith('horse_'): shutil.copy(f'{P1}/band/assets/img/web/{f}', f'{O}/{f}')
print('web assets', len(os.listdir(O)))

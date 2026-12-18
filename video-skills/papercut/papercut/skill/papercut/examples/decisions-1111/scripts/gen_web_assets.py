#!/usr/bin/env python3
"""Papercut card pictures from the web (Wikimedia Commons, public domain / CC, credits in work/dl/credits.json).
Black-and-white prints with grain for every card, colour only for the one colour collage and the centre photo.
Run with -I: the downloads are untrusted files, this only decodes them."""
import os, sys, json
import numpy as np
from PIL import Image, ImageOps, ImageEnhance, ImageSequence
P = os.environ.get('PAPERCUT_PROJECT', os.getcwd())
D = f'{P}/work/dl'
O = f'{P}/band/assets/img/web'
os.makedirs(O, exist_ok=True)


def load(name):
    for ext in ('.jpg', '.jpeg', '.png', '.gif', '.tif', '.tiff', '.webp'):
        f = f'{D}/{name}{ext}'
        if os.path.exists(f):
            im = Image.open(f); im.seek(0); return im.convert('RGB')
    raise FileNotFoundError(name)


def bw(name, out, size, contrast=1.45, grain=9, box=None, centering=(0.5, 0.5)):
    im = load(name)
    if box: im = im.crop(box)
    im = ImageOps.fit(im.convert('L'), size, Image.LANCZOS, centering=centering)
    im = ImageEnhance.Contrast(im).enhance(contrast)
    a = np.array(im).astype(np.float32) + np.random.default_rng(len(out)).normal(0, grain, (size[1], size[0]))
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert('RGB').save(f'{O}/{out}.jpg', quality=90)


def col(name, out, size, sat=1.15, box=None, centering=(0.5, 0.5), contrast=1.05):
    im = load(name)
    if box: im = im.crop(box)
    im = ImageOps.fit(im, size, Image.LANCZOS, centering=centering)
    im = ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(sat)).enhance(contrast)
    im.save(f'{O}/{out}.jpg', quality=90)


def cut(name, out, size):
    """Object on white: keep it light so it multiplies into the paper like a cut-out print."""
    im = ImageOps.contain(load(name).convert('L'), size, Image.LANCZOS)
    im = ImageEnhance.Contrast(im).enhance(1.35)
    bg = Image.new('L', size, 255); bg.paste(im, ((size[0] - im.width) // 2, (size[1] - im.height) // 2))
    bg.convert('RGB').save(f'{O}/{out}.jpg', quality=90)


# portal flicker (DECISIONS) and the dealt pile (bunch): black and white
for n, src in enumerate(['chess_0', 'dice_3', 'signpost_0', 'chess_2', 'dice_2', 'thinker_0', 'thinker_2']):
    bw(src, f'dec_{n}', (420, 560))
for n, src in enumerate(['edit_2', 'phonograph_0', 'typewriter_3', 'earth_0', 'hourglass_0', 'galaxy_1', 'signpost_1', 'chess_0']):
    bw(src, f'pile_{n}', (300, 220) if n % 2 == 0 else (220, 290))
bw('edit_2', 'edit_machine', (240, 310))
bw('watch_2', 'watch', (250, 250))
bw('splicer_0', 'splicer', (280, 190))
bw('microphone_1', 'mic', (220, 300))
# zoom-through (zooms,): lens -> eye -> galaxy -> earth
for n, src in enumerate(['lens_0', 'eye_0', 'galaxy_1', 'earth_0']):
    bw(src, f'zoom_{n}', (1920, 1080), contrast=1.3, grain=6)
# the colour collage (color)
col('goethe_1', 'c_goethe', (380, 380), box=None)
col('gorsky_2', 'c_gorsky', (330, 420))
col('prism_2', 'c_prism', (420, 300))
col('ishihara_2', 'c_ishihara', (300, 300))
col('newtonwheel_0', 'c_newton', (300, 300), sat=1.0)
col('gorsky_3', 'c_gorsky2', (360, 260))
# centre photo of the caption card (colour, round corners) + stickers
col('typewriter_2', 'typewriter', (760, 428), centering=(0.5, 0.62))
bw('type_0', 'type', (300, 210))
cut('scissors_0', 'scissors', (420, 300))
cut('gramophone_3', 'gramophone', (360, 360))
cut('phonograph_3', 'phonograph', (420, 300))
col('vinyl_0', 'vinyl', (360, 360), sat=1.0)
# outro grid
grid = ['thinker_2', 'chess_0', 'earth_0', 'eye_0', 'galaxy_1', 'edit_2', 'typewriter_3', 'hourglass_0', 'dice_3', 'phonograph_0', 'signpost_0', 'watch_2']
for n, src in enumerate(grid):
    if n in (3,):
        col(src, f'grid_{n}', (300, 200))
    else:
        bw(src, f'grid_{n}', (300, 200))
# Muybridge, The Horse in Motion (1878, public domain): the 11 gallop frames sliced out of the card (work/dl_horse/muy_1.jpg)
card_ = Image.open(f'{P}/work/dl_horse/muy_1.jpg').convert('L')
sx_, sy_ = card_.width / 1280, card_.height / 800
cols_ = [(84, 342), (371, 630), (658, 917), (947, 1205)]
rows_ = [(60, 220), (262, 416), (463, 614)]
k = 0
for r_ in rows_:
    for c_ in cols_:
        if k >= 11: break
        box = (int(c_[0] * sx_), int(r_[0] * sy_), int(c_[1] * sx_), int(r_[1] * sy_))
        g = ImageOps.fit(card_.crop(box), (560, 360), Image.LANCZOS)
        g = ImageEnhance.Contrast(g).enhance(1.25)
        g.convert('RGB').save(f'{O}/horse_{k:02d}.jpg', quality=90); k += 1
print('horse frames', k)
print('web assets', len(os.listdir(O)))

"""Cut the subject out of a photo and make it an Amethyst object: transparent, black and white, contrasty, a little grain.

  cutout.py <photo> <out.png> [--model birefnet|isnet] [--crop x,y,w,h] [--poly x,y;x,y;...] [--drop x,y,w,h ...]
            [--circle cx,cy,r] [--hole cx,cy,rx,ry] [--max 1600] [--black 0.04 --white 0.96 --gamma 1.0 --grain 5] [--color] [--silhouette] [--pick N]

--crop   the part of the photo to work on (0-1 fractions of the photo); the model sees only this, so crop close to the subject
--poly   keep only what is inside this outline (0-1 of the crop), on top of the model's matte (to split one object from another)
--drop   erase a box (0-1 of the crop); repeat it for several
--hole   make an ellipse transparent (a TV screen, a porthole) so something can sit behind it
--circle no model: the matte is this circle (watch face, moon, record)
--silhouette  pure black shape (the tiny figure on the block)
--pick 1 keeps only the largest connected piece (0 = keep everything over 1% of the largest)
Models live in ~/.amethyst/models (setup downloads them). Nothing leaves the computer.
"""
import argparse, os, sys
from pathlib import Path
import numpy as np, cv2

HOME = Path(os.environ.get('AMETHYST_HOME', Path.home() / '.amethyst'))
a = argparse.ArgumentParser()
a.add_argument('src'); a.add_argument('out')
a.add_argument('--model', default=os.environ.get('AMETHYST_CUT', 'birefnet')); a.add_argument('--crop'); a.add_argument('--poly'); a.add_argument('--drop', action='append', default=[])
a.add_argument('--circle'); a.add_argument('--hole', action='append', default=[]); a.add_argument('--max', type=int, default=1600)
a.add_argument('--black', type=float, default=0.04); a.add_argument('--white', type=float, default=0.96); a.add_argument('--gamma', type=float, default=1.0)
a.add_argument('--grain', type=float, default=5); a.add_argument('--color', action='store_true'); a.add_argument('--silhouette', action='store_true')
a.add_argument('--pick', type=int, default=1); a.add_argument('--erode', type=int, default=1); a.add_argument('--clahe', type=float, default=1.6)
a = a.parse_args()

def rd(p):
    return cv2.imdecode(np.fromfile(p, np.uint8), cv2.IMREAD_COLOR)   # fromfile: accents in Windows paths
def wr(p, im):
    ok, b = cv2.imencode('.png', im); b.tofile(str(p))
nums = lambda s: [float(x) for x in s.split(',')]

im = rd(a.src)
if im is None: sys.exit('cannot read ' + a.src)
if a.crop:
    x, y, w, h = nums(a.crop); H, W = im.shape[:2]
    im = im[int(y*H):int((y+h)*H), int(x*W):int((x+w)*W)]
s = min(1.0, a.max * 1.25 / max(im.shape[:2]))
if s < 1: im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
H, W = im.shape[:2]

def matte(img):
    import onnxruntime as ort
    name = {'birefnet': 'birefnet-lite.onnx', 'isnet': 'isnet.onnx'}[a.model]
    so = ort.SessionOptions(); so.log_severity_level = 3
    sess = ort.InferenceSession(str(HOME / 'models' / name), so, providers=['CPUExecutionProvider'])
    x = cv2.cvtColor(cv2.resize(img, (1024, 1024), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB).astype(np.float32)
    if a.model == 'birefnet':
        x = (x / 255 - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    else:
        x = x / max(x.max(), 1e-6) - 0.5
    y = sess.run(None, {sess.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0].squeeze()
    if a.model == 'birefnet': y = 1 / (1 + np.exp(-y))
    y = (y - y.min()) / max(y.max() - y.min(), 1e-6)
    y = cv2.resize(y, (img.shape[1], img.shape[0]), interpolation=cv2.INTER_CUBIC)
    # sharpen the edge to the photo: guided filter on the luma, then a steeper ramp
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    r = max(3, int(max(img.shape[:2]) / 400)); e = 1e-4; k = (2*r+1, 2*r+1)
    mI, mp = cv2.blur(g, k), cv2.blur(y, k); cov = cv2.blur(g*y, k) - mI*mp; var = cv2.blur(g*g, k) - mI*mI
    A = cov / (var + e); B = mp - A*mI; q = cv2.blur(A, k)*g + cv2.blur(B, k)
    q = np.where((y > 0.02) & (y < 0.98), 0.5*q + 0.5*y, y)
    return np.clip((q - 0.12) / 0.76, 0, 1).astype(np.float32)

if a.circle:
    cx, cy, r = nums(a.circle); r *= W
    yy, xx = np.mgrid[0:H, 0:W]; al = np.clip(r - np.hypot(xx - cx*W, yy - cy*H) + .5, 0, 1).astype(np.float32)
else:
    al = matte(im)
def mask_soft(fn):
    m = np.zeros((H*2, W*2), np.uint8); fn(m); return cv2.GaussianBlur(cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA), (0, 0), 0.8).astype(np.float32) / 255
if a.poly:
    pts = np.array([[float(v) for v in p.split(',')] for p in a.poly.split(';')]) * [W*2, H*2]
    al = al * mask_soft(lambda m: cv2.fillPoly(m, [pts.astype(np.int32)], 255, cv2.LINE_AA))
for d in a.drop:
    x, y, w, h = nums(d); al[int(y*H):int((y+h)*H), int(x*W):int((x+w)*W)] = 0
n, lab, st, _ = cv2.connectedComponentsWithStats((al > 0.4).astype(np.uint8))
if n > 1:
    big = st[1:, cv2.CC_STAT_AREA]
    keep = [1 + int(big.argmax())] if a.pick else [i + 1 for i, v in enumerate(big) if v > 0.01 * big.max()]
    km = cv2.dilate(np.isin(lab, keep).astype(np.uint8), np.ones((9, 9))); al = al * km
if a.erode: al = np.minimum(al, cv2.GaussianBlur(cv2.erode(al, np.ones((2*a.erode+1,)*2)), (0, 0), 0.9) * 1.15)
for hcut in a.hole:
    cx, cy, rx, ry = nums(hcut)
    al = al * (1 - mask_soft(lambda m: cv2.ellipse(m, (int(cx*W*2), int(cy*H*2)), (int(rx*W*2), int(ry*H*2)), 0, 0, 360, 255, -1, cv2.LINE_AA)))
al = np.clip(al, 0, 1)

# clean the edge colour: pull the subject's own tones outwards so no old background shows in the rim
f = im.astype(np.float32); k = (0, 0)
A3 = al[..., None]; F = cv2.GaussianBlur(f*A3, k, 6) / (cv2.GaussianBlur(al, k, 6)[..., None] + 1e-4)
f = f*A3 + F*(1-A3)
if a.silhouette:
    f = np.full_like(f, 8)
elif not a.color:
    g = cv2.cvtColor(np.clip(f, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY)
    if a.clahe: g = cv2.createCLAHE(a.clahe, (6, 6)).apply(g)
    g = g.astype(np.float32) / 255
    inside = g[al > 0.9]; lo, hi = np.percentile(inside, [1, 99]) if inside.size else (0, 1)
    g = np.clip((g - lo) / max(hi - lo, 1e-3), 0, 1)
    g = np.clip((g - a.black) / (a.white - a.black), 0, 1) ** a.gamma
    g = g*g*(3-2*g)*0.45 + g*0.55                                   # a touch of S-curve
    g = g*255 + np.random.default_rng(7).normal(0, a.grain, g.shape)
    f = np.repeat(g[..., None], 3, 2)
out = np.dstack([np.clip(f, 0, 255), al*255]).astype(np.uint8)
ys, xs = np.where(al > 0.02)
p = 4; y0, y1, x0, x1 = max(0, ys.min()-p), min(H, ys.max()+p), max(0, xs.min()-p), min(W, xs.max()+p)
out = out[y0:y1, x0:x1]
s = min(1.0, a.max / max(out.shape[:2]))
if s < 1: out = cv2.resize(out, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
wr(a.out, out); print(f'{a.out}  {out.shape[1]}x{out.shape[0]}  coverage {float((al>0.5).mean()):.2f}  box {x0/W:.3f},{y0/H:.3f},{(x1-x0)/W:.3f},{(y1-y0)/H:.3f}')

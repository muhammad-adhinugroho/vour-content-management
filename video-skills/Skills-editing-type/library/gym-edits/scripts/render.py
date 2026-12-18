"""render.py <project> [--preview] [--vertical]
Builds every frame from plan.json and pipes it to ffmpeg: work/picture.mp4 (H.264, yuv420p, 30 fps, no sound).
--preview = half size, fast (work/preview.mp4). The looks:
  shot grade      teal-green shadows and mids, warm skin (a skin key mixes in a warmer curve), crushed blacks, vignette, a soft
                  dark blur on one edge ("edge": "left"/"right")
  title           a band opens from a slit across the middle BEHIND the lifter; inside: B&W gym plates changing every 2-4 frames
                  and the huge red word; it grows to the full frame, then lets go
  flicker         the whole background becomes B&W plates changing every 2-4 frames ("word": true keeps the red word)
  vertical        one vertical window of B&W plates travels across behind the lifter ("from": "right"/"left")
  diagonal        a diagonal band of B&W plates sweeps behind the lifter ("dir": 1/-1, "pivot": true turns it instead)
  panels          B&W side panels push in from both edges behind the lifter
  rise            two time-offset copies of the lifter rise out of him and slide apart (the clone / rise effect)
  steps           the next shot replaces this one in four horizontal steps, each edged in white (ends on the next cut)
  border          a white border punch with a small zoom
  whip            a motion-blur whip into the shot ("dir": 1/-1)
  focus           blur into focus
  outro           the B&W field closes to black top and bottom, leaving the lifter alone
  flash (a shot's "flash": frames)   the INCOMING lifter as a solid glowing white silhouette over the outgoing shot, then the cut
"""
import argparse, os, subprocess, sys, time
from functools import lru_cache
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from timeline import Timeline, cache_paths, MONO
from PIL import Image, ImageDraw, ImageFont

a = argparse.ArgumentParser()
a.add_argument('project'); a.add_argument('--preview', action='store_true'); a.add_argument('--vertical', action='store_true')
a.add_argument('--frames', help='only these edit frames, e.g. 90,120,300 (writes work/frames/*.jpg instead of a video)')
A = a.parse_args()
P = A.project
T = Timeline(P, vertical=A.vertical)
S = 0.5 if A.preview else 1.0
W, H = int(T.W * S) // 2 * 2, int(T.H * S) // 2 * 2
plan = T.plan

# ---------------------------------------------------------------- grade
def lut3(b, g, r, xs=(0, 8, 16, 24, 32, 48, 64, 96, 128, 168, 205, 235, 255)):
    return np.stack([np.interp(np.arange(256), xs, v) for v in (b, g, r)], 1).round().clip(0, 255).astype(np.uint8)[None]
TEAL = lut3([1, 6, 16, 30, 44, 73, 98, 133, 162, 190, 218, 237, 246], [1, 7, 18, 33, 50, 82, 110, 147, 177, 208, 233, 247, 252],
            [0, 4, 11, 21, 32, 55, 77, 105, 125, 155, 181, 215, 235])
WARM = lut3([0, 4, 10, 18, 26, 38, 56, 85, 112, 148, 192, 226, 240], [0, 6, 15, 27, 42, 61, 80, 113, 147, 185, 217, 238, 245],
            [0, 5, 14, 23, 37, 61, 85, 121, 154, 196, 226, 244, 251])
G0 = plan.get('grade', {})


def tone(exposure, contrast):
    x = np.arange(256) / 255.0
    y = np.interp(x, [0, 4 / 255, 9 / 255, 16 / 255, 25 / 255, 40 / 255, 65 / 255, 100 / 255, 150 / 255, 210 / 255, 240 / 255, 1],
                  [2 / 255, 9 / 255, 16 / 255, 24 / 255, 33 / 255, 51 / 255, 87 / 255, 133 / 255, 181 / 255, 223 / 255, 246 / 255, 1])
    y = np.clip(y * (2 ** exposure), 0, 1)
    y = np.clip(0.5 + (y - 0.5) * contrast, 0, 1)
    return (y * 255).round().astype(np.uint8)


yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
nx, ny = (xx / W) * 2 - 1, (yy / H) * 2 - 1
VIG = cv2.merge([(1 - 0.153 * (nx * nx + ny * ny) ** 1.35)] * 3)
VIG8 = (VIG * 255).astype(np.uint8)


def grade(f, g):
    g = {**G0, **(g or {})}
    teal, warm = float(g.get('teal', 1)), float(g.get('warm_skin', 1))
    a_ = cv2.LUT(f, TEAL)
    if teal != 1:
        a_ = cv2.addWeighted(a_, teal, f, 1 - teal, 0)
    sm = cv2.resize(f, (W // 4, H // 4), interpolation=cv2.INTER_AREA).astype(np.float32)
    b, gg, r = cv2.split(sm)
    key = np.clip((r - b - 5) * 0.045, 0, 1) * np.clip((r - 35) / 38, 0, 1) * warm
    key = cv2.resize(cv2.GaussianBlur(key, (9, 9), 2.1), (W, H))
    w_ = cv2.LUT(f, WARM)
    a_ = cv2.blendLinear(w_, a_, key, 1 - key)
    a_ = cv2.multiply(a_, VIG8, scale=1 / 255)
    a_ = cv2.LUT(a_, tone(float(g.get('exposure', 0)), float(g.get('contrast', 1))))
    d = float(g.get('desat', 0.12))
    gray = cv2.cvtColor(cv2.cvtColor(a_, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR)
    return cv2.addWeighted(a_, 1 - d, gray, d, 0)


EW = int(W * 0.156)
EDGE_U = np.linspace(0.78, 0, EW, dtype=np.float32) ** 2


def edge_blur(im, side):
    cut = im[:, :EW] if side == 'left' else im[:, -EW:]
    u = EDGE_U if side == 'left' else EDGE_U[::-1]
    m = np.tile(u, (H, 1))
    soft = cv2.convertScaleAbs(cv2.resize(cv2.GaussianBlur(cv2.resize(cut, (max(2, EW // 6), max(2, H // 6))), (0, 0), 4), (EW, H)), alpha=0.54)
    cut[:] = cv2.blendLinear(soft, cut, m, 1 - m)
    return im


# ---------------------------------------------------------------- frames from the cache
@lru_cache(maxsize=40)
def color(n):
    c, ap, _ = cache_paths(P, n)
    if not os.path.exists(c):
        sys.exit(f'source frame {n} is not cut out yet: run  matte  first')
    return imread(c)


@lru_cache(maxsize=40)
def alpha_src(n):
    return imread(cache_paths(P, n)[1], cv2.IMREAD_GRAYSCALE)


@lru_cache(maxsize=96)
def grayf(n):
    p = cache_paths(P, n)[2]
    if os.path.exists(p):
        return imread(p, cv2.IMREAD_GRAYSCALE)
    return cv2.cvtColor(cv2.resize(color(n), (960, 540), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)


def warp(img, rect, size, scale_src=1.0):
    x0, y0, w, h = [v * scale_src for v in rect]
    M = np.float32([[size[0] / w, 0, -x0 * size[0] / w], [0, size[1] / h, -y0 * size[1] / h]])
    return cv2.warpAffine(img, M, size, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


@lru_cache(maxsize=16)
def plate(i, j):
    r = T.byi(i)
    im = warp(color(T.src(i, j)), T.crop(r, j), (W, H))
    if r['mirror']:
        im = im[:, ::-1].copy()
    im = grade(im, r['grade'])
    if r['edge'] in ('left', 'right'):
        im = edge_blur(im, r['edge'])
    return im


@lru_cache(maxsize=16)
def matte(i, j):
    r = T.byi(i)
    a_ = alpha_src(T.src(i, j))
    a_ = warp(a_, T.crop(r, j), (W, H), scale_src=a_.shape[1] / T.PW)
    if r['mirror']:
        a_ = a_[:, ::-1].copy()
    a_ = cv2.LUT(a_, np.clip((np.arange(256, dtype=np.float32) - 40) * 1.4, 0, 255).astype(np.uint8))
    return cv2.GaussianBlur(a_, (5, 5), 0.85)


def over(bg, fg, a8):
    a_ = a8.astype(np.float32) * (1 / 255)
    return cv2.blendLinear(fg, bg, a_, 1 - a_)


# ---------------------------------------------------------------- the red word
WORD = str(plan.get('word', 'DISCIPLINE')).upper()
hexc = str(plan.get('word_color', '#DE171A')).lstrip('#')
WORD_BGR = (int(hexc[4:6], 16), int(hexc[2:4], 16), int(hexc[0:2], 16))
_f = ImageFont.truetype(font_path(), 600)
_im = Image.new('L', (600 * max(4, len(WORD)), 900))
ImageDraw.Draw(_im).text((20, 20), WORD, font=_f, fill=255)
WORDMASK = np.array(_im.crop(_im.getbbox()))
WORD_W = int(W * (0.715 if W > H else 0.9))


def paint_word(img, h, cy=0.49):
    h = int(max(4, min(h, H)))
    m = cv2.resize(WORDMASK, (WORD_W, h), interpolation=cv2.INTER_AREA)
    x0 = (W - WORD_W) // 2; y0 = int(H * cy - h / 2)
    ya, yb = max(0, y0), min(H, y0 + h)
    area = img[ya:yb, x0:x0 + WORD_W]
    layer = np.empty_like(area); layer[:] = WORD_BGR
    area[:] = over(area, layer, m[ya - y0:yb - y0])
    return img


# ---------------------------------------------------------------- B&W plates
POOL = T.pool
STEPS = [3, 3, 2, 3, 4, 3, 3, 2]  # frames per plate inside a device (the reference changes every 2-4 frames)


def plate_index(t, s):
    k, acc, x = 0, 0, t - s
    while acc + STEPS[k % len(STEPS)] <= x:
        acc += STEPS[k % len(STEPS)]; k += 1
    return k


@lru_cache(maxsize=48)
def mono_k(k):
    n = POOL[(k * 7) % len(POOL)] if POOL else 0
    g = grayf(n)
    z = [1.28, 1.06, 1.48, 1.17, 1.37][k % 5]
    gh, gw = g.shape
    w, h = int(gw / z), int(gh / z)
    x = int((gw - w) * [0.5, 0.75, 0.22][k % 3]); y = int((gh - h) * 0.39)
    g = cv2.resize(g[y:y + h, x:x + w], (W, H), interpolation=cv2.INTER_LINEAR)
    q = np.percentile(g[::9, ::9], [12, 52, 88])
    factor = [0.67, 1.74, 0.77, 1.58][k % 4]
    hi, lo = max(66, q[2]), min(38, q[0])
    if factor > 1.5:  # a bright, side-lit plate
        mid = max(lo + 4, q[1])
        lut = np.interp(np.arange(256), [0, lo + 1, mid, max(mid + 2, hi), 255], [2, 21, 128 if factor > 1.7 else 105, 219, 245])
    else:             # a dark, low-key plate
        lut = np.interp(np.arange(256), [0, lo + 1, hi, 255], [2, 8, min(222, 130 * factor), 245])
    z8 = cv2.LUT(g, lut.astype(np.uint8))
    return cv2.merge([z8, z8, cv2.convertScaleAbs(z8, alpha=0.961)])


def mono(t, s, shift=0):
    return mono_k(plate_index(t, s) + shift).copy()


# ---------------------------------------------------------------- devices
def bloom(bg, m):
    glow = cv2.GaussianBlur(cv2.resize(m, (W // 8, H // 8)), (0, 0), 6)
    halo = cv2.resize(glow, (W, H))
    a_ = cv2.addWeighted(bg, 1.04, cv2.cvtColor(halo, cv2.COLOR_GRAY2BGR), 0.33, 6)
    white = np.empty_like(a_); white[:] = (251, 254, 253)
    return over(a_, white, m)


def bg_device(d, w, t, i, j):
    s, n = d['s'], d['n']; u = (t - s + 0.5) / n; k = d['type']
    sh = d.get('_shift', 0)
    if k == 'title':
        a_ = mono(t, s, sh)
        hgt = min(H, int(H * u ** 0.60 * 1.245))
        paint_word(a_, np.interp(u, [0, 0.24, 0.89, 1], [0.199 * H, 0.251 * H, 0.503 * H, 0.503 * H]))
        top = (H - hgt) // 2
        w[top:top + hgt] = a_[top:top + hgt]
    elif k == 'flicker':
        w[:] = mono(t, s, sh)
        if d.get('word'):
            paint_word(w, 0.5 * H)
    elif k == 'outro':
        a_ = mono(t, s, sh + 7)
        hgt = max(0, int(round(H * (1 - u * 1.03))))
        w[:] = (4, 5, 3) if u < 0.73 else 0
        top = (H - hgt) // 2
        w[top:top + hgt] = a_[top:top + hgt]
    elif k == 'vertical':
        a_ = mono(t, s, sh + 4)
        c = (1.05 - u * 1.1) if d.get('from', 'right') == 'right' else (u * 1.1 - 0.05)
        c = int(c * W); half = int(W * 0.1225)
        x0, x1 = max(0, c - half), min(W, c + half)
        if x1 > x0:
            w[:, x0:x1] = a_[:, x0:x1]
    elif k == 'diagonal':
        z = mono(t, s, sh + 13)
        if d.get('pivot'):
            th = (u - 0.5) * 2.12
            band = np.abs(nx * np.cos(th) + ny * 0.56 * np.sin(th) - 0.12) < 0.31
        else:
            v = u if d.get('dir', 1) >= 0 else 1 - u
            band = np.abs(nx * 0.94 + ny - (v * 4.18 - 2.09)) < 0.32
        w[:] = over(w, z, band.astype(np.uint8) * 255)
    elif k == 'panels':
        a_ = mono(t, s, sh + 8)
        h_ = int(W * 0.406 * (1 - (1 - u) ** 1.4))
        if h_ > 0:
            w[:, :h_] = a_[:, :h_]; w[:, -h_:] = a_[:, -h_:]
    elif k == 'rise':
        r = T.byi(i)
        for side, off in ((-1, 5), (1, -4)):
            jj = max(0, j + off)
            pa, ma = plate(i, jj), matte(i, jj).copy()
            v = np.clip((t - s - (0 if side == -1 else 3)) / max(1, n - 4), 0, 1)
            reach = np.sin(v * np.pi)
            ma[:int(H * (1 - min(1, reach * 1.5)))] = 0
            dx = int(round(0.29 * W * side * (np.sin(v * np.pi) ** 0.72)))
            if dx:
                w[:] = over(w, np.roll(pa, dx, axis=1), np.roll(ma, dx, axis=1))
    return w


def frame(t):
    if t < T.LEAD:
        return np.full((H, W, 3), (4, 5, 3), np.uint8)
    k = T.shot_at(t); r = T.shots[k]; i = r['i']; j = t - r['start']
    prev = T.shots[k - 1] if k > 0 else None
    # the white silhouette flash: the incoming lifter in white over the outgoing shot, then (bridge) in colour over it
    if r['flash'] and j < r['flash'] + r['bridge']:
        old = plate(prev['i'], t - prev['start']) if prev else np.zeros((H, W, 3), np.uint8)
        if j < r['flash']:
            return bloom(old, matte(i, j))
        return over(old, plate(i, j), matte(i, j))
    base = plate(i, j)
    act = [d for d in T.devices if d['s'] <= t < d['s'] + d['n']]
    bgs = [d for d in act if d['type'] in MONO or d['type'] == 'rise']
    out = base
    if bgs:
        w = base.copy()
        for d in bgs:
            w = bg_device(d, w, t, i, j)
        out = over(w, base, matte(i, j))
    for d in act:
        u = (t - d['s'] + 0.5) / d['n']; q = t - d['s']
        if d['type'] == 'steps':
            nxt = T.shots[k + 1] if k + 1 < len(T.shots) else None
            if nxt:
                ticks = [round(x * d['n'] / 4) for x in range(4)]
                step = sum(q >= x for x in ticks)
                band = H // 4
                out = out.copy()
                out[:step * band] = plate(nxt['i'], 0)[:step * band]
                if q in ticks:
                    out[(step - 1) * band:(step - 1) * band + int(band * 0.87)] = 240
        elif d['type'] == 'border':
            z = 1 + 0.04 * (1 - u)
            M = cv2.getRotationMatrix2D((W / 2, H / 2), 0, z)
            out = cv2.warpAffine(out, M, (W, H), borderMode=cv2.BORDER_REFLECT)
            b = max(2, int(H * 0.045 * (1 - u * 0.6)))
            out[:b] = 245; out[-b:] = 245; out[:, :b] = 245; out[:, -b:] = 245
        elif d['type'] == 'whip':
            off = [0.091, 0.05, 0.019, 0.005, 0.0, 0.0][min(q, 5)] * W * (1 if d.get('dir', 1) >= 0 else -1)
            kx = int([0.091, 0.044, 0.017, 0.006, 0.002, 0.001][min(q, 5)] * W) | 1
            out = cv2.warpAffine(out, np.float32([[1, 0, off], [0, 1, 0]]), (W, H), borderMode=cv2.BORDER_REFLECT)
            out = cv2.blur(out, (max(1, kx), 3))
        elif d['type'] == 'focus':
            sig = [6, 3, 1.5, 0.8][min(q, 3)] * W / 1920
            out = cv2.GaussianBlur(out, (0, 0), sig)
    return out


# give every device its own run of plates
for n_, d in enumerate(T.devices):
    d['_shift'] = n_ * 5

if A.frames:
    os.makedirs(os.path.join(P, 'work', 'frames'), exist_ok=True)
    for t in [int(x) for x in A.frames.split(',')]:
        imwrite(os.path.join(P, 'work', 'frames', f'{t:04d}.jpg'), frame(t), 95)
    print(os.path.join(P, 'work', 'frames'))
    sys.exit(0)

out = os.path.join(P, 'work', 'preview.mp4' if A.preview else 'picture.mp4')
enc = ['-preset', 'veryfast', '-crf', '22'] if A.preview else ['-preset', 'medium', '-crf', '16']
cmd = [FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', 'pipe:0',
       '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', *enc, '-colorspace', 'bt709',
       '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out]
p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
t0 = time.time()
try:
    for t in range(T.END):
        p.stdin.write(np.ascontiguousarray(frame(t)).tobytes())
        if t % 90 == 0:
            el = time.time() - t0
            print(f'  frame {t}/{T.END}  {el:.0f} s', flush=True)
finally:
    p.stdin.close()
if p.wait():
    sys.exit('ffmpeg could not write the video')
print(f'{out}  {W}x{H}  {T.END} frames ({T.END / FPS:.2f} s)  in {time.time() - t0:.0f} s')

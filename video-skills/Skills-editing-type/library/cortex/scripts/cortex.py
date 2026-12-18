"""Cortex renderer: every frame of a Cortex short built in numpy / OpenCV / PIL, 1080x1920 at 30 fps.
  python -X utf8 -I cortex.py <video dir> prep                  the style's still layers -> work/assets (fast, cached)
  python -X utf8 -I cortex.py <video dir> frames 1.0,2.5,90     stills (a dot = seconds, else frame numbers) -> work/check/ + work/frames.png
  python -X utf8 -I cortex.py <video dir> video <a> <b>         frames a..b-1 -> work/parts/vid_<a>_<b>.mp4 (no sound)
The plan is <video dir>/plan.json (SKILL.md explains every field). The take is work/take.mp4 + take.json + track.json, cut-outs in work/matte/<scene id>/.
Look learned frame by frame from a Pinterest talking-head reel (see reference/style.md); every number below comes from that study."""
import cv2, numpy as np, json, os, sys, math, subprocess, functools
from PIL import Image, ImageDraw, ImageFont

P = os.path.abspath(sys.argv[1]); CMD = sys.argv[2] if len(sys.argv) > 2 else 'prep'
SK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WK = os.path.join(P, 'work'); A = os.path.join(WK, 'assets'); ART = os.path.join(SK, 'art'); FONTS = os.path.join(SK, 'assets', 'fonts'); SRCD = os.path.join(P, 'src')
FF = os.environ.get('CORTEX_FFMPEG') or 'ffmpeg'
W, H, FPS = 1080, 1920, 30
MONT = os.path.join(FONTS, 'Montserrat.ttf'); BARB = os.path.join(FONTS, 'BarlowCondensed-Bold.ttf'); BARS = os.path.join(FONTS, 'BarlowCondensed-SemiBold.ttf')
def jl(p): return json.load(open(p, encoding='utf-8'))
def die(msg): print('PLAN PROBLEM: ' + msg, file=sys.stderr); sys.exit(2)
# pictures through numpy so paths with any letters work on Windows
def imread(p, flags=cv2.IMREAD_COLOR):
    if not os.path.exists(p): return None
    return cv2.imdecode(np.fromfile(p, np.uint8), flags)
def imwrite(p, img): ok, b = cv2.imencode(os.path.splitext(p)[1] or '.png', img); b.tofile(p)

PLAN = jl(os.path.join(P, 'plan.json')); DUR = float(PLAN['dur']); N = int(round(DUR * FPS))
SC = sorted(PLAN['scenes'], key=lambda s: s['t0'])
for k, s in enumerate(SC):
    s.setdefault('id', f"{s['type']}{k}"); s['_k'] = k
    s['t1'] = float(s.get('t1', SC[k + 1]['t0'] if k + 1 < len(SC) else DUR))
    if s['type'] not in ('open', 'photo', 'crt', 'face', 'facecrt', 'collage', 'end'): die(f"scene {s['id']}: unknown type {s['type']}")
    if s['type'] == 'open' and s['t1'] - s['t0'] < 2.4: die(f"scene {s['id']}: an open scene needs at least 2.4 s (the head opens, things grow, it closes)")
TKF = os.path.join(WK, 'take.json'); TK = jl(TKF) if os.path.exists(TKF) else None
if TK: SW, SH, NF = TK['w'], TK['h'], TK['n']
TAKE = os.path.join(WK, 'take.mp4')

def hexc(h): h = h.lstrip('#'); return np.array([int(h[4:6], 16), int(h[2:4], 16), int(h[0:2], 16)], np.float32)   # BGR
def clamp(x, a=0., b=1.): return max(a, min(b, x))
def lin(t, a, b): return clamp((t - a) / (b - a)) if b > a else float(t >= a)
def eo(x): return 1 - (1 - x) ** 3
def ei(x): return x ** 3
def eio(x): return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2
def eback(x, s=1.9): x = x - 1; return 1 + (s + 1) * x ** 3 + s * x ** 2

# ---------------------------------------------------------------- the take
VF = 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=bicubic+accurate_rnd+full_chroma_int'
@functools.lru_cache(maxsize=6)
def src_frame(i):           # the take at frame i (bgr uint8), colour read as bt709
    i = int(clamp(i, 0, NF - 1))
    b = subprocess.run([FF, '-v', 'error', '-ss', f'{max(0, (i - .25) / FPS):.4f}', '-i', TAKE, '-frames:v', '1', '-vf', VF, '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], capture_output=True).stdout
    if len(b) < SW * SH * 3: return src_frame(i - 1) if i > 0 else np.zeros((SH, SW, 3), np.uint8)
    return np.frombuffer(b[:SW * SH * 3], np.uint8).reshape(SH, SW, 3)
class Stream:               # sequential reader for the video pass
    def __init__(self, i0, n):   # reads n frames from i0, then stops (no broken pipe at the end)
        self.i = i0; self.last = None
        self.p = subprocess.Popen([FF, '-v', 'error', '-ss', f'{max(0, (i0 - .25) / FPS):.4f}', '-i', TAKE, '-frames:v', str(max(1, n)), '-vf', VF, '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    def close(self):
        try: self.p.stdout.close(); self.p.kill(); self.p.wait()
        except Exception: pass
    def get(self, i):
        while self.i <= i:
            b = self.p.stdout.read(SW * SH * 3)
            if len(b) == SW * SH * 3: self.last = np.frombuffer(b, np.uint8).reshape(SH, SW, 3)
            elif self.last is None: self.last = src_frame(self.i)
            self.i += 1
        return self.last
STREAM = None
def SRC(i):
    i = int(clamp(i, 0, NF - 1))
    if STREAM is not None and i >= STREAM.i - 1: return STREAM.get(i)
    return src_frame(i)
def warp(img, M, size=(W, H), border=cv2.BORDER_REFLECT): return cv2.warpAffine(img, M, size, flags=cv2.INTER_CUBIC, borderMode=border)
def to_out(M, x, y): return M[0, 0] * x + M[0, 1] * y + M[0, 2], M[1, 0] * x + M[1, 1] * y + M[1, 2]
def compose(A2, B2):        # A2 o B2 (2x3 affines)
    a = np.vstack([A2, [0, 0, 1]]); b = np.vstack([B2, [0, 0, 1]]); return (a @ b)[:2].astype(np.float32)
ID2 = np.array([[1, 0, 0], [0, 1, 0]], np.float32)

# the face track (YuNet, every frame of the take, source pixels), smoothed over 7 frames
TRK = None
def _track():
    global TRK
    if TRK is None:
        rows = jl(os.path.join(WK, 'track.json'))['rows']; good = [k for k, r in enumerate(rows) if r]
        if not good: die('no face found anywhere in the take (work/track.json): Cortex needs a talking head')
        TRK = [rows[k] if rows[k] else rows[min(good, key=lambda g: abs(g - k))] for k in range(len(rows))]
    return TRK
@functools.lru_cache(maxsize=2048)
def trk(i):
    R = _track(); i = int(clamp(i, 0, len(R) - 1)); win = [R[int(clamp(q, 0, len(R) - 1))] for q in range(i - 3, i + 4)]
    m = np.mean(np.array(win, np.float32), 0); return dict(fx=m[0], fy=m[1], fw=m[2], fh=m[3], ex=m[4], ey=m[5])
@functools.lru_cache(maxsize=64)
def face_med(k):            # the face over a whole scene: where to frame it
    s = SC[k]; ii = range(int(s['t0'] * FPS), max(int(s['t0'] * FPS) + 1, int(s['t1'] * FPS)))
    v = np.array([[trk(i)['ex'], trk(i)['ey'], trk(i)['fw']] for i in ii], np.float32); return dict(ex=float(np.median(v[:, 0])), ey=float(np.median(v[:, 1])), fw=float(np.median(v[:, 2])))
def fill_M(k, z=1.):        # the take filling the 9:16 frame, centred on the face (z = punch-in)
    f = face_med(k); s = max(W / SW, H / SH) * z
    tx = clamp(540 - s * f['ex'], W - s * SW, 0.); ty = clamp(H * .36 - s * f['ey'], H - s * SH, 0.)
    return np.array([[s, 0, tx], [0, s, ty]], np.float32)

# cut-outs: work/matte/<scene id>/0001.png ... (alpha of the take, scaled by "scale"), from frame i0
@functools.lru_cache(maxsize=16)
def matte_info(sid):
    f = os.path.join(WK, 'matte', f'{sid}.json')
    if not os.path.exists(f): die(f'scene {sid} needs its cut-out: run  cortex.mjs mattes <video dir>')
    return jl(f)
@functools.lru_cache(maxsize=24)
def matte_small(sid, i):
    m = matte_info(sid); j = int(clamp(i - m['i0'], 0, m['n'] - 1)); a = imread(os.path.join(WK, 'matte', sid, f'{j + 1:04d}.png'), cv2.IMREAD_GRAYSCALE)
    return (a if a is not None else np.zeros((int(SH * m['scale']), int(SW * m['scale'])), np.uint8)).astype(np.float32) / 255
def person_alpha(sid, i, M):   # the cut-out in output pixels, M = source -> output
    m = matte_info(sid); k = 1 / m['scale']; return cv2.warpAffine(matte_small(sid, i), compose(M, np.array([[k, 0, 0], [0, k, 0]], np.float32)), (W, H), flags=cv2.INTER_LINEAR)
def src_alpha(sid, i): return cv2.resize(matte_small(sid, i), (SW, SH), interpolation=cv2.INTER_LINEAR)
@functools.lru_cache(maxsize=4096)
def _top_raw(sid, i):       # top of the head (hair / cap) above the face, from the cut-out
    a = matte_small(sid, i); ms = matte_info(sid)['scale']; r = trk(i)
    x0, x1 = int(max(0, (r['ex'] - .3 * r['fw']) * ms)), int(min(a.shape[1], (r['ex'] + .3 * r['fw']) * ms) + 1)
    ys = np.where(a[:int(r['ey'] * ms), x0:x1].max(1) > .5)[0]
    return float(ys.min() / ms) if len(ys) else float(r['fy'] - .45 * r['fh'])
def head_top(sid, i): return float(np.mean([_top_raw(sid, int(clamp(q, 0, NF - 1))) for q in range(i - 3, i + 4)]))

# ---------------------------------------------------------------- looks
@functools.lru_cache(maxsize=8)
def field(h, w, pitch, ang=45):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); c, s = np.cos(np.radians(ang)), np.sin(np.radians(ang))
    u = (xx * c + yy * s) / pitch; v = (-xx * s + yy * c) / pitch; du = u - np.round(u); dv = v - np.round(v); return np.sqrt(du * du + dv * dv)
def halftone(img, pitch=9, strength=.55, gain=1.):   # round dots on a 45 degree grid, bigger in the darks
    h, w = img.shape[:2]; L = cv2.cvtColor(np.clip(img, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    r = np.sqrt(np.clip(1 - L, 0, 1)) * .62 * gain; m = np.clip((r - field(h, w, pitch)) / .09 + .5, 0, 1)
    return img.astype(np.float32) * (1 - strength * m[..., None])
def bw(img, tint=(.93, 1.0, .95)):
    g = cv2.cvtColor(np.clip(img, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    g = np.clip((g - .06) / .86, 0, 1); g = g * g * (3 - 2 * g) * .55 + g * .45
    return np.dstack([g * 255 * tint[0], g * 255 * tint[1], g * 255 * tint[2]])
def rgbsplit(img, d):
    if d == 0: return img
    o = img.copy(); o[:, :, 2] = np.roll(img[:, :, 2], d, 1); o[:, :, 0] = np.roll(img[:, :, 0], -d, 1); return o
def ramp(L, stops):
    xs = np.linspace(0, 1, len(stops)); cols = np.stack([hexc(s) for s in stops]); out = np.zeros(L.shape + (3,), np.float32)
    for c in range(3): out[..., c] = np.interp(L, xs, cols[:, c])
    return out
GY = np.linspace(1.08, .72, H, dtype=np.float32)[:, None, None]
def green_bg(frame_out):    # the blurred green halftone copy of the shot behind the card (ref #4c6e57 top -> #2c4f37 bottom)
    s = cv2.resize(frame_out, (W // 4, H // 4), interpolation=cv2.INTER_AREA); s = cv2.GaussianBlur(s, (0, 0), 4)
    L = cv2.cvtColor(np.clip(s, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    g = ramp(L, ['#10261a', '#2f5a3d', '#5f8c6b', '#a9cdb0']); g = cv2.resize(g, (W, H), interpolation=cv2.INTER_LINEAR) * GY
    return halftone(g, 9, .22)
def grain(img, amt=6, seed=0): return img + np.random.default_rng(seed).normal(0, amt, (img.shape[0], img.shape[1], 1)).astype(np.float32)
@functools.lru_cache(maxsize=8)
def rr_mask(w, h, r):
    m = np.zeros((h * 2, w * 2), np.uint8); cv2.rectangle(m, (r * 2, 0), (w * 2 - r * 2, h * 2), 255, -1); cv2.rectangle(m, (0, r * 2), (w * 2, h * 2 - r * 2), 255, -1)
    for cx, cy in [(r * 2, r * 2), (w * 2 - r * 2, r * 2), (r * 2, h * 2 - r * 2), (w * 2 - r * 2, h * 2 - r * 2)]: cv2.circle(m, (cx, cy), r * 2, 255, -1)
    return cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
def over(dst, src, a): return dst * (1 - a[..., None]) + src * a[..., None]
XX = np.arange(W, dtype=np.float32)[None, :]; YY = np.arange(H, dtype=np.float32)[:, None]

@functools.lru_cache(maxsize=96)
def sprite(name):
    m = imread(os.path.join(A, f'{name}.png'), cv2.IMREAD_UNCHANGED)
    if m is None: die(f'missing picture work/assets/{name}.png (run prep; is the name right?)')
    if m.shape[2] == 3: m = np.dstack([m, np.full(m.shape[:2], 255, np.uint8)])
    return m[:, :, :3].astype(np.float32), m[:, :, 3].astype(np.float32) / 255
def paste(dst, rgb, a, cx, cy, scale=1., rot=0., op=1., glow=None, glow_amt=0.):
    if scale <= .01 or op <= 0: return dst
    h, w = a.shape; M = cv2.getRotationMatrix2D((w / 2, h / 2), rot, scale); M[0, 2] += cx - w / 2; M[1, 2] += cy - h / 2
    R = math.hypot(w, h) * scale / 2 + 40; Hd, Wd = dst.shape[:2]; x0, y0 = int(max(0, cx - R)), int(max(0, cy - R)); x1, y1 = int(min(Wd, cx + R)), int(min(Hd, cy + R))
    if x1 <= x0 or y1 <= y0: return dst
    M2 = M.copy(); M2[0, 2] -= x0; M2[1, 2] -= y0; sz = (x1 - x0, y1 - y0)
    aa = cv2.warpAffine(a, M2, sz, flags=cv2.INTER_LINEAR) * op; cc = cv2.warpAffine(rgb, M2, sz, flags=cv2.INTER_LINEAR)
    reg = dst[y0:y1, x0:x1]
    if glow is not None and glow_amt > 0:
        g = cv2.GaussianBlur(aa, (0, 0), 14 * max(scale, .3)) * glow_amt; reg = reg + g[..., None] * glow[None, None, :]
    dst[y0:y1, x0:x1] = reg * (1 - aa[..., None]) + cc * aa[..., None]; return dst

# ---------------------------------------------------------------- type: mint neon (Montserrat) + white condensed captions (Barlow)
@functools.lru_cache(maxsize=64)
def font(path, size, wght=None):
    f = ImageFont.truetype(path, int(size))
    if wght:
        try: f.set_variation_by_axes([wght])
        except Exception: pass
    return f
GREEN = (18, 229, 148); GLOW = np.array([111, 196, 0], np.float32); WGLOW = np.array([235, 245, 240], np.float32)   # core #12e594 (RGB for PIL), glow #00c46f (BGR)
STY = {'w': dict(sz=.56, wg=400, col=(255, 255, 255), it=0, wave=0), 'gi': dict(sz=.80, wg=300, col=GREEN, it=.22, wave=0),
       'gb': dict(sz=1.0, wg=700, col=GREEN, it=0, wave=.055), 'wb': dict(sz=1.0, wg=700, col=(255, 255, 255), it=0, wave=0)}
def neon(dst, lines, t, S=100, x=540, y0=1150, gap=1.0, align='c', rot=0., op=1., maxw=960):
    """lines: [[(text, style, t_start), ...], ...]; letters type in with a flash. styles: w small white, gi green italic light, gb green bold wavy, wb white bold"""
    lay = []; widths = []
    for ln in lines:
        items = []; xw = 0
        for (txt, st, ts) in ln:
            s = STY[st]; f = font(MONT, S * s['sz'], s['wg']); wds = [f.getlength(ch) for ch in txt]; items.append((txt, st, ts, f, wds, xw)); xw += sum(wds) + S * .2
        widths.append(xw - S * .2); lay.append(items)
    k = min(1., maxw / max(widths + [1]))
    if k < 1: return neon(dst, lines, t, S * k, x, y0, gap, align, rot, op, maxw * 2)
    pad = int(S * .9); bw_ = int(max(widths) + 2 * pad); bh = int(len(lines) * S * gap + 2 * pad)
    core = Image.new('RGBA', (bw_, bh), (0, 0, 0, 0)); gl_g = Image.new('L', (bw_, bh), 0); gl_w = Image.new('L', (bw_, bh), 0); any_ = False
    for li, items in enumerate(lay):
        base_y = pad + (li + .8) * S * gap; lx = pad + (0 if align == 'l' else (max(widths) - widths[li]) / 2)
        for (txt, st, ts, f, wds, xw) in items:
            if t < ts: continue
            s = STY[st]; dur = min(.32, .045 * len(txt) + .06); n = len(txt); cx_ = lx + xw
            for ci, ch in enumerate(txt):
                tc = ts + dur * ci / max(1, n)
                if t < tc: break
                a = clamp((t - tc) / .07); any_ = True; dy = s['wave'] * S * math.sin(ci * 1.15 + len(txt)) if s['wave'] else 0
                im = Image.new('RGBA', (int(wds[ci] + S), int(S * 1.6)), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
                flash = clamp(1 - (t - tc) / .12); col = tuple(int(c + (255 - c) * flash * .7) for c in s['col'])
                d.text((S * .25, S * 1.15), ch, font=f, fill=col + (int(255 * a),), anchor='ls')
                if s['it']: im = im.transform(im.size, Image.AFFINE, (1, s['it'], -s['it'] * S * 1.15, 0, 1, 0), resample=Image.BICUBIC)
                px, py = int(cx_ - S * .25), int(base_y + dy - S * 1.15); core.alpha_composite(im, (max(0, px), max(0, py)))
                al = im.split()[3]; (gl_w if st == 'w' else gl_g).paste(al, (max(0, px), max(0, py)), al)
                cx_ += wds[ci]
    if not any_: return dst
    c = np.array(core).astype(np.float32); ca = c[:, :, 3] / 255 * op; crgb = c[:, :, [2, 1, 0]]
    g1 = np.array(gl_g).astype(np.float32) / 255; g2 = np.array(gl_w).astype(np.float32) / 255
    glow = (cv2.GaussianBlur(g1, (0, 0), S * .10) * 1.25 + cv2.GaussianBlur(g1, (0, 0), S * .32) * .75)[..., None] * GLOW + (cv2.GaussianBlur(g2, (0, 0), S * .08) * .55)[..., None] * WGLOW
    glow *= op
    if rot:
        M = cv2.getRotationMatrix2D((bw_ / 2, bh / 2), rot, 1.); glow = cv2.warpAffine(glow, M, (bw_, bh)); crgb = cv2.warpAffine(crgb, M, (bw_, bh)); ca = cv2.warpAffine(ca, M, (bw_, bh))
    ox = int(x - (bw_ / 2 if align == 'c' else pad)); oy = int(y0 - pad)
    x0, y0_, x1, y1 = max(0, ox), max(0, oy), min(W, ox + bw_), min(H, oy + bh)
    if x1 <= x0 or y1 <= y0_: return dst
    sl = (slice(y0_ - oy, y1 - oy), slice(x0 - ox, x1 - ox)); reg = dst[y0_:y1, x0:x1]
    reg = reg + glow[sl]; reg = reg * (1 - ca[sl][..., None]) + crgb[sl] * ca[sl][..., None]; dst[y0_:y1, x0:x1] = reg; return dst
CAP = {'s': (BARS, 58), 'm': (BARB, 76), 'b': (BARB, 96)}
def caption(dst, words, t, t0, y):
    """one chunk of condensed white words (size s / m / b) that pops in"""
    p = eo(lin(t, t0, t0 + .1)); sc = .9 + .1 * p
    fs = [font(CAP[s][0], CAP[s][1]) for _, s in words]; ws = [f.getlength(w) for (w, _), f in zip(words, fs)]; sp = 16
    tw = sum(ws) + sp * (len(words) - 1); k = min(1., 980 / max(tw, 1)); im = Image.new('RGBA', (int(tw + 80), 200), (0, 0, 0, 0)); d = ImageDraw.Draw(im); xx = 40
    for (w, s), f, ww in zip(words, fs, ws): d.text((xx, 140), w, font=f, fill=(255, 255, 255, 255), anchor='ls'); xx += ww + sp
    c = np.array(im).astype(np.float32); sc *= k
    if sc != 1: c = cv2.resize(c, None, fx=sc, fy=sc)
    a = c[:, :, 3] / 255; sh = cv2.GaussianBlur(a, (0, 0), 6) * .6; a *= p; sh *= p; h_, w_ = a.shape; ox, oy = int(540 - w_ / 2), int(y - 140 * sc)
    x0, y0, x1, y1 = max(0, ox), max(0, oy), min(W, ox + w_), min(H, oy + h_); sl = (slice(y0 - oy, y1 - oy), slice(x0 - ox, x1 - ox))
    reg = dst[y0:y1, x0:x1]; sh2 = np.zeros_like(sh); sh2[4:] = sh[:-4]
    reg = reg * (1 - sh2[sl][..., None]); reg = reg * (1 - a[sl][..., None]) + c[:, :, [2, 1, 0]][sl] * a[sl][..., None]; dst[y0:y1, x0:x1] = reg; return dst

# ---------------------------------------------------------------- transitions
def glitch(img, t, amt, seed=0, mono=False):
    r = np.random.default_rng(int(t * FPS) * 31 + seed); out = img.copy()
    for _ in range(int(5 + 16 * amt)):
        y = int(r.integers(0, H)); h = int(r.integers(6, int(30 + 170 * amt))); dx = int(r.normal(0, 50 * amt + 8)); out[y:y + h] = np.roll(img[y:y + h], dx, 1)
        if not mono and r.random() < .3: out[y:y + h, :, int(r.integers(0, 3))] *= .4
    for _ in range(int(3 * amt + 1)):
        x = int(r.integers(0, W - 220)); y = int(r.integers(0, H - 160)); w = int(r.integers(120, 520)); h = int(r.integers(30, 160))
        blk = out[y:y + h, x:x + w]; sm = cv2.resize(blk, (max(1, w // 26), max(1, h // 26)), interpolation=cv2.INTER_AREA); out[y:y + h, x:x + blk.shape[1]] = cv2.resize(sm, (blk.shape[1], blk.shape[0]), interpolation=cv2.INTER_NEAREST)
    for _ in range(int(2 * amt)):
        y = int(r.integers(0, H - 60)); h = int(r.integers(10, 60)); x = int(r.integers(100, W - 100)); out[y:y + h, x:] = out[y:y + h, x:x + 1]
    return rgbsplit(out, int(2 + 3 * amt) if mono else int(4 + 10 * amt))
def leak(img, p, frm='r'):           # green-white light leak sweeping across, p 0..1
    cxp = (1.25 - 1.5 * p) * W if frm == 'r' else (-0.25 + 1.5 * p) * W
    band = np.exp(-((XX - cxp) / (W * .32)) ** 2) * (0.75 + 0.25 * np.sin(YY / 300.))
    k = math.sin(math.pi * clamp(p)) ** 1.2
    return img * (1 - .25 * band[..., None] * k) + (band[..., None] * np.array([120, 235, 60], np.float32) * 1.15 + band[..., None] ** 4 * 150) * k
@functools.lru_cache(maxsize=4)
def crt_maps(y0, y1, bulge):
    hc = y1 - y0; xs = np.arange(W, dtype=np.float32); k = 1 - ((xs - W / 2) / (W / 2)) ** 2
    top = y0 - bulge * k; bot = y1 + bulge * k; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    v = (yy - top[None, :]) / (bot - top)[None, :]; u = .5 + (xx / W - .5) * (1 - .035 * (2 * v - 1) ** 2)
    mx = (u * W).astype(np.float32); my = (v * hc).astype(np.float32); m = np.clip(np.minimum((yy - top[None, :]), (bot[None, :] - yy)) / 2.0, 0, 1)
    return mx, my, m.astype(np.float32)
def crt(dst, content, y0, y1, bulge=14, split=3, t=0.):   # a curved screen: scanlines, RGB split, flicker, vignette
    mx, my, m = crt_maps(y0, y1, bulge); c = content * (1 - .10 * (np.arange(content.shape[0]) % 4 < 1)[:, None, None])
    c = rgbsplit(c, split) * (1 + .03 * math.sin(t * 37))
    wv = cv2.remap(c.astype(np.float32), mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    vg = 1 - .25 * np.clip(np.abs(my / max(1, y1 - y0) - .5) * 2 - .5, 0, 1); return over(dst, wv * vg[..., None], m)
def sky(t, h):              # navy starfield (ref #1a253f)
    s = sprite_bgr('sky'); s = cv2.resize(s[(1920 - h) // 2:(1920 - h) // 2 + h] if h < 1920 else s, (W, h))
    for x, y, r, ph, b in STARS():
        y = (y - 9 * t) % 1920 * h / 1920; tw = b * (.6 + .4 * math.sin(t * 3 + ph)); cv2.circle(s, (int(x), int(y)), max(1, int(r)), (255 * tw, 250 * tw, 245 * tw), -1, cv2.LINE_AA)
    return s
@functools.lru_cache(maxsize=8)
def _bgr(name): return imread(os.path.join(A, f'{name}.png')).astype(np.float32)
def sprite_bgr(name): return _bgr(name).copy()
@functools.lru_cache(maxsize=1)
def STARS(): return np.load(os.path.join(A, 'stars.npy'))

# ---------------------------------------------------------------- pictures named in the plan -> asset names
# "bulb" (an object in art/), "glass:gem" (art/glass_gem.png), "src:logo.png" (your picture in src/, "#white" keys a white background out),
# "card:shot.jpg" (your photo with a white border), "burst:CC" (red sticker), "tag:captions" (dark label)
def asset_name(spec, ctx='green'):
    kind, _, v = spec.partition(':') if ':' in spec else ('art', '', spec)
    stem = os.path.splitext(v.split('#')[0])[0].replace(' ', '_').replace('/', '_')
    if kind == 'art': return ('g_' if ctx == 'green' else 'w_') + stem
    return {'glass': 'glass_', 'src': 'src_', 'card': 'card_', 'burst': 'burst_', 'tag': 'tag_'}[kind] + stem.lower()

# ---------------------------------------------------------------- head-open geometry
TEETH = np.random.default_rng(5).uniform(.75, 1.25, 16)
def zig_pts(xl, xr, yc, amp, n=8, tilt=-.06):
    xs = np.linspace(xl, xr, 2 * n + 1); ys = [yc + (xx - (xl + xr) / 2) * tilt + (amp * TEETH[i % 16] if i % 2 else -amp * TEETH[i % 16] * .6) for i, xx in enumerate(xs)]
    return np.stack([xs, ys], 1).astype(np.float32)
def below_mask(pts, shape):  # 1 below the zigzag
    h, w = shape; poly = np.vstack([pts, [[pts[-1][0] + 400, pts[-1][1]], [pts[-1][0] + 400, h + 10], [pts[0][0] - 400, h + 10], [pts[0][0] - 400, pts[0][1]]]]).astype(np.int32)
    m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [poly], 255, cv2.LINE_AA); return m.astype(np.float32) / 255
def rotv(v, deg):            # rotate a screen vector the way cv2 turns a sprite by +deg (counter-clockwise)
    a = math.radians(deg); return np.array([v[0] * math.cos(a) + v[1] * math.sin(a), -v[0] * math.sin(a) + v[1] * math.cos(a)])

# the card (ref: x .107-.893, y .233-.694 of the frame, radius ~5% of its width)
CARD = (116, 447, 964, 1332)
@functools.lru_cache(maxsize=16)
def card_M(k):               # the take inside the card: face ~355 px wide, eyes at (540, 818)
    f = face_med(k); kc = max(355 / max(f['fw'], 1), 900 / SW, 940 / SH); return np.array([[kc, 0, 540 - kc * f['ex']], [0, kc, 818 - kc * f['ey']]], np.float32)
def T_open(s):               # every beat of the head-open, matched to the reference frame by frame (R4 crack ... R90 card full)
    a, b = s['t0'], s['t1']
    T = dict(shrink0=a + .10, shrink1=a + .33, crack=a + .12, pop=a + .16, bw0=a + .20, bw1=a + .33, brain0=a + .20, obj0=a + .34, glitch0=a + .68, glitch1=a + .88,
             fade0=b - 1.14, back0=b - .99, sink0=b - .79, sink1=b - .57, rise0=b - .57, rise1=b - .34, grow0=b - .34, grow1=b - .02)
    T['back1'] = T['back0'] + 5 / FPS; return T
def open_geom(s, i, M):
    r = trk(i); top = head_top(s['id'], i)
    ex, ey = to_out(M, r['ex'], r['ey']); _, topo = to_out(M, r['ex'], top); fl, _ = to_out(M, r['fx'], r['fy']); fr, _ = to_out(M, r['fx'] + r['fw'], r['fy'])
    fw = fr - fl; yc = ey - float(s.get('crack', .41)) * (ey - topo)
    return dict(ex=ex, ey=ey, top=topo, yc=yc, xl=fl - fw * .25, xr=fr + fw * .25, fw=fw)
def zig(g): return zig_pts(g['xl'], g['xr'], g['yc'], g['fw'] * .14, n=4, tilt=-.06)
ST = {}                      # per-scene caches: lid sprite, empty-room plate
def plate(s):                # the room with the speaker painted out (source pixels): a smooth fill from the wall around, dark bits skipped
    key = ('plate', s['id'])
    if key in ST: return ST[key]
    T = T_open(s); i = int(round(T['pop'] * FPS)); f = src_frame(i).astype(np.float32); a = src_alpha(s['id'], i)
    hole = cv2.dilate((a > .05).astype(np.uint8), np.ones((31, 31), np.uint8)); q = 8; sw, sh = max(8, SW // q), max(8, SH // q)
    sm = cv2.resize(f, (sw, sh), interpolation=cv2.INTER_AREA); hs = cv2.resize(hole, (sw, sh), interpolation=cv2.INTER_NEAREST) > 0
    hs = cv2.dilate(hs.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0; lum = sm.mean(2)
    known = ~hs & (lum > .8 * np.median(lum[~hs])) if (~hs).any() else ~hs
    x = sm.copy(); x[~known] = sm[known].mean(0) if known.any() else 128
    for _ in range(900):
        x = cv2.blur(x, (3, 3), borderType=cv2.BORDER_REPLICATE); x[known] = sm[known]
    fill = cv2.GaussianBlur(cv2.resize(x, (SW, SH), interpolation=cv2.INTER_CUBIC), (0, 0), 4) + np.random.default_rng(3).normal(0, 1.5, f.shape).astype(np.float32)
    ST[key] = over(f, fill, cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 7)); return ST[key]
CAV0, CAV1 = hexc('#0a1714'), hexc('#3b6b59')
def cavity(g):               # the hollow skull: dark teal at the broken edge, lighter green further up
    s = np.clip((g['yc'] + .06 * g['fw'] - YY) / (.38 * g['fw']), 0, 1)[..., None]; return CAV0 * (1 - s) + CAV1 * s
def lid_sprite(s):           # the top of the head above the zigzag at the frame it breaks, in source pixels
    key = ('lid', s['id'])
    if key in ST: return ST[key]
    T = T_open(s); i = int(round(T['pop'] * FPS)); g = open_geom(s, i, ID2); f = src_frame(i).astype(np.float32); a = src_alpha(s['id'], i)
    pts = zig(g); m = np.clip(a * (1 - below_mask(pts, a.shape)), 0, 1); m[m < .04] = 0
    ys, xs = np.where(m > .05)
    if not len(ys): die(f"scene {s['id']}: nothing of the head above the crack line (is the face cut off at the top of the take?)")
    x0, x1, y0, y1 = max(0, xs.min() - 6), min(SW, xs.max() + 7), max(0, ys.min() - 6), min(SH, ys.max() + 7)
    edge = np.ones((y1 - y0, x1 - x0), np.uint8); cv2.polylines(edge, [(pts - [x0, y0]).astype(np.int32)], False, 0, 2)
    dist = cv2.distanceTransform(edge, cv2.DIST_L2, 5)
    ex, ey, fw = int(g['ex']), int(g['ey']), g['fw']; cheek = f[int(ey + .15 * fw):int(ey + .35 * fw), max(0, int(ex - .3 * fw)):int(ex + .3 * fw)].reshape(-1, 3)
    skin = (np.median(cheek, 0) if len(cheek) else np.array([140, 160, 200], np.float32)) * 1.06; skin = skin * .7 + skin.mean() * .3
    mc = m[y0:y1, x0:x1]; topc = np.array([np.argmax(mc[:, x] > .3) if (mc[:, x] > .3).any() else (y1 - y0) for x in range(x1 - x0)], np.float32)
    topc = cv2.GaussianBlur(topc[None, :], (0, 0), 6)[0]; xsg = np.arange(x0, x1, dtype=np.float32); ymid = g['yc'] + (xsg - (g['xl'] + g['xr']) / 2) * -.06 - y0
    ST[key] = dict(rgb=f[y0:y1, x0:x1], m=mc, dist=dist, skin=skin, cs=np.array([(x0 + x1) / 2, (y0 + y1) / 2]), w=x1 - x0, h=y1 - y0,
                   anchor=np.array([g['ex'], g['yc']]), topc=topc, ymid=ymid, amp=g['fw'] * .14)
    return ST[key]
def lid_img(L, open_amt, wbw):  # as it turns, its inside shows: a smooth skin crescent under the hair rim, the broken edge below it
    dist = L['dist']; rgb = L['rgb'].copy(); h, w = dist.shape; Yl = np.arange(h, dtype=np.float32)[:, None]
    D = clamp(open_amt); yc_ = (L['ymid'] + 1.3 * L['amp']) * (1 - D) + (L['topc'] + .42 * (L['ymid'] - L['topc'])) * D
    if D > .02:
        dv = Yl - yc_[None, :]; im = np.clip(dv / 2 + .5, 0, 1); v = np.clip(dv / np.maximum(L['ymid'] + L['amp'] - yc_, 4)[None, :], 0, 1)
        rgb = over(rgb, (.52 + .55 * np.sqrt(v))[..., None] * L['skin'], im); rgb = rgb * (1 - .65 * np.exp(-(dv / 2.5) ** 2)[..., None])
    rgb = rgb * (1 - .55 * np.exp(-(dist / 3.5) ** 2)[..., None])
    if wbw > 0: rgb = rgb * (1 - wbw) + halftone(bw(rgb), 8, .55) * wbw
    return rgb, L['m']
LID_PF = np.array([150., 790.]); LID_UP = 150.
LID_KF = [(-1, 0., (0, -.045), 0.), (0, 0., (-.03, -.20), 12.), (1, .45, (0, -.42), 55.), (2, .85, (0, -.10), 98.), (3, 1., (0, 0), 116.), (4, 1., (0, 0), 107.), (5, 1., (0, 0), 111.)]
def lid_pose(s, T, t, M, g):  # frame by frame: lifts (R5), swings left turning over (R6-7), lands high at the card's edge (R8) and slides down
    L = lid_sprite(s); sc = float(M[0, 0]); C = np.array(to_out(M, *L['cs'])); ap = np.array(to_out(M, *L['anchor'])); C = C + (np.array([g['ex'], g['yc']]) - ap)
    w, h = L['w'] * sc, L['h'] * sc
    k = (t - T['pop']) * FPS if t < T['back0'] else 4 - (t - T['back0']) * FPS     # flies back: the same keys backwards
    k = clamp(k, -1, 99)
    if k >= 5:
        tt = t - T['pop'] - 5 / FPS; return LID_PF + np.array([0, -LID_UP * (1 - eo(clamp((k - 5) / 9))) + 6 * math.sin(2 * math.pi * .7 * tt)]), 111 + 2.5 * math.sin(2 * math.pi * .5 * tt), sc
    j = max(0, min(int(math.floor(k)) + 1, len(LID_KF) - 2)); k0, k1 = LID_KF[j], LID_KF[j + 1]; u = clamp(k - k0[0])
    land = LID_PF - [0, LID_UP if t < T['back0'] else 0]
    def at(kf): return C * (1 - kf[1]) + land * kf[1] + np.array([kf[2][0] * w, kf[2][1] * h])
    return at(k0) * (1 - u) + at(k1) * u, k0[3] * (1 - u) + k1[3] * u, sc
# the crown: name slot, x from the brain centre (face widths), size, stem, lean (+ = top to the left), delay; plan objects fill slots cl, cr, c, l, r
SLOTS = {'c': (.02, .52, .36, -3, .05), 'l': (-.55, .48, .05, 30, .00), 'r': (.57, .44, .05, -30, .02), 'cl': (-.24, .82, .12, 11, .03), 'cr': (.27, .64, .10, -9, .06)}
SLOT_ORDER = ['cl', 'cr', 'c', 'l', 'r']; DRAW_ORDER = ['c', 'l', 'r', 'cl', 'cr']
STEM = (88, 140, 92)
def crown(out, s, T, t, g, bx, btop, bw_, dh, op=1., boom=1., dx=0., dy=0., glow=.45):
    objs = s.get('objects') or ['bulb', 'cine', 'tv', 'reel', 'watch_face']; slot = {SLOT_ORDER[n]: o for n, o in enumerate(objs[:5])}
    for k, sl in enumerate(DRAW_ORDER):
        if sl not in slot: continue
        ox, hf, st, lean, dl = SLOTS[sl]; s0 = T['obj0'] + dl; gs = eo(lin(t, s0, s0 + .07)); sc = eback(lin(t, s0 + .03, s0 + .19), 1.7) * boom
        if gs <= .01: continue
        fw = g['fw']; lean_t = lean + 3 * math.sin(2 * math.pi * .55 * t + k * 1.7)
        xx = ox * fw * (.55 + .45 * min(sc, 1.)); r = clamp(abs(xx) / (bw_ / 2), 0, .98)
        base = np.array([bx + xx + dx, btop + dh * (1 - math.sqrt(1 - r * r)) + dy + 3 * math.sin(2 * math.pi * .45 * t + k)])
        tip = base + rotv(np.array([0., -st * fw * gs * boom]), lean_t)
        th = max(3, int(.03 * fw)); cv2.line(out, tuple(int(v) for v in base + [0, 6]), tuple(int(v) for v in tip), tuple(float(c) * .45 for c in STEM), th + 4, cv2.LINE_AA)
        cv2.line(out, tuple(int(v) for v in base + [0, 6]), tuple(int(v) for v in tip), STEM, th, cv2.LINE_AA)
        if sc <= .02: continue
        rgb, a = sprite(asset_name(slot[sl], 'green')); hh = hf * fw * sc; s1 = min(hh / a.shape[0], 1.15 * hf * fw * sc / a.shape[1]); cen = tip + rotv(np.array([0., -a.shape[0] * s1 * .46]), lean_t)
        out = paste(out, rgb * .92, a, cen[0], cen[1], s1, lean_t, op, glow=np.array([120, 255, 140], np.float32), glow_amt=glow)
    return out

def s_open(s, i, t):
    """the signature: the frame shrinks into a b/w halftone card over a green copy of itself, the head cracks open, the lid flies off,
    a brain fills the skull, objects grow out of it on stems, a neon word arcs over it; then the lid flies back, the speaker sinks out of
    the card and the next scene rises in (or, close: "full", the card grows back to the full frame)"""
    T = T_open(s); k = s['_k']; nxt = SC[k + 1] if k + 1 < len(SC) and s.get('close', 'next') == 'next' else None
    if nxt is None: T.update(sink0=99, sink1=99, rise0=99, rise1=99, grow0=T['back1'] + .03, grow1=T['back1'] + .35)
    p = eo(lin(t, T['shrink0'], T['shrink1'])); M0, MCk = fill_M(k), card_M(k); M = (M0 * (1 - p) + MCk * p).astype(np.float32); f = SRC(i)
    full = warp(f, M0).astype(np.float32); content = warp(f, M).astype(np.float32); g = open_geom(s, i, M); pts = zig(g)
    lid_off = T['crack'] <= t < T['back1']; a = person_alpha(s['id'], i, M) if T['crack'] <= t < T['rise1'] else None
    wbw = eo(lin(t, T['bw0'], T['bw1'])) * (1 - lin(t, T['grow0'], T['grow1']) if nxt is None else 1)
    if lid_off:                               # the skull is open: hollow teal first, the room once the brain is in
        hole = np.clip(a * (1 - below_mask(pts, (H, W))), 0, 1); hm = cv2.GaussianBlur(cv2.dilate((hole > .1).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 1.5)
        cav = 1 - lin(t, T['brain0'] - .005, T['brain0'] + .03)
        fill = warp(plate(s), M) if cav < 1 else 0
        fill = fill * (1 - cav) + cavity(g) * cav if cav > 0 else fill
        content = over(content, fill, hm)
        sd = np.zeros((H, W), np.float32); cv2.polylines(sd, [(pts + [0, 4]).astype(np.int32)], False, 1., 8, cv2.LINE_AA)
        content = content * (1 - .45 * (cv2.GaussianBlur(sd, (0, 0), 3) * (a > .3))[..., None])
    elif a is not None and t >= T['back1']:   # lid back on: a light zigzag scar with a dark seam
        w_ = (1 - .5 * lin(t, T['sink0'], T['sink1'])) * (1 - lin(t, T['grow0'], T['grow1']) if nxt is None else 1)
        m = (a > .3).astype(np.float32); lt = np.zeros((H, W), np.float32); dk = np.zeros((H, W), np.float32)
        cv2.polylines(lt, [(pts - [0, 3]).astype(np.int32)], False, 1., 9, cv2.LINE_AA); cv2.polylines(dk, [(pts + [0, 5]).astype(np.int32)], False, 1., 4, cv2.LINE_AA)
        content = over(content, np.broadcast_to(lid_sprite(s)['skin'] * 1.05, content.shape), np.clip(cv2.GaussianBlur(lt, (0, 0), .8) * m * w_, 0, 1))
        content = over(content, np.broadcast_to(CAV0, content.shape), np.clip(dk * m * w_ * .9, 0, 1))
    if t >= T['sink0']:                       # the speaker sinks out of the card, the room stays (R61-67)
        sink = ei(lin(t, T['sink0'], T['sink1'])); pl = warp(plate(s), M); d = int(sink * 1100); pa = np.zeros((H, W), np.float32); pc = np.zeros_like(content)
        if d < H and a is not None and t < T['sink1']: pa[d:] = a[:H - d]; pc[d:] = content[:H - d]
        content = over(pl, pc, pa)
    if wbw > 0: content = content * (1 - wbw) + halftone(bw(content), 9, .55) * wbw
    rise = eo(lin(t, T['rise0'], T['rise1']))
    if nxt is not None and t >= T['rise0']:   # the next picture rises in its own card inside the card (R70-77)
        bimg = scene_pic(nxt, i, t); cx0, cy0, cx1, cy1 = CARD; ins = int(26 * (1 - rise)); off = int((1 - rise) * (cy1 - cy0))
        im = np.zeros((H, W), np.float32); yy0, yy1 = cy0 + ins + off, cy1 - ins + off
        if yy0 < H:
            mm = rr_mask(cx1 - cx0 - 2 * ins, cy1 - cy0 - 2 * ins, 30); vis = mm[:max(0, min(H, yy1) - yy0)]; im[yy0:yy0 + vis.shape[0], cx0 + ins:cx1 - ins] = vis
        content = over(content, np.roll(bimg, off, 0), im)
    gr = eio(lin(t, T['grow0'], T['grow1'])); q = p * (1 - gr)
    if gr > 0: content = scene_pic(nxt, i, t) if nxt is not None else warp(f, (M * (1 - gr) + M0 * gr).astype(np.float32)).astype(np.float32)
    x0, y0 = int(round(CARD[0] * q)), int(round(CARD[1] * q)); x1 = int(round(W + (CARD[2] - W) * q)); y1 = int(round(H + (CARD[3] - H) * q)); rad = int(40 * q) + 1
    out = green_bg(full) if q > 0 else full.copy(); m = np.zeros((H, W), np.float32); m[y0:y1, x0:x1] = rr_mask(x1 - x0, y1 - y0, rad)
    if q > .02: sh = cv2.GaussianBlur(np.roll(m, 14, 0), (0, 0), 18) * .45; out *= (1 - sh[..., None])
    out = over(out, content, m)
    if T['brain0'] <= t < T['back0'] + .05:   # the brain fills the skull, the crown grows on stems, the word arcs over the forehead
        rb = eo(lin(t, T['brain0'], T['brain0'] + .13)); fade = lin(t, T['fade0'] + .05, T['fade0'] + .16)
        brgb, ba = sprite('brain'); bw_ = g['fw'] * 1.12; sc = bw_ / ba.shape[1]; bh = ba.shape[0] * sc
        bcy = g['yc'] - bh / 2 + bh * .30 + (1 - rb) * bh * .9
        lay = paste(np.zeros_like(out), brgb * (1 + fade * .5), ba, g['ex'], bcy, sc, -4, 1.); la = paste(np.zeros_like(out), np.full_like(brgb, 255.), ba, g['ex'], bcy, sc, -4, 1.)[:, :, 0] / 255
        out = over(out, lay, la * (1 - below_mask(pts + np.array([0, 2], np.float32), (H, W))) * (1 - fade))
        btop = g['yc'] - bh * .70; dh = bh * .62
        fo = lin(t, T['fade0'], T['fade0'] + .12); gl = math.sin(math.pi * lin(t, T['glitch0'], T['glitch1'] + .08))
        if fo < 1 and t >= T['obj0']:
            before = out.copy()
            if T['glitch0'] <= t < T['glitch1']: out = crown(out, s, T, t, g, g['ex'], btop, bw_, dh, .45, 1 + .30 * gl, 26, -22, .3)
            out = crown(out, s, T, t, g, g['ex'], btop, bw_, dh, 1 - fo, 1 + .18 * gl)
            om = (np.abs(out - before).sum(2) > 8).astype(np.float32); bl = cv2.GaussianBlur(om, (0, 0), 26) * (.55 + .5 * fo + .4 * gl)
            out = out + bl[..., None] * np.array([150, 235, 165], np.float32) * .55
        wd = s.get('word')
        if wd and t >= wd['t']: out = neon(out, [[(wd['text'], wd.get('style', 'gb'), wd['t'])]], t, S=104, x=g['ex'] + 8, y0=g['yc'] - .16 * g['fw'], rot=11, op=1 - fo, maxw=900)
    if lid_off:
        pos, rot, sc = lid_pose(s, T, t, M, g); lrgb, lm = lid_img(lid_sprite(s), clamp(rot / 100), wbw); out = paste(out, lrgb, lm, pos[0], pos[1], sc, rot, 1.)
    return out

def s_photo(s, i, t):        # a still in warm / green / b&w halftone with an RGB split and a slow push
    b = sprite_bgr(f"photo_{s['id']}"); sc = 1 + .07 * lin(t, s['t0'] - .6, s['t1']); M = cv2.getRotationMatrix2D((540, 900), 0, sc)
    b = cv2.warpAffine(b, M, (W, H), borderMode=cv2.BORDER_REFLECT); b = halftone(b, 8, .5); b = rgbsplit(b, 4)
    vg = 1 - .45 * np.clip(((XX - 540) / 760) ** 2 + ((YY - 960) / 1250) ** 2, 0, 1); return grain(b * vg[..., None], 5, int(t * 30))
def s_crt(s, i, t):          # a curved screen on a dark mesh: a logo or object pops in with a glow, a word types under it, the take can drop in
    y0, y1 = 346, 1574; h = y1 - y0; t0 = s['t0']
    if s.get('ground') == 'warm':          # an object turning in warm light (ref "hours" card)
        yy = np.linspace(0, 1, h)[:, None, None]; c = np.zeros((h, W, 3), np.float32) + (hexc('#2a170b') * (1 - yy) + hexc('#0b0603') * yy)
        gl = np.exp(-(((XX - 540) / 420) ** 2 + ((np.arange(h)[:, None] - h * .45) / 520) ** 2)); c += gl[..., None] * hexc('#a8642a') * .55
        rgb, a = sprite(asset_name(s['img'], 'warm')); fl = eio(lin(t, s.get('spin', 99), s.get('spin', 99) + .3)); rot = 180 * fl + 4 * math.sin(t * 2.2)
        c = paste(c, rgb, a, 540, h * .45, 600 / max(a.shape) * (1 + .04 * (t - t0)), rot, 1.)
        return crt(sprite_bgr('mesh'), halftone(c, 7, .4), y0, y1, 14, 3, t)
    c = sky(t, h); clip = s.get('clip'); up = 265 * eio(lin(t, clip, clip + .22)) if clip else 0; cy = 806 - y0 - up
    if s.get('img'):
        rgb, a = sprite(asset_name(s['img'], 'warm')); glowc = hexc(s.get('glow', '#ff9696'))
        gp = lin(t, t0, t0 + .42); sc = .05 + .95 * eback(gp, 1.6) if gp < 1 else 1 + .03 * (t - t0 - .42)
        if gp > 0:
            k = 300 / max(a.shape); gg = cv2.GaussianBlur(np.pad(a, 60), (0, 0), 30) * .9
            c = paste(c, np.ones((a.shape[0] + 120, a.shape[1] + 120, 3), np.float32) * glowc, gg, 540, cy, k * .87 * sc, 0, 1.)
            c = paste(c, halftone(rgb, 6, .2) * 1.12, a, 540, cy, k * sc, 0, 1.)
    if s.get('word') and t >= s.get('tw', t0):
        word = s['word']; f = font(MONT, 92, 500); n = len(word); kk = int(clamp((t - s.get('tw', t0)) / .3) * n + .999)
        im = Image.new('RGBA', (W, 160), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.text((540, 110), word[:kk], font=f, fill=(255, 255, 255, 255), anchor='ms')
        aa = np.array(im).astype(np.float32)[:, :, 3] / 255; yy = int(1060 - y0 - 110 - up)
        reg = c[yy:yy + 160]; reg = reg + cv2.GaussianBlur(aa, (0, 0), 8)[..., None] * 90; c[yy:yy + 160] = reg * (1 - aa[..., None]) + 255 * aa[..., None]
    if clip and t >= clip:                 # the take drops in as a rounded clip under the logo
        q = lin(t, clip + .04, clip + .30); tw_ = 730 if SW >= SH else 420; th = int(tw_ * SH / SW); kk = tw_ / SW
        fr = warp(SRC(i), np.array([[kk, 0, 0], [0, kk, 0]], np.float32), (tw_, th)).astype(np.float32); ta = rr_mask(tw_, th, 26); fr[:4] = 255; fr[-4:] = 255; fr[:, :4] = 255; fr[:, -4:] = 255
        c = paste(c, fr, ta, 540, min(h - th / 2 - 20, 1010 - y0) + (1 - eo(q)) * 260, .6 + .4 * eback(q, 1.4), -3 * (1 - q), min(1., q * 3), glow=np.array([120, 160, 255], np.float32), glow_amt=.5 * q)
    return crt(sprite_bgr('mesh'), halftone(c, 7, .35), y0, y1, 14, 3, t)
def s_face(s, i, t):         # the speaker full frame in real colour; "zoom": [[time, 1.15], ...] punches in
    z = 1.
    for tz, zz in s.get('zoom', []):
        if t >= tz: z = zz
    return warp(SRC(i), fill_M(s['_k'], z)).astype(np.float32)
def s_facecrt(s, i, t):      # the speaker in b&w halftone inside the curved screen
    y0, y1 = 420, 1500; hc = y1 - y0; f = face_med(s['_k']); k = 362 / max(f['fw'], 1) * (1 + .02 * lin(t, s['t0'], s['t1']))
    Mf = np.array([[k, 0, 540 - k * f['ex']], [0, k, .40 * hc - k * f['ey']]], np.float32)
    c = warp(SRC(i), Mf, (W, hc)).astype(np.float32); c = halftone(bw(c, (1., 1., 1.)) * 1.05, 7, .45)
    return crt(sprite_bgr('mesh'), c, y0, y1, 16, 4, t)
COL = [(400, 1080, 120, -8), (720, 990, 300, 7), (210, 1010, 190, -14), (500, 900, 230, -4), (870, 980, 330, 10), (190, 980, 330, -9), (560, 1000, 290, 5), (930, 760, 300, -6),
       (130, 760, 300, 8), (520, 1110, 190, -3), (320, 1040, 230, -10), (770, 1050, 250, 8), (570, 940, 200, -6), (960, 900, 180, 12), (120, 900, 210, -12), (900, 700, 260, 6),
       (300, 760, 260, -8), (540, 1060, 330, -5), (880, 1000, 200, 14), (170, 1060, 240, 10), (700, 880, 150, -12)]
def collage_items(s):
    out = []
    for gi, gp in enumerate(s.get('groups', [])):
        for n, it in enumerate(gp['items']):
            x, y, hh, rot = COL[len(out) % len(COL)]; out.append(dict(name=asset_name(it, 'warm'), x=x, y=y - 260 * (len(out) // len(COL)), h=hh, rot=rot, t=gp['t'] + .045 * n, g=gi))
    return out
def s_collage(s, i, t):      # the speaker cut out on paper, head cracked open at the forehead, groups of things pour out and push the older ones up
    f = SRC(i); fm = face_med(s['_k']); r = trk(i); top = head_top(s['id'], i); k = 323 / max(fm['fw'], 1)
    Ms = np.array([[k, 0, 540 - k * r['ex']], [0, k, 1010 - k * top]], np.float32)
    body = warp(f, Ms, border=cv2.BORDER_CONSTANT).astype(np.float32); am = person_alpha(s['id'], i, Ms)
    exo, eyo = to_out(Ms, r['ex'], r['ey']); topo = 1010; fwo = r['fw'] * k
    pts = zig_pts(exo - fwo * .62, exo + fwo * .62, eyo - .42 * (eyo - topo), fwo * .045); am *= below_mask(pts, (H, W))
    out = halftone(sprite_bgr('paper'), 8, .18)
    sh = cv2.GaussianBlur(np.roll(np.roll(am, 18, 0), 12, 1), (0, 0), 16) * .35; out *= (1 - sh[..., None])
    out = over(out, halftone(bw(body, (1., 1., 1.)) * 1.06, 8, .5), am)
    push = 1 + .045 * lin(t, s['t0'], s['t1']); ax, ay = exo, pts[:, 1].min() + 30; G = [g['t'] for g in s.get('groups', [])]
    for it in collage_items(s):
        if t < it['t']: continue
        rgb, al = sprite(it['name']); q = lin(t, it['t'], it['t'] + .2); e = eback(q, 1.7)
        lift = sum(255 * eo(lin(t, tg, tg + .3)) for tg in G if tg > it['t'] + .05)
        y = it['y'] + 75; hh = it['h'] * 1.18; px = ax + (it['x'] - ax) * eo(q); py = ay + (y - ay) * eo(q) - lift; sc = hh / max(al.shape) * (.25 + .75 * e)
        px = 540 + (px - 540) * push; py = 960 + (py - 960) * push + 3 * math.sin(t * 2 + it['x'])
        out = paste(out, rgb * 1.04, al, px, py, sc * push, it['rot'] * eo(q) + 1.5 * math.sin(t * 1.3 + y), 1.)
    out = halftone(out, 8, .28); return rgbsplit(out, 3)
def s_end(s, i, t):          # green end card, the title in white, a light leak out
    g = sprite_bgr('endgreen'); g = np.roll(g, int((t - s['t0']) * 40), 1)
    title = s.get('title', ''); f = font(MONT, 104, 700); tw = f.getlength(title); f = font(MONT, 104 * min(1., 960 / max(tw, 1)), 700)
    im = Image.new('RGBA', (W, 220), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.text((540, 150), title, font=f, fill=(255, 255, 255, 255), anchor='ms')
    aa = np.array(im).astype(np.float32)[:, :, 3] / 255; sc = 1.06 - .06 * eo(lin(t, s['t0'], s['t0'] + .3)); yy = 860
    if sc != 1: aa = cv2.resize(aa, None, fx=sc, fy=sc); hh, ww = aa.shape; aa = aa[(hh - 220) // 2:(hh - 220) // 2 + 220, (ww - W) // 2:(ww - W) // 2 + W]
    reg = g[yy:yy + 220]; reg = reg * (1 - cv2.GaussianBlur(aa, (0, 0), 14)[..., None] * .35); g[yy:yy + 220] = reg * (1 - aa[..., None]) + 255 * aa[..., None]
    g = rgbsplit(g, 2); return leak(g, lin(t, s['t1'] - .35, s['t1']), 'l') if t > s['t1'] - .35 else g
FN = dict(open=s_open, photo=s_photo, crt=s_crt, face=s_face, facecrt=s_facecrt, collage=s_collage, end=s_end)
def scene_pic(s, i, t): return FN[s['type']](s, i, t)

# ---------------------------------------------------------------- the timeline
def scene_at(t):
    for s in SC:
        if s['t0'] <= t < s['t1']: return s
    return SC[-1] if t >= SC[-1]['t0'] else SC[0]
def transitions():           # every cut gets its move: a glitch (default), a leak, a white flash or a plain cut; after an open scene the card does it
    G = [(float(a), float(b), float(m), False) for a, b, m in PLAN.get('glitches', [])]; L = []; F = []
    for s in SC:
        if s['type'] == 'open': T = T_open(s); G.append((T['glitch0'], T['glitch1'], .9, True))
        k = s['_k']
        if k == 0 or (SC[k - 1]['type'] == 'open' and SC[k - 1].get('close', 'next') == 'next'): continue
        mv = s.get('in', 'glitch'); t0 = s['t0']
        if mv == 'glitch': G.append((t0 - .08, t0 + .07, float(s.get('glitch', 1.)), False))
        elif mv == 'leak': L.append((t0 - .18, t0 + .22))
        elif mv == 'flash': F.append(t0)
    return G, L, F
GLS, LKS, FLS = transitions()
def cap_y(t):
    s = scene_at(t); return 1229 if s['type'] in ('face', 'open') else 1330
def frame(i):
    t = i / FPS; s = scene_at(t); out = scene_pic(s, i, t)
    for n in PLAN.get('neon', []):
        if n['t0'] <= t < n['t1']:
            out = neon(out, [[tuple(w) for w in ln] for ln in n['lines']], t, S=n.get('size', 96), x=n.get('x', 540), y0=n.get('y', 1160), gap=n.get('gap', .95), align=n.get('align', 'c'))
    for ch in PLAN.get('captions', []):
        if ch[0] <= t < ch[1]: out = caption(out, ch[2], t, ch[0], ch[3] if len(ch) > 3 else cap_y(t))
    for (a, b, amt, mono) in GLS:
        if a <= t < b: out = glitch(out, t, amt * math.sin(math.pi * lin(t, a, b)) + .3, mono=mono)
    for (a, b) in LKS:
        if a <= t < b: out = leak(out, lin(t, a, b), 'r')
    for t0 in FLS:
        if t0 <= t < t0 + .10: out = out * lin(t, t0, t0 + .10) + 255 * (1 - lin(t, t0, t0 + .10))
    return np.clip(grain(out, 3.5, i), 0, 255).astype(np.uint8)

# ---------------------------------------------------------------- prep: the still layers, once
def load_rgba(p):
    im = imread(p, cv2.IMREAD_UNCHANGED)
    if im is None: die(f'missing picture {p}')
    if im.ndim == 2: im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
    if im.shape[2] == 3: im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
    a = im[:, :, 3]; ys, xs = np.where(a > 8); return im[ys.min():ys.max() + 1, xs.min():xs.max() + 1] if len(ys) else im
def fit_h(im, h): return cv2.resize(im, (max(1, int(im.shape[1] * h / im.shape[0])), h), interpolation=cv2.INTER_AREA)
def fit_max(im, m): k = m / max(im.shape[:2]); return cv2.resize(im, (max(1, int(im.shape[1] * k)), max(1, int(im.shape[0] * k))), interpolation=cv2.INTER_AREA)
def save(name, bgr, a): imwrite(os.path.join(A, f'{name}.png'), np.dstack([np.clip(bgr, 0, 255).astype(np.uint8), np.clip(a, 0, 255).astype(np.uint8)]))
def lum(bgr, lo=1, hi=99):
    g = cv2.cvtColor(bgr[:, :, :3], cv2.COLOR_BGR2GRAY).astype(np.float32); a, b = np.percentile(g, [lo, hi]); return np.clip((g - a) / max(1, b - a), 0, 1)
def src_file(v):
    v = v.split('#')[0]; p = v if os.path.isabs(v) else os.path.join(SRCD, v)
    if not os.path.exists(p): die(f'missing picture {p} (put it in src/)')
    return p
def art_file(stem):          # objects ship as .png or .webp
    for ext in ('.png', '.webp'):
        f = os.path.join(ART, stem + ext)
        if os.path.exists(f): return f
    return None
def make_asset(spec, ctx):
    name = asset_name(spec, ctx); out = os.path.join(A, f'{name}.png')
    if os.path.exists(out): return
    kind, _, v = spec.partition(':') if ':' in spec else ('art', '', spec)
    if kind == 'art':
        p = art_file(v)
        if not p: die(f'no object "{v}" in art/ (there: {", ".join(sorted(os.path.splitext(x)[0] for x in os.listdir(ART) if x.endswith((".png", ".webp")) and not x.startswith("glass_")))})')
        o = fit_h(load_rgba(p), 420); L = lum(o, 2, 98)
        if ctx == 'green': save(name, halftone(ramp(L, ['#0c2412', '#2f6a3a', '#6fb27a', '#d6ffc0']), 7, .62), o[:, :, 3])   # ref objects #496b4f..#6b8d68, bright tips
        else: save(name, ramp(L, ['#120a05', '#5a3a20', '#c89a62', '#fff0d0']), o[:, :, 3])
    elif kind == 'glass':
        p = art_file(f'glass_{v}')
        if not p: die(f'no glass object "{v}" in art/ (there: {", ".join(sorted(os.path.splitext(x)[0][6:] for x in os.listdir(ART) if x.startswith("glass_")))})')
        o = fit_h(load_rgba(p), 420); save(name, o[:, :, :3].astype(np.float32), o[:, :, 3])
    elif kind == 'src':
        o = load_rgba(src_file(v))
        if v.endswith('#white'):           # key a plain white background out
            d = 255 - o[:, :, :3].astype(np.float32).min(2); o[:, :, 3] = (np.clip((d - 18) / 40, 0, 1) * o[:, :, 3]).astype(np.uint8); o = load_rgba_arr(o)
        o = fit_max(o, 420); save(name, o[:, :, :3].astype(np.float32), o[:, :, 3])
    elif kind == 'card':
        im = imread(src_file(v)); im = fit_max(im, 380); im = cv2.copyMakeBorder(im, 8, 8, 8, 8, cv2.BORDER_CONSTANT, value=(245, 245, 245)); save(name, im.astype(np.float32), np.full(im.shape[:2], 255, np.float32))
    else:                                  # stickers: burst (red star) or tag (dark label)
        size = 230 if kind == 'burst' else 330; im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = size / 2
        if kind == 'burst':
            d.polygon([(c + (c - 4) * (1 if q % 2 == 0 else .8) * np.cos(np.pi * q / 12), c + (c - 4) * (1 if q % 2 == 0 else .8) * np.sin(np.pi * q / 12)) for q in range(24)], fill=(210, 22, 30, 255))
        else: d.rounded_rectangle([4, size * .25, size - 4, size * .75], radius=22, fill=(14, 14, 14, 255))
        f = ImageFont.truetype(BARB, int(size * .34)); k = min(1., (size * .86) / max(1, f.getlength(v))); f = ImageFont.truetype(BARB, int(size * .34 * k)); d.text((c, c + 2), v, font=f, fill=(255, 255, 255, 255), anchor='mm')
        a = np.array(im); save(name, a[:, :, [2, 1, 0]].astype(np.float32), a[:, :, 3])
def load_rgba_arr(im):
    a = im[:, :, 3]; ys, xs = np.where(a > 8); return im[ys.min():ys.max() + 1, xs.min():xs.max() + 1] if len(ys) else im
def prep():
    os.makedirs(A, exist_ok=True)
    if not os.path.exists(os.path.join(A, 'brain.png')):   # the upper cerebrum of the NIH lateral brain, red-brown halftone (ref #73453d..#a57a6e)
        b = load_rgba(os.path.join(SK, 'assets', 'brain.png')); b = b[:int(b.shape[0] * .60)]; b = cv2.resize(b, (620, int(b.shape[0] * 620 / b.shape[1])), interpolation=cv2.INTER_AREA)
        L = cv2.createCLAHE(2.0, (4, 4)).apply((lum(b) * 255).astype(np.uint8)).astype(np.float32) / 255
        save('brain', halftone(ramp(L, ['#3a1511', '#7a3b31', '#b8705f', '#e6a896']), 8, .55), b[:, :, 3])
    if not os.path.exists(os.path.join(A, 'endgreen.png')):
        yy, xx = np.mgrid[0:1920, 0:1080].astype(np.float32); rng = np.random.default_rng(7)
        mesh = np.full((1920, 1080, 3), hexc('#141416'), np.float32); mesh[(yy % 9 < 1.2) | (xx % 9 < 1.2)] = hexc('#222225')
        mesh *= (1 - .35 * (((xx - 540) / 700) ** 2 + ((yy - 960) / 1100) ** 2))[..., None]; imwrite(os.path.join(A, 'mesh.png'), np.clip(mesh, 0, 255).astype(np.uint8))
        n = cv2.GaussianBlur(rng.normal(0, 1, (240, 135)).astype(np.float32), (0, 0), 9); n = cv2.resize((n - n.min()) / (n.max() - n.min()), (1080, 1920))
        d0 = np.sqrt(((xx - 540) / 900) ** 2 + ((yy - 960) / 1000) ** 2)
        imwrite(os.path.join(A, 'sky.png'), np.clip(ramp(np.clip(1 - d0, 0, 1) * .7 + n * .3, ['#070b17', '#101a33', '#1a253f', '#2a3a63']), 0, 255).astype(np.uint8))
        np.save(os.path.join(A, 'stars.npy'), np.stack([rng.uniform(0, 1080, 320), rng.uniform(0, 1920, 320), rng.uniform(.6, 2.6, 320), rng.uniform(0, 6.28, 320), rng.uniform(.3, 1, 320)], 1))
        imwrite(os.path.join(A, 'paper.png'), np.clip(np.full((1920, 1080, 3), hexc('#d9d7d2'), np.float32) + (n[..., None] - .5) * 22 + rng.normal(0, 3, (1920, 1080, 1)), 0, 255).astype(np.uint8))
        gg = ramp(np.clip(1 - yy / 1920, 0, 1) * .85 + n * .15, ['#0a5238', '#0f6c48', '#16a565', '#1fd47f'])   # end card #18b56d top -> #106e4b bottom
        lines = (np.abs(((yy + xx * .16) % 74) - 37) < 1.1).astype(np.float32) * (yy / 1920) * .10; gg = gg * (1 - .25 * np.clip(d0 - .5, 0, 1)[..., None]) + lines[..., None] * 255
        imwrite(os.path.join(A, 'endgreen.png'), np.clip(gg, 0, 255).astype(np.uint8))
    for s in SC:
        if s['type'] == 'open':
            for o in (s.get('objects') or ['bulb', 'cine', 'tv', 'reel', 'watch_face']): make_asset(o, 'green')
        if s['type'] == 'crt' and s.get('img'): make_asset(s['img'], 'warm')
        if s['type'] == 'collage':
            for g in s.get('groups', []):
                for it in g['items']: make_asset(it, 'warm')
        if s['type'] == 'photo':                # cover-cropped to 9:16, tinted warm (default), green or b&w
            out = os.path.join(A, f"photo_{s['id']}.png"); p = imread(src_file(s['img']))
            h, w = p.shape[:2]; sc = max(1080 / w, 1920 / h) * 1.06; p = cv2.resize(p, (int(w * sc) + 1, int(h * sc) + 1), interpolation=cv2.INTER_CUBIC)
            fx, fy = s.get('focus', [.5, .4]); x0 = int((p.shape[1] - 1080) * fx); y0 = int((p.shape[0] - 1920) * fy); p = p[y0:y0 + 1920, x0:x0 + 1080]
            L = lum(p, .5, 99.5); L = L * L * (3 - 2 * L) * .6 + L * .4
            stops = {'warm': ['#0f0804', '#4a2e18', '#a5784a', '#f3dcb2', '#fff6e2'], 'green': ['#06140c', '#1d4a2e', '#4f8c63', '#b9e3c2', '#effff2'], 'bw': ['#060606', '#3a3a3a', '#8a8a8a', '#dedede', '#ffffff']}[s.get('tint', 'warm')]
            imwrite(out, np.clip(ramp(L, stops), 0, 255).astype(np.uint8))
    print('assets ready:', len(os.listdir(A)), 'files in', A)

if __name__ == '__main__':
    if CMD == 'prep': prep()
    elif CMD == 'frames':
        if not TK: die('no take yet: run  cortex.mjs take <video dir> --from-file <your video>')
        prep(); d = os.path.join(WK, 'check'); os.makedirs(d, exist_ok=True); ims = []
        for v in sys.argv[3].split(','):
            i = int(round(float(v) * FPS)) if '.' in v else int(v); im = frame(min(i, N - 1)); imwrite(os.path.join(d, f'f{i:04d}.png'), im)
            sm = cv2.resize(im, (270, 480), interpolation=cv2.INTER_AREA); cv2.putText(sm, f'{i / FPS:.2f}s', (8, 26), 0, .8, (0, 0, 255), 2); ims.append(sm); print('frame', i, flush=True)
        rows = [np.hstack(ims[r:r + 8] + [np.zeros_like(ims[0])] * (8 - len(ims[r:r + 8]))) for r in range(0, len(ims), 8)]
        imwrite(os.path.join(WK, 'frames.png'), np.vstack(rows)); print(os.path.join(WK, 'frames.png'))
    elif CMD == 'video':
        if not TK: die('no take yet')
        a, b = int(sys.argv[3]), int(sys.argv[4]); os.makedirs(os.path.join(WK, 'parts'), exist_ok=True); STREAM = Stream(a, min(b, NF) - a); o = os.path.join(WK, 'parts', f'vid_{a:05d}_{b:05d}.mp4')
        e = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int',
                              '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:v', 'libx264', '-crf', '15', '-preset', 'medium', '-pix_fmt', 'yuv420p', o], stdin=subprocess.PIPE)
        for i in range(a, b):
            e.stdin.write(frame(i).tobytes())
            if (i - a) % 30 == 0: print(f'frame {i}', flush=True)
        e.stdin.close(); e.wait(); STREAM.close(); print('done', o, flush=True)

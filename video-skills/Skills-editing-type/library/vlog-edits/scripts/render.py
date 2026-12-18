"""render <project> [--frames 12,40,...]: the compositor. Reads plan.json and draws every frame in Python (shots with
speed and push-in, warm film grade, picture-in-picture windows, white silhouette flash, tall gold place name behind the
subject, whips with motion blur, typed title, REC camcorder overlay), piped to ffmpeg -> work/picture.mp4.
--frames writes full-size stills of those timeline frames to work/stills/ instead (fast look)."""
import os, sys, subprocess as sp
from collections import defaultdict
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from PIL import Image, ImageDraw

GOLD = (8, 184, 246)  # BGR of #f6b808
WHITE = (255, 252, 250)


# ------------------------------------------------------------------ type
def glyphs(text, fname, axes, px, track=0.0):
    """White-on-black mask of a line of text + the x where every character ends (for typing on)."""
    f = font(fname, px, axes)
    wide = int(sum(f.getlength(ch) for ch in text) + abs(track) * px * len(text) + px * 2)
    img = Image.new('L', (max(wide, 10), int(px * 1.6)), 0); d = ImageDraw.Draw(img)
    x = px * 0.5; ends = []
    for ch in text:
        d.text((x, px * 0.15), ch, 255, font=f); x += f.getlength(ch) + track * px; ends.append(x)
    bb = img.getbbox() or (0, 0, 1, 1)
    m = np.array(img.crop(bb))
    return m, [max(0.0, e - bb[0]) for e in ends]


def paint(im, x, y, mask, col, opacity=1.0):
    """Alpha-paint a colour through a uint8 mask (or float alpha 0-1) at x, y, clipped to the frame."""
    h, w = mask.shape[:2]; H, W = im.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0:
        return
    m = mask[y0 - y:y1 - y, x0 - x:x1 - x]
    a = (m.astype(np.float32) / 255 if m.dtype == np.uint8 else m.astype(np.float32)) * opacity
    v = im[y0:y1, x0:x1].astype(np.float32)
    v += (np.array(col, np.float32)[None, None] - v) * a[..., None]
    im[y0:y1, x0:x1] = v.astype(np.uint8)


# ------------------------------------------------------------------ grade
def lut(warm, exposure, contrast):
    x = np.array([0, 24, 58, 115, 175, 223, 255], np.float32)
    # cool, lifted blacks (violet / navy), warm amber highlights: B, G, R curves
    curves = [[21, 39, 81, 138, 186, 219, 247], [9, 22, 55, 115, 176, 224, 248], [8, 14, 43, 109, 177, 229, 255]]
    idx = np.clip(np.arange(256, dtype=np.float32) * exposure, 0, 255)
    idx = np.clip(128 + (idx - 128) * contrast, 0, 255)
    chans = [np.interp(idx, x, (1 - warm) * x + warm * np.array(c, np.float32)) for c in curves]
    return np.clip(np.stack(chans, -1), 0, 255).astype(np.uint8).reshape(256, 1, 3)


class Grader:
    def __init__(self, g, W, H):
        self.g = {'warm': 1.0, 'sat': 1.28, 'exposure': 1.0, 'contrast': 1.0, 'vignette': 0.075}
        self.g.update(g or {})
        yy, xx = np.ogrid[-1:1:complex(0, H), -1:1:complex(0, W)]
        v = 1 - self.g['vignette'] * (xx ** 2 + yy ** 2) ** 1.35
        self.vig = cv2.cvtColor(np.clip(v * 255, 0, 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)
        self.luts = {}

    def __call__(self, f, shot):
        g = dict(self.g); g.update(shot.get('grade', {}))
        key = (round(g['warm'], 3), round(g['exposure'], 3), round(g['contrast'], 3))
        if key not in self.luts:
            self.luts[key] = lut(*key)
        gray = cv2.cvtColor(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR)
        f = cv2.addWeighted(f, g['sat'], gray, 1 - g['sat'], 0)
        return cv2.LUT(f, self.luts[key])


# ------------------------------------------------------------------ the plan
class Edit:
    def __init__(self, P):
        self.P = P; self.plan = p = load_plan(P); self.fps = p['fps']
        self.W, self.H = p['size']; self.spans, self.N = shot_spans(p); self.shots = p['shots']
        self.proxy = os.path.join(P, 'work', 'proxy.mp4')
        if not os.path.exists(self.proxy):
            raise SystemExit('no working proxy: run  get <video> <project>  first')
        self.SW, self.SH = 1920, 1080
        self.grade = Grader(p.get('grade'), self.SW, self.SH)
        self.F = lambda t: int(round(t * self.fps))
        self.cache = {}; self.missing_alpha = 0
        self.windows = [dict(w, _a=self.F(w['at']), _b=self.F(w['end']), _j=w.get('shot', cut_index(self.spans, w['end'], self.fps)), _n=n)
                        for n, w in enumerate(p.get('windows', []))]
        self.flashes = []
        for fl in p.get('flashes', []):
            j = cut_index(self.spans, fl['at'], self.fps); c = self.spans[j][0]; n = int(fl.get('frames', 4))
            self.flashes.append(dict(fl, _j=j, _a=c - 2, _b=c - 2 + n, _c=c))
        self.whips = [dict(w, _c=self.spans[cut_index(self.spans, w['at'], self.fps)][0]) for w in p.get('whips', [])]
        self.places = [dict(pl, _a=self.F(pl['at']), _b=self.F(pl['end'])) for pl in p.get('places', [])]
        self.titles = [dict(t, _a=self.F(t['at']), _b=self.F(t['end'])) for t in p.get('titles', [])]
        self.prep_type()
        vig = cv2.resize(self.grade.vig, (self.W, self.H)); self.vig = vig

    # which (shot, timeline frame) each output frame needs
    def needs(self, i):
        out = [(shot_at(self.spans, i), i)]
        for w in self.windows:
            if w['_a'] <= i < w['_b']:
                out.append((w['_j'], i))
        for fl in self.flashes:
            if fl['_a'] <= i < fl['_b']:
                out.append((fl['_j'], max(i, fl['_c'])))
        return out

    def prepare(self, frames):
        self.want = defaultdict(set); self.last = {}
        for i in frames:
            for k, ti in self.needs(i):
                self.want[k].add(max(0, src_frame(self.shots[k], self.spans[k][0], ti, self.fps))); self.last[k] = i

    def frame(self, k, ti):
        f = max(0, src_frame(self.shots[k], self.spans[k][0], ti, self.fps))
        if k not in self.cache:
            lo, hi = min(self.want[k]), max(self.want[k])
            raw = read_frames(self.proxy, lo / self.fps, hi - lo + 1, self.SW, self.SH)
            self.cache[k] = (lo, raw, {})
        lo, raw, done = self.cache[k]
        idx = min(len(raw) - 1, max(0, f - lo))
        if idx not in done:
            done[idx] = self.grade(raw[idx], self.shots[k])
        return done[idx], f

    def release(self, i):
        for k in [k for k in self.cache if self.last.get(k, -1) < i]:
            del self.cache[k]

    def M(self, k, ti, scale=1.0):
        s = self.shots[k]; a, b = self.spans[k]
        prog = min(1.0, max(0.0, (ti - a) / max(1, b - a)))
        s0 = max(self.W / self.SW, self.H / self.SH)
        z = s0 * s.get('zoom', 1.0) * (1 + s.get('push', 0.03) * prog)
        hw, hh = self.W / (2 * z), self.H / (2 * z)
        cx = min(max(s.get('x', 0.5) * self.SW, hw), self.SW - hw); cy = min(max(s.get('y', 0.5) * self.SH, hh), self.SH - hh)
        zz = z * scale
        return np.float32([[zz, 0, self.W / 2 - z * cx], [0, zz, self.H / 2 - z * cy]])

    def view(self, k, ti):
        img, f = self.frame(k, ti)
        return cv2.warpAffine(img, self.M(k, ti), (self.W, self.H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT), f

    def alpha(self, k, ti, f):
        d = os.path.join(self.P, 'work', 'alpha')
        for off in (0, -1, 1, -2, 2, -3, 3):
            m = imread(os.path.join(d, f'{f + off:06d}.png'), cv2.IMREAD_GRAYSCALE)
            if m is not None:
                return cv2.warpAffine(m, self.M(k, ti, self.SW / m.shape[1]), (self.W, self.H), flags=cv2.INTER_LINEAR)
        self.missing_alpha += 1
        return None

    # ------------------------------------------------------------------ type set-up
    def prep_type(self):
        W, H = self.W, self.H; u = min(W, H * 16 / 9)  # layout unit = width of a 16:9 frame that fits
        self.u = u
        for t in self.titles:
            lines = [x.strip() for x in str(t['text']).upper().split('|')][:2]
            if len(lines) == 1:
                lines = [''] + lines
            out = []
            for li, (line, hfrac, stretch) in enumerate(zip(lines, (0.028, 0.058), (1.28, 1.0))):
                if not line:
                    out.append(None); continue
                m, ends = glyphs(line, 'InterTight.ttf', [800], 200, -0.035)
                h = max(6, int(hfrac * u * 9 / 16 * (1 if W >= H else 0.9)))
                w = int(m.shape[1] * h / m.shape[0] * stretch)
                w = min(w, int(0.30 * u))
                sx = w / m.shape[1]
                out.append((cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA), [e * sx for e in ends]))
            t['_lines'] = out
        for pl in self.places:
            m, _ = glyphs(str(pl['text']).upper(), 'BodoniModa.ttf', [400, 96], 420, 0.01)
            h = int(pl.get('height', 0.54) * H if W >= H else pl.get('height', 0.30) * H)
            nat = m.shape[1] / m.shape[0] * h
            w = int(min(pl.get('width', 0.88) * W, nat * 0.42))
            pl['_m'] = cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA)
        r = self.plan.get('rec', {'on': True})
        self.rec = r if isinstance(r, dict) else {'on': bool(r)}
        if self.rec.get('on', True):
            self.rec_m, _ = glyphs('REC', 'InterTight.ttf', [800], 120, -0.02)
            self.rec_m = cv2.resize(self.rec_m, (int(0.088 * u), int(0.0225 * u)), interpolation=cv2.INTER_AREA)  # 170 x 43 on 1920
            sub = self.rec.get('sub')
            self.sub_m = None
            if sub:
                m, _ = glyphs(str(sub).upper(), 'InterTight.ttf', [500], 80, 0.02)
                h = int(0.0115 * u); self.sub_m = cv2.resize(m, (int(m.shape[1] * h / m.shape[0]), h), interpolation=cv2.INTER_AREA)
            self.digits = {}
            for ch in '0123456789:':
                m, _ = glyphs(ch, 'SpaceMono-Bold.ttf', None, 80)
                self.digits[ch] = m
            dh = int(0.0125 * u)
            self.digits = {c: cv2.resize(m, (max(1, int(m.shape[1] * dh / 80)), max(1, int(m.shape[0] * dh / 80))), interpolation=cv2.INTER_AREA) for c, m in self.digits.items()}

    # ------------------------------------------------------------------ layers
    def draw_windows(self, f, i):
        W, H = self.W, self.H
        for w in self.windows:
            if not w['_a'] <= i < w['_b']:
                continue
            g, _ = self.view(w['_j'], i)
            q = (i - w['_a']) / max(1, w['_b'] - w['_a'])
            if w.get('kind', 'slide') == 'tiles':
                rng = np.random.default_rng(7 + w['_n'])
                order = rng.permutation(9); n = w['_b'] - w['_a']
                shown = int(np.floor((i - w['_a'] + 1) / n * 9.999))
                for p in order[:shown]:
                    x, y = p % 3 * W // 3, p // 3 * H // 3
                    f[y:y + H // 3 + 1, x:x + W // 3 + 1] = g[y:y + H // 3 + 1, x:x + W // 3 + 1]
                if q < 0.75:  # one loose piece that jumps every two frames
                    r2 = np.random.default_rng(100 + w['_n'] * 50 + (i - w['_a']) // 2)
                    s = r2.uniform(0.17, 0.34); ww, hh = int(W * s), int(H * s)
                    x, y = int(r2.uniform(0, W - ww)), int(r2.uniform(0, H - hh))
                    f[y:y + hh, x:x + ww] = g[y:y + hh, x:x + ww]
            else:
                s = w.get('size', 0.3); ww = int(W * s); hh = int(ww * H / W)
                corner = w.get('corner', 'br'); m = int(0.045 * min(W, H))
                tx = m if 'l' in corner else W - ww - m
                ty = m if 't' in corner else H - hh - m
                if corner in ('l', 'r'):
                    ty = (H - hh) // 2
                k = i - w['_a']; e = 1 - (1 - min(1.0, (k + 1) / 6)) ** 3  # ease-out over 6 frames
                fromx = -ww if 'l' in corner else W
                x = int(fromx + (tx - fromx) * e); y = ty
                tile = cv2.resize(g, (ww, hh), interpolation=cv2.INTER_AREA)
                if e < 0.97:
                    tile = cv2.blur(tile, (max(1, int(40 * (1 - e))), 1))
                x0, x1 = max(0, x), min(W, x + ww)
                if x1 > x0:
                    f[ty:ty + hh, x0:x1] = tile[:, x0 - x:x1 - x]

    def draw_flash(self, f, i):
        for fl in self.flashes:
            if not fl['_a'] <= i < fl['_b']:
                continue
            j, ti = fl['_j'], max(i, fl['_c'])
            _, sf = self.frame(j, ti)
            m = self.alpha(j, ti, sf)
            if m is None or m.max() < 30:  # nobody in the shot: no white figure
                continue
            if fl.get('stutter') and (i - fl['_a']) % 2 == 1:
                continue
            sm = cv2.resize(m, (self.W // 6, self.H // 6), interpolation=cv2.INTER_AREA)
            light = cv2.addWeighted(cv2.GaussianBlur(sm, (0, 0), 4), .85, cv2.GaussianBlur(sm, (0, 0), 12), .7, 0)
            cv2.multiply(f, np.full_like(f, 222), f, scale=1 / 255)
            cv2.add(f, cv2.cvtColor(cv2.resize(light, (self.W, self.H)), cv2.COLOR_GRAY2BGR), f)
            core = cv2.GaussianBlur(m, (0, 0), 1.5)
            paint(f, 0, 0, core, WHITE)

    def draw_places(self, f, i, base_k):
        for pl in self.places:
            if not pl['_a'] <= i < pl['_b'] or (i - pl['_a']) in (1, 3, 5):  # it blinks on
                continue
            m = pl['_m']; h, w = m.shape
            x = (self.W - w) // 2; y = int(pl.get('y', 0.5) * self.H) - h // 2
            a = m.astype(np.float32) / 255
            if pl.get('behind', True):
                ti = i; _, sf = self.frame(base_k, ti)
                al = self.alpha(base_k, ti, sf)
                if al is not None:
                    sub = np.zeros((h, w), np.float32)
                    y0, y1, x0, x1 = max(0, y), min(self.H, y + h), max(0, x), min(self.W, x + w)
                    sub[y0 - y:y1 - y, x0 - x:x1 - x] = al[y0:y1, x0:x1].astype(np.float32) / 255
                    a *= 1 - sub
            n = int(pl.get('exit_frames', 9)); left = pl['_b'] - i
            if left <= n:
                k = (n - left + 1) / n
                if pl.get('exit', 'wipe') == 'wipe':  # soft wipe left to right, like a car passing
                    xx = np.arange(w, dtype=np.float32)[None, :]
                    a *= np.clip((xx - k * 1.15 * w + 0.1 * w) / (0.1 * w), 0, 1)
                elif pl.get('exit') == 'fade':
                    a *= 1 - k
            paint(f, x, y, a, GOLD)

    def whip(self, f, i):
        for w in self.whips:
            n = int(w.get('frames', 8)); j = i - w['_c']
            if not -3 <= j < n - 3:
                continue
            s = float(np.exp(-0.5 * abs(j + 0.5)))
            d = w.get('dir', 'right')
            if d == 'in':
                z = 1 + 0.18 * s; acc = np.zeros(f.shape, np.float32)
                for t in np.linspace(1, 1 + 0.10 * s, 6):
                    acc += cv2.warpAffine(f, cv2.getRotationMatrix2D((self.W / 2, self.H / 2), 0, z * t), (self.W, self.H), borderMode=cv2.BORDER_REFLECT)
                f[:] = (acc / 6).astype(np.uint8); continue
            sign = -1 if j < 0 else 1
            off = 0.075 * self.W * s * sign
            mat = np.float32([[1.06, 0, -0.03 * self.W], [0, 1.06, -0.03 * self.H]])
            L = int(0.04 * self.W * s) + 1
            # a whip to the right moves the picture left: out-going slides away, in-coming arrives from the right
            if d in ('right', 'left'):
                mat[0, 2] += off * (1 if d == 'right' else -1)
                g = cv2.warpAffine(f, mat, (self.W, self.H), borderMode=cv2.BORDER_REFLECT); g = cv2.blur(g, (L, 1))
            else:
                mat[1, 2] += off * (-1 if d == 'up' else 1)
                g = cv2.warpAffine(f, mat, (self.W, self.H), borderMode=cv2.BORDER_REFLECT); g = cv2.blur(g, (1, L))
            f[:] = g

    def draw_title(self, f, i):
        u = self.u
        for t in self.titles:
            if not t['_a'] <= i < t['_b']:
                continue
            k = i - t['_a'] + 1; per = t.get('frames_per_letter', 1)
            n = k / per
            x0 = int(t.get('x', 0.088) * self.W); y = int(t.get('y', 0.225) * self.H)
            typed = 0
            for li, L in enumerate(t['_lines']):
                if L is None:
                    continue
                m, ends = L
                cnt = len(ends); show = int(min(cnt, max(0, n - typed)))
                typed += cnt
                if show > 0:
                    cut = int(ends[show - 1]) if show < cnt else m.shape[1]
                    paint(f, x0 + (0 if li else int(0.012 * u)), y, m[:, :cut], WHITE)
                    if show < cnt and (k // 3) % 2 == 0:  # cursor while typing
                        paint(f, x0 + (0 if li else int(0.012 * u)) + cut + 3, y, np.full((m.shape[0], max(2, m.shape[0] // 2)), 255, np.uint8), WHITE)
                y += m.shape[0] + int(0.006 * u)

    def draw_rec(self, f, i):
        if not self.rec.get('on', True):
            return
        W, H, u = self.W, self.H, self.u
        fade = min(1.0, (self.N - i) / 12)
        if i % 2 == 0 or i >= 11:  # the finder flickers on
            for x in (W // 3, 2 * W // 3):
                f[:, x:x + 2] = cv2.addWeighted(f[:, x:x + 2], 1 - .11 * fade, f[:, x:x + 2], 0, 26 * fade)
            for y in (H // 3, 2 * H // 3):
                f[y:y + 2] = cv2.addWeighted(f[y:y + 2], 1 - .11 * fade, f[y:y + 2], 0, 26 * fade)
            s = max(14, int(0.0146 * u)); t = max(3, s // 5)
            plus = np.zeros((s, s), np.uint8); plus[:, (s - t) // 2:(s + t) // 2] = 255; plus[(s - t) // 2:(s + t) // 2, :] = 255
            for xf in (0.07, 0.93):
                paint(f, int(xf * W) - s // 2, H // 2 - s // 2, plus, WHITE, 0.9 * fade)
            c = int(0.0146 * u); th = max(2, c // 9); m0 = int(0.03 * u)
            br = np.zeros((c, c), np.uint8); br[:th, :] = 255; br[:, :th] = 255
            for (x, y, sx, sy) in ((m0, m0, 1, 1), (W - m0 - c, m0, -1, 1), (m0, H - m0 - c, 1, -1), (W - m0 - c, H - m0 - c, -1, -1)):
                paint(f, x, y, br[::sy, ::sx], WHITE, 0.75 * fade)
        if i >= int(self.rec.get('start', 0.23) * self.fps):
            rx = int(self.rec.get('x', 0.338) * W); ry = int(self.rec.get('y', 0.61) * H)
            if W < H:
                rx = (W - self.rec_m.shape[1]) // 2 - int(0.05 * u)
            paint(f, rx, ry, self.rec_m, WHITE, fade)
            d = int(0.0125 * u); dot = np.zeros((d, d), np.uint8); cv2.circle(dot, (d // 2, d // 2), d // 2, 255, -1, cv2.LINE_AA)
            pulse = 0.55 + 0.45 * np.cos((i - 12) * 0.69)
            dx = rx + self.rec_m.shape[1] + int(0.009 * u); dy = ry + (self.rec_m.shape[0] - d) // 2
            paint(f, dx, dy, dot, (40, 30, 225), fade * pulse)
            if self.rec.get('timecode', True):
                secs = i / self.fps + self.rec.get('tc_start', 0.0)
                txt = f'{int(secs // 3600):02d}:{int(secs // 60) % 60:02d}:{int(secs) % 60:02d}:{int(round((secs % 1) * self.fps)) % self.fps:02d}'
                x = dx + d + int(0.009 * u); yy = ry + (self.rec_m.shape[0] - self.digits['0'].shape[0]) // 2
                for ch in txt:
                    m = self.digits[ch]; paint(f, x, yy, m, WHITE, 0.92 * fade); x += m.shape[1] + 1
            if self.sub_m is not None and i >= int(self.rec.get('sub_start', 3.8) * self.fps):
                paint(f, rx + int(0.006 * u), ry - self.sub_m.shape[0] - int(0.009 * u), self.sub_m, WHITE, 0.95 * fade)

    def compose(self, i):
        k = shot_at(self.spans, i)
        f, _ = self.view(k, i)
        f = f.copy()
        self.draw_windows(f, i)
        self.draw_flash(f, i)
        self.draw_places(f, i, k)
        self.whip(f, i)
        cv2.multiply(f, self.vig, f, scale=1 / 255)
        self.draw_title(f, i)
        self.draw_rec(f, i)
        return f


def main():
    a = sys.argv[1:]
    if not a:
        raise SystemExit('usage: render <project> [--frames 10,40,...]')
    P = project(a[0]); e = Edit(P)
    if '--frames' in a:
        fr = sorted({int(x) for x in a[a.index('--frames') + 1].split(',') if x.strip()})
        fr = [x for x in fr if 0 <= x < e.N]
        e.prepare(fr); d = os.path.join(P, 'work', 'stills'); os.makedirs(d, exist_ok=True); thumbs = []
        for i in fr:
            img = e.compose(i); imwrite(os.path.join(d, f'f{i:05d}.jpg'), img, 92)
            th = cv2.resize(img, (480, int(480 * e.H / e.W))); label(th, f'{i}  {i / e.fps:.2f}s', (6, 22), .6); thumbs.append(th)
        imwrite(os.path.join(d, 'stills.jpg'), grid(thumbs, 4), 88)
        print('  stills in', d, '(stills.jpg = all on one sheet)'); return
    e.prepare(range(e.N))
    out = os.path.join(P, 'work', 'picture.mp4')
    enc = sp.Popen([exe('ffmpeg'), '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{e.W}x{e.H}', '-r', str(e.fps), '-i', '-',
                    '-vf', 'scale=out_color_matrix=bt709:flags=accurate_rnd,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709',
                    '-color_trc', 'bt709', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-threads', '4', '-movflags', '+faststart', out], stdin=sp.PIPE)
    print(f'  rendering {e.N} frames ({e.N / e.fps:.2f} s, {e.W}x{e.H})', flush=True)
    for i in range(e.N):
        enc.stdin.write(e.compose(i).tobytes()); e.release(i)
        if i % 90 == 89:
            print(f'    {i + 1}/{e.N}', flush=True)
    enc.stdin.close()
    if enc.wait() != 0:
        raise SystemExit('ffmpeg could not encode the picture')
    if e.missing_alpha:
        print(f'  note: {e.missing_alpha} frames had no matte (run  matte <project>  after changing flashes or place names)')
    print('  wrote', out)


if __name__ == '__main__':
    main()

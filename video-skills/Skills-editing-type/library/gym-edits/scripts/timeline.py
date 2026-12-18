"""Reads plan.json into frames: where every shot starts, which source frame it shows on every edit frame, where every device sits,
and which source frames the B&W plates come from. matte.py, render.py, mix.py and check.py all use this."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

DEVICES = ('focus', 'title', 'flicker', 'vertical', 'diagonal', 'panels', 'steps', 'rise', 'border', 'whip', 'outro')
MONO = ('title', 'flicker', 'vertical', 'diagonal', 'panels', 'outro')  # devices that put B&W footage on screen


class Timeline:
    def __init__(self, P, vertical=False):
        self.P = P
        need(os.path.join(P, 'plan.json'), 'write it (or run  plan  for a draft)')
        self.plan = plan = rj(os.path.join(P, 'plan.json'))
        self.beats = beat_grid(P)
        pj = project(P)
        self.proxy = os.path.join(P, pj.get('proxy', 'work/proxy.mp4'))
        self.PW, self.PH = pj.get('size', [1920, 1080])
        self.nsrc = pj.get('frames', 10 ** 9)
        size = plan.get('size', [1920, 1080])
        if vertical or plan.get('format') == '9:16':
            size = [1080, 1920]
        self.W, self.H = int(size[0]), int(size[1])
        self.END = int(round(float(plan['length']) * FPS))
        if self.END > 30 * FPS:
            sys.exit('plan length is over 30 s: a gym edit is 20-30 s')
        self.LEAD = int(plan.get('lead', 3))
        F = lambda v: to_frame(v, self.beats)
        rows = []
        for k, s in enumerate(plan['shots']):
            st = F(s['at'])
            rows.append(dict(i=k, start=st, src0=float(s['src']) * FPS, speed=float(s.get('speed', 1.0)), zoom=float(s.get('zoom', 1.0)),
                             zoom_to=float(s.get('zoom_to', s.get('zoom', 1.0))), center=s.get('center', [0.5, 0.5]), edge=s.get('edge'),
                             flash=int(s.get('flash', 0)), bridge=int(s.get('bridge', 0)), label=s.get('label', f'shot {k + 1}'),
                             mirror=bool(s.get('mirror', False)), grade=s.get('grade', {})))
        rows.sort(key=lambda r: r['start'])
        for k, r in enumerate(rows):
            r['end'] = rows[k + 1]['start'] if k + 1 < len(rows) else self.END
            r['len'] = r['end'] - r['start']
            if r['len'] <= 0:
                sys.exit(f'shot {k + 1} ({r["label"]}) has no frames: two shots start on the same frame')
        if rows[0]['start'] > self.LEAD:
            sys.exit(f'the first shot starts at frame {rows[0]["start"]}, after the black lead ({self.LEAD} frames)')
        self.shots = rows
        self.starts = np.array([r['start'] for r in rows])
        devs = []
        for d in plan.get('devices', []):
            if d['type'] not in DEVICES:
                sys.exit(f'unknown device "{d["type"]}" (use one of {", ".join(DEVICES)})')
            devs.append(dict(d, s=F(d['at']), n=int(d.get('frames', 10))))
        devs.sort(key=lambda d: d['s'])
        self.devices = devs
        pool = []
        for r in rows:
            for q in (0.2, 0.5, 0.8):
                pool.append(self.src(r['i'], int(r['len'] * q)))
        for a, b in plan.get('pool', []):
            for t in np.arange(float(a), float(b), 0.4):
                pool.append(int(round(t * FPS)))
        seen = set(); self.pool = [p for p in pool if not (p in seen or seen.add(p))]

    def shot_at(self, t):
        return max(0, int(np.searchsorted(self.starts, t, side='right')) - 1)

    def src(self, i, j):
        """source (proxy) frame shown by shot i, j frames after its start (j may run past its end: under the next flash)"""
        r = self.byi(i)
        n = int(round(r['src0'] + j * r['speed']))
        return int(min(max(0, n), self.nsrc - 1))

    def byi(self, i):
        return next(r for r in self.shots if r['i'] == i)

    def needed(self):
        """source frames that need colour + cut-out, and source frames for the B&W plates"""
        col = set()
        for k, r in enumerate(self.shots):
            nxt = self.shots[k + 1] if k + 1 < len(self.shots) else None
            tail = (nxt['flash'] + nxt['bridge'] + 3) if nxt else 0
            for j in range(-6, r['len'] + tail + 8):
                col.add(self.src(r['i'], j))
        return sorted(col), sorted(set(self.pool))

    def crop(self, r, j):
        """the crop of the proxy frame for shot r at local frame j: (x0, y0, w, h) in proxy pixels"""
        u = j / max(1, r['len'] - 1)
        z = r['zoom'] + (r['zoom_to'] - r['zoom']) * min(1.0, max(0.0, u))
        ar = self.W / self.H
        bh = self.PH; bw = bh * ar
        if bw > self.PW:
            bw = self.PW; bh = bw / ar
        w, h = bw / z, bh / z
        cx, cy = float(r['center'][0]) * self.PW, float(r['center'][1]) * self.PH
        x0 = min(max(0.0, cx - w / 2), self.PW - w); y0 = min(max(0.0, cy - h / 2), self.PH - h)
        return x0, y0, w, h


def cache_paths(P, n):
    d = os.path.join(P, 'work', 'cache')
    return os.path.join(d, f'c{n:06d}.jpg'), os.path.join(d, f'a{n:06d}.png'), os.path.join(d, f'g{n:06d}.jpg')

"""Playing tiles: turn clips into small sprite sheets (30 frames, 12 fps) so tiles always play in sync and render fast.
python -X utf8 sprites.py <video dir>      reads work/sprites.json: {"name": {"src": path, "t": 3.0, "x": 0.5, "wide": false}}
Writes comp/assets/spr/<name>.jpg and comp/assets/sprites.json. 'x' = where to centre the 9:16 crop of a wide clip (0-1)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ff, probe, rj, wj
d = os.path.abspath(sys.argv[1]); spec = rj(os.path.join(d, 'work', 'sprites.json')); out = {}
os.makedirs(os.path.join(d, 'comp', 'assets', 'spr'), exist_ok=True)
for n, s in spec.items():
    src = os.path.expanduser(s['src']); src = src if os.path.isabs(src) else os.path.join(d, src)
    p = probe(src); w, h = (480, 270) if s.get('wide') else (270, 480)
    r = w / h; sw, sh = p['w'], p['h']
    cw, ch = (int(sh * r), sh) if sw / sh > r else (sw, int(sw / r))
    cx = int(max(0, min(sw - cw, s.get('x', 0.5) * sw - cw / 2))); cy = int(max(0, min(sh - ch, s.get('y', 0.5) * sh - ch / 2)))
    fps = s.get('fps', 12); avail = p['dur'] - s.get('t', 0); nf = min(30, max(1, int(avail * fps) - 1))
    ff(['-ss', str(s.get('t', 0)), '-i', src, '-vf', f'crop={cw}:{ch}:{cx}:{cy},fps={fps},scale={w}:{h}:flags=lanczos,tile=6x5', '-frames:v', '1', '-q:v', '3',
        os.path.join(d, 'comp', 'assets', 'spr', n + '.jpg')])
    out[n] = {'url': f'assets/spr/{n}.jpg', 'cols': 6, 'rows': 5, 'n': nf, 'fps': fps, 'w': w, 'h': h}
    print(n, nf, 'frames')
wj(os.path.join(d, 'comp', 'assets', 'sprites.json'), out)

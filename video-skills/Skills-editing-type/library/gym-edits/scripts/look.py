"""look.py <project> <t1,t2,...> | --shots 4,9,12 | --render <t1,t2,...>
Big frames on one sheet (work/sheets/look.jpg): source times in work/proxy.mp4, 8 frames across each listed shot of the contact
sheets, or (--render) times in out/final.mp4 (or work/picture.mp4). Use it to choose in-points and to spot burned-in text."""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

a = argparse.ArgumentParser(); a.add_argument('project'); a.add_argument('times', nargs='?')
a.add_argument('--shots'); a.add_argument('--render')
A = a.parse_args()
P = A.project
proxy = os.path.join(P, 'work', 'proxy.mp4')
cells = []
def grab(path, t, w=480):
    for f in read_frames(path, int(round(t * FPS)), 1, (w, w * 9 // 16)):
        return f.copy()
    return np.zeros((w * 9 // 16, w, 3), np.uint8)
if A.shots:
    need(os.path.join(P, 'work', 'shots.json'), 'run  get  first')
    shots = {s['id']: s for s in rj(os.path.join(P, 'work', 'shots.json'))['shots']}
    for sid in [int(x) for x in A.shots.split(',') if x.strip()]:
        s = shots[sid]
        for t in np.linspace(s['start'] + 0.05, s['end'] - 0.1, 8):
            cells.append(label(grab(proxy, t, 400), f'#{sid} {t:.2f}', 0.45))
    cols = 8
elif A.render:
    src = os.path.join(P, 'out', 'final.mp4')
    src = src if os.path.exists(src) else os.path.join(P, 'work', 'picture.mp4')
    for t in [float(x) for x in A.render.split(',') if x.strip()]:
        cells.append(label(grab(src, t, 640), f'{t:.2f}s f{int(round(t * FPS))}', 0.55))
    cols = 3
elif A.times:
    for t in [float(x) for x in A.times.split(',') if x.strip()]:
        cells.append(label(grab(proxy, t, 640), f'{t:.2f}', 0.55))
    cols = 3
else:
    sys.exit('look needs times (612.4,630.1), --shots 4,9 or --render 1.5,3.2')
out = os.path.join(P, 'work', 'sheets', 'look.jpg')
imwrite(out, grid(cells, cols), 90)
print(out)

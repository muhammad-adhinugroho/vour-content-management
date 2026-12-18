"""Prove the camera colour is untouched: compares the whole face, skin patches and the wall on the raw cut and on the render, same frame.
python -X utf8 colour.py <video dir> <video> [seconds ...] [--max 3]     prints the differences; whole face above 3 levels is a fault
(small patches can differ more where the picture is sharpened or something is behind them)"""
import os, sys, subprocess
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import FFMPEG, rj, probe, faces, face_detector
a_ = sys.argv[1:]; MAX = float(a_.pop(a_.index('--max') + 1)) if '--max' in a_ else None; a_ = [x for x in a_ if x != '--max']; d = os.path.abspath(a_[0]); vid = a_[1]; w = os.path.join(d, 'work'); f = rj(os.path.join(w, 'frame.json')); clip = os.path.join(w, 'clip.mp4'); p = probe(clip)
def grab(path, n, W, H):
    r = subprocess.run([FFMPEG, '-v', 'error', '-ss', f'{max(0, n / 30 - .004):.4f}', '-i', path, '-frames:v', '1', '-vf', f'scale={W}:{H}:in_color_matrix=bt709:in_range=tv:out_range=pc:flags=bicubic+accurate_rnd+full_chroma_int,format=rgb24', '-f', 'rawvideo', '-'], capture_output=True).stdout
    return np.frombuffer(r, np.uint8).reshape(H, W, 3).astype(float)
import cv2
det = face_detector(p['w'], p['h']); worst = 0
for t in [float(x) for x in a_[2:]] or [1, 5, 12]:
    n = int(round(t * 30)); a, b = grab(clip, n, p['w'], p['h']), grab(vid, n, 1080, 1920)
    q = faces(det, cv2.cvtColor(a.astype(np.uint8), cv2.COLOR_RGB2BGR)); x, y, fw, fh = q[0][:4]
    pts = {'forehead': (x + fw * .5, y + fh * .12, 9, 9), 'cheek': (x + fw * .25, y + fh * .62, 9, 9), 'nose': (x + fw * .5, y + fh * .55, 9, 9), 'wall': (x + fw * 1.5, y + fh * .6, 9, 9),
           'whole face': (x + fw * .5, y + fh * .5, fw * .42, fh * .42)}
    for k, (px, py, rx, ry) in pts.items():
        cx, cy, RX, RY = (px - f['x0']) * f['scale'], py * f['scale'] + f['oy'], rx * f['scale'], ry * f['scale']
        if px - rx < 0 or px + rx > p['w'] or py - ry < 0 or cx - RX < 0 or cx + RX > 1080 or cy - RY < 0 or cy + RY > 1920: continue
        A = a[int(py - ry):int(py + ry), int(px - rx):int(px + rx)].mean((0, 1)); B = b[int(cy - RY):int(cy + RY), int(cx - RX):int(cx + RX)].mean((0, 1)); D = B - A
        if k == 'whole face': worst = max(worst, np.abs(D).max())
        print(f'{t:5.1f}s {k:10s} raw {A.round().astype(int)}  edit {B.round().astype(int)}  diff {D.round(1)}')
print('worst face difference', round(worst, 1), 'of 255')
if MAX is not None and worst > MAX: sys.exit(1)

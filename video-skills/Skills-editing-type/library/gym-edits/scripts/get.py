"""get.py <video file | YouTube URL> <project> [--from s] [--to s]
Makes work/proxy.mp4 (1920x1080, 30 fps, no sound, a keyframe every 15 frames), finds the shots (work/shots.json) and draws
contact sheets (work/sheets/shots_01.jpg ...): one cell per shot, three frames from it, its number and its source times."""
import argparse, os, subprocess, sys, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

a = argparse.ArgumentParser()
a.add_argument('src'); a.add_argument('project')
a.add_argument('--from', dest='t0', type=float); a.add_argument('--to', dest='t1', type=float)
a.add_argument('--size', default='1920x1080')
A = a.parse_args()
P = A.project
W, H = map(int, A.size.split('x'))
os.makedirs(os.path.join(P, 'work', 'sheets'), exist_ok=True)
os.makedirs(os.path.join(P, 'source'), exist_ok=True)

src = A.src
if src.lower().startswith(('http://', 'https://')):
    from fetch import fetch
    src, _ = fetch(src, os.path.join(P, 'source'), 'video', 'video')
    print('saved', src, flush=True)
info = probe(src)
if not info.get('w'):
    sys.exit(f'no video stream in {src}')
proxy = os.path.join(P, 'work', 'proxy.mp4')
t0 = A.t0 or 0.0
t1 = A.t1 if A.t1 else info['duration']
print(f'source {os.path.basename(src)}: {info["w"]}x{info["h"]} {info["fps"]:.2f} fps {info["duration"]:.1f} s; making the 1080p30 working copy of {t0:.1f}-{t1:.1f} s', flush=True)

# one decode: the working copy AND small frames for the shot finder (piped out)
TW, TH = 320, 180
vf = (f'fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:flags=bicubic,crop={W}:{H},setsar=1,format=yuv420p,split=2[a][b];'
      f'[b]scale={TW}:{TH}:flags=area[c]')
cmd = [FF, '-v', 'error', '-y', '-ss', f'{t0:.3f}', '-to', f'{t1:.3f}', '-i', src, '-filter_complex', '[0:v]' + vf,
       '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-g', '15', '-bf', '0', '-movflags', '+faststart', proxy,
       '-map', '[c]', '-f', 'rawvideo', '-pix_fmt', 'bgr24', 'pipe:1']
p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
n = TW * TH * 3
prev = None; diffs = []; hists = []
shots = []; cur = []; start = 0; k = 0
def close(end):
    if end <= start:
        return
    fr = cur
    sel = [fr[int(len(fr) * q)] for q in (0.15, 0.5, 0.85)]
    lum = np.mean([cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).mean() for f in sel])
    hsv = cv2.cvtColor(sel[1], cv2.COLOR_BGR2HSV)
    shots.append({'id': len(shots) + 1, 'start': round(start / FPS, 3), 'end': round(end / FPS, 3), 'frames': end - start,
                  'luma': round(float(lum), 1), 'sat': round(float(hsv[..., 1].mean() / 255), 3), '_thumbs': sel})
last_cut = 0
try:
    while True:
        b = p.stdout.read(n)
        if len(b) < n:
            break
        f = np.frombuffer(b, np.uint8).reshape(TH, TW, 3)
        g = cv2.resize(cv2.cvtColor(f, cv2.COLOR_BGR2HSV), (64, 36), interpolation=cv2.INTER_AREA)
        hist = cv2.calcHist([g], [0, 1, 2], None, [12, 6, 6], [0, 180, 0, 256, 0, 256]); cv2.normalize(hist, hist)
        cut = False
        if prev is not None:
            hd = cv2.compareHist(prev[0], hist, cv2.HISTCMP_BHATTACHARYYA)
            pd = float(np.abs(g[..., 2].astype(np.int16) - prev[1]).mean())
            diffs.append((hd, pd))
            recent = np.median([d[0] for d in diffs[-30:]]) if len(diffs) > 5 else 0.05
            cut = (hd > max(0.32, 3.2 * recent) or (hd > 0.22 and pd > 38)) and k - last_cut >= 6
        if cut:
            close(k); cur = []; start = k; last_cut = k
        if (k - start) % 2 == 0:
            cur.append(f.copy() if len(cur) < 400 else f)
            if len(cur) > 400:  # long shot: keep the memory small
                cur = cur[::2]
        prev = (hist, g[..., 2].astype(np.int16))
        k += 1
        if k % 1800 == 0:
            print(f'  {k / FPS / 60:.0f} min done, {len(shots)} shots so far', flush=True)
finally:
    p.stdout.close()
p.wait()
if p.returncode:
    sys.exit('ffmpeg could not make the working copy')
if cur:
    close(k)

# contact sheets: 3 columns x 8 rows, every cell = 3 frames of one shot
cells = []
for s in shots:
    th = [cv2.resize(t, (213, 120), interpolation=cv2.INTER_AREA) for t in s.pop('_thumbs')]
    c = np.hstack(th)
    label(c, f'#{s["id"]}  {tc(s["start"])}-{tc(s["end"])}  {s["frames"] / FPS:.1f}s', 0.45)
    cells.append(c)
for f in glob.glob(os.path.join(P, 'work', 'sheets', 'shots_*.jpg')):
    os.remove(f)
per = 24
sheets = []
for i in range(0, len(cells), per):
    fn = os.path.join(P, 'work', 'sheets', f'shots_{i // per + 1:02d}.jpg')
    imwrite(fn, grid(cells[i:i + per], 3), 88); sheets.append(fn)
pj = project(P)
pj.update(source=os.path.abspath(src), proxy='work/proxy.mp4', size=[W, H], fps=FPS, source_from=t0, frames=k)
wj(os.path.join(P, 'project.json'), pj)
wj(os.path.join(P, 'work', 'shots.json'), {'note': 'times are seconds of work/proxy.mp4 (source time minus offset)', 'offset': t0, 'shots': shots})
print(f'{len(shots)} shots in {k / FPS:.1f} s. Look at every sheet (numbered cells, source times):')
for s in sheets:
    print('  ' + s)
print('Then  look <project> --shots 4,9,12  for 8 frames across any shot, or  look <project> 612.4,630.1  for single frames.')

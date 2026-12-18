"""The user, moving: cut-out frames of the talking take for a poster (kind `live`), or plain frames for a screen (--no-matte).

  live.py <video dir> <video> <out name> --at a-b[,c-d] [--rate 1.0] [--fps 15] [--crop x,y,w,h] [--height 1100]
          [--no-matte] [--color] [--gamma 1.0] [--drop x,y,w,h ...] [--black lo --white hi]
--at     seconds of <video> (several ranges are joined). --rate 1.035 when the voice was sped up by that (the frames follow the sound).
15 frames a second on purpose: cut-out collage moves on twos. One tone curve for the whole shot, so nothing flickers.
Writes comp/assets/live/<out>/0000.webp ... and prints n and fps for the plan: { k:'live', dir:'<out>', n, fps, t, w, h }"""
import argparse, os, subprocess, sys, shutil
from pathlib import Path
import numpy as np, cv2
a = argparse.ArgumentParser(); a.add_argument('dir'); a.add_argument('video'); a.add_argument('out'); a.add_argument('--at', required=True); a.add_argument('--rate', type=float, default=1.0)
a.add_argument('--fps', type=float, default=15); a.add_argument('--crop'); a.add_argument('--height', type=int, default=1100); a.add_argument('--no-matte', action='store_true'); a.add_argument('--color', action='store_true')
a.add_argument('--gamma', type=float, default=1.0); a.add_argument('--drop', action='append', default=[]); a.add_argument('--black', type=float, default=None); a.add_argument('--white', type=float, default=None); a.add_argument('--quality', type=int, default=88)
a = a.parse_args(); FF = os.environ.get('ECLIPSE_FFMPEG', 'ffmpeg')
out = Path(a.dir) / 'comp/assets/live' / a.out; shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True)
def probe():
    r = subprocess.run([FF, '-i', a.video], capture_output=True, text=True, encoding='utf-8', errors='replace').stderr; import re; m = re.search(r'Video:.*?(\d{3,5})x(\d{3,5})', r); return int(m[1]), int(m[2])
W, H = probe(); cx = ''
if a.crop: x, y, w, h = [float(v) for v in a.crop.split(',')]; w2, h2 = int(w*W)//2*2, int(h*H)//2*2; cx = f'crop={w2}:{h2}:{int(x*W)}:{int(y*H)},'; W, H = w2, h2
frames = []
for rg in a.at.split(','):
    s, e = [float(v) for v in rg.split('-')]
    p = subprocess.run([FF, '-v', 'error', '-ss', f'{s:.4f}', '-t', f'{e-s:.4f}', '-i', a.video, '-vf', f'{cx}setpts=PTS/{a.rate},fps={a.fps}', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], capture_output=True).stdout
    frames += [np.frombuffer(p[i:i+W*H*3], np.uint8).reshape(H, W, 3) for i in range(0, len(p) - W*H*3 + 1, W*H*3)]
if not a.no_matte:
    import onnxruntime as ort
    so = ort.SessionOptions(); so.log_severity_level = 3
    CUT = os.environ.get('ECLIPSE_CUT', 'birefnet'); sess = ort.InferenceSession(str(Path(os.environ.get('ECLIPSE_HOME', Path.home() / '.eclipse')) / 'models' / ('isnet.onnx' if CUT == 'isnet' else 'birefnet-lite.onnx')), so, providers=['CPUExecutionProvider']); nm = sess.get_inputs()[0].name
    def matte(im):
        x = cv2.cvtColor(cv2.resize(im, (1024, 1024), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB).astype(np.float32); x = x / max(x.max(), 1e-6) - 0.5 if CUT == 'isnet' else (x / 255 - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
        y = sess.run(None, {nm: x.transpose(2, 0, 1)[None].astype(np.float32)})[0].squeeze(); y = (y - y.min()) / max(y.max() - y.min(), 1e-6) if CUT == 'isnet' else 1 / (1 + np.exp(-y)); y = cv2.resize(y, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_CUBIC)
        return np.clip((y - 0.15) / 0.7, 0, 1).astype(np.float32)
lo = hi = None; prev = None
for i, im in enumerate(frames):
    al = None
    if not a.no_matte:
        al = matte(im); n, lab, st, _ = cv2.connectedComponentsWithStats((al > .4).astype(np.uint8))
        if n > 1: al = al * cv2.dilate((lab == 1 + int(st[1:, 4].argmax())).astype(np.uint8), np.ones((9, 9)))
        for d in a.drop:
            x, y, w, h = [float(v) for v in d.split(',')]; al[int(y*H):int((y+h)*H), int(x*W):int((x+w)*W)] = 0
        al = np.minimum(al, cv2.GaussianBlur(cv2.erode(al, np.ones((3, 3))), (0, 0), .9) * 1.15); al = np.clip(al, 0, 1)
        f = im.astype(np.float32); F = cv2.GaussianBlur(f * al[..., None], (0, 0), 6) / (cv2.GaussianBlur(al, (0, 0), 6)[..., None] + 1e-4); f = f * al[..., None] + F * (1 - al[..., None])
    else: f = im.astype(np.float32)
    if not a.color:
        g = cv2.cvtColor(np.clip(f, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY); g = cv2.createCLAHE(1.25, (6, 6)).apply(g).astype(np.float32) / 255
        if lo is None:
            ins = g[al > .9] if al is not None else g; lo, hi = np.percentile(ins, [1, 99]); lo = a.black if a.black is not None else lo; hi = a.white if a.white is not None else hi
        g = np.clip((g - lo) / max(hi - lo, 1e-3), 0, 1) ** a.gamma; g = g*g*(3-2*g)*.5 + g*.5; g = g * 252 + np.random.default_rng(i).normal(0, 4, g.shape); f = np.repeat(np.clip(g, 0, 255)[..., None], 3, 2)
    o = np.clip(f, 0, 255) if al is None else np.dstack([np.clip(f, 0, 255), al * 255]); o = o.astype(np.uint8)
    s = a.height / H; o = cv2.resize(o, (int(W * s), a.height), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    cv2.imencode('.webp', o, [cv2.IMWRITE_WEBP_QUALITY, a.quality])[1].tofile(str(out / f'{i:04d}.webp'))
    if i % 15 == 0: print(f'{a.out} {i+1}/{len(frames)}', flush=True)
print(f"{{ k: 'live', dir: '{a.out}', n: {len(frames)}, fps: {a.fps:g}, w: {int(W*a.height/H)}, h: {a.height} }}")

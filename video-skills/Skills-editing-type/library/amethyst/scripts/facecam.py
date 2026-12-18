"""The user in their real colour, talking, in sync with the voice: full-frame room shots and a colour cut-out for things behind the head.

  facecam.py <video dir> <the take>            reads work/face.json:
    {"vo": 0.1, "rate": 1.035, "keep": [[a, b], ...], "ranges": [[t0, t1, "base"|"cut"|"both"], ...], "head": 0.39, "top": 0.172}
  keep = the source seconds the voice was cut from, in order (`take --keep` writes it); rate = how much the voice was sped up;
  vo = when the voice starts in the video; ranges = video seconds where the face is on screen (`face` fills them in from the plan).
The take can be 16:9 or vertical, any size and frame rate, filmed on a camera, a phone or a webcam.
Writes comp/assets/face/base_<k>.mp4 (1500x1920, the room, wall extended above, bottom to black), cut_<k>.webm (alpha) and comp/assets/face/face.json.
Colour is never touched: RGB->YUV with the bt709 matrix and tags; the cut-out is lifted 2 levels because the renderer reads transparent video dark."""
import json, os, re, subprocess, sys
from pathlib import Path
import numpy as np, cv2
D = Path(sys.argv[1]); SRC = sys.argv[2]; FF = os.environ.get('AMETHYST_FFMPEG', 'ffmpeg'); FPS = 30; W, H, CW = 1500, 1920, 1080
J = json.loads((D / 'work/face.json').read_text(encoding='utf-8')); OUT = D / 'comp/assets/face'; OUT.mkdir(parents=True, exist_ok=True); TMP = D / 'work/facetmp'; TMP.mkdir(parents=True, exist_ok=True)
# what the take is: upright size, colour matrix, range, HDR
info = subprocess.run([FF, '-hide_banner', '-i', SRC], capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
vl = next((l for l in info.splitlines() if 'Video:' in l and 'attached pic' not in l), '')
if not vl: sys.exit('no video in ' + SRC)
one = subprocess.run([FF, '-v', 'error', '-i', SRC, '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '3', '-'], capture_output=True).stdout   # ffmpeg turns phone video upright
h0, w0 = cv2.imdecode(np.frombuffer(one, np.uint8), cv2.IMREAD_COLOR).shape[:2]
SH = 1080 if w0 >= h0 else 1920; SW = int(round(w0 * SH / h0 / 2)) * 2
cm = 'bt2020' if 'bt2020nc' in vl else 'bt601' if re.search(r'smpte170m|bt470bg', vl) else 'bt709'; rg = 'pc' if re.search(r'yuvj4|\(pc', vl) else 'tv'; HDR = re.search(r'arib-std-b67|smpte2084', vl)
INSRC = f'scale={SW}:{SH}:in_color_matrix={cm}:in_range={rg}:out_range=pc:flags=bicubic+accurate_rnd+full_chroma_int'
if HDR:
    if ' zscale ' in subprocess.run([FF, '-hide_banner', '-filters'], capture_output=True, text=True, encoding='utf-8', errors='replace').stdout:
        INSRC = f'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,scale={SW}:{SH}:in_color_matrix=bt709:in_range=tv:out_range=pc:flags=bicubic+accurate_rnd'
        print('HDR take: converted to normal colour (filming with HDR off is closer)')
    else: print('HDR take and this ffmpeg cannot convert it: the colour will look washed out. Film with HDR off, or use an ffmpeg with zscale.')
IN709 = 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=bicubic+accurate_rnd+full_chroma_int'
TO709 = 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int'; TAG = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
vo, rate, K = J['vo'], J.get('rate', 1.0), J['keep']
def src_time(t):
    x = max(0.0, t - vo) * rate; o = 0.0
    for a, b in K:
        if x < o + b - a: return a + x - o
        o += b - a
    return J.get('hold', K[-1][1] - 0.04)                  # after the last word: hold this source frame (pick one with the mouth closed)
def read(a, n):                                            # n frames from source second a
    p = subprocess.Popen([FF, '-v', 'error', '-ss', f'{max(0, a):.4f}', '-i', SRC, '-frames:v', str(n), '-vf', f'fps={FPS},{INSRC}', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE)
    for _ in range(n):
        b = p.stdout.read(SW * SH * 3)
        if len(b) < SW * SH * 3: break
        yield np.frombuffer(b, np.uint8).reshape(SH, SW, 3)
    p.stdout.close(); p.wait()
def frames(t0, t1):
    N = int(round((t1 - t0) * FPS)); idx = [int(round(src_time(t0 + i / FPS) * FPS)) for i in range(N)]; i = 0
    while i < N:                                           # one ffmpeg per contiguous run
        j = i
        while j + 1 < N and 0 <= idx[j + 1] - idx[j] <= 3: j += 1
        first, last = idx[i], idx[j]; it = iter(read(first / FPS - 0.002, last - first + 1)); cur, pos = None, first - 1
        for k in range(i, j + 1):
            while pos < idx[k]:
                nx = next(it, None)
                if nx is None: pos = idx[k]; break
                cur = nx; pos += 1
            yield cur
        i = j + 1
def geometry():
    k = 640 / max(SW, SH); dw, dh = int(SW * k), int(SH * k); model = Path(__file__).parent.parent / 'assets/face_detection_yunet_2023mar.onnx'; g = []
    try: det = cv2.FaceDetectorYN.create('onnx', np.fromfile(str(model), np.uint8), np.zeros(0, np.uint8), (dw, dh), 0.6, 0.3, 50)   # from memory: accents in Windows paths
    except cv2.error: det = cv2.FaceDetectorYN.create(str(model), '', (dw, dh), 0.6, 0.3, 50)
    for a, b in K:
        for q in (.25, .5, .75):
            for f in read(a + (b - a) * q, 1):
                _, r = det.detect(cv2.resize(f, (dw, dh), interpolation=cv2.INTER_AREA))
                if r is not None: v = max(r, key=lambda v: v[2] * v[3]); g.append([v[1] / k, v[3] / k, v[8] / k])
    if not g: sys.exit('no face found in the kept parts of the take (face.json keep)')
    y, h, nose = np.median(np.array(g), 0); top, chin = y - h * .34, y + h * 1.02
    s = max(J.get('head', .39) * H / (chin - top), CW / SW, W / SW if SW < SH else 0)          # never smaller than the frame
    if abs(s - J.get('head', .39) * H / (chin - top)) > .02: print(f'the head fills {s * (chin - top) / H:.2f} of the height (the take is framed tight)')
    x0 = nose - W / 2 / s; m = (W - CW) / 2 / s; x0 = min(max(x0, -m), SW - W / s + m)            # the visible 1080 px never run past the take
    return s, x0, int(round(J.get('top', .172) * H - top * s))
s, x0, oy = geometry(); bot = oy + int(SH * s); print(f'take {w0}x{h0} {cm} {rg}  scale {s:.2f} x0 {x0:.0f} picture y {oy}..{bot}')
M = np.array([[s, 0, -x0 * s], [0, s, oy]], np.float32)
row = np.median(np.array([f[2:8].mean(0) for a, b in K for f in read(a, 1)]), 0).astype(np.float32)[None]
wall = np.repeat(cv2.warpAffine(np.repeat(row, 4, 0), np.array([[s, 0, -x0 * s], [0, 1, 0]], np.float32), (W, 4), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)[1:2], max(oy, 1), 0)
grain = np.random.default_rng(3).normal(0, 1.6, (max(oy, 1), W, 1)).astype(np.float32); fh = 90; fa = np.clip(np.arange(fh) / fh, 0, 1)[:, None, None].astype(np.float32); fa = fa * fa * (3 - 2 * fa)
yy = np.arange(H, dtype=np.float32); dark = np.clip((yy - (min(bot, H) - 150)) / 150, 0, 1); dark = (dark * dark * (3 - 2 * dark))[:, None, None]; base = np.full((H, W, 3), 10, np.float32)
def place(f, room=True):
    c = cv2.warpAffine(f, M, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    c = np.clip(c + .45 * (c - cv2.GaussianBlur(c, (0, 0), 1.6)), 0, 255)
    if oy > 0: c[:oy] = wall + grain; c[oy:oy + fh] = wall[:1] * (1 - fa) + c[oy:oy + fh] * fa
    if not room: return c.clip(0, 255).astype(np.uint8)                # a cut-out only: no fade to black at the bottom (Amethyst puts it on a light page)
    return np.clip(c * (1 - dark) + base * dark, 0, 255).astype(np.uint8)
def alpha(path):
    p = subprocess.Popen([FF, '-v', 'error', '-c:v', 'libvpx-vp9', '-i', str(path), '-vf', 'alphaextract,format=gray', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(W * H)
        if len(b) < W * H: return
        yield np.frombuffer(b, np.uint8).reshape(H, W)
npx = ([os.environ['AMETHYST_NODE'], os.environ['AMETHYST_NPX']] if os.environ.get('AMETHYST_NPX') else ['npx.cmd' if os.name == 'nt' else 'npx']) + ['-y', os.environ.get('AMETHYST_HF', 'hyperframes@0.10.0')]
ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)); LIFT = np.array([2, 2, 3], np.int16); meta = []; sheet = []
ONLY = [int(v) for v in sys.argv[sys.argv.index('--only') + 1].split(',')] if '--only' in sys.argv else None   # redo just these ranges
OLD = json.loads((OUT / 'face.json').read_text(encoding='utf-8')) if ONLY and (OUT / 'face.json').exists() else []
for k, (t0, t1, kind) in enumerate(J['ranges']):
    if ONLY and k not in ONLY: meta.append(OLD[k]); continue
    t0, t1 = round(t0 * FPS) / FPS, round(t1 * FPS) / FPS; part = TMP / f'p{k}.mp4'; N = 0
    e = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', TO709, *TAG, '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-g', '15', '-movflags', '+faststart', str(part)], stdin=subprocess.PIPE)
    for f in frames(t0, t1): e.stdin.write(place(f, kind != 'cut').tobytes()); N += 1
    e.stdin.close(); e.wait(); m = {'s': round(t0, 4), 'd': round(N / FPS, 4)}
    if kind in ('cut', 'both'):
        raw = TMP / f'p{k}.webm'
        if not raw.exists() or raw.stat().st_mtime < (D / 'work/face.json').stat().st_mtime:
            q = subprocess.run(npx + ['remove-background', str(part), '-o', str(raw)], shell=os.name == 'nt' and not os.environ.get('AMETHYST_NPX'), capture_output=True, text=True, encoding='utf-8', errors='replace')
            if q.returncode: sys.exit('remove-background failed:\n' + (q.stdout + q.stderr)[-1500:])
        o = OUT / f'cut_{k}.webm'
        e = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', TO709 + ',format=yuva420p', *TAG, '-c:v', 'libvpx-vp9', '-crf', '12', '-b:v', '0', '-pix_fmt', 'yuva420p', '-deadline', 'realtime', '-cpu-used', '6', '-row-mt', '1', '-auto-alt-ref', '0', '-g', '15', str(o)], stdin=subprocess.PIPE)
        p = subprocess.Popen([FF, '-v', 'error', '-i', str(part), '-vf', IN709, '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE)
        for i, a in enumerate(alpha(raw)):
            b = p.stdout.read(W * H * 3)
            if len(b) < W * H * 3: break
            f = np.frombuffer(b, np.uint8).reshape(H, W, 3); a = cv2.GaussianBlur(cv2.erode(a, ker), (0, 0), 1.3); e.stdin.write(np.dstack([np.clip(f.astype(np.int16) + LIFT, 0, 255).astype(np.uint8), a]).tobytes())
            if i % max(1, N // 2) == 0 and len(sheet) < 24: q = a[..., None] / 255.; sheet.append(cv2.resize((f * q + np.array([40, 160, 40]) * (1 - q)).astype(np.uint8), (300, 384), interpolation=cv2.INTER_AREA))
        e.stdin.close(); e.wait(); p.stdout.close(); p.wait(); m['cut'] = f'assets/face/cut_{k}.webm'
    if kind in ('base', 'both'): os.replace(part, OUT / f'base_{k}.mp4'); m['base'] = f'assets/face/base_{k}.mp4'
    meta.append(m); print(m, flush=True)
(OUT / 'face.json').write_text(json.dumps(meta, indent=1), encoding='utf-8')
if sheet: cv2.imencode('.png', np.vstack([np.hstack(sheet[i:i + 8] + [np.zeros_like(sheet[0])] * (8 - len(sheet[i:i + 8]))) for i in range(0, len(sheet), 8)]))[1].tofile(str(D / 'work/face_sheet.png'))

"""Shared helpers for the Gym Edits tools. Every text file is read and written as UTF-8; pictures go through numpy so paths with
any characters work on Windows too."""
import json, os, re, shutil, subprocess, sys
import numpy as np
import cv2

FF = os.environ.get('GYM_FFMPEG') or 'ffmpeg'
FP = os.environ.get('GYM_FFPROBE') or 'ffprobe'
SKILL = os.environ.get('GYM_SKILL') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOME = os.environ.get('GYM_HOME') or os.path.join(os.path.expanduser('~'), '.gym-edits')
FPS = 30
cv2.setNumThreads(3)


def rj(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def wj(p, o):
    os.makedirs(os.path.dirname(os.path.abspath(p)), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(o, f, indent=1, ensure_ascii=False)


def wt(p, s):
    os.makedirs(os.path.dirname(os.path.abspath(p)), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        f.write(s)


def imread(p, flags=cv2.IMREAD_COLOR):
    a = np.fromfile(p, np.uint8)
    return cv2.imdecode(a, flags) if a.size else None


def imwrite(p, im, q=92):
    os.makedirs(os.path.dirname(os.path.abspath(p)), exist_ok=True)
    ext = os.path.splitext(p)[1].lower()
    ok, buf = cv2.imencode(ext, im, [cv2.IMWRITE_JPEG_QUALITY, q] if ext in ('.jpg', '.jpeg') else [])
    buf.tofile(p)


def probe(path):
    """width, height, fps, duration, audio of a file: ffprobe when there is one, else what ffmpeg prints about the input"""
    if os.environ.get('GYM_FFPROBE') or shutil.which(FP):
        r = subprocess.run([FP, '-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration',
                            '-of', 'json', path], capture_output=True, text=True, encoding='utf-8')
        j = json.loads(r.stdout or '{}')
        v = next((s for s in j.get('streams', []) if s.get('codec_type') == 'video'), None)
        a = next((s for s in j.get('streams', []) if s.get('codec_type') == 'audio'), None)
        out = {'duration': float(j.get('format', {}).get('duration') or 0), 'audio': a is not None}
        if v:
            n, d = (v.get('r_frame_rate') or '30/1').split('/')
            out.update(w=int(v['width']), h=int(v['height']), fps=float(n) / max(1.0, float(d)))
        return out
    r = subprocess.run([FF, '-hide_banner', '-i', path], capture_output=True, text=True, encoding='utf-8', errors='replace')
    t = r.stderr
    out = {'duration': 0.0, 'audio': bool(re.search(r'Stream #\S+.*Audio:', t))}
    m = re.search(r'Duration: (\d+):(\d+):([\d.]+)', t)
    if m:
        out['duration'] = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    v = re.search(r'Stream #\S+.*Video:.*?(\d{2,5})x(\d{2,5})', t)
    if v:
        f = re.search(r'Stream #\S+.*Video:.*?([\d.]+) fps', t) or re.search(r'Stream #\S+.*Video:.*?([\d.]+) tbr', t)
        out.update(w=int(v.group(1)), h=int(v.group(2)), fps=float(f.group(1)) if f else 30.0)
    return out


def ffmpeg(args, **kw):
    r = subprocess.run([FF, '-v', 'error', '-y', *args], **kw)
    if r.returncode:
        sys.exit(f'ffmpeg failed: {" ".join(map(str, args[:12]))} ...')
    return r


def read_frames(path, start, count, size, gray=False):
    """Yields `count` frames of a constant-30-fps file from frame number `start` (exact: the proxy has a keyframe every 15 frames)."""
    w, h = size
    ch = 1 if gray else 3
    cmd = [FF, '-v', 'error', '-ss', f'{max(0.0, (start - 0.5) / FPS):.4f}', '-i', path, '-frames:v', str(count), '-an',
           '-vf', f'scale={w}:{h}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'gray' if gray else 'bgr24', 'pipe:1']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    n = w * h * ch
    try:
        for _ in range(count):
            b = p.stdout.read(n)
            if len(b) < n:
                break
            yield np.frombuffer(b, np.uint8).reshape(h, w) if gray else np.frombuffer(b, np.uint8).reshape(h, w, 3)
    finally:
        p.stdout.close()
        p.kill()
        p.wait()


def tc(t):
    m, s = divmod(max(0.0, t), 60)
    return f'{int(m)}:{s:04.1f}'


def label(im, text, scale=0.5, org=None):
    org = org or (6, im.shape[0] - 8)
    cv2.putText(im, text, org, cv2.FONT_HERSHEY_SIMPLEX, scale, (0, 0, 0), 3, cv2.LINE_AA)
    cv2.putText(im, text, org, cv2.FONT_HERSHEY_SIMPLEX, scale, (60, 255, 255), 1, cv2.LINE_AA)
    return im


def grid(cells, cols, pad=6, bg=(30, 30, 30)):
    if not cells:
        return np.zeros((10, 10, 3), np.uint8)
    h, w = cells[0].shape[:2]
    rows = (len(cells) + cols - 1) // cols
    out = np.full((rows * (h + pad) + pad, cols * (w + pad) + pad, 3), bg, np.uint8)
    for k, c in enumerate(cells):
        y, x = pad + (k // cols) * (h + pad), pad + (k % cols) * (w + pad)
        out[y:y + h, x:x + w] = c
    return out


def project(P):
    f = os.path.join(P, 'project.json')
    return rj(f) if os.path.exists(f) else {}


def need(path, hint):
    if not os.path.exists(path):
        sys.exit(f'{path} is missing: {hint}')


# ---------------------------------------------------------------- times in a plan
def beat_grid(P):
    f = os.path.join(P, 'work', 'beats.json')
    return rj(f) if os.path.exists(f) else None


def to_frame(v, beats, fps=FPS):
    """Plan times: a number = seconds of the edit, "b12" / "b12.5" = beat 12 (half way to beat 13) of the chosen song section,
    "f90" = frame 90. Beat 0 is the first downbeat of the section."""
    if isinstance(v, (int, float)):
        return int(round(v * fps))
    s = str(v).strip().lower()
    if s.startswith('f'):
        return int(round(float(s[1:])))
    if s.startswith('b'):
        if not beats:
            sys.exit('plan uses beat times ("b12") but work/beats.json is missing: run  song  first')
        g = np.array(beats['grid'], float)
        x = float(s[1:])
        k = int(np.floor(x))
        if k < 0:
            t = g[0] + x * beats['beat']
        elif k >= len(g) - 1:
            t = g[-1] + (x - (len(g) - 1)) * beats['beat']
        else:
            t = g[k] + (x - k) * (g[k + 1] - g[k])
        return int(round(t * fps))
    return int(round(float(s) * fps))


def font_path():
    return os.path.join(SKILL, 'assets', 'fonts', 'Anton-Regular.ttf')

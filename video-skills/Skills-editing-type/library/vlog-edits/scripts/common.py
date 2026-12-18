"""Shared helpers for the Vlog Edits tools. Plain numpy + OpenCV + Pillow, no shell, same on Windows / macOS / Linux."""
import json, os, shutil, subprocess as sp, sys
import numpy as np
import cv2

FPS = 30
SKILL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(SKILL, 'assets')
DATA = os.environ.get('VLOG_HOME') or os.path.join(os.path.expanduser('~'), '.vlog-edits')
cv2.setNumThreads(max(1, min(4, (os.cpu_count() or 4) - 1)))


def exe(name):
    env = os.environ.get('VLOG_' + name.upper())
    return env or shutil.which(name) or name


def run(args, **kw):
    r = sp.run([str(a) for a in args], **kw)
    if r.returncode != 0:
        raise SystemExit(f'{os.path.basename(str(args[0]))} failed (exit {r.returncode})')
    return r


def rj(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def wj(path, obj):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, indent=1, ensure_ascii=False)


def wtext(path, text):
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)


def probe_ffmpeg(path):
    """No ffprobe (e.g. the static ffmpeg from imageio-ffmpeg): read what `ffmpeg -i` prints."""
    import re
    r = sp.run([exe('ffmpeg'), '-hide_banner', '-i', str(path)], capture_output=True, encoding='utf-8', errors='replace')
    t = r.stderr
    m = re.search(r'Duration: (\d+):(\d+):([\d.]+)', t)
    out = {'duration': int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3]) if m else 0.0, 'video': None, 'audio': 'Audio:' in t}
    v = re.search(r'Video:.*?(\d{2,5})x(\d{2,5})', t)
    if v:
        fr = re.search(r'([\d.]+) fps', t) or re.search(r'([\d.]+) tbr', t)
        out['video'] = {'w': int(v[1]), 'h': int(v[2]), 'fps': float(fr[1]) if fr else 30.0}
    if not out['duration'] and not out['video'] and not out['audio']:
        raise SystemExit(f'cannot read {path}')
    return out


def probe(path):
    try:
        r = sp.run([exe('ffprobe'), '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height,r_frame_rate',
                    '-of', 'json', str(path)], capture_output=True, encoding='utf-8')
    except (FileNotFoundError, OSError):
        return probe_ffmpeg(path)
    if r.returncode:
        raise SystemExit(f'cannot read {path}: {r.stderr.strip()[:300]}')
    j = json.loads(r.stdout)
    out = {'duration': float(j.get('format', {}).get('duration') or 0), 'video': None, 'audio': False}
    for s in j.get('streams', []):
        if s.get('codec_type') == 'video' and out['video'] is None and s.get('width'):
            n, d = (s.get('r_frame_rate') or '30/1').split('/')
            out['video'] = {'w': int(s['width']), 'h': int(s['height']), 'fps': float(n) / max(1.0, float(d))}
        if s.get('codec_type') == 'audio':
            out['audio'] = True
    return out


def read_audio(path, sr=48000, ch=2, start=None, dur=None):
    a = [exe('ffmpeg'), '-v', 'error']
    if start is not None:
        a += ['-ss', f'{max(0.0, start):.4f}']
    a += ['-i', str(path)]
    if dur is not None:
        a += ['-t', f'{dur:.4f}']
    a += ['-vn', '-ac', str(ch), '-ar', str(sr), '-f', 'f32le', '-']
    r = sp.run(a, capture_output=True)
    if r.returncode:
        raise SystemExit(f'cannot decode audio of {path}: {r.stderr.decode("utf-8", "replace")[:300]}')
    x = np.frombuffer(r.stdout, np.float32).copy()
    return x.reshape(-1, ch) if ch > 1 else x


def write_wav(path, a, sr=48000):
    import soundfile as sf
    sf.write(str(path), np.asarray(a, np.float32), sr, subtype='PCM_24')


def read_frames(path, start_s, n, w, h):
    """n frames from start_s (seconds) of a CFR video, decoded straight to BGR arrays."""
    if n <= 0:
        return []
    a = [exe('ffmpeg'), '-v', 'error', '-ss', f'{max(0.0, start_s):.4f}', '-i', str(path), '-frames:v', str(n),
         '-vf', f'scale={w}:{h}:flags=bicubic', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-']
    r = sp.run(a, capture_output=True)
    if r.returncode:
        raise SystemExit(f'cannot decode frames of {path}: {r.stderr.decode("utf-8", "replace")[:300]}')
    buf = np.frombuffer(r.stdout, np.uint8)
    k = len(buf) // (w * h * 3)
    fr = [buf[i * w * h * 3:(i + 1) * w * h * 3].reshape(h, w, 3) for i in range(k)]
    while fr and len(fr) < n:  # past the end: hold the last frame
        fr.append(fr[-1])
    return fr


def imwrite(path, img, q=90):
    ext = os.path.splitext(str(path))[1].lower() or '.jpg'
    ok, b = cv2.imencode(ext, img, [cv2.IMWRITE_JPEG_QUALITY, q] if ext in ('.jpg', '.jpeg') else [])
    b.tofile(str(path))  # unicode-safe on Windows, unlike cv2.imwrite


def imread(path, flags=cv2.IMREAD_COLOR):
    if not os.path.exists(path):
        return None
    return cv2.imdecode(np.fromfile(str(path), np.uint8), flags)


def font(name, size, axes=None):
    from PIL import ImageFont
    f = ImageFont.truetype(os.path.join(ASSETS, 'fonts', name), size)
    if axes:
        try:
            f.set_variation_by_axes(axes)
        except Exception:
            pass
    return f


def tc(s):
    s = max(0.0, s)
    return f'{int(s // 60)}:{s % 60:04.1f}'


def label(img, text, xy=(6, 20), scale=0.5, col=(255, 255, 255)):
    cv2.putText(img, text, xy, cv2.FONT_HERSHEY_SIMPLEX, scale, (0, 0, 0), 3, cv2.LINE_AA)
    cv2.putText(img, text, xy, cv2.FONT_HERSHEY_SIMPLEX, scale, col, 1, cv2.LINE_AA)


def grid(imgs, cols, pad=4, bg=(24, 24, 24)):
    if not imgs:
        return np.zeros((10, 10, 3), np.uint8)
    h, w = imgs[0].shape[:2]
    rows = (len(imgs) + cols - 1) // cols
    out = np.full((rows * (h + pad) + pad, cols * (w + pad) + pad, 3), bg, np.uint8)
    for k, im in enumerate(imgs):
        r, c = divmod(k, cols)
        out[pad + r * (h + pad):pad + r * (h + pad) + h, pad + c * (w + pad):pad + c * (w + pad) + w] = im
    return out


def project(p):
    p = os.path.abspath(p)
    for d in ('source', 'work', 'out', 'music'):
        os.makedirs(os.path.join(p, d), exist_ok=True)
    return p


def is_url(s):
    return str(s).lower().startswith(('http://', 'https://'))


def download(url, outdir, audio_only, P):
    """Google Drive share links, ncs.io song pages, direct file links, or anything yt-dlp knows."""
    import fetch
    ff = exe('ffmpeg'); ff = shutil.which(ff) or ff
    return fetch.fetch(url, outdir, audio_only, ff, P)


def load_plan(P):
    p = os.path.join(P, 'plan.json')
    if not os.path.exists(p):
        raise SystemExit(f'no plan.json in {P}: run  node vlog.mjs plan <project> ...  first (see SKILL.md)')
    plan = rj(p)
    plan.setdefault('fps', FPS)
    plan.setdefault('size', [1920, 1080])
    shots = sorted(plan.get('shots', []), key=lambda s: s['t'])
    if not shots:
        raise SystemExit('plan.json has no shots')
    plan['shots'] = shots
    return plan


def shot_spans(plan):
    """Timeline frame spans [a, b) of every shot."""
    fps = plan['fps']; N = int(round(plan['length'] * fps))
    starts = [int(round(s['t'] * fps)) for s in plan['shots']]
    return [(a, starts[k + 1] if k + 1 < len(starts) else N) for k, a in enumerate(starts)], N


def src_frame(shot, span_start, i, fps=FPS):
    """Proxy frame index shown by `shot` at timeline frame i (can be before its start: handles)."""
    return int(round(shot['src'] * fps)) + int(np.floor((i - span_start) * shot.get('speed', 1.0) + 0.5))


def shot_at(spans, i):
    for k, (a, b) in enumerate(spans):
        if a <= i < b:
            return k
    return len(spans) - 1


def cut_index(spans, t, fps=FPS):
    """The shot whose start is nearest to time t (a cut)."""
    f = t * fps
    return min(range(len(spans)), key=lambda k: abs(spans[k][0] - f))

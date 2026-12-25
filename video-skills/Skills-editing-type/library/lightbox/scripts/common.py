"""Shared helpers for Lightbox. macOS and Windows: no shell, explicit utf-8, ffmpeg found wherever it is."""
import glob, json, os, re, shutil, subprocess, sys

SK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 1080, 1920          # the reel, 9:16 
FPS = 30


def _find(name):
    exe = name + ('.exe' if os.name == 'nt' else '')
    env = os.environ.get('LB_' + name.upper())
    if env and os.path.exists(env):
        return env
    p = shutil.which(name)
    if p:
        return p
    home = os.path.expanduser('~')
    cands = [os.path.join(home, 'Desktop', '*', 'bin', exe), os.path.join(home, 'Desktop', '*', '*', 'bin', exe),
             '/opt/homebrew/bin/' + exe, '/usr/local/bin/' + exe, os.path.join(home, '.local', 'bin', exe),
             r'C:\ffmpeg\bin\\' + exe, os.path.join(home, 'scoop', 'shims', exe),
             os.path.join(os.environ.get('LOCALAPPDATA', home), 'Microsoft', 'WinGet', 'Links', exe)]
    for c in cands:
        for g in sorted(glob.glob(c)):
            if os.path.isfile(g):
                return g
    sys.exit(f'{name} not found. Install it (Mac: brew install ffmpeg, Windows: winget install Gyan.FFmpeg) or set LB_{name.upper()}.')


FFMPEG = _find('ffmpeg')
FFPROBE = _find('ffprobe')


def ff(args, quiet=True):
    cmd = [FFMPEG, '-hide_banner', '-y'] + (['-loglevel', 'error'] if quiet else []) + args
    r = subprocess.run(cmd)
    if r.returncode:
        sys.exit('ffmpeg failed: ' + ' '.join(map(str, cmd))[:600])


# RGB -> YUV must use the bt709 matrix and say so, or every player shifts the skin towards orange (2026-11-30)
TO709 = 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int'
TAG709 = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']


def probe(path):
    r = subprocess.run([FFPROBE, '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height,r_frame_rate',
                        '-of', 'json', path], capture_output=True, text=True, encoding='utf-8')
    j = json.loads(r.stdout or '{}')
    v = next((s for s in j.get('streams', []) if s.get('codec_type') == 'video'), {})
    num, den = (v.get('r_frame_rate') or '0/1').split('/')
    return {'dur': float(j.get('format', {}).get('duration', 0)), 'w': v.get('width', 0), 'h': v.get('height', 0),
            'fps': float(num) / max(1.0, float(den)), 'audio': any(s.get('codec_type') == 'audio' for s in j.get('streams', []))}


def rj(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def wj(path, obj, indent=1):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, indent=indent, ensure_ascii=False)


def wt(path, text):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)


def transcribe(wav16k, model=None, lang=None):
    """Word times with faster-whisper. Returns [{'w','s','e'}] and segments [{'s','e','text'}]."""
    from faster_whisper import WhisperModel
    lang = lang or os.environ.get('LB_LANG', 'en')
    m = WhisperModel(model or os.environ.get('LB_WHISPER', 'small.en' if lang == 'en' else 'small'), device='cpu', compute_type='int8')
    import soundfile as sf
    x, _ = sf.read(wav16k, dtype='float32')      # samples, not a path: opening files goes through PyAV, whose newest release breaks it (2026-11-30)
    segs, info = m.transcribe(x if x.ndim == 1 else x.mean(1), language=None if lang == 'auto' else lang, word_timestamps=True, vad_filter=True,
                              hotwords=os.environ.get('SPEECH_TERMS') or None)   # names the model would mishear
    print(f'language: {info.language}')
    words, out = [], []
    for s in segs:
        out.append({'s': round(s.start, 3), 'e': round(s.end, 3), 'text': s.text.strip()})
        for w in (s.words or []):
            if words and re.match(r'[^\w\s]', w.word):   # the rest of a name whisper split: "Next" + ".js"
                words[-1].update(w=words[-1]['w'] + w.word.strip(), e=round(w.end, 3))
            else:
                words.append({'w': w.word.strip(), 's': round(w.start, 3), 'e': round(w.end, 3)})
    return words, out


def face_detector(w, h):
    import cv2
    import numpy as np
    m = os.path.join(SK, 'assets', 'models', 'face_detection_yunet_2023mar.onnx')
    try:                                   # from memory: OpenCV cannot open a path with accents on Windows
        return cv2.FaceDetectorYN.create('onnx', np.fromfile(m, np.uint8), np.zeros(0, np.uint8), (w, h), 0.6, 0.3, 50)
    except (cv2.error, TypeError):
        return cv2.FaceDetectorYN.create(m, '', (w, h), 0.6, 0.3, 50)


def imwrite(path, im):
    """cv2.imwrite that also works on Windows paths with accents."""
    import cv2
    cv2.imencode(os.path.splitext(path)[1], im)[1].tofile(path)


def source_colour(path):
    """The ffmpeg filter that brings any camera, phone or webcam to plain bt709 video range, or '' when it already is."""
    import re
    info = subprocess.run([FFMPEG, '-hide_banner', '-i', path], capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
    v = next((l for l in info.splitlines() if 'Video:' in l and 'attached pic' not in l), '')
    if not v:
        sys.exit('no video in ' + path)
    even = 'scale=trunc(iw/2)*2:trunc(ih/2)*2'
    if re.search(r'arib-std-b67|smpte2084', v):
        fl = subprocess.run([FFMPEG, '-hide_banner', '-filters'], capture_output=True, text=True, encoding='utf-8', errors='replace').stdout
        if ' zscale ' in fl:
            print('HDR take: converted to normal colour (filming with HDR off is closer)')
            return 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,' + even
        print('HDR take and this ffmpeg cannot convert it: the colour will look washed out. Film with HDR off, or use an ffmpeg with zscale.')
    cm = 'bt2020' if 'bt2020nc' in v else 'bt601' if re.search(r'smpte170m|bt470bg', v) else 'bt709'
    rg = 'pc' if re.search(r'yuvj4|\(pc', v) else 'tv'
    return even if (cm, rg) == ('bt709', 'tv') else f'{even}:in_color_matrix={cm}:in_range={rg}:out_color_matrix=bt709:out_range=tv'


def faces(det, frame):
    """[(x, y, w, h, score, nose_x, nose_y, mouth_l_x, mouth_l_y, mouth_r_x, mouth_r_y)] in pixels of frame."""
    _, f = det.detect(frame)
    if f is None:
        return []
    out = []
    for r in f:
        x, y, w, h = r[:4]
        out.append((float(x), float(y), float(w), float(h), float(r[14]), float(r[8]), float(r[9]), float(r[10]), float(r[11]),
                    float(r[12]), float(r[13])))
    return out


def frames(path, w, h, fps=None, ss=None, to=None):
    """Yield RGB frames (numpy HxWx3) decoded by ffmpeg, scaled to w x h."""
    import numpy as np
    args = [FFMPEG, '-hide_banner', '-loglevel', 'error']
    if ss is not None:
        args += ['-ss', f'{ss:.3f}']
    if to is not None:
        args += ['-to', f'{to:.3f}']
    vf = (f'fps={fps},' if fps else '') + f'scale={w}:{h}:in_color_matrix=bt709:in_range=tv:out_range=pc:flags=bicubic+accurate_rnd+full_chroma_int'
    args += ['-i', path, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-']
    p = subprocess.Popen(args, stdout=subprocess.PIPE)
    n = w * h * 3
    while True:
        b = p.stdout.read(n)
        if len(b) < n:
            break
        yield np.frombuffer(b, np.uint8).reshape(h, w, 3)
    p.wait()


def tc(t):
    m, s = divmod(max(0.0, t), 60)
    return f'{int(m):02d}:{s:04.1f}'

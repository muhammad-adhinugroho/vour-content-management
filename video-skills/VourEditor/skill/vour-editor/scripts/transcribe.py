#!/usr/bin/env python3
"""transcribe.py — word timings for the take, in 20 s windows, checked for dropped speech.

    $VOUR_EDITOR_PY <skill>/scripts/transcribe.py <video-dir>                 reads assets/media/vo.wav
    $VOUR_EDITOR_PY <skill>/scripts/transcribe.py <video-dir> --src take.mov --language fr

Writes <video-dir>/work/tx/words.json  [{"w": "Right", "s": 0.0, "e": 0.24}, ...]
       <video-dir>/work/tx/transcript.txt  (the words, one sentence per line, to read through)
       <video-dir>/work/tx/lang.json       {"language": "en", "source": "forced" | "detected" | "asr" | "guess" | "unknown"}

Without --language, faster-whisper (hear.py) names the language first; never pass one you have not confirmed:
whisper then translates the speech into it. lang.json records what was used: the --language given, the one
detected, the language the engine reported, or a guess from common words (English / Indonesian).

Engine: Parakeet (HyperFrames; doctor.sh --install-speech, Apple Silicon) for the European languages it knows.
It turns any other language into nonsense without an error, so those, Indonesian included, go to faster-whisper
from the Graphite or Lightbox setup. Without either, HyperFrames uses its own whisper.

Why windows: on long files the Parakeet engine can SILENTLY drop whole spans of speech (it
once lost 77 s of a 164 s take with no error). So it hears 20 s windows with 2 s of overlap,
joined where both windows heard the same words, so a word on a seam is kept once. Afterwards every
stretch of speech-level audio with no words in it is printed: read those before building.
Then run snap-onsets.py: the engine puts the first word after a pause 60-220 ms early.

ASR mishears names (ChatGPT, Claude, product names): faster-whisper takes a list of them in SPEECH_TERMS;
fix the rest in words.json by hand against what was said, keeping the timings.
"""
import argparse, glob, importlib.util, json, os, re, shutil, subprocess, sys, tempfile
from difflib import SequenceMatcher
import numpy as np

WIN, OVL = 20.0, 2.0


def run(cmd, **kw):
    return subprocess.run(cmd, check=True, capture_output=True, text=True, **kw)


def duration(p):
    return float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).stdout.strip())


def whisper_python():
    """A Python with faster-whisper: this one, or the one the Graphite or Lightbox setup made."""
    if importlib.util.find_spec('faster_whisper'):
        return sys.executable
    for style in ('graphite', 'lightbox'):
        venv = os.path.expanduser(f'~/.{style}/venv')
        if glob.glob(f'{venv}/lib/python*/site-packages/faster_whisper'):
            return f'{venv}/bin/python'
    return None


def hear(src, lang, tmp):
    """hear.py's answer: the language and, when Parakeet does not know it, the words. None when it cannot run."""
    python = whisper_python()
    if not python:
        return None
    wav, out = os.path.join(tmp, 'hear.wav'), os.path.join(tmp, 'hear.json')
    run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', '16000', wav])
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hear.py')
    done = subprocess.run([python, '-I', here, wav, out] + ([lang] if lang else []), capture_output=True, text=True)
    if done.returncode:
        print('  faster-whisper did not run: ' + (done.stderr.strip().splitlines() or ['no message'])[-1], file=sys.stderr)
        return None
    with open(out, encoding='utf-8') as f:
        return json.load(f)


def window(src, ss, t, lang, tmp):
    d = tempfile.mkdtemp(dir=tmp)
    clip = os.path.join(d, 'clip.mp4')
    # a tiny video stream is kept on purpose: audio-only inputs can come back with no transcript
    run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=320x180:r=10',
         '-ss', f'{ss:.3f}', '-t', f'{t:.3f}', '-i', src, '-map', '0:v', '-map', '1:a:0', '-shortest',
         '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '40', '-c:a', 'aac', '-b:a', '128k', '-ac', '1', '-ar', '16000', clip])
    cmd = ['npx', '-y', 'hyperframes@' + os.environ.get('HF_VERSION', '0.8.181'), 'transcribe', clip, '-d', d, '--json']
    if lang:
        cmd += ['--language', lang]
    res = json.loads(run(cmd).stdout.strip().splitlines()[-1])
    words = json.load(open(res.get('transcriptPath') or os.path.join(d, 'transcript.json')))
    window.detected = window.detected or res.get('detectedLanguage') or res.get('language')
    return [(w['text'].strip(), w['start'] + ss, w['end'] + ss) for w in words if w.get('text', '').strip()], res.get('engine')


window.detected = None


def join(a, b, ss):
    """Add window b, which starts at ss, to the words so far. The windows put the same word up to 0.3 s apart, so
    they switch inside the longest run of words they agree on: a fixed time would drop or double a word."""
    if not a:
        return list(b)
    first = next((i for i, w in enumerate(a) if w[2] > ss), len(a))
    plain = lambda words: [re.sub(r'\W', '', w.lower()) for w, _, _ in words]
    m = SequenceMatcher(None, plain(a[first:]), plain(w for w in b if w[1] < ss + OVL), autojunk=False).find_longest_match()
    if not m.size:
        return [w for w in a if w[1] < ss + OVL / 2] + [w for w in b if w[1] >= ss + OVL / 2]
    k = (m.size + 1) // 2
    head = a[:first + m.a + k]
    end = head[-1][2]
    return head + [(w, max(s, end), max(e, end)) for w, s, e in b[m.b + k:]]

# the most frequent short words of each language the guess can name (lower case, no punctuation)
COMMON = {
    'en': set('the a an and or but of to in on at for with is are was were be it its i im you your we they he she this that '
              'my me so not do dont just like what how why when have has can will about'.split()),
    'id': set('yang dan di ke dari ini itu saya aku kamu kita kami tidak bukan ada untuk dengan jadi juga sudah akan bisa '
              'apa kalau karena atau dalam pada lagi mau gak nggak banget'.split()),
}


def guess_language(words):
    toks = [re.sub(r'[^a-z]', '', w.lower()) for w, _, _ in words]
    counts = {k: sum(t in v for t in toks) for k, v in COMMON.items()}
    best = max(counts, key=counts.get)
    return best if counts[best] >= 2 and counts[best] > 1.5 * max(c for k, c in counts.items() if k != best) else None


def rms_100ms(src):
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', src, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    n = len(x) // 1600
    return 20 * np.log10(np.sqrt((x[:n * 1600].reshape(n, 1600) ** 2).mean(1)) + 1e-9)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('video_dir')
    ap.add_argument('--src', default=None)
    ap.add_argument('--language', default=None)
    a = ap.parse_args()
    vd = a.video_dir
    src = a.src or os.path.join(vd, 'assets', 'media', 'vo.wav')
    if not os.path.isfile(src):
        sys.exit(f'transcribe: no such file {src}')
    D = duration(src)
    tmp = tempfile.mkdtemp(prefix='vetx-')
    words, engine = [], None
    try:
        heard = hear(src, a.language, tmp)
        detected = heard['language'] if heard and not a.language else None
        if not a.language and (not heard or heard['p'] < 0.5):
            print('  CHECK language: not sure of it. Read the transcript, and pass --language <code> if it is nonsense')
        if heard and heard['words'] is not None:
            words, engine = heard['words'], 'faster-whisper'
        else:
            starts = [0.0] if D <= WIN + 1 else list(np.arange(0, D - OVL, WIN - OVL))
            for k, ss in enumerate(starts):
                t = min(WIN, D - ss)
                got, engine = window(src, ss, t, a.language or detected, tmp)
                words = join(words, got, ss)
                print(f'  window {k + 1}/{len(starts)}  {ss:6.1f}-{ss + t:6.1f}s  {len(got)} words', file=sys.stderr)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    out = os.path.join(vd, 'work', 'tx')
    os.makedirs(out, exist_ok=True)
    json.dump([{'w': w, 's': round(s, 3), 'e': round(e, 3)} for w, s, e in words], open(os.path.join(out, 'words.json'), 'w'), indent=0)
    text = ' '.join(w for w, _, _ in words)
    open(os.path.join(out, 'transcript.txt'), 'w').write(re.sub(r'([.?!])\s+', r'\1\n', text) + '\n')
    # dropped-speech check: speech-level audio (within 20 dB of the loud parts) with no word for > 1.5 s
    r = rms_100ms(src)
    speech = r > np.percentile(r, 95) - 20
    covered = np.zeros(len(r), bool)
    for _, s, e in words:
        covered[int(s * 10):int(e * 10) + 1] = True
    gaps, run_ = [], 0
    for i, (sp, cv) in enumerate(zip(speech, covered)):
        run_ = run_ + 1 if (sp and not cv) else 0
        if run_ == 15:
            gaps.append(i / 10 - 1.4)
    if a.language:
        lang, how = a.language, 'forced'
    elif detected:
        lang, how = detected, 'detected'
    elif window.detected:
        lang, how = str(window.detected).lower(), 'asr'
    else:
        lang = guess_language(words)
        how = 'guess' if lang else 'unknown'
    json.dump({'language': lang, 'source': how}, open(os.path.join(out, 'lang.json'), 'w'))
    print(f'transcribe: {len(words)} words, {engine}, {D:.1f}s -> {out}/words.json')
    print(f'  language: {lang or "unknown"} ({how})')
    for g in gaps:
        print(f'  CHECK {g:6.1f}s: speech-level audio with no words for 1.5 s+ (a dropped span?)')
    if not gaps:
        print('  no dropped spans found')


if __name__ == '__main__':
    main()

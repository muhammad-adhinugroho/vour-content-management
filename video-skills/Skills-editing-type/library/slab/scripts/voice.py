"""Prepares the voice an edit is cut to, and the time of every word.

    python voice.py <project dir> <recording> [--language id] [--keep-pauses] [--spelling script.md] --transcribe <transcribe.py>
    python voice.py <project dir> --script script.md        no recording yet: words at a natural pace over silence

Writes work/voice.wav (48 kHz mono), work/words.json {"words": [{"w", "s", "e"}]} and work/words.txt to read through.
The scenes are tied to words, so when a recording replaces a script the edit follows it.
"""
import argparse, glob, json, os, re, subprocess, sys
from difflib import SequenceMatcher
import numpy as np
import soundfile as sf

SR = 48000
STEP = SR // 100                      # loudness is read every 10 ms


def multilingual():
    """The speech model that knows Indonesian. Without it the words of most languages come out as English nonsense."""
    hub = os.environ.get('HF_HUB_CACHE') or os.path.join(os.path.expanduser(os.environ.get('HF_HOME', '~/.cache/huggingface')), 'hub')
    return bool(glob.glob(os.path.join(hub, 'models--*faster-whisper-small', 'snapshots', '*', 'model.bin')))


def decode(path):
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-vn', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
    if raw.returncode or not raw.stdout:
        sys.exit(f'voice: no sound in {path}\n{raw.stderr.decode(errors="replace")}')
    return np.frombuffer(raw.stdout, np.float32).copy()


def loudness(x):
    n = len(x) // STEP
    return 20 * np.log10(np.sqrt((x[:n * STEP].reshape(n, STEP) ** 2).mean(1)) + 1e-7)


def tighten(x, longest=0.34, keep=0.22):
    """Shortens every pause over `longest` seconds to `keep`, and cuts the silence before and after the voice."""
    db = loudness(x)
    floor, voice = np.percentile(db, 8), np.percentile(db, 90)
    quiet = db < max(floor + 6, voice - 30)
    runs, start = [], None
    for i, q in enumerate(list(quiet) + [False]):
        if q and start is None:
            start = i
        elif not q and start is not None:
            runs.append((start, i)); start = None
    parts, at, cut = [], 0, 0.0
    for a, b in runs:
        long = (b - a) / 100
        edge = a == 0 or b == len(db)
        if long <= (0.1 if edge else longest):
            continue
        # most of what stays goes after the last sound: endings are soft, beginnings are not
        after, before = (0.0, 0.05) if a == 0 else (0.3, 0.0) if b == len(db) else (keep * 0.62, keep * 0.38)
        lo, hi = a * STEP + int(after * SR), b * STEP - int(before * SR)
        if hi - lo < STEP:
            continue
        parts.append(x[at:lo]); at = hi; cut += (hi - lo) / SR
    parts.append(x[at:])
    fade, out = int(0.006 * SR), parts[0] if parts else x
    for p in parts[1:]:
        if len(out) > fade and len(p) > fade:
            ramp = np.linspace(0, 1, fade, dtype=np.float32)
            out = np.concatenate([out[:-fade], out[-fade:] * (1 - ramp) + p[:fade] * ramp, p[fade:]])
        else:
            out = np.concatenate([out, p])
    return out, cut


def snap(words, x):
    """Speech models place the first word after a pause up to 0.2 s early: move it to where its sound starts."""
    db, moved = loudness(x), 0
    for i, w in enumerate(words):
        gap = w['s'] - (words[i - 1]['e'] if i else 0)
        a, b = max(0, int((w['s'] - 0.06) * 100)), min(len(db), int((w['s'] + 0.24) * 100))
        near = db[a:b]
        if len(near) < 6 or (i and gap < 0.03 and near.min() > -42):
            continue
        k = int(near.argmin())
        if near[k:].max() - near[k] < 14:
            continue
        while k < len(near) - 1 and near[k] < near.min() + 9:
            k += 1
        s = round((a + k) / 100, 3)
        if s > w['s'] + 0.015 and s < w['e'] - 0.04:
            w['s'] = s; moved += 1
    for p, q in zip(words, words[1:]):
        p['e'] = round(min(p['e'], q['s']), 3)
        p['s'] = round(min(p['s'], p['e'] - 0.02), 3)
    return moved


NUMBERS = {w: str(n) for names in ('nol satu dua tiga empat lima enam tujuh delapan sembilan sepuluh', 'zero one two three four five six seven eight nine ten')
           for n, w in enumerate(names.split())}


def written(text):
    """The words of a script as they are read out: no headings, no list signs, dashes between words are pauses."""
    text = re.sub(r'(?m)^\s*#.*$', '', text)
    text = re.sub(r'(?m)^\s*[-*>]\s+', '', re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', text))
    return [w for w in re.sub(r'\s*[\u2013\u2014]\s*', ', ', text).split() if re.search(r'\w', w)]


def follow(words, script):
    """Spells the words that were heard as the user's own script does: "cloud" is Claude, "typografi" is tipografi.
    What was said stays: a word is only replaced by one that sounds like it, and nothing is added or left out.
    Returns the words and how many changed, or None when the text is not what is being read (a topic, a description)."""
    plain = lambda w: NUMBERS.get(re.sub(r'\W', '', w.lower()), re.sub(r'\W', '', w.lower()))
    heard, want = [plain(w['w']) for w in words], [plain(w) for w in script]
    match = SequenceMatcher(None, heard, want, autojunk=False)
    if sum(m.size for m in match.get_matching_blocks()) < 0.6 * len(heard):
        return None
    out, changed = [], 0
    for kind, a, b, c, d in match.get_opcodes():
        said, text = words[a:b], script[c:d]
        if kind == 'equal':
            new = [{**w, 'w': t} for w, t in zip(said, text)]
        elif kind == 'replace' and SequenceMatcher(None, ''.join(heard[a:b]), ''.join(want[c:d]), autojunk=False).ratio() >= 0.5:
            size = [len(w) + 1 for w in want[c:d]]                                   # the same time, shared out by length
            start, span, new = said[0]['s'], said[-1]['e'] - said[0]['s'], []
            for i, t in enumerate(text):
                s, e = (start + span * sum(size[:k]) / sum(size) for k in (i, i + 1))
                new.append({'w': t, 's': round(s, 3), 'e': round(e, 3)})
            if len(new) == len(said):
                new = [{**w, 'w': t} for w, t in zip(said, text)]
        else:
            new = said
        changed += sum(1 for w in new if w not in said)
        out += new
    return out, changed


def paced(text):
    """Times for words nobody has spoken yet: by syllables, with a breath at commas and full stops."""
    t, words = 0.15, []
    for w in written(text):
        beats = len(re.findall(r'[aiueoyAIUEOY]+', w)) + 2 * len(re.findall(r'\d', w)) or max(1, len(w) // 2)
        long = 0.09 + 0.15 * beats
        words.append({'w': w, 's': round(t, 3), 'e': round(t + long, 3)})
        t += long + (0.42 if re.search(r'[.?!]["”)]*$', w) else 0.22 if re.search(r'[,;:]$', w) else 0.03)
    return words


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('project'); ap.add_argument('recording', nargs='?')
    ap.add_argument('--language'); ap.add_argument('--script'); ap.add_argument('--spelling'); ap.add_argument('--transcribe')
    ap.add_argument('--keep-pauses', action='store_true')
    a = ap.parse_args()
    work = os.path.join(a.project, 'work'); os.makedirs(work, exist_ok=True)
    out = os.path.join(work, 'voice.wav')
    if a.script:
        words = paced(open(a.script, encoding='utf-8').read())
        if not words:
            sys.exit(f'voice: no words in {a.script}')
        sf.write(out, np.zeros(int((words[-1]['e'] + 0.5) * SR), np.float32), SR)
        print(f'no recording: {len(words)} words at a natural pace, {words[-1]["e"]:.1f} s of silence')
    else:
        if a.language != 'en' and not multilingual():
            sys.exit('voice: the multilingual speech model (faster-whisper small, about 480 MB from huggingface.co) is not on this computer, and '
                     'without it Indonesian is written down as nonsense.\n  Ask the user before downloading it:  ~/.lightbox/venv/bin/python -c '
                     '"from faster_whisper import WhisperModel; WhisperModel(\'small\')"\n  English speech works without it:  --language en')
        x = decode(a.recording)
        if not a.keep_pauses:
            x, cut = tighten(x)
            print(f'pauses: {cut:.1f} s taken out')
        sf.write(out, x, SR)
        cmd = [sys.executable, a.transcribe, a.project, '--src', out] + (['--language', a.language] if a.language else [])
        if subprocess.run(cmd).returncode:
            sys.exit('voice: the words could not be read; see the message above')
        words = json.load(open(os.path.join(work, 'tx', 'words.json'), encoding='utf-8'))
        if not words:
            sys.exit('voice: no words were heard in this recording')
        print(f'{snap(words, x)} words moved to where their sound starts')
        if a.spelling:
            done = follow(words, written(open(a.spelling, encoding='utf-8').read()))
            print('the script is not what is being read: the words stay as they were heard' if not done else
                  f'{done[1]} words spelled as in the script. Where the voice says something else, what was heard stays')
            words = done[0] if done else words
    json.dump({'words': words}, open(os.path.join(work, 'words.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    lines, line = [], []
    for w in words:
        line.append(w)
        if re.search(r'[.?!]$', w['w']) or (re.search(r',$', w['w']) and len(line) > 5):
            lines.append(line); line = []
    lines += [line] if line else []
    text = '\n'.join(f"[{l[0]['s']:6.2f}] {' '.join(w['w'] for w in l)}" for l in lines)
    open(os.path.join(work, 'words.txt'), 'w', encoding='utf-8').write(text + '\n')
    print(text)


if __name__ == '__main__':
    main() if sys.argv[1:] != ['--check'] else sys.exit(0 if multilingual() else 1)

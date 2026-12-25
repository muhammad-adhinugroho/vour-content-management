#!/usr/bin/env python3
"""hear.py — names the spoken language and, when Parakeet does not know it, writes the word times.

    <python with faster-whisper> hear.py <16 kHz mono wav> <out.json> [language]

transcribe.py runs this. Uses the multilingual `small` model already on this computer and never downloads one.
Writes {"language": "id", "p": 0.97, "words": [["Halo", 0.1, 0.4], ...]}; words is null for a Parakeet language.
SPEECH_TERMS (names the model would mishear, separated by spaces) steers the spelling.
"""
import json, os, re, sys
import numpy as np

SR = 16000
# the languages of parakeet-tdt-0.6b-v3
PARAKEET = set('bg hr cs da nl en et fi fr de el hu it lv lt mt pl pt ro sk sl es sv ru uk'.split())


def unheard(x, words, least=0.8):
    """Stretches between two words that hold at least `least` seconds of voice: whisper sometimes skips a sentence."""
    n = len(x) // (SR // 10)
    db = 20 * np.log10(np.sqrt((x[:n * (SR // 10)].reshape(n, -1) ** 2).mean(1)) + 1e-9)
    voice = db > np.percentile(db, 95) - 20
    edges = [0.0] + [t for w in words for t in w[1:]] + [len(x) / SR]
    return [(a, b) for a, b in zip(edges[::2], edges[1::2]) if voice[int(np.ceil(a * 10)):int(b * 10)].sum() >= least * 10]


def fill(words, extra, a, b):
    """Puts the words heard again between a and b into the list; a word both hearings caught at a seam stays once."""
    plain = lambda w: re.sub(r'\W', '', w[0].lower())
    before, after = next((w for w in words if w[2] == a), None), next((w for w in words if w[1] == b), None)
    if extra and after and plain(extra[-1]) == plain(after):
        after[1] = extra.pop()[1]
    if extra and before and plain(extra[0]) == plain(before):
        before[2] = extra.pop(0)[2]
    return sorted(words + extra, key=lambda w: w[1])


def main():
    import soundfile as sf
    from faster_whisper import WhisperModel

    wav, out = sys.argv[1:3]
    lang = sys.argv[3] if len(sys.argv) > 3 else None
    p, words = 1.0, None
    x, _ = sf.read(wav, dtype='float32')
    if lang not in PARAKEET:
        m = WhisperModel('small', device='cpu', compute_type='int8', local_files_only=True)
        if not lang:
            lang, p = m.detect_language(x, vad_filter=True)[:2]

    def hear(a, b, **how):
        segs, _ = m.transcribe(x[int(a * SR):int(b * SR)], language=lang, word_timestamps=True, hotwords=os.environ.get('SPEECH_TERMS') or None, **how)
        got = []
        for w in (w for s in segs for w in s.words or [] if w.word.strip()):
            if got and re.match(r'[^\w\s]', w.word):   # the rest of a name whisper split: "Next" + ".js"
                got[-1] = [got[-1][0] + w.word.strip(), got[-1][1], round(float(w.end + a), 3)]
            else:
                got.append([w.word.strip(), round(float(w.start + a), 3), round(float(w.end + a), 3)])
        return got

    if lang not in PARAKEET:
        # the whole take at once: whisper loses phrases when a clip starts in the middle of a sentence
        words = hear(0, len(x) / SR, vad_filter=True)
        # then what it skipped, each on its own; the voice in it is known, so nothing is filtered out first
        for a, b in unheard(x, words):
            extra = [w for w in hear(a, b) if w[2] > w[1]]
            print(f'heard again {a:.1f}-{b:.1f}s: {" ".join(w[0] for w in extra)}', file=sys.stderr)
            words = fill(words, extra, a, b)
    with open(out, 'w', encoding='utf-8') as f:
        json.dump({'language': lang, 'p': p, 'words': words}, f, ensure_ascii=False)


if __name__ == '__main__':
    main()

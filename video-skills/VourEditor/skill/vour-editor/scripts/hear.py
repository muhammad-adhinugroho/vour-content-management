#!/usr/bin/env python3
"""hear.py — names the spoken language and, when Parakeet does not know it, writes the word times.

    <python with faster-whisper> hear.py <16 kHz mono wav> <out.json> [language]

transcribe.py runs this. Uses the multilingual `small` model already on this computer and never downloads one.
Writes {"language": "id", "p": 0.97, "words": [["Halo", 0.1, 0.4], ...]}; words is null for a Parakeet language.
SPEECH_TERMS (names the model would mishear, separated by spaces) steers the spelling.
"""
import json, os, re, sys
import soundfile as sf
from faster_whisper import WhisperModel

# the languages of parakeet-tdt-0.6b-v3
PARAKEET = set('bg hr cs da nl en et fi fr de el hu it lv lt mt pl pt ro sk sl es sv ru uk'.split())

wav, out = sys.argv[1:3]
lang = sys.argv[3] if len(sys.argv) > 3 else None
p, words = 1.0, None
x, _ = sf.read(wav, dtype='float32')
if lang not in PARAKEET:
    m = WhisperModel('small', device='cpu', compute_type='int8', local_files_only=True)
    if not lang:
        lang, p = m.detect_language(x, vad_filter=True)[:2]
if lang not in PARAKEET:
    # the whole take at once: whisper loses phrases when a clip starts in the middle of a sentence
    segs, _ = m.transcribe(x, language=lang, word_timestamps=True, vad_filter=True, hotwords=os.environ.get('SPEECH_TERMS') or None)
    words = []
    for w in (w for s in segs for w in s.words or [] if w.word.strip()):
        if words and re.match(r'[^\w\s]', w.word):   # the rest of a name whisper split: "Next" + ".js"
            words[-1] = [words[-1][0] + w.word.strip(), words[-1][1], round(w.end, 3)]
        else:
            words.append([w.word.strip(), round(w.start, 3), round(w.end, 3)])
with open(out, 'w', encoding='utf-8') as f:
    json.dump({'language': lang, 'p': p, 'words': words}, f, ensure_ascii=False)

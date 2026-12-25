#!/usr/bin/env python3
"""Word times for the voice: transcribe.py <voice.wav> [out.json] [model]
Writes [{"w": word, "s": start, "e": end}, ...] (the format build_band.py and the examples use).
Uses faster-whisper (installed by setup.sh). Default model: small (good word times, runs on a laptop CPU).
Whisper merges short words and can start a word ~0.1-0.3 s early: check the starts on the waveform before you plan."""
import json, os, re, sys
from faster_whisper import WhisperModel

src = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else 'work/words.json'
name = sys.argv[3] if len(sys.argv) > 3 else 'small'
model = WhisperModel(name, device='cpu', compute_type='int8')
segments, info = model.transcribe(src, word_timestamps=True, vad_filter=False,
                                  hotwords=os.environ.get('SPEECH_TERMS') or None)   # names the model would mishear
words = []
for w in (w for seg in segments for w in (seg.words or []) if w.word.strip()):
    if words and re.match(r'[^\w\s]', w.word):   # the rest of a name whisper split: "Next" + ".js"
        words[-1].update(w=words[-1]['w'] + w.word.strip(), e=round(w.end, 3))
    else:
        words.append({'w': w.word.strip(), 's': round(w.start, 3), 'e': round(w.end, 3)})
json.dump(words, open(out, 'w'), indent=0)
print(f'{len(words)} words ({info.language}) -> {out}')

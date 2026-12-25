#!/usr/bin/env python3
"""Word times for a Graphite video: faster-whisper -> work/<name>.json, work/<name>.txt, and work/wave_<name>.png (the waveform
with every word start) to check them on. faster-whisper's word starts can run up to 0.3 s early around pauses: put each
caption and card word on the onset you SEE on the sheet, not blindly on the number.
Usage: python -X utf8 -I words.py <video dir> [--wav work/voice16k.wav] [--name words] [--model small.en]
  (graphite.mjs listen runs it on the whole take with --wav work/take16k.wav --name take_words)"""
import json, os, re, sys
import numpy as np, soundfile as sf

P = os.path.abspath(sys.argv[1])
def opt(n, d):
    return sys.argv[sys.argv.index('--' + n) + 1] if '--' + n in sys.argv else d
lang = os.environ.get('GRAPHITE_LANG', 'en')   # 'auto' detects the spoken language
model = opt('model', 'small.en' if lang == 'en' else 'small')
WAV = os.path.join(P, opt('wav', 'work/voice16k.wav'))
NAME = opt('name', 'words')
from faster_whisper import WhisperModel
m = WhisperModel(model, device='cpu', compute_type='int8')
segs, info = m.transcribe(WAV, word_timestamps=True, language=None if lang == 'auto' else lang, vad_filter=False,
                          hotwords=os.environ.get('SPEECH_TERMS') or None)   # names the model would mishear
print(f'language: {info.language}')
words = []
for w in (w for s in segs for w in s.words):
    if words and re.match(r'[^\w\s]', w.word):   # the rest of a name whisper split: "Next" + ".js"
        words[-1].update(w=words[-1]['w'] + w.word.strip(), e=round(w.end, 3))
    else:
        words.append({'w': w.word.strip(), 't': round(w.start, 3), 'e': round(w.end, 3)})
json.dump(words, open(os.path.join(P, f'work/{NAME}.json'), 'w', encoding='utf-8'), indent=0, ensure_ascii=False)
open(os.path.join(P, f'work/{NAME}.txt'), 'w', encoding='utf-8').write(' '.join(f"{w['w']}@{w['t']:.2f}" for w in words) + '\n')

from PIL import Image, ImageDraw
x, sr = sf.read(WAV); h = int(0.01 * sr)
x = x if x.ndim == 1 else x.mean(1)
r = np.array([np.sqrt(np.mean(x[i:i + h] ** 2)) for i in range(0, len(x) - h, h)])
d = np.clip((20 * np.log10(r + 1e-9) + 60) / 60, 0, 1)
seg, Wd, Hr = 7.0, 2800, 220
rows = max(1, int(np.ceil(len(d) * 0.01 / seg)))
im = Image.new('RGB', (Wd, Hr * rows), 'white'); dr = ImageDraw.Draw(im)
for i, v in enumerate(d):
    t = i * 0.01; k = int(t // seg); X = int((t - k * seg) / seg * Wd); y0 = k * Hr
    dr.line([X, y0 + 150 - v * 110, X, y0 + 150], fill=(80, 80, 80))
for w in words:
    k = int(w['t'] // seg); X = int((w['t'] - k * seg) / seg * Wd); y0 = k * Hr
    dr.line([X, y0 + 30, X, y0 + 150], fill='red'); dr.text((X + 2, y0 + 20), w['w'], fill='red')
for k in range(rows):
    for s in range(int(seg) + 1):
        dr.text((int(s / seg * Wd), k * Hr + 2), str(int(k * seg + s)), fill='black')
im.save(os.path.join(P, f'work/wave_{NAME}.png'))
print(open(os.path.join(P, f'work/{NAME}.txt'), encoding='utf-8').read())
print(f'{len(words)} words; check the starts on work/wave_{NAME}.png')

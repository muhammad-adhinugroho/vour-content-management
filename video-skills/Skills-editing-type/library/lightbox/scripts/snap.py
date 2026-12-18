"""Put each word on the frame its sound starts (the speech engine is 40-200 ms early after a stop or a pause).
python -X utf8 snap.py <video dir>     rewrites work/words.json (original kept as words_raw.json)"""
import os, sys, shutil
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import rj, wj
d = os.path.abspath(sys.argv[1]); work = os.path.join(d, 'work')
raw = os.path.join(work, 'words_raw.json'); wp = os.path.join(work, 'words.json')
if not os.path.exists(raw): shutil.copy(wp, raw)
j = rj(raw); x, sr = sf.read(os.path.join(work, 'voice.wav'))
h = int(sr * .01); n = len(x) // h
db = 20 * np.log10(np.sqrt(np.mean(x[:n * h].reshape(n, h) ** 2, 1)) + 1e-6)
moved = 0; prev = -1
for w in j['words']:
    s = w['s']; a = max(0, int((s - .06) / .01)); b = min(n - 2, int((s + .20) / .01))
    seg = db[a:b]
    if len(seg) < 5: continue
    k = int(np.argmin(seg)); lo = seg[k]
    if lo < -42 or (np.max(seg[k:]) - lo > 14 and lo < -34):          # a real dip: closure or pause
        t = k
        while t < len(seg) - 1 and seg[t] < lo + 8: t += 1
        ns = round((a + t) * .01, 3)
        if ns > prev + .03 and abs(ns - s) > .015: w['s'] = ns; moved += 1
    prev = w['s']
ws = j['words']
for i in range(len(ws) - 1, 0, -1):          # keep the order
    if ws[i - 1]['s'] > ws[i]['s'] - .04: ws[i - 1]['s'] = round(ws[i]['s'] - .06, 3)
for p, q in zip(ws, ws[1:]): p['e'] = min(p['e'], q['s']) if p['e'] > q['s'] else p['e']
wj(wp, j); print(f'snapped {moved} of {len(ws)} words')
print(' '.join(f"{w['w']}[{w['s']:.2f}]" for w in ws))

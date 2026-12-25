"""Lightbox sound: the voice, the user's music bed, and sounds made here in code (nothing to license).
python -X utf8 mix.py <video dir> [--music f|none] [--music-db -23] [--sfx full|soft|none] [--sfx-db 0] [--lufs -14]

The rules: a sound only where something moves. Whooshes sit low, textures (clicks, pops, ticks, paper,
pen, label) a little higher, one riser + hit per scene at most, and nothing covers the voice. Cues come from work/cues.json, written by the
scenes themselves, so a moved animation moves its sound."""
import os, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ff, rj, SK
a = sys.argv[1:]; d = os.path.abspath(a[0]); work = os.path.join(d, 'work')
def opt(n, v): return a[a.index('--' + n) + 1] if '--' + n in a else v
SR = 48000; rng = np.random.default_rng(5)
# the user's own bed, only if they gave one: --music, LIGHTBOX_MUSIC, or a file called bed.wav / bed.mp3 in ~/.lightbox
BED = [os.path.join(os.environ.get('LB_HOME', os.path.expanduser('~/.lightbox')), 'bed.' + x) for x in ('wav', 'mp3', 'm4a')]
MUSIC = opt('music', os.environ.get('LIGHTBOX_MUSIC', next((b for b in BED if os.path.exists(b)), 'none')))
MDB, MODE, SDB, LUFS = float(opt('music-db', -23)), opt('sfx', 'full'), float(opt('sfx-db', 0)), float(opt('lufs', -14))

def T(s): return np.arange(int(s * SR)) / SR
def noise(n): return rng.standard_normal(n)
def svf(x, fc, q=0.9, mode='bp'):                     # state-variable filter with a moving cutoff
    fc = np.broadcast_to(fc, x.shape); lo = bp = 0.0; y = np.zeros_like(x); f = 2 * np.sin(np.pi * np.minimum(fc, SR / 6.5) / SR)
    for i in range(len(x)):
        lo += f[i] * bp; hi = x[i] - lo - q * bp; bp += f[i] * hi; y[i] = bp if mode == 'bp' else (lo if mode == 'lp' else hi)
    return y
def env(n, at, rel): e = np.ones(n); k = int(at * SR); r = int(rel * SR); e[:k] = np.linspace(0, 1, k) ** 1.6; e[-r:] *= np.linspace(1, 0, r) ** 2; return e
def norm(x, p=1.0): return x / (np.max(np.abs(x)) + 1e-9) * p
def stereo(x, pan0=0.0, pan1=None):
    p = np.linspace(pan0, pan0 if pan1 is None else pan1, len(x)); return np.stack([x * np.sqrt(.5 * (1 - p)), x * np.sqrt(.5 * (1 + p))], 1) * 1.414
def whoosh(dur=.62, lo=240, hi=2300, pk=.48):
    n = int(dur * SR); p = np.linspace(0, 1, n); b = np.where(p < pk, (p / pk) ** 2.2, ((1 - p) / (1 - pk)) ** 1.7)
    x = svf(noise(n), lo + (hi - lo) * b, .75) * b + .5 * svf(noise(n), 160 + 380 * b, .9) * b; return stereo(norm(x, .8), -.35, .35)
def click(f=2300):
    t = T(.045); return stereo(norm(svf(noise(len(t)), f, .5) * np.exp(-t / .0035) + .55 * np.sin(2 * np.pi * f * .62 * t) * np.exp(-t / .009) + .4 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / .012), .8))
def tick(): t = T(.03); return stereo(norm(svf(noise(len(t)), 4200, .5) * np.exp(-t / .002) + .4 * np.sin(2 * np.pi * 3100 * t) * np.exp(-t / .005), .7), rng.uniform(-.25, .25))
def pop(): t = T(.11); f = 330 + 420 * np.exp(-t / .018); return stereo(norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .03) * (1 - np.exp(-t / .0015)) + .1 * svf(noise(len(t)), 2500, .6) * np.exp(-t / .004), .75))
def label():                                            # a dry swipe that lands with a soft thump
    n = int(.36 * SR); p = np.linspace(0, 1, n); x = svf(noise(n), 900 + 4200 * p, .6) * (p ** 1.5) * (1 - p) ** .5; x = norm(x, .55); t = T(.14); th = norm(np.sin(2 * np.pi * (95 + 60 * np.exp(-t / .02)) * t) * np.exp(-t / .04), .6)
    k = int(.3 * SR); y = np.zeros(k + len(th)); y[:n][:len(y)] += x[:len(y)]; y[k:] += th; return stereo(y)
def pen():
    n = int(.44 * SR); p = np.linspace(0, 1, n); am = .55 + .45 * np.sin(2 * np.pi * 9 * p + 2 * np.sin(6 * p)); x = svf(noise(n), 2600 + 1300 * np.sin(5 * p), .45) * am * env(n, .03, .09); return stereo(norm(x, .5), -.2, .2)
def mark():                                             # a felt marker over paper: a soft drag with a faint squeak
    n = int(.38 * SR); p = np.linspace(0, 1, n); drag = svf(noise(n), 1500 + 900 * p, .7) * (.7 + .3 * np.sin(2 * np.pi * 13 * p)); f = 1050 + 260 * p + 40 * np.sin(2 * np.pi * 17 * p); sq = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.clip(np.sin(np.pi * p), 0, 1) ** 3 * .1
    return stereo(norm((norm(drag) + sq) * env(n, .02, .08), .5), -.25, .25)
def paper():                                            # a receipt printer: five tiny buzzes over a feed
    n = int(.27 * SR); t = np.arange(n) / SR; gate = (np.sin(2 * np.pi * 21 * t) > -.1).astype(float); gate = np.convolve(gate, np.ones(220) / 220, 'same')
    x = svf(noise(n), 1700, .5) * .7 + .35 * np.sign(np.sin(2 * np.pi * 168 * t)) * .25 + svf(noise(n), 5200, .6) * .35; return stereo(norm(x * gate * env(n, .01, .06), .5))
def card(): w = whoosh(.42, 300, 1500, .4)[:, 0]; t = T(.5); s = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / .16) * g for f, g in ((1174, .3), (1760, .22), (2637, .1))); y = np.zeros(max(len(w), len(t))); y[:len(w)] += w * .5; y[:len(s)] += s * .25 * (1 - np.exp(-t / .004)); return stereo(norm(y, .6))
def hit(): t = T(.9); f = 46 + 70 * np.exp(-t / .035); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .24) + .25 * svf(noise(len(t)), 700, .8) * np.exp(-t / .03) + .1 * svf(noise(len(t)), 3200, .8) * np.exp(-t / .16); return stereo(norm(x, .9))
def riser(): n = int(.8 * SR); p = np.linspace(0, 1, n); x = svf(noise(n), 300 + 3800 * p ** 2, .5) * p ** 2.4 + .22 * np.sin(2 * np.pi * np.cumsum(180 + 520 * p ** 2) / SR) * p ** 2; k = int(.03 * SR); x[-k:] *= np.linspace(1, 0, k); return stereo(norm(x, .7), -.2, .2)
def typ(): y = np.zeros((int(.55 * SR), 2)); [y.__setitem__(slice(i, i + len(c)), y[i:i + len(c)] + c * g) for i, c, g in ((int((k * .062 + rng.uniform(0, .012)) * SR), tick(), rng.uniform(.6, 1)) for k in range(7))]; return y
# dB of each family under the voice (peak-ish): whooshes low, textures higher, risers / hits highest but short
LEVEL = {'whoosh': -19, 'whooshS': -22, 'click': -17, 'pop': -18, 'tick': -23, 'label': -16, 'mark': -19, 'pen': -21, 'paper': -20, 'card': -20, 'riser': -20, 'hit': -13, 'type': -20}
MAKE = {'whoosh': lambda: whoosh(.66), 'whooshS': lambda: whoosh(.4, 300, 1900, .42), 'click': click, 'pop': pop, 'tick': tick, 'label': label, 'mark': mark, 'pen': pen, 'paper': paper, 'card': card, 'riser': riser, 'hit': hit, 'type': typ}
LEAD = {'whoosh': .12, 'whooshS': .06, 'riser': 0, 'label': 0}          # start early so the peak meets the move
SOFT = {'whoosh', 'whooshS', 'label', 'card'}
v, sr = sf.read(os.path.join(work, 'voice.wav')); v = v if v.ndim == 1 else v.mean(1)
# voice: gentle low cut, level to about -16 dBFS RMS on speech, soft limiter
v = v - np.convolve(v, np.ones(960) / 960, 'same') * .85
h = int(.05 * SR); fr = v[:len(v) // h * h].reshape(-1, h); r = np.sqrt((fr ** 2).mean(1)); sp = r[r > np.percentile(r, 45)]; v = v * (10 ** (-17 / 20) / np.sqrt((sp ** 2).mean()))
v = np.tanh(v * 1.15) / 1.15
N = len(v); out = np.stack([v, v], 1); fx = np.zeros((N, 2)); cues = rj(os.path.join(work, 'cues.json')) if MODE != 'none' else []; cache = {}; used = 0
for c in cues:
    if MODE == 'soft' and c['k'] not in SOFT: continue
    key = c['k']; x = MAKE[key]() if key in ('tick', 'click', 'paper', 'pop') else cache.setdefault(key, MAKE[key]())
    i = int((c['t'] - LEAD.get(key, 0)) * SR)
    if i < 0: x = x[-i:]; i = 0
    j = min(N, i + len(x)); 
    if j <= i: continue
    fx[i:j] += x[:j - i] * 10 ** ((LEVEL[key] + c.get('g', 0) + SDB) / 20); used += 1
pk = np.max(np.abs(fx)) + 1e-9
if pk > .4: fx = np.tanh(fx / .4) * .4
mus = np.zeros((N, 2))
if MUSIC and MUSIC != 'none' and os.path.exists(os.path.expanduser(MUSIC)):
    tmp = os.path.join(work, 'mus48.wav'); ff(['-ss', opt('music-from', '0'), '-stream_loop', '-1', '-i', os.path.expanduser(MUSIC), '-t', f'{N / SR:.3f}', '-ac', '2', '-ar', str(SR), tmp]); m, _ = sf.read(tmp); m = m[:N]
    vr, mr = np.sqrt((v[np.abs(v) > .02] ** 2).mean()), np.sqrt((m ** 2).mean()) + 1e-9
    m = m * (vr / mr) * 10 ** ((MDB + 4) / 20); f = int(.6 * SR); m[:int(.15 * SR)] *= np.linspace(0, 1, int(.15 * SR))[:, None]; m[-f:] *= np.linspace(1, 0, f)[:, None]; mus[:len(m)] = m; os.remove(tmp)
out = out + fx + mus; raw = os.path.join(work, 'mix_raw.wav'); sf.write(raw, np.clip(out, -1, 1), SR, subtype='FLOAT')
import re, subprocess
from common import FFMPEG
r = subprocess.run([FFMPEG, '-hide_banner', '-i', raw, '-af', 'pan=stereo|c0=c0|c1=c1,ebur128', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='replace')
I = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr)[-1]); gain = LUFS - I
ff(['-i', raw, '-af', f'pan=stereo|c0=c0|c1=c1,volume={gain:.2f}dB,alimiter=limit=0.84:attack=3:release=60:level=false', '-ar', str(SR), '-c:a', 'pcm_s16le', os.path.join(work, 'mix.wav')])
print(f'loudness {I:.1f} -> {LUFS} LUFS (gain {gain:+.1f} dB)')
fr = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
print(f'mix: {used} sounds, voice {fr(v):.1f} dB, music {fr(mus):.1f} dB, fx peak {20 * np.log10(np.max(np.abs(fx)) + 1e-9):.1f} dBFS')

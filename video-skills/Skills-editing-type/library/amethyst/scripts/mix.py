"""Amethyst sound: the voice + a bed (the user's own track, or one made here in code) and soft effects made in code from the plan.

  mix.py <video dir> [--music file.wav] [--music-from s] [--no-bed] [--bed-db -15]
Reads work/plan.json (scenes, cues, cutSound) and work/voice.wav (48 kHz). Writes work/mix_raw.wav.
Automatic: a soft airy swell into every white-bloom cut (quiet: the style is calm). No ticks, no hits unless a cue asks.
Plan cues [[t, kind, {gain, dur, ...}]]: switch, bulb, static, ticks, bubbles, riser, boom, pop, shimmer, horn, under (low-passes the bed t..t+dur)
"""
import sys, json, argparse
from pathlib import Path
import numpy as np, soundfile as sf
a = argparse.ArgumentParser(); a.add_argument('dir'); a.add_argument('--music'); a.add_argument('--music-from', type=float, default=0)
a.add_argument('--no-bed', action='store_true'); a.add_argument('--bed-db', type=float, default=-17.0); a = a.parse_args()
D = Path(a.dir); SR = 48000; P = json.loads((D / 'work/plan.json').read_text(encoding='utf-8'))
N = int(P['dur'] * SR); R = np.random.default_rng(11)
db = lambda x: 10 ** (x / 20)
tt = lambda d: np.arange(int(d * SR)) / SR

def band(x, lo=None, hi=None, order=4):
    """FFT band-pass with soft Butterworth-like slopes."""
    n = len(x); F = np.fft.rfft(x, n * 2); f = np.fft.rfftfreq(n * 2, 1 / SR); H = np.ones_like(f)
    if hi: H = H / np.sqrt(1 + (f / hi) ** (2 * order))
    if lo: H = H / np.sqrt(1 + (lo / np.maximum(f, 1e-6)) ** (2 * order))
    return np.fft.irfft(F * H, n * 2)[:n]
def pan(x, p):     # p -1..1 number or array
    th = (np.asarray(p) + 1) * np.pi / 4
    return np.stack([x * np.cos(th), x * np.sin(th)], 1)
def add(buf, x, t, g=1.0):
    i = int(t * SR); x = x if x.ndim == 2 else np.stack([x, x], 1)
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), len(buf) - i)
    if n > 0: buf[i:i + n] += x[:n] * g
def sweep(d, f0, f1, e=1.0):
    k = (tt(d) / d) ** e; f = f0 * (f1 / f0) ** k; return np.sin(2 * np.pi * np.cumsum(f) / SR)
def verb(x, d=1.6, bright=5000, g=0.3):
    ir = R.normal(0, 1, (int(d * SR), 2)) * np.exp(-tt(d) * 5.2 / d)[:, None]
    ir = np.stack([band(ir[:, c], 180, bright, 2) for c in (0, 1)], 1); ir /= np.sqrt((ir ** 2).sum(0)) + 1e-9
    n = len(x) + len(ir); out = np.stack([np.fft.irfft(np.fft.rfft(x[:, c], n) * np.fft.rfft(ir[:, c], n), n)[:len(x)] for c in (0, 1)], 1)
    return x + out * g

# ------------------------------------------------------------ bed
end = P.get('cutSound', P['dur'])
def bed():
    b = np.zeros((N, 2)); beat = 60 / 80; t = np.arange(N) / SR
    chords = [[146.8, 220.0, 293.7, 349.2], [116.5, 233.1, 293.7, 349.2], [98.0, 196.0, 293.7, 392.0], [110.0, 220.0, 277.2, 329.6]]
    L = beat * 4; pad = np.zeros(N)
    for i in range(int(P['dur'] / L) + 1):
        c = chords[i % 4]; s0 = i * L; env = np.clip((t - s0) / 0.9, 0, 1) * np.clip((s0 + L + 0.5 - t) / 0.9, 0, 1)
        if env.max() <= 0: continue
        for f in c + [c[0] / 2]:
            for det in (0.9965, 1.0, 1.0035):
                ph = (t * f * det + R.random()) % 1; pad += (2 * ph - 1) * env * (0.5 if f > 250 else 0.8)
    pad = band(pad, 60, 620, 3); pad *= 0.8 + 0.2 * np.sin(2 * np.pi * t / 5.1)
    pad /= np.abs(pad).max() + 1e-9
    b += pan(pad, 0) * 0.5
    pl = np.zeros((N, 2)); k = 0                                   # felt plucks, eighths
    while k * beat / 2 < P['dur']:
        c = chords[int(k * beat / 2 / L) % 4]; pat = [0, 2, 3, 1, 2, 3, 1, 2]; f = c[pat[k % 8]] * (2 if k % 3 else 1)
        d = 0.9; x = sum(np.sin(2 * np.pi * f * h * tt(d)) * np.exp(-tt(d) * (5 + 4 * h)) / h ** 1.6 for h in (1, 2, 3, 4)); x *= np.minimum(1, tt(d) / 0.004)
        add(pl, pan(x, 0.45 * (-1) ** k), k * beat / 2, 0.16 * (1.0 if k % 2 == 0 else 0.7)); k += 1
    b += verb(pl, 1.8, 4200, 0.6)
    k = 0
    while k * beat < P['dur']:                                     # heartbeat sub on 1 and the 'and' of 2
        for o, g in ((0, 1.0), (1.5, 0.6)):
            if k % 4 == 0 or o == 0 and k % 2 == 0:
                x = sweep(0.42, 88, 46) * np.exp(-tt(0.42) * 9); add(b, x, k * beat + o * beat, 0.42 * g)
        h = band(R.normal(0, 1, int(0.07 * SR)), 7000, 14000, 2) * np.exp(-tt(0.07) * 60)
        add(b, pan(h, 0.2), k * beat + beat / 2, 0.05); k += 1
    return b
if a.no_bed: B = np.zeros((N, 2))
elif a.music:
    m, sr = sf.read(a.music, always_2d=True); m = m[int(a.music_from * sr):]
    if sr != SR: idx = np.arange(int(len(m) * SR / sr)) * sr / SR; m = np.stack([np.interp(idx, np.arange(len(m)), m[:, c]) for c in range(m.shape[1])], 1)
    m = m if m.shape[1] == 2 else np.repeat(m, 2, 1); B = np.zeros((N, 2)); n = min(N, len(m)); B[:n] = m[:n]
else: B = bed()
B *= db(a.bed_db) / (np.sqrt((B ** 2).mean()) + 1e-9) * db(-6)

# ------------------------------------------------------------ effects
X = np.zeros((N, 2))
def whoosh(d, dirn, t, g):
    n = int(d * SR); peak = 0.45; k = np.arange(n) / n
    env = np.where(k < peak, (k / peak) ** 2.6, ((1 - k) / (1 - peak)) ** 1.7)
    nz = R.normal(0, 1, n); lo = band(nz, 180, 900, 2); hi = band(nz, 900, 5200, 2); x = (lo * 1.1 + hi * (0.25 + 0.75 * env)) * env
    x /= np.abs(x).max() + 1e-9; p = {'right': np.linspace(-.8, .8, n), 'left': np.linspace(.8, -.8, n)}.get(dirn, np.zeros(n))
    add(X, pan(x, p), t - d * peak, g)
def thump(t, g, f0=120, f1=42, d=0.5): add(X, sweep(d, f0, f1, 0.6) * np.exp(-tt(d) * 8) * np.minimum(1, tt(d) / .003), t, g)
def click(t, g, f=1800):
    x = np.sin(2 * np.pi * f * tt(.03)) * np.exp(-tt(.03) * 180) + band(R.normal(0, 1, int(.03 * SR)), 2000, 9000, 2) * np.exp(-tt(.03) * 260); add(X, x, t, g)
S = P['scenes']
def air(t, g, d=0.55):                                             # the white bloom: breathy air that swells into the cut and blooms out
    n = int(d * SR); k = np.arange(n) / n; pk = 0.42; env = np.where(k < pk, (k / pk) ** 2.2, ((1 - k) / (1 - pk)) ** 2.4)
    nz = R.normal(0, 1, (n, 2)); x = np.stack([band(nz[:, c], 1800, 11000, 2) * 0.7 + band(nz[:, c], 500, 1800, 2) * 0.3 for c in (0, 1)], 1) * env[:, None]
    x /= np.abs(x).max() + 1e-9; add(X, verb(x, 1.4, 9000, 0.35), t - d * pk, g)
for i, s in enumerate(S):
    if i == 0: air(0.18, 0.10, 0.5); continue
    if s['t0'] >= end - 0.02: continue
    air(s['t0'], 0.12 if (s.get('in') or {}).get('dir') is None else 0.15)
under = []
for c in P.get('cues', []):
    t, kind, o = c[0], c[1], (c[2] if len(c) > 2 else {}); g = o.get('gain', 1); d = o.get('dur', 1)
    if kind == 'switch': click(t, .5 * g, 900); click(t + .045, .35 * g, 1500); thump(t, .25 * g, 180, 70, .2); add(X, np.sin(2*np.pi*100*tt(d)) * np.exp(-tt(d)*3) * .5 + np.sin(2*np.pi*200*tt(d))*np.exp(-tt(d)*4)*.3, t, .10 * g)
    elif kind == 'bulb':
        x = np.zeros(int(.5 * SR))
        for a0, a1 in ((0, .05), (.1, .15), (.2, .5)): i0, i1 = int(a0 * SR), int(a1 * SR); x[i0:i1] = np.sign(np.sin(2*np.pi*100*np.arange(i1-i0)/SR)) * .5 + R.normal(0, .5, i1-i0)
        add(X, band(x, 300, 5000, 2) * np.exp(-tt(.5) * 3), t, .16 * g); add(X, np.sin(2*np.pi*2960*tt(.6)) * np.exp(-tt(.6)*7), t, .035 * g)
    elif kind == 'static':
        x = band(R.normal(0, 1, int(d * SR)), 900, 8500, 2) * (0.6 + 0.4 * (R.random(int(d * SR)) > .5)); x *= np.minimum(1, tt(d)/.01) * np.clip((d - tt(d)) / .12, 0, 1); add(X, pan(x, o.get('pan', 0)), t, .10 * g); add(X, np.sin(2*np.pi*15000*tt(d))*.2, t, .01)
    elif kind == 'ticks':
        x, dt, n = 0.0, o.get('from', .26), 0
        while x < d: click(t + x, (.30 if n % 2 == 0 else .22) * g, 3100 if n % 2 == 0 else 2500); x += dt; dt = max(o.get('to', .05), dt * o.get('rate', .86)); n += 1
    elif kind == 'bubbles':
        for _ in range(int(d * 9)):
            q = R.random() * d; f = R.uniform(380, 1100); e = R.uniform(.05, .11); add(X, pan(sweep(e, f, f * 1.9) * np.sin(np.pi * np.clip(tt(e) / e, 0, 1)) ** 2, R.uniform(-.7, .7)), t + q, .07 * g * R.uniform(.4, 1))
    elif kind == 'riser':
        k = tt(d) / d; x = band(R.normal(0, 1, len(k)), 400, 7000, 2) * k ** 2.4 * .6 + sweep(d, 90, 720) * k ** 2 * .22 + sweep(d, 91.5, 733) * k ** 2 * .22; add(X, pan(x, np.sin(k * 9) * .4), t, .5 * g)
    elif kind == 'boom':
        y = np.zeros((int(2.6 * SR), 2)); x = sweep(1.6, 110, 30, .5) * np.exp(-tt(1.6) * 2.6); add(y, x, 0, 1.0); add(y, band(R.normal(0, 1, int(.5 * SR)), 40, 900, 2) * np.exp(-tt(.5) * 10), 0, .5); add(X, verb(y, 2.4, 1800, .5), t, .72 * g)
    elif kind == 'shimmer':
        y = np.zeros((int(2 * SR), 2))
        for f in (1174.7, 1760, 2349.3, 2637, 3520): add(y, pan(np.sin(2*np.pi*f*tt(1.6)) * np.exp(-tt(1.6)*2.8) * np.minimum(1, tt(1.6)/.12), R.uniform(-.6, .6)), R.random()*.15, .12)
        add(X, verb(y, 2, 9000, .7), t, .35 * g)
    elif kind == 'horn':
        y = sum(np.sign(np.sin(2*np.pi*f*tt(d))) for f in (146.8, 220, 293.7)) / 3; y = band(y, 350, 2600, 3) * np.minimum(1, tt(d)/.03) * np.clip((d-tt(d))/.2, 0, 1); cr = (R.random(len(y)) > .9992) * R.normal(0, 3, len(y)); add(X, pan(y + band(cr, 1000, 9000, 1), .35), t, .10 * g)
    elif kind == 'pop': add(X, sweep(.09, 300, 900) * np.exp(-tt(.09) * 40), t, .28 * g)
    elif kind == 'drop': add(X, sweep(d, 520, 70, .7) * np.clip(tt(d)/d, 0, 1) ** .5 * np.clip((d-tt(d))/.06, 0, 1), t, .12 * g)
    elif kind == 'under': under.append((t, t + d))
for t0, t1 in under:                                               # underwater: only the lows of the bed come through
    t = np.arange(N) / SR; k = np.clip((t - t0) / .12, 0, 1) * np.clip((t1 - t) / .12, 0, 1); lowB = np.stack([band(B[:, c], None, 300, 3) for c in (0, 1)], 1) * 1.7; B = B * (1 - k)[:, None] + lowB * k[:, None]
# ------------------------------------------------------------ voice, ducking, the sudden silence
v, sr = sf.read(D / 'work/voice_fx.wav' if (D / 'work/voice_fx.wav').exists() else D / 'work/voice.wav', always_2d=True); assert sr == SR
v = v.mean(1); V = np.zeros(N); i = int(P.get('vo', 0) * SR); n = min(len(v), N - i); V[i:i + n] = v[:n]
act = np.abs(V); w = int(.02 * SR); env = np.convolve(act, np.ones(w) / w, 'same'); on = (env > db(-38)).astype(float)
g = np.convolve(on, np.hanning(int(.30 * SR)) / np.hanning(int(.30 * SR)).sum(), 'same'); duck = 1 - g * (1 - db(-6))
B = B * duck[:, None]
fade = np.ones(N); ie = int(end * SR); fade[ie:] = np.exp(-np.arange(N - ie) / (SR * .012)); B *= fade[:, None]
rms = np.sqrt((V[on > 0] ** 2).mean()) if on.any() else .1; V *= db(-17) / rms
out = np.stack([V, V], 1) + B + X * 0.9
tail = np.ones(N); tail[-int(.25 * SR):] = np.linspace(1, 0, int(.25 * SR)); out *= tail[:, None]
if P.get('endWhite'):                                              # the bed breathes out with the white
    t = np.arange(N) / SR; k = np.clip((t - P['endWhite']) / max(.1, P['dur'] - P['endWhite']), 0, 1); out *= (1 - 0.85 * k * k)[:, None]
pk = np.abs(out).max(); out = out / max(1, pk / .98)
sf.write(D / 'work/mix_raw.wav', out, SR, subtype='PCM_24'); sf.write(D / 'work/fx_only.wav', np.clip(X, -1, 1), SR)
print(f'mix_raw.wav {P["dur"]:.1f}s  voice {20*np.log10(np.sqrt((V[on>0]**2).mean())):.1f} dB  bed {20*np.log10(np.sqrt((B[:ie]**2).mean())):.1f} dB  fx peak {np.abs(X).max():.2f}')

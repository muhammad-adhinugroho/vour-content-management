#!/usr/bin/env python3
"""Papercut sounds, made in code: every effect in sfx/ is synthesised here (sine sweeps, filtered noise, bells),
so they're free to use anywhere. Re-run to rebuild them: python make_sfx.py [outdir]   (default: ../sfx)
Each file's hit sits at the offset mix.py expects (the OFF table), 48 kHz mono, 32-bit float."""
import os, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 48000
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sfx')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(11)


def t_(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.normal(0, 1, int(d * SR))
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'bandpass', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'lowpass', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'highpass', fs=SR, output='sos'), x)


def sweep(f0, f1, d, curve=6.0):
    """Sine whose pitch falls (or rises) exponentially from f0 to f1 over d seconds."""
    t = t_(d)
    f = f1 + (f0 - f1) * np.exp(-curve * t / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def env(n, a, d):
    """Attack a seconds, then exponential decay with time constant d."""
    t = np.arange(n) / SR
    e = np.exp(-t / d)
    k = max(1, int(a * SR)); e[:k] *= np.linspace(0, 1, k)
    return e


def pad(x, d):
    y = np.zeros(int(d * SR)); y[:min(len(x), len(y))] = x[:len(y)]; return y


def at(x, offset):
    """Put silence/pre-roll before the hit so the transient lands at `offset` seconds."""
    return np.concatenate([np.zeros(int(offset * SR)), x])


def sat(x, drive=2.0): return np.tanh(drive * x) / np.tanh(drive)


def kick(f0, f1, d, tau):
    return sweep(f0, f1, d, 8) * env(int(d * SR), 0.002, tau)


def crack(d=0.03, lo=1500, hi=9000):
    return bp(noise(d), lo, hi) * env(int(d * SR), 0.0005, d / 4)


def boom(f0, f1, d, tau):
    body = sat(kick(f0, f1, d, tau) * 0.9 + pad(lp(noise(0.08), 200) * env(int(0.08 * SR), 0.001, 0.02) * 0.6, d), 1.6)
    return body


def swell(d, lo=300, hi=3000):
    """Filtered noise that rises into the hit (a short reverse-swell)."""
    n = noise(d); t = t_(d)
    y = bp(n, lo, hi) * (t / d) ** 3
    return y


def riser(d, f0=200, f1=2400):
    t = t_(d); n = noise(d)
    centre = f0 * (f1 / f0) ** (t / d)
    # moving band: crossfade a few fixed bands as the centre climbs
    bands = [(f0 * 2 ** k, f0 * 2 ** (k + 1)) for k in range(int(np.log2(f1 / f0)) + 1)]
    y = np.zeros_like(n)
    for lo, hi in bands:
        w = np.exp(-((np.log2(centre) - np.log2((lo + hi) / 2)) ** 2) / 0.5)
        y += bp(n, lo, min(hi, SR / 2 - 100)) * w
    tone = sweep(f1 / 4, f0 / 2, d, 3)[::-1] * 0.15
    return (y + tone) * (t / d) ** 2


def bell(f, d=0.7):
    t = t_(d)
    y = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / (tau * d))
            for r, a, tau in [(1, 1.0, 0.6), (2.76, 0.45, 0.35), (5.40, 0.25, 0.2), (8.93, 0.12, 0.12)])
    return y * env(len(t), 0.001, 10)


def square(f, d):
    t = t_(d); return np.sign(np.sin(2 * np.pi * f * t)) * env(len(t), 0.002, d)


S = {}
# pops: a quick pitch-drop on every word
for k, (f0, f1, tau) in enumerate([(820, 210, 0.045), (720, 190, 0.05), (900, 240, 0.04), (650, 180, 0.055), (780, 220, 0.045)], 1):
    x = sweep(f0, f1, 0.09, 7) * env(int(0.09 * SR), 0.0015, tau)
    x += 0.25 * sweep(2 * f0, 2 * f1, 0.09, 7) * env(int(0.09 * SR), 0.001, tau / 2)
    S[f'pop_{k}'] = at(x, 0.008)
# clicks: bars, prints landing
for k, (lo, hi, tone) in enumerate([(2500, 9000, 3200), (2000, 7000, 2600), (3000, 11000, 4100), (1800, 6000, 2200)], 1):
    x = pad(crack(0.012, lo, hi), 0.11) + pad(np.sin(2 * np.pi * tone * t_(0.03)) * env(int(0.03 * SR), 0.0003, 0.006) * 0.5, 0.11)
    S[f'click_{k}'] = at(x, 0.01)
# booms under card changes: a soft swell into a sub hit
for k, (off, f0, f1, tau) in enumerate([(0.35, 95, 38, 0.32), (0.33, 110, 42, 0.26), (0.37, 85, 34, 0.38)], 1):
    S[f'boom_{k}'] = np.concatenate([swell(off, 200, 1800) * 0.25, boom(f0, f1, 0.8, tau)])
S['thump'] = at(sat(kick(140, 48, 0.3, 0.07) + pad(crack(0.02, 800, 4000) * 0.3, 0.3), 1.4), 0.05)
S['mask_hit'] = at(sat(kick(160, 45, 0.5, 0.11) + pad(crack(0.05, 1200, 10000) * 0.8, 0.5)
                       + pad(bell(1800, 0.4) * 0.12, 0.5), 1.8), 0.05)
S['drop'] = at(sat(kick(120, 32, 1.8, 0.5) * 1.0 + pad(crack(0.06, 600, 8000) * 0.7, 1.8)
                   + pad(lp(noise(0.4), 300) * env(int(0.4 * SR), 0.001, 0.12) * 0.5, 1.8), 2.2), 0.004)
wb = swell(0.16, 500, 6000) * 0.8
S['whoosh_boom'] = np.concatenate([wb, boom(100, 40, 0.6, 0.22)])
S['ding'] = bell(1320, 0.55)
bl = np.concatenate([pad(square(f, 0.035) * 0.35, 0.06) for f in rng.choice([880, 1175, 1568, 1319, 988, 1760], 9)])
S['bleeps'] = lp(bl, 6000)
g = []
for _ in range(14):
    d = rng.uniform(0.008, 0.03)
    seg = noise(d) if rng.random() < 0.5 else square(rng.choice([300, 600, 1200, 2400]), d)
    seg = np.round(seg * 4) / 4  # crushed
    g += [seg * rng.uniform(0.3, 0.8), np.zeros(int(rng.uniform(0.0, 0.015) * SR))]
S['glitch'] = hp(np.concatenate(g), 200)
# risers: kept so old cue sheets still run (Papercut doesn't use risers)
S['prerise'] = np.concatenate([riser(1.25), np.zeros(int(0.05 * SR))])
S['swish'] = np.concatenate([riser(0.52, 600, 6000), np.zeros(int(0.02 * SR))])
S['riser_drop'] = np.concatenate([riser(2.88), S['drop'][int(0.004 * SR):]])

# loudest 50 ms of each sound (dB RMS), set so the cue gains in mix.py keep the same balance
RMS50 = {'bleeps': -26.8, 'boom_1': -7.3, 'boom_2': -8.3, 'boom_3': -7.3, 'click_1': -37.2, 'click_2': -40.2,
         'click_3': -42.9, 'click_4': -32.0, 'ding': -36.6, 'drop': -11.8, 'glitch': -41.4, 'mask_hit': -9.1,
         'pop_1': -20.9, 'pop_2': -21.8, 'pop_3': -21.8, 'pop_4': -19.1, 'pop_5': -25.1, 'prerise': -14.3,
         'riser_drop': -11.7, 'swish': -13.6, 'thump': -9.7, 'whoosh_boom': -8.7}


def rms50(x):
    h = int(0.05 * SR)
    return 20 * np.log10(max(np.sqrt(np.mean(x[i:i + h] ** 2)) for i in range(0, max(1, len(x) - h), h // 4)) + 1e-12)


for name, x in S.items():
    x = np.asarray(x, np.float64)
    fade = int(0.01 * SR); x[-fade:] *= np.linspace(1, 0, fade)
    x *= 10 ** ((RMS50[name] - rms50(x)) / 20)
    pk = np.max(np.abs(x))
    if pk > 0.89: x *= 0.89 / pk          # never above -1 dBFS
    wavfile.write(os.path.join(OUT, f'{name}.wav'), SR, x.astype(np.float32))
print(f'{len(S)} sounds -> {os.path.abspath(OUT)}')

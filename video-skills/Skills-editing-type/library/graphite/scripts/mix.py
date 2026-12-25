#!/usr/bin/env python3
"""Graphite mix: the user's voice + their music bed + sounds made here in code (no samples, nothing to license).
Every cue comes from the plan (work/plan.json, written by `graphite.mjs mix` from comp/assets/plan.js):
  - a burst of 4 soft clicks ~70 ms apart as a card's first title word lands (~0.17 s after the cut), 3 as the first
    caption after a cut back to the face lands, 3 on every card subtitle
  - a short tonal pop when a card's 3D object lands (per object: OBJ_POP)
  - a thin high shimmer under every red glow word (caption styles r and R), softer under white glow script (w)
  - object sounds: calendar tear-offs, the view counter ticking, clock ticks racing then the bell on clockRing
  - the bed ~20 dB under the voice, out on plan.drops, faded over the last second
Measured on the reference reel (reference/style.md): clicks/pops/shimmer only, no booms, no whooshes, bed 21.6 dB under.
Writes work/mix_raw.wav (peak <= -0.45 dBFS). graphite.mjs finish brings it to -12 LUFS, -1 dBTP.
Usage: python -X utf8 -I mix.py <video dir> [--music <wav>] [--music-from 30]"""
import json, os, sys
import numpy as np, soundfile as sf

args = sys.argv[1:]
P = os.path.abspath(args[0] if args and not args[0].startswith('--') else '.')
def opt(n, d):
    return args[args.index('--' + n) + 1] if '--' + n in args else d
MUSIC = os.path.expanduser(opt('music', ''))   # the user's own bed (graphite.mjs mix turns any format into work/music.wav); none = voice + sounds only
MUSIC_FROM = float(opt('music-from', 30.0))
PLAN = json.load(open(os.path.join(P, 'work/plan.json'), encoding='utf-8'))
SR = 48000
DUR = float(PLAN['dur'])
N = int(DUR * SR)
BED_UNDER = float(PLAN.get('bedUnder', 20.0))
rng = np.random.default_rng(7)
out = np.zeros((N, 2))
fx = np.zeros((N, 2))
OBJ_POP = {'tag': [0.26], 'free': [0.24], 'calendar': [0.18], 'phone': [0.18], 'tiles': [0.04, 0.13, 0.22],
           'clock': [0.17], 'card': [0.15], 'eyes': [0.10]}


def T(d): return np.arange(int(d * SR)) / SR


def hp(x, a=0.85):
    y = np.zeros_like(x); p = 0.0; q = 0.0
    for i, v in enumerate(x):
        p = a * (p + v - q); q = v; y[i] = p
    return y


def place(buf, x, t, g_db=0.0, pan=0.0):
    if x.ndim == 1:
        l, r = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
        x = np.stack([x * l * 1.414, x * r * 1.414], 1)
    i = int(t * SR)
    if i >= N or i < 0: return
    j = min(N, i + len(x))
    buf[i:j] += x[:j - i] * 10 ** (g_db / 20)


def click():
    t = T(0.03)
    n = hp(rng.standard_normal(len(t)), 0.6) * np.exp(-t / 0.0025)
    s = np.sin(2 * np.pi * rng.uniform(1800, 2600) * t) * np.exp(-t / 0.009) * 0.5
    return (n * 0.6 + s) * 0.5


def burst(t0, n=4, gap=0.072, g=-14):
    for k in range(n):
        place(fx, click(), t0 + k * gap + rng.uniform(-0.006, 0.006), g + rng.uniform(-2.5, 1.0), rng.uniform(-0.4, 0.4))


def pop(f0=420, f1=760):
    t = T(0.22)
    f = f0 + (f1 - f0) * (1 - np.exp(-t / 0.025))
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = (1 - np.exp(-t / 0.002)) * np.exp(-t / 0.06)
    return (np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)) * env * 0.5


def shimmer(d=0.9):
    t = T(d)
    env = np.minimum(1, t / 0.05) * np.exp(-t / (d * 0.45))
    trem = 0.75 + 0.25 * np.sin(2 * np.pi * 9 * t)
    s = sum(a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) for f, a in ((3520, 1), (5280, 0.6), (7040, 0.35), (2640, 0.4)))
    return s * env * trem * 0.25


def paper():
    t = T(0.12)
    n = hp(hp(rng.standard_normal(len(t)), 0.9), 0.9)
    return n * np.minimum(1, t / 0.008) * np.exp(-t / 0.03) * 0.35


def tick():
    t = T(0.02)
    return (np.sin(2 * np.pi * 1300 * t) * np.exp(-t / 0.004) + hp(rng.standard_normal(len(t)), 0.5) * np.exp(-t / 0.0015) * 0.4) * 0.5


def bell(d=1.1):
    t = T(d)
    s = np.zeros(len(t))
    parts = ((2093, 1), (3310, 0.7), (4870, 0.5), (6610, 0.3), (8200, 0.15))
    for k in range(int(d * 22)):
        i = int(k / 22 * SR); tt = t[: len(t) - i]
        s[i:] += sum(a * np.sin(2 * np.pi * f * tt) for f, a in parts) * np.exp(-tt / 0.05) * (0.6 + 0.4 * ((k % 2) == 0))
    return s * np.minimum(1, t / 0.01) * np.exp(-t / 0.55) * 0.12


# ---------------------------------------------------------------- the asset kit's objects: every sound from the plan's own times
def typing(t0, n, cps, g=-25):
    for k in range(0, n, 2): place(fx, tick(), t0 + k / cps + rng.uniform(-0.008, 0.008), g + rng.uniform(-2, 1), rng.uniform(-0.2, 0.2))


def pop_at(t, k=0, g=-12):
    place(fx, pop(380 + 60 * k + rng.uniform(-30, 30), 700 + 100 * k + rng.uniform(-40, 60)), t, g, rng.uniform(-0.2, 0.2))


def kit_sounds(c):
    o, a = c.get('obj'), c['on']
    if o == 'logos':
        for k, (_, t) in enumerate(c['logos']): pop_at(max(a, t) + 0.04, k)
    elif o in ('model', 'laptop', 'mobile', 'recording', 'browser', 'code', 'terminal', 'repo'): pop_at(a + 0.1)
    if o in ('browser', 'code', 'terminal', 'repo'):
        w = c['win']
        for _, t in w.get('focus', []): burst(t, 2, 0.06, -18)
        for f in w.get('facts', []): burst(f[2] if len(f) > 2 else a + 0.2, 1, 0.06, -15)
        for l in w.get('lines', []):
            t = l[1] if len(l) > 1 else a
            if o == 'code' or l[0].startswith('$ '): typing(t, len(l[0].strip()), w.get('cps', 38))
            else: burst(t, 1, 0.06, -18)
    if o == 'prop':
        p = c['prop']; k = p['id']; at = p.get('at')
        for i, t in enumerate(p.get('times', [a]) if k == 'battery' else [a]): pop_at(max(a, t) + 0.1, i)
        if k == 'battery':
            for t in p.get('times', [a]):
                for i in range(5): place(fx, tick(), max(a, t) + 0.12 + i * p.get('fill', 0.5) / 5, -19)
        elif k == 'reset':
            for i in range(5): place(fx, tick(), a + 0.3 + i * 0.13, -19)
        elif k == 'calendar':
            n = p['day'] - p.get('from', max(1, p['day'] - 10)) + 1; t0 = at if at is not None else a + 0.25
            for i in range(n - 1): place(fx, paper(), t0 + p.get('over', 0.7) * ((i + 1) / max(1, n - 1)) ** 0.75, -15 + rng.uniform(-2, 1), rng.uniform(-0.3, 0.3))
        elif k == 'prompt': typing(at if at is not None else a + 0.2, len(p.get('text', '')), p.get('cps', 26))
        elif k == 'branch':
            for i in range(6): place(fx, click(), (at if at is not None else a + 0.2) + i * 0.2, -15)
        elif k in ('key', 'folder', 'package'): burst(at if at is not None else a + {'key': 0.7, 'folder': 0.45, 'package': 0.6}[k], 2, 0.09, -12)


# ---------------------------------------------------------------- cues from the plan
cards = PLAN['cards']; caps = PLAN['caps']
in_card = lambda t: any(c['on'] <= t < c['off'] for c in cards)
for c in cards:
    burst(c['title'][0][1] + 0.17, 4, 0.07, -13)      # on the first title word, as it darkens (reel: clicks ~0.2 s after the cut)
    if c.get('sub'): burst(c['sub'][0][1], 3, 0.08, -17)
    for k, dt in enumerate(OBJ_POP.get(c.get('obj'), [])):
        place(fx, pop(380 + 60 * k + rng.uniform(-30, 30), 700 + 100 * k + rng.uniform(-40, 60)), c['on'] + dt, -12, rng.uniform(-0.2, 0.2))
    o, a = c.get('obj'), c['on']
    if o == 'calendar':
        Np = 12
        for k in range(Np - 1):
            place(fx, paper(), a + 0.22 + 1.5 * ((k + 1) / Np) ** 0.75, -15 + rng.uniform(-2, 1), rng.uniform(-0.3, 0.3))
    if o == 'phone':
        tt = a + 0.12
        while tt < a + 1.53:
            place(fx, tick(), tt, -24, 0.2); tt += 0.035 + 0.12 * ((tt - a - 0.12) / 1.41) ** 2
    if o == 'clock':
        ring = a + float(PLAN.get('clockRing', 1.2)); tt = a + 0.25
        while tt < ring - 0.05:
            place(fx, tick(), tt, -19); tt += max(0.045, 0.16 * max(0.0, 1 - (tt - a - 0.25) / max(0.3, ring - a - 0.35)) ** 1.5)
        place(fx, bell(1.1), ring, -9)
    kit_sounds(c)
face_on = sorted({g['on'] for g in caps if not in_card(g['on']) and (g['on'] < 0.05 or in_card(g['on'] - 0.05))})
for t in face_on: burst(t + 0.15, 3, 0.075, -17)
for g in caps:
    for line in g['lines']:
        for w in line:
            st = w[2] if len(w) > 2 else 's'
            if st == 'R': place(fx, shimmer(1.0), w[1], -20)
            elif st == 'r': place(fx, shimmer(1.3), w[1], -24)
            elif st == 'w': place(fx, shimmer(1.3), w[1], -27)

# ---------------------------------------------------------------- voice, bed, sum
def act_db(x):
    h = int(0.05 * SR); x = x if x.ndim == 1 else x.mean(1)
    r = np.array([np.sqrt(np.mean(x[i:i + h] ** 2)) for i in range(0, len(x) - h, h)]); r = r[r > np.percentile(r, 40)]
    return 20 * np.log10(np.mean(r) + 1e-9)


voice, vsr = sf.read(os.path.join(P, 'work/voice.wav'))
assert vsr == SR, 'voice.wav must be 48 kHz (graphite.mjs prep writes it that way)'
voice = voice if voice.ndim == 1 else voice.mean(1)
place(out, voice * 10 ** ((-18 - act_db(voice)) / 20), 0.0)

if MUSIC and os.path.exists(MUSIC):
    info = sf.info(MUSIC)
    start = int(min(MUSIC_FROM, max(0, info.duration - DUR - 1)) * info.samplerate)
    bed, bsr = sf.read(MUSIC, start=start, frames=int((DUR + 1) * info.samplerate))
    if bed.ndim == 1: bed = np.stack([bed, bed], 1)
    if bsr != SR:
        idx = np.arange(0, len(bed), bsr / SR); bed = np.stack([np.interp(idx, np.arange(len(bed)), bed[:, c]) for c in (0, 1)], 1)
    bed = np.pad(bed[:N], ((0, max(0, N - len(bed))), (0, 0)))
    bed = bed * 10 ** ((-18 - BED_UNDER - act_db(bed)) / 20)
    g = np.ones(N); f = int(0.04 * SR)
    for a, b in PLAN.get('drops', []):
        i, j = int(a * SR), int(b * SR)
        g[i:j] = 0; g[max(0, i - f):i] = np.linspace(1, 0, i - max(0, i - f)); g[j:j + f] = np.linspace(0, 1, len(g[j:j + f]))
    fi = int(0.05 * SR); g[:fi] *= np.linspace(0, 1, fi)
    fo = int(1.0 * SR); g[N - fo:] *= np.linspace(1, 0, fo) ** 1.5
    out += bed * g[:, None]
else:
    print('no music bed: voice + sounds only (add --music <file> for a bed under the voice)')
out += fx * 10 ** (-1 / 20)
pk = np.abs(out).max()
if pk > 0.95: out *= 0.95 / pk
sf.write(os.path.join(P, 'work/mix_raw.wav'), out, SR, subtype='PCM_24')
print(f'mix_raw.wav: {DUR:.2f} s, bed {BED_UNDER} dB under the voice, peak {20 * np.log10(np.abs(out).max()):.2f} dBFS')

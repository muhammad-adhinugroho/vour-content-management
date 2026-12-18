"""Cortex sound: the voice + an optional music bed ~13 dB under it + small effects made in code on the picture's events
-> work/mix.wav (-14 LUFS, true peak -1.5 dB). Every effect is synthesised here (no sound files).
Usage: python -X utf8 -I mix.py <video dir> [--music <wav>] [--bed-db 13] [--no-bed]   (cortex.mjs mix runs it)"""
import numpy as np, soundfile as sf, subprocess, os, sys, json, re
P = os.path.abspath(sys.argv[1]); WK = os.path.join(P, 'work'); FF = os.environ.get('CORTEX_FFMPEG') or 'ffmpeg'
def opt(n, d): return sys.argv[sys.argv.index('--' + n) + 1] if '--' + n in sys.argv else d
PLAN = json.load(open(os.path.join(P, 'plan.json'), encoding='utf-8')); SR = 48000; DUR = float(PLAN['dur']); N = int(DUR * SR)
SC = sorted(PLAN['scenes'], key=lambda s: s['t0'])
for k, s in enumerate(SC): s['t1'] = float(s.get('t1', SC[k + 1]['t0'] if k + 1 < len(SC) else DUR))
rng = np.random.default_rng(3)
v, sr = sf.read(os.path.join(WK, 'voice.wav'), dtype='float32'); v = v if v.ndim == 1 else v.mean(1)
if sr != SR: v = np.interp(np.arange(0, len(v), sr / SR), np.arange(len(v)), v).astype(np.float32)
end = int(min(float(PLAN.get('voice_end', DUR)), len(v) / SR, DUR) * SR); v = v[:end].copy(); f = int(.06 * SR); v[-f:] *= np.linspace(1, 0, f)
voice = np.zeros(N, np.float32); voice[:len(v)] = v
def rms_db(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
act = voice[np.abs(voice) > 0.003]; act = act if len(act) > SR // 10 else voice + 1e-4
bed = np.zeros(N, np.float32); music = opt('music', None)
if music and '--no-bed' not in sys.argv:
    b, bsr = sf.read(music, dtype='float32'); b = b if b.ndim == 1 else b.mean(1)
    if bsr != SR: b = np.interp(np.arange(0, len(b), bsr / SR), np.arange(len(b)), b).astype(np.float32)
    k0 = int(float(opt('music-from', '0')) * SR); b = b[k0:]; bed[:min(N, len(b))] = b[:N]
    bed *= 10 ** ((rms_db(act) - float(opt('bed-db', '13')) - rms_db(bed[:max(end, SR)])) / 20)
    fo = int(.5 * SR); bed[N - fo:] *= np.linspace(1, 0, fo) ** 2
fx = np.zeros(N, np.float32)
def add(t, s, g=1.):
    i = int(t * SR)
    if i < 0 or i >= N: return
    s = s[:N - i]; fx[i:i + len(s)] += s * g
def env(n, a=.003, d=None):
    e = np.ones(n, np.float32); ka = max(1, int(a * SR)); e[:ka] = np.linspace(0, 1, ka); e *= np.exp(-np.arange(n) / (d * SR)) if d else 1; return e
def bandnoise(n, lo, hi):
    x = rng.normal(0, 1, n).astype(np.float32); X = np.fft.rfft(x); fr = np.fft.rfftfreq(n, 1 / SR); X[(fr < lo) | (fr > hi)] = 0; y = np.fft.irfft(X, n).astype(np.float32); return y / (np.abs(y).max() + 1e-9)
def crack(): n = int(.12 * SR); return bandnoise(n, 900, 6000) * env(n, .001, .025) * .8 + np.sin(2 * np.pi * 70 * np.arange(n) / SR) * env(n, .002, .05) * .6
def whoosh(dur=.35, lo=300, hi=3000, up=True):
    n = int(dur * SR); x = bandnoise(n, lo, hi); e = np.sin(np.pi * np.linspace(0, 1, n)) ** (1.5 if up else .8); return x * e * .5
def pop(f0=700):
    n = int(.07 * SR); tt = np.arange(n) / SR; fr = f0 * np.exp(-tt * 18); return np.sin(2 * np.pi * np.cumsum(fr) / SR) * env(n, .001, .02) * .6
def glitch(dur):
    n = int(dur * SR); tt = np.arange(n) / SR; sq = np.sign(np.sin(2 * np.pi * 110 * tt)) * .3; nz = bandnoise(n, 1500, 9000)
    gate = np.repeat(rng.random(int(dur * 60) + 1) > .45, int(SR / 60) + 1)[:n]; y = (sq + nz * .7) * gate; y = np.round(y * 6) / 6; return y * env(n, .002) * .35
def boom(): n = int(.9 * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * (52 * tt + 30 * (1 - np.exp(-tt * 9)) / 9)) * env(n, .004, .28) * .9
def thwip(): n = int(.06 * SR); return bandnoise(n, 1800, 7000) * env(n, .002, .015) * .5
def shimmer():
    n = int(.6 * SR); tt = np.arange(n) / SR; return sum(np.sin(2 * np.pi * f * tt) for f in (1760, 2637, 3520)) / 3 * env(n, .01, .18) * .25
for a_, b_, g in PLAN.get('glitches', []): add(a_, glitch(b_ - a_), g)
for k, s in enumerate(SC):
    a, b = s['t0'], s['t1']; prev = SC[k - 1] if k else None
    if s['type'] == 'open':
        add(a + .12, crack(), .9); add(a + .16, whoosh(.25, 500, 4000), .7); add(a + .26, pop(170), .5)          # crack, the lid flies, it lands
        for n, d in enumerate([0, .02, .03, .05, .06][:len(s.get('objects') or [0] * 5)]): add(a + .34 + d + .03 * n, pop(650 + 80 * n), .5)   # things grow out
        add(a + .68, glitch(.2), .8); add(b - .99, whoosh(.2, 400, 3500, False), .6); add(b - .82, pop(190), .5)   # glitch, the lid flies back on
        if s.get('close', 'next') == 'next' and k + 1 < len(SC): add(b - .79, whoosh(.3, 250, 2500), .6); add(b - .57, whoosh(.4, 200, 2000), .7)   # sink, next rises
    if k and not (prev['type'] == 'open' and prev.get('close', 'next') == 'next'):
        mv = s.get('in', 'glitch')
        if mv == 'glitch': add(a - .08, glitch(.15), float(s.get('glitch', 1.)))
        elif mv == 'leak': add(a - .18, whoosh(.5, 300, 6000), .8)
        elif mv == 'flash': add(a, boom(), .8); add(a - .01, whoosh(.2, 2000, 9000), .5)
    if s['type'] == 'crt':
        if s.get('ground') == 'warm':
            if s.get('spin'): add(s['spin'] - .02, whoosh(.32, 300, 2500), .6)
        elif s.get('img'): add(a + .04, shimmer(), .8)
        if s.get('clip'): add(s['clip'], pop(420), .5)
    if s['type'] == 'face':
        for tz, _ in s.get('zoom', []): add(tz, pop(160), .7)
    if s['type'] == 'collage':
        for g in s.get('groups', []):
            for n in range(len(g['items'])): add(g['t'] + .045 * n, thwip(), .6)
    if s['type'] == 'end': add(a + .01, boom(), .7)
if np.abs(fx).max() > 0: fx *= 10 ** ((rms_db(act) - 15.0 - 20 * np.log10(np.abs(fx).max() + 1e-9)) / 20)   # effects peak ~15 dB under the voice's average
mixd = voice + bed + fx
sf.write(os.path.join(WK, 'mix_raw.wav'), np.stack([mixd, mixd], 1), SR, subtype='PCM_24')
m = subprocess.run([FF, '-hide_banner', '-i', os.path.join(WK, 'mix_raw.wav'), '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
j = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
subprocess.run([FF, '-v', 'error', '-y', '-i', os.path.join(WK, 'mix_raw.wav'), '-af', f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,aresample=48000,aformat=sample_fmts=s16:channel_layouts=stereo",
                '-c:a', 'pcm_s16le', os.path.join(WK, 'mix.wav')], check=True)
m = subprocess.run([FF, '-hide_banner', '-i', os.path.join(WK, 'mix.wav'), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
print('mix:', re.findall(r'I:\s+(-?[\d.]+) LUFS', m)[-1], 'LUFS', re.findall(r'Peak:\s+(-?[\d.]+) dBFS', m)[-1], 'dBTP', '(bed: ' + (os.path.basename(music) if music and '--no-bed' not in sys.argv else 'none') + ')')

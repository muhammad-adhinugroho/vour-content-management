#!/usr/bin/env python3
"""Papercut mix: the user's voice + their music bed with the reel's dropouts + the reel's own effects (sfx/).
Voice matched to the reel's voice level; effects at the reel's level against it; master -14 LUFS, true peak -1 dB.
Every cue is (sound, time the hit lands on the final video, gain dB). Sound files and hit offsets: sfx/SOURCES.md."""
import json, os, subprocess
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly

P = os.environ.get('PAPERCUT_PROJECT', os.getcwd())
SFX = os.path.expanduser('~/.claude/skills/papercut/sfx')
MUSIC = os.environ.get('PAPERCUT_MUSIC')   # optional: your own music bed (WAV, 48 kHz). None = no music, the default
MUSIC_FROM = 30.0
SR, DUR, TALK0 = 48000, 20.0, 0.0
N = int(DUR * SR)
REF_VOICE_DB = -17.1          # the reel's voice, active level
BED_UNDER = 11.5             # music under the voice before effects (v2 has 2x the effects, so the bed sits lower)

# hit offsets inside each file (s): where the transient sits, from cut_sfx.py
OFF = {'riser_drop': 2.88, 'drop': 0.004, 'prerise': 1.25, 'whoosh_boom': 0.16, 'ding': 0.0, 'boom_1': 0.35,
       'boom_2': 0.33, 'boom_3': 0.37, 'thump': 0.05, 'mask_hit': 0.05, 'bleeps': 0.0, 'glitch': 0.0,
       'click_1': 0.01, 'click_2': 0.01, 'click_3': 0.01, 'click_4': 0.01, 'swish': 0.52,
       **{f'pop_{k}': 0.008 for k in range(1, 6)}}
snd = {k: sf.read(os.path.join(SFX, k + '.wav'))[0] for k in OFF}

# ---------------------------------------------------------------- cues (v2: no hook, way more motion, every move has a sound)
clicks = ['click_1', 'click_2', 'click_3', 'click_4']
CUES = [('drop', 0.00, 0)]                                     # the video opens on the reel's drop
CUES += [('thump', 0.81, -1), ('mask_hit', 1.62, 0), ('whoosh_boom', 4.25, -1),
         ('thump', 4.45, -1), ('ding', 6.08, -2), ('boom_2', 6.52, -1), ('boom_3', 7.07, -5),
         ('boom_1', 8.00, 0), ('drop', 8.00, -3), ('boom_2', 9.24, -3), ('bleeps', 9.44, -10),
         ('whoosh_boom', 11.45, -1), ('boom_3', 11.77, -4), ('thump', 13.10, -2),
         ('boom_2', 13.49, -1), ('ding', 14.20, -6), ('thump', 14.61, -2), ('bleeps', 14.65, -4),
         ('whoosh_boom', 15.62, -1), ('drop', 16.98, 0), ('boom_3', 16.98, -2),
         ('boom_1', 18.80, -1), ('mask_hit', 19.20, 0), ('boom_3', 19.20, -3)]
CUES += [('glitch', t, -4) for t in (0.40, 4.52, 6.00, 15.08, 17.05, 18.46, 19.22)]   # red flickers, slices, snips
BARS = [0.33, 2.47, 2.55, 3.03, 3.32, 3.56, 4.45, 5.94, 9.24, 9.66, 10.08, 10.19, 14.61, 15.05, 16.98, 18.40]
STICKERS = [0.12, 1.96, 2.03, 3.56, 4.52, 5.45, 10.19, 14.10, 14.66, 16.61, 17.87, 18.32]
LINES = [3.64, 10.26, 11.86, 11.92, 12.60, 12.93, 18.52]
PILE = [1.08 + n * 0.033 for n in range(8)]
COLL = [7.97, 8.00, 8.03, 8.06, 8.10, 8.13]
PORTAL = [1.62 + n * 2 / 30 for n in range(1, 7)]
BURSTS = [17.00 + n * 0.012 for n in range(0, 12, 2)]
GRID = [18.80 + k * 0.034 for k in range(12)]
CUES += [(clicks[k % 4], t, -2) for k, t in enumerate(BARS)]
CUES += [(clicks[(k + 1) % 4], t, -4) for k, t in enumerate(STICKERS + LINES)]
CUES += [(clicks[(k + 2) % 4], t, -7) for k, t in enumerate(PILE + COLL + BURSTS + GRID)]
CUES += [(clicks[(k + 3) % 4], t, -10) for k, t in enumerate(PORTAL)]
WORDS = [0.06, 0.81, 1.08, 1.47, 4.25, 4.38, 5.12, 5.21, 5.45, 5.85, 6.52, 6.80, 7.65, 8.23, 8.86, 9.42, 10.71,
         11.45, 12.28, 12.81, 13.72, 14.01, 14.16, 15.74, 16.09, 16.38, 16.61, 17.50, 17.81, 17.87, 18.32]
rng = np.random.default_rng(5)
CUES += [(f'pop_{k % 5 + 1}', t, -1.5 + rng.uniform(-1.5, 1.0)) for k, t in enumerate(WORDS)]
CUES += [(clicks[(k + 2) % 4], t + 0.01, -9) for k, t in enumerate(WORDS) if k % 4 != 3]   # a soft tick under 3 of 4 pops
MUSIC_ON = [(0.00, 4.27), (4.45, 6.52), (8.00, 15.62), (16.98, DUR)]   # out 4.27-4.45 (stop, then the slice), 6.52-8.00, 15.62-16.98

# ---------------------------------------------------------------- build
out = np.zeros((N, 2))


def place(x, t, g_db=0.0, rate=1.0):
    if x.ndim == 1: x = np.stack([x, x], 1)
    if rate != 1.0: x = resample_poly(x, 1000, int(round(1000 * rate)), axis=0)
    i = int(t * SR)
    if i < 0: x, i = x[-i:], 0
    if i >= N: return
    j = min(N, i + len(x))
    out[i:j] += x[:j - i] * 10 ** (g_db / 20)


for k, t, g in CUES:
    rate = 1 + rng.uniform(-0.04, 0.05) if k.startswith('pop_') else 1.0
    place(snd[k], t - OFF[k] / rate, g, rate)


def act_db(x):
    h = int(0.05 * SR); x = x if x.ndim == 1 else x.mean(1)
    r = np.array([np.sqrt(np.mean(x[i:i + h] ** 2)) for i in range(0, len(x) - h, h)]); r = r[r > np.percentile(r, 40)]
    return 20 * np.log10(np.mean(r) + 1e-9)


voice, vsr = sf.read(f'{P}/work/voice.wav')
voice = voice if voice.ndim == 1 else voice.mean(1)
if vsr != SR: voice = resample_poly(voice, SR, vsr)
voice *= 10 ** ((REF_VOICE_DB - act_db(voice)) / 20)

if MUSIC:                    # no music unless PAPERCUT_MUSIC points at a WAV
    music, msr = sf.read(MUSIC, start=int(MUSIC_FROM * 48000), frames=int(24 * 48000))
    start = int(MUSIC_ON[0][0] * SR)
    mus = sosfilt(butter(2, 1800, 'lp', fs=SR, output='sos'), music, axis=0)[:N - start]
    env = np.zeros(N)
    for a, b in MUSIC_ON: env[int(a * SR):int(b * SR)] = 1
    ramp = int(0.012 * SR); env = np.convolve(env, np.ones(ramp) / ramp, 'same')
    bed = np.zeros((N, 2)); bed[start:start + len(mus)] = mus
    bed *= env[:, None]
    bed *= 10 ** ((act_db(voice) - BED_UNDER - act_db(bed[start:])) / 20)
    out += bed
vi = int(TALK0 * SR)
out[vi:vi + len(voice)] += voice[:N - vi, None]
f = int(0.08 * SR); out[-f:] *= np.linspace(1, 0, f)[:, None]
sf.write(f'{P}/work/mix_raw.wav', out.astype(np.float32), SR, subtype='FLOAT')

m = subprocess.run(['ffmpeg', '-hide_banner', '-i', f'{P}/work/mix_raw.wav', '-af',
                    'loudnorm=I=-14:TP=-1.3:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
js = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
af = (f"loudnorm=I=-14:TP=-1.3:LRA=11:measured_I={js['input_i']}:measured_TP={js['input_tp']}:"
      f"measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true")
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{P}/work/mix_raw.wav', '-af', af, '-ar', '48000', '-c:a', 'pcm_s24le',
                f'{P}/work/mix.wav'], check=True)
chk = subprocess.run(['ffmpeg', '-hide_banner', '-i', f'{P}/work/mix.wav', '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                     capture_output=True, text=True).stderr
print(' '.join(chk[chk.rindex('Summary:'):].split()[:20]))

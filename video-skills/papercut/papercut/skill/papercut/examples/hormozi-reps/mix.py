#!/usr/bin/env python3
"""Papercut mix: the user's voice + their music bed with the reel's dropouts + the reel's own effects (sfx/).
Voice matched to the reel's voice level; effects at the reel's level against it; master -14 LUFS, true peak -1 dB.
Every cue is (sound, time the hit lands on the final video, gain dB). Sound files and hit offsets: sfx/SOURCES.md."""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly

P = os.environ.get('PAPERCUT_PROJECT', os.getcwd())
SFX = os.path.expanduser('~/.claude/skills/papercut/sfx')
MUSIC = os.environ.get('PAPERCUT_MUSIC')   # optional: your own music bed (WAV, 48 kHz). None = no music, the default
MUSIC_FROM = 30.0
SR, DUR, TALK0 = 48000, 22.0, 0.0
N = int(DUR * SR)
REF_VOICE_DB = -17.1          # the reel's voice, active level
BED_UNDER = 11.5             # music under the voice before effects (v2 has 2x the effects, so the bed sits lower)

# hit offsets inside each file (s): where the transient sits, from cut_sfx.py
OFF = {'riser_drop': 2.88, 'drop': 0.004, 'prerise': 1.25, 'whoosh_boom': 0.16, 'ding': 0.0, 'boom_1': 0.35,
       'boom_2': 0.33, 'boom_3': 0.37, 'thump': 0.05, 'mask_hit': 0.05, 'bleeps': 0.0, 'glitch': 0.0,
       'click_1': 0.01, 'click_2': 0.01, 'click_3': 0.01, 'click_4': 0.01, 'swish': 0.52,
       **{f'pop_{k}': 0.008 for k in range(1, 6)}}
snd = {k: sf.read(os.path.join(SFX, k + '.wav'))[0] for k in OFF}

# ---------------------------------------------------------------- cues (Hormozi, Diary of a CEO; no riser anywhere: Jad)
clicks = ['click_1', 'click_2', 'click_3', 'click_4']
CUES = [('boom_3', 0.00, -1)]                                  # opens on an impact, no music yet
CUES += [('thump', 1.10, -1), ('boom_2', 3.70, -1), ('boom_1', 4.22, 0), ('thump', 4.52, -1), ('ding', 5.86, -2),
         ('whoosh_boom', 6.40, -1), ('boom_2', 7.75, -1), ('drop', 8.78, 0), ('boom_3', 8.78, -4), ('bleeps', 8.80, -6),
         ('whoosh_boom', 9.55, -1), ('thump', 10.70, -1), ('boom_3', 11.60, -2), ('thump', 12.95, -2), ('mask_hit', 13.78, -1),
         ('whoosh_boom', 15.25, -1), ('boom_2', 16.80, -1), ('boom_3', 17.62, -2), ('bleeps', 17.64, -6), ('whoosh_boom', 18.28, -2),
         ('drop', 20.12, 0), ('boom_3', 20.12, -2), ('boom_1', 20.40, -1), ('mask_hit', 20.80, 0), ('boom_3', 20.80, -3)]
CUES += [('glitch', t, -4) for t in (0.70, 2.20, 2.78, 4.22, 7.08, 9.76, 9.84, 20.12)]
BARS = [0.62, 1.34, 1.56, 2.70, 4.56, 4.98, 5.58, 7.00, 9.02, 9.76, 12.56, 13.96, 15.06, 20.06]
STICKERS = [0.80, 4.20, 4.24, 4.28, 5.62, 6.74, 10.04, 10.22, 16.18, 19.40]
PILE = [1.12 + n * 0.03 for n in range(8)]
CRUMPLE = [11.62 + n * 0.04 for n in range(4)]
BURSTS = [20.12 + n * 0.012 for n in range(0, 12, 2)]
GRID = [20.40 + k * 0.034 for k in range(12)]
STAMPS = [11.86 + n * 0.105 for n in range(10)]          # the red X's stamping in
CUES += [(clicks[k % 4], t, -2) for k, t in enumerate(BARS)]
CUES += [(clicks[(k + 1) % 4], t, -4) for k, t in enumerate(STICKERS)]
CUES += [(clicks[(k + 2) % 4], t, -7) for k, t in enumerate(PILE + CRUMPLE + BURSTS + GRID)]
CUES += [(clicks[(k + 3) % 4], t, -11) for k, t in enumerate(STAMPS)]
CUES += [(f'pop_{k % 5 + 1}', 13.78 + k / 16, -3) for k in range(10)]   # one pop per square lighting up (the 10)
WORDS = [0.16, 0.46, 1.12, 2.22, 2.40, 2.54, 3.24, 3.46, 3.74, 6.40, 6.72, 7.78, 7.98, 8.32, 9.56, 10.04, 10.70, 11.86,
         12.98, 15.26, 15.96, 16.20, 16.58, 16.82, 17.08, 17.44, 18.30, 18.46, 18.74, 18.98, 19.18, 19.36, 19.54, 19.86]
rng = np.random.default_rng(5)
CUES += [(f'pop_{k % 5 + 1}', t, -1.5 + rng.uniform(-1.5, 1.0)) for k, t in enumerate(WORDS)]
CUES += [(clicks[(k + 2) % 4], t + 0.01, -9) for k, t in enumerate(WORDS) if k % 4 != 3]
PLAN = sys.argv[1] if len(sys.argv) > 1 else 'middle'
MUSIC_ON = {'middle': [(8.78, 16.80), (17.62, DUR)],   # effects only until '100 repetitions', then the music drops in
            'end': [(20.12, DUR)]}[PLAN]                # effects only until 'good.'
SILENT = []   # Jad 2026-11-11: not a fan of voice-only silences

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
# silent windows: everything but the voice fades out in 40 ms and snaps back in 5 ms on the hit
sil = np.ones(N)
for a, b in SILENT:
    i, j = int(a * SR), int(b * SR); fo, fi = int(0.04 * SR), int(0.005 * SR)
    sil[i:j] = 0
    sil[i:i + fo] = np.linspace(1, 0, fo)
    sil[j - fi:j] = 0
    sil[j:j + fi] = np.linspace(0, 1, fi)
out *= sil[:, None]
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
                f'{P}/work/mix_' + PLAN + '.wav'], check=True)
chk = subprocess.run(['ffmpeg', '-hide_banner', '-i', f'{P}/work/mix_' + PLAN + '.wav', '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                     capture_output=True, text=True).stderr
print(' '.join(chk[chk.rindex('Summary:'):].split()[:20]))

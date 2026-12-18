"""mix.py <project>
The chosen section of the song + the sound effects at the picture's events, about -14 LUFS, true peak under -1 dBTP, then muxed
with work/picture.mp4 into out/final.mp4 (+ out/final_720p.mp4, a small copy for phones and chats).
Sound rules (plan "sfx": "auto"): a camera shutter on every cut (louder on the white flashes, with the flash sound under it), the
static flicker on flicker / title / strip effects, a charge (built from the static) swelling into the big transitions, shutter
clicks on every step of a stepped cut, taps on pop-ons (clones, panels). Never a whoosh or a whip sound.
Your own list instead: "sfx": [{"sound": "shutter_2", "at": "b12", "db": -12}, ...] (sounds = the names in assets/sfx).
Add to the automatic ones: "sfx_extra": [...]. No effects at all: "sfx": "none"."""
import argparse, json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from timeline import Timeline
import soundfile as sf

a = argparse.ArgumentParser(); a.add_argument('project'); a.add_argument('--lufs', type=float, default=-14.0)
A = a.parse_args()
P = A.project
T = Timeline(P)
B = T.beats
R = 48000
need(os.path.join(P, 'work', 'song.wav'), 'run  song  first')
pic = os.path.join(P, 'work', 'picture.mp4')
need(pic, 'run  render  first')
start = float(T.plan.get('song', {}).get('start', B['section']['start'] if B else 0))
N = int(round(T.END / FPS * R))
x, sr = sf.read(os.path.join(P, 'work', 'song.wav'), start=int(round(start * R)), frames=N, dtype='float32', always_2d=True)
if len(x) < N:
    x = np.vstack([x, np.zeros((N - len(x), x.shape[1]), np.float32)])
if x.shape[1] == 1:
    x = np.repeat(x, 2, 1)


def lufs(sig):
    tmp = os.path.join(P, 'work', '_meter.wav')
    sf.write(tmp, sig, R, subtype='FLOAT')
    r = subprocess.run([FF, '-hide_banner', '-nostats', '-i', tmp, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    os.remove(tmp)
    I = re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr); tp = re.findall(r'Peak:\s+(-?[\d.inf]+) dBFS', r.stderr)
    return (float(I[-1]) if I else -70.0), (float(tp[-1]) if tp and tp[-1] not in ('-inf', 'inf') else -70.0)


x *= 10 ** ((-16.0 - lufs(x)[0]) / 20)  # music to -16 first; the effects sit on top, then the whole mix goes to the target
SFX = os.path.join(SKILL, 'assets', 'sfx')


def load(name):
    if name == 'charge':
        return charge(0.75)
    y, s = sf.read(os.path.join(SFX, name + '.wav'), dtype='float32', always_2d=True)
    if s != R:
        sys.exit(f'{name}.wav is not 48 kHz')
    return y.mean(1)


def charge(sec):
    """a swell into a big transition, made from the kit's own static: tiled, rising in level and brightness"""
    st = load('static')
    y = np.tile(st, int(np.ceil(sec * R / len(st))) + 1)[:int(sec * R)]
    env = np.linspace(0, 1, len(y)) ** 2.6
    hp = y - np.convolve(y, np.ones(24) / 24, 'same')
    mixk = np.linspace(0.2, 1, len(y))
    return (y * (1 - mixk) + hp * 2.2 * mixk) * env


fx = np.zeros_like(x)
events = []


def add(name, frame, db, pan=0.0, align='peak'):
    y = load(name)
    y = y / max(1e-9, np.abs(y).max()) * 10 ** (db / 20)
    pk = len(y) - 1 if align == 'end' else int(np.argmax(np.abs(y)))
    pos = int(round(frame / FPS * R)) - pk
    a0, a1 = max(0, pos), min(N, pos + len(y))
    if a1 <= a0:
        return
    seg = y[a0 - pos:a1 - pos]
    fx[a0:a1, 0] += seg * np.sqrt(1 - pan); fx[a0:a1, 1] += seg * np.sqrt(1 + pan)
    events.append({'sound': name, 'frame': int(frame), 'db': db})


mode = T.plan.get('sfx', 'auto')
if mode == 'auto':
    sh = ['shutter_1', 'shutter_4', 'shutter_2', 'shutter_3']
    first_body = T.shots[1]['start'] if len(T.shots) > 1 else None
    last = T.shots[-1]
    for k, r in enumerate(T.shots[1:], 1):
        if r['flash']:
            add(sh[k % 4], r['start'], -11.5)
            add('flash', r['start'], -21)
        else:
            add(sh[k % 4], r['start'], -17)
    for d in T.devices:
        s, n = d['s'], d['n']
        if d['type'] in ('title', 'flicker', 'outro'):
            add('static', s, -16)
        elif d['type'] in ('vertical', 'diagonal'):
            add('static', s, -21)
        elif d['type'] == 'panels':
            add('tick', s, -15); add('tick', s + 4, -17)
        elif d['type'] == 'rise':
            add('tick', s, -14); add('glitch', s + 5, -22)
        elif d['type'] == 'steps':
            for q in range(4):
                add('shutter_3', s + round(q * n / 4), -16)
        elif d['type'] == 'border':
            add('shutter_2', s, -14)
    if first_body:
        add('charge', first_body, -19, align='end')
    if len(T.shots) > 4 and last['flash']:
        add('charge', last['start'], -19, align='end')
    extra = T.plan.get('sfx_extra', [])
elif mode == 'none':
    extra = []
else:
    extra = mode
for e in extra:
    if e.get('sound', '').startswith(('whip', 'whoosh', 'swoosh')):
        print(f'skipped {e["sound"]}: no whoosh or whip sounds on a gym edit'); continue
    add(e['sound'], to_frame(e['at'], B), float(e.get('db', -14)), float(e.get('pan', 0)))

y = x + fx
fade_in = int(0.01 * R); fade_out = int(0.3 * R)
y[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
y[-fade_out:] *= (np.linspace(1, 0, fade_out) ** 1.3)[:, None]
# loudness to the target with a true-peak ceiling: ffmpeg's loudnorm, measured first, then applied (linear when it can be)
pre = os.path.join(P, 'work', 'mix_pre.wav')
sf.write(pre, y, R, subtype='FLOAT')
r = subprocess.run([FF, '-hide_banner', '-nostats', '-i', pre, '-af', f'loudnorm=I={A.lufs}:TP=-2.3:LRA=20:print_format=json', '-f', 'null', '-'],
                   capture_output=True, text=True, encoding='utf-8', errors='replace')
mj = json.loads(r.stderr[r.stderr.rindex('{'):r.stderr.rindex('}') + 1])
wav = os.path.join(P, 'work', 'mix.wav')
ln = (f"loudnorm=I={A.lufs}:TP=-2.3:LRA=20:linear=true:measured_I={mj['input_i']}:measured_TP={mj['input_tp']}:"
      f"measured_LRA={mj['input_lra']}:measured_thresh={mj['input_thresh']}:offset={mj['target_offset']}")
ffmpeg(['-i', pre, '-af', ln, '-ar', str(R), '-c:a', 'pcm_s24le', wav])
os.remove(pre)
y, _ = sf.read(wav, dtype='float32', always_2d=True)
I, tp = lufs(y)
wj(os.path.join(P, 'work', 'mix.json'), {'song_start': start, 'events': events, 'lufs': I, 'true_peak': tp})
os.makedirs(os.path.join(P, 'out'), exist_ok=True)
final = os.path.join(P, 'out', 'final.mp4')
ffmpeg(['-i', pic, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000',
        '-movflags', '+faststart', '-shortest', final])
# AAC can push peaks over the ceiling: measure the encoded file and pull it down if it went over -1 dBTP
for _ in range(1):
    r = subprocess.run([FF, '-hide_banner', '-nostats', '-i', final, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    m_ = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', r.stderr)
    if not m_ or float(m_[-1]) <= -1.0:
        break
    y *= 10 ** (max(-1.5, -1.3 - float(m_[-1])) / 20)  # at most 1.5 dB down
    sf.write(wav, y, R, subtype='PCM_24')
    ffmpeg(['-i', pic, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000',
            '-movflags', '+faststart', '-shortest', final])
    I, tp = lufs(y)
small = os.path.join(P, 'out', 'final_720p.mp4')
ffmpeg(['-i', final, '-vf', 'scale=-2:720:flags=lanczos' if T.W > T.H else 'scale=720:-2:flags=lanczos', '-c:v', 'libx264',
        '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', small])
print(f'{final}  {I:.1f} LUFS, true peak {tp:.1f} dBTP, {len(events)} sound effects ({len(events) / (T.END / FPS):.2f} a second)')
print(f'{small}  {os.path.getsize(small) / 1e6:.1f} MB (phone copy)')

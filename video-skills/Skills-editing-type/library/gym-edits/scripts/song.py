"""song.py <audio/video file | URL> <project> [--length 24] [--start s]
Decodes the song to work/song.wav, finds the tempo and every beat (onset strength + autocorrelation + dynamic programming, numpy
only), the downbeats and the accents, picks the section that hits hardest for the length asked and writes work/beats.json and a
picture of the energy curve (work/energy.png). --start forces where the section starts (seconds in the song)."""
import argparse, glob, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import soundfile as sf

a = argparse.ArgumentParser()
a.add_argument('src'); a.add_argument('project')
a.add_argument('--length', type=float, default=24.0); a.add_argument('--start', type=float)
a.add_argument('--lead', type=float, default=0.1, help='seconds of black before the first downbeat')
A = a.parse_args()
P = A.project
os.makedirs(os.path.join(P, 'work'), exist_ok=True)
if not 6 <= A.length <= 30:
    sys.exit('--length is 6 to 30 seconds (a gym edit is 20-30 s, never longer than 30)')
src = A.src
if src.lower().startswith(('http://', 'https://')):
    from fetch import fetch
    src, credit = fetch(src, os.path.join(P, 'source'), 'song', 'audio')
    print('saved', src, flush=True)
    if credit:
        wt(os.path.join(P, 'MUSIC_CREDIT.txt'), credit + '\n')
        print('\nMusic credit for the video description (also in MUSIC_CREDIT.txt):\n' + credit + '\n', flush=True)
wav = os.path.join(P, 'work', 'song.wav')
ffmpeg(['-i', src, '-vn', '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', wav])
x, sr = sf.read(wav, dtype='float32', always_2d=True)
dur = len(x) / sr
if dur < A.length + 1:
    sys.exit(f'the song is {dur:.1f} s, shorter than the edit ({A.length} s)')
m = x.mean(1)
# analysis at 22.05 kHz: decimate by averaging (good enough for onsets)
q = 48000 / 22050
idx = (np.arange(int(len(m) / q)) * q).astype(int)
y = m[idx]; r = 22050
N, HOP = 2048, 256
fps_a = r / HOP
nfr = 1 + (len(y) - N) // HOP
win = np.hanning(N).astype(np.float32)
spec = np.empty((nfr, N // 2 + 1), np.float32)
for i in range(0, nfr, 4096):  # in blocks to keep the memory small
    j = min(nfr, i + 4096)
    fr = np.lib.stride_tricks.as_strided(y[i * HOP:], shape=(j - i, N), strides=(y.strides[0] * HOP, y.strides[0]))
    spec[i:j] = np.abs(np.fft.rfft(fr * win, axis=1))
freqs = np.fft.rfftfreq(N, 1 / r)
L = np.log1p(spec * 10)
flux = np.maximum(0, np.diff(L, axis=0, prepend=L[:1]))
def band(lo, hi):
    k = (freqs >= lo) & (freqs < hi)
    return flux[:, k].sum(1)
onset = flux.sum(1); low = band(30, 160); high = band(3000, 11000)
def norm(v):
    v = v - np.convolve(v, np.ones(int(fps_a)) / int(fps_a), 'same')
    v = np.maximum(v, 0)
    return v / (np.percentile(v, 99) + 1e-9)
on = norm(onset); lo = norm(low); hi = norm(high)
env = 0.6 * on + 0.4 * lo
rms = np.sqrt((spec ** 2).mean(1)); rms = rms / (rms.max() + 1e-9)
lowe = spec[:, (freqs >= 30) & (freqs < 160)].mean(1); lowe = lowe / (np.percentile(lowe, 99) + 1e-9)

# tempo: autocorrelation of the onset curve, 70-190 BPM, a soft preference for 90-160
e = env - env.mean()
ac = np.correlate(e[:int(fps_a * 120)], e[:int(fps_a * 120)], 'full')[len(e[:int(fps_a * 120)]) - 1:]
lags = np.arange(len(ac)); bpm = 60 * fps_a / np.maximum(lags, 1)
ok = (bpm >= 70) & (bpm <= 190)
prior = np.exp(-0.5 * (np.log2(np.maximum(bpm, 1) / 125) / 0.9) ** 2)
score = np.where(ok, ac * prior, -np.inf)
# sharpen with the double lag (a true beat also lines up two beats later)
dbl = np.zeros_like(ac); dbl[:len(ac) // 2] = ac[::2][:len(ac) // 2]
score = np.where(ok, (ac + 0.5 * dbl) * prior, -np.inf)
lag = int(np.argmax(score))
# parabolic refinement
if 1 <= lag < len(ac) - 1:
    a0, a1, a2 = ac[lag - 1], ac[lag], ac[lag + 1]
    d = 0.5 * (a0 - a2) / (a0 - 2 * a1 + a2 + 1e-12)
    lagf = lag + float(np.clip(d, -0.5, 0.5))
else:
    lagf = float(lag)
period = lagf / fps_a
tempo = 60 / period

# beats: dynamic programming (Ellis 2007) on the onset curve with that period
p = lagf
n = len(env)
best = env.copy(); back = -np.ones(n, int)
lo_w, hi_w = int(round(p * 0.5)), int(round(p * 2))
offs = np.arange(lo_w, hi_w + 1)
pen = -100 * (np.log(offs / p)) ** 2 * 0.01
for t in range(hi_w, n):
    cand = best[t - offs] + pen
    k = int(np.argmax(cand))
    best[t] = env[t] + cand[k]; back[t] = t - offs[k]
t = int(np.argmax(best[-int(p * 2):])) + n - int(p * 2)
bt = []
while t >= 0:
    bt.append(t); t = back[t]
bt = np.array(bt[::-1])
beats = bt / fps_a + N / 2 / r
# downbeats: of the 4 phases, the one with the most low-end attack on it
ph = [lo[bt[k::4]].mean() + 0.3 * on[bt[k::4]].mean() for k in range(4)]
phase = int(np.argmax(ph))
downs = beats[phase::4]
# accents: the strongest onsets (local maxima above the 85th percentile), seconds in the song
pk = (env[1:-1] > env[:-2]) & (env[1:-1] >= env[2:]) & (env[1:-1] > np.percentile(env, 85))
acc_i = np.where(pk)[0] + 1
acc = acc_i / fps_a + N / 2 / r
acc_v = env[acc_i]

# the hardest section: every downbeat is a candidate start
bar = 4 * period
nb = max(2, int(np.ceil((A.length - A.lead - period) / bar - 0.25)))  # whole bars, at least about the length asked
length = A.lead + nb * bar + period  # ends one beat after the last bar line, so the closing hit is heard
while length > 30.0:
    nb -= 1; length = A.lead + nb * bar + period
sec = lambda s: (int(max(0, s) * fps_a), int(min(n, (s + length) * fps_a)))
opts = []
for d0 in downs:
    s0 = d0 - A.lead
    if s0 < 0.5 or s0 + length > dur - 0.5:
        continue
    i0, i1 = sec(s0)
    seg_r = rms[i0:i1]; seg_l = lowe[i0:i1]
    if len(seg_r) < 10:
        continue
    chunks = np.array_split(seg_r, max(2, int(length)))
    floor = min(c.mean() for c in chunks) / (seg_r.mean() + 1e-9)
    sc = seg_r.mean() + 0.6 * seg_l.mean() + 0.25 * env[i0:i1].mean() - 0.5 * max(0, 0.6 - floor)
    opts.append((float(sc), float(s0), float(d0)))
if not opts:
    sys.exit('could not place a section in this song')
opts.sort(reverse=True)
if A.start is not None:
    d0 = downs[np.argmin(np.abs(downs - (A.start + A.lead)))] if abs(downs - (A.start + A.lead)).min() < period else A.start + A.lead
    chosen = (0.0, float(d0 - A.lead), float(d0))
else:
    chosen = opts[0]
s0 = chosen[1]
inside = beats[(beats >= s0 - 1e-3) & (beats <= s0 + length + 1e-3)]
grid = [round(float(b - s0), 4) for b in inside if b - s0 >= A.lead - 0.02]
dn = set(np.round(downs, 4))
grid_down = [round(float(b - s0), 4) for b in inside if round(float(b), 4) in dn and b - s0 >= A.lead - 0.02]
sel = (acc >= s0) & (acc < s0 + length)
acc_sec = [[round(float(t - s0), 4), round(float(v), 2)] for t, v in zip(acc[sel], acc_v[sel])]
others = []
for sc, st, _ in opts:
    if all(abs(st - o) > length * 0.6 for o in [chosen[1]] + [o2['start'] for o2 in others]):
        others.append({'start': round(st, 3), 'score': round(sc, 3)})
    if len(others) >= 3:
        break
out = {
    'song': os.path.abspath(src), 'wav': 'work/song.wav', 'duration': round(dur, 3), 'bpm': round(tempo, 2), 'beat': round(period, 5),
    'section': {'start': round(s0, 4), 'length': round(length, 4), 'bars': nb, 'lead': A.lead},
    'grid': grid, 'grid_down': grid_down, 'accents': acc_sec,
    'beats_song': [round(float(b), 4) for b in beats], 'downbeats_song': [round(float(b), 4) for b in downs],
    'other_sections': others,
    'note': 'grid = beat times in seconds of the EDIT (0 = edit start); beat 0 ("b0") is the first downbeat, at the lead time',
}
wj(os.path.join(P, 'work', 'beats.json'), out)

# picture: energy across the song, the chosen section in red, other good ones in grey
Wd, Hd = 1600, 360
img = np.full((Hd, Wd, 3), 24, np.uint8)
k = max(1, int(fps_a / 10))
cv = np.convolve(rms + 0.6 * lowe, np.ones(int(fps_a)) / int(fps_a), 'same')[::k]
cv = cv / (cv.max() + 1e-9)
X = lambda t: int(t / dur * (Wd - 20)) + 10
for o in others:
    cv2.rectangle(img, (X(o['start']), 20), (X(o['start'] + length), Hd - 40), (70, 70, 70), -1)
cv2.rectangle(img, (X(s0), 20), (X(s0 + length), Hd - 40), (40, 40, 150), -1)
pts = np.array([[X(i * k / fps_a), int(Hd - 40 - v * (Hd - 70))] for i, v in enumerate(cv)], np.int32)
cv2.polylines(img, [pts], False, (90, 230, 200), 2, cv2.LINE_AA)
for t in range(0, int(dur) + 1, 10):
    cv2.line(img, (X(t), Hd - 40), (X(t), Hd - 34), (200, 200, 200), 1)
    cv2.putText(img, tc(t), (X(t) - 14, Hd - 16), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (200, 200, 200), 1, cv2.LINE_AA)
cv2.putText(img, f'{tempo:.1f} BPM  section {s0:.2f}-{s0 + length:.2f} s ({nb} bars)  red = chosen, grey = next best', (12, 16),
            cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
imwrite(os.path.join(P, 'work', 'energy.png'), img)
print(f'{tempo:.1f} BPM (beat {period:.3f} s = {period * FPS:.1f} frames), {len(beats)} beats.')
print(f'section {s0:.2f}-{s0 + length:.2f} s of the song ({length:.2f} s, {nb} bars, {len(grid)} beats in the edit); next best starts: '
      + ', '.join(f'{o["start"]:.1f}' for o in others))
print('work/beats.json, work/energy.png. If the tempo looks halved or doubled, or the section is a break, rerun with --start <seconds>.')

"""song <file | URL> <project> [--length 20] [--start s] [--drop s]: the beat grid of the user's song (numpy only),
its drops, and the best section for the edit with the drop about 2.6 s in (where the place name lands).
Writes work/song.wav, work/beats.json and work/energy.png (the whole song: energy, beats, drops, chosen section)."""
import os, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

SR, HOP, NF = 22050, 256, 1024
FR = SR / HOP  # analysis frames per second
INTRO = 2.6    # seconds of build before the drop (the reference lands its place name at 2.67 s)


def stft_mag(y):
    win = np.hanning(NF).astype(np.float32)
    n = 1 + (len(y) - NF) // HOP
    idx = np.arange(NF)[None, :] + HOP * np.arange(n)[:, None]
    out = np.empty((n, NF // 2 + 1), np.float32)
    for a in range(0, n, 4096):
        out[a:a + 4096] = np.abs(np.fft.rfft(y[idx[a:a + 4096]] * win, axis=1))
    return out


def analyse(y):
    S = np.log1p(30 * stft_mag(y))
    freqs = np.fft.rfftfreq(NF, 1 / SR)
    flux = np.maximum(0, np.diff(S, axis=0, prepend=S[:1]))
    env = flux.sum(1); low = flux[:, freqs < 160].sum(1)
    def norm(x):
        x = x - np.convolve(x, np.ones(int(FR)) / int(FR), 'same')  # remove the slow trend
        x = np.maximum(0, x); return x / (x.max() + 1e-9)
    env, low = norm(env), norm(low)
    n = len(env); yy = np.r_[y, np.zeros(n * HOP + NF, np.float32)][:n * HOP].reshape(n, HOP).astype(np.float64)
    rms = np.sqrt(np.convolve((yy ** 2).mean(1), np.ones(8) / 8, 'same'))
    lowe = np.convolve(S[:, freqs < 160].mean(1), np.ones(16) / 16, 'same')
    return env, low, rms, lowe


def tempo(env):
    e = env[:int(FR * 180)] - env[:int(FR * 180)].mean()
    F = np.fft.rfft(e, 2 * len(e)); ac = np.fft.irfft(F * np.conj(F))[:len(e)]
    lags = np.arange(len(ac)); bpm = 60 * FR / np.maximum(lags, 1)
    ok = (bpm >= 60) & (bpm <= 200)
    prior = np.exp(-0.5 * (np.log2(np.maximum(bpm, 1) / 118) / 0.9) ** 2)
    score = np.where(ok, ac * prior, -np.inf)
    lag = int(np.argmax(score))
    # parabolic refinement
    if 1 <= lag < len(ac) - 1:
        a, b, c = ac[lag - 1], ac[lag], ac[lag + 1]
        lag = lag + 0.5 * (a - c) / (a - 2 * b + c + 1e-9)
    return 60 * FR / lag


def track(env, period):
    """Phase by comb sum, then follow the beat, snapping each one to the strongest onset within +-10 %."""
    n = len(env); best, ph = -1, 0
    for o in np.arange(0, period, 0.5):
        idx = (o + period * np.arange(int((n - o) / period))).astype(int)
        s = env[idx].sum()
        if s > best:
            best, ph = s, o
    beats = []; t = ph; w = max(1, int(period * 0.1))
    while t < n - 1:
        a, b = max(0, int(t) - w), min(n, int(t) + w + 1)
        k = a + int(np.argmax(env[a:b])) if env[a:b].max() > 0.15 else int(round(t))
        beats.append(0.7 * t + 0.3 * k)  # mostly the grid, a bit of the onset
        t = beats[-1] + period
    return np.array(beats) / FR


def main():
    a = sys.argv[1:]
    if len(a) < 2:
        raise SystemExit('usage: song <file | URL> <project> [--length 20] [--start s] [--drop s]')
    src, P = a[0], project(a[1])
    L = float(a[a.index('--length') + 1]) if '--length' in a else 20.0
    force_start = float(a[a.index('--start') + 1]) if '--start' in a else None
    force_drop = float(a[a.index('--drop') + 1]) if '--drop' in a else None
    if is_url(src):
        src = download(src, os.path.join(P, 'music'), True, P)
    elif not os.path.exists(src):
        raise SystemExit(f'no such file: {src}')
    full = read_audio(src, 48000, 2)
    write_wav(os.path.join(P, 'work', 'song.wav'), full, 48000)
    y = read_audio(os.path.join(P, 'work', 'song.wav'), SR, 1)
    dur = len(y) / SR
    if dur < L + 1:
        raise SystemExit(f'the song is {dur:.1f} s: it must be longer than the edit ({L:.0f} s)')
    env, low, rms, lowe = analyse(y)
    bpm = tempo(env)
    # fine tempo: the comb that lines up best with the onsets over the whole song (a 1 % error drifts a frame every few bars)
    best = (-1, bpm); e2 = env + low
    for cand in np.arange(bpm * 0.975, bpm * 1.025, 0.02):
        per = FR * 60 / cand; k = np.arange(int((len(e2) - per) / per))
        sc = max(e2[(o + per * k).astype(int)].sum() for o in np.arange(0, per, 1.0))
        if sc > best[0]:
            best = (sc, cand)
    bpm = best[1]
    period = FR * 60 / bpm
    beats = track(env + low, period)
    beat = 60 / bpm
    # downbeat phase: the beat position (of 4) with the most kick
    bi = np.clip((beats * FR).astype(int), 0, len(low) - 1)
    ph = int(np.argmax([low[bi[p::4]].mean() if len(bi[p::4]) else 0 for p in range(4)]))
    downs = beats[ph::4]
    # energy per beat (loudness + bass), smoothed over a bar
    def at(x, t):
        return x[np.clip((np.asarray(t) * FR).astype(int), 0, len(x) - 1)]
    E = at(rms, beats); B = at(lowe, beats)
    En = (E / (E.max() + 1e-9)) * 0.6 + (B - B.min()) / (B.max() - B.min() + 1e-9) * 0.4
    def win(t0, t1):
        m = (beats >= t0) & (beats < t1); return En[m].mean() if m.any() else 0.0
    drops = []
    for d in downs:
        if d < 2 or d > dur - 4:
            continue
        before, after = win(d - 4 * beat, d), win(d, d + 8 * beat)
        kick = at(low, [d]).item()
        drops.append({'t': round(float(d), 3), 'score': round(float((after - before) * 2 + after + 0.3 * kick), 3)})
    drops.sort(key=lambda x: -x['score'])
    # best section: a strong drop, about INTRO s after the start, and it keeps its energy afterwards
    k_intro = max(2, int(round(INTRO / beat)))
    cands = []
    for d in drops[:40]:
        s = d['t'] - k_intro * beat
        if s < 0 or s + L > dur - 0.3:
            continue
        cands.append((d['score'] + 1.2 * win(d['t'], s + L) - 0.6 * max(0, 0.25 - win(s + L - 3, s + L)), s, d['t']))
    if force_drop is not None:
        dd = min(beats, key=lambda b: abs(b - force_drop)); cands = [(9, dd - k_intro * beat, dd)]
    if force_start is not None:
        s = min(beats, key=lambda b: abs(b - force_start))
        later = [d for d in drops if s + 1.2 <= d['t'] <= s + L * 0.5]
        dd = min(later, key=lambda d: abs(d['t'] - s - INTRO))['t'] if later else s + k_intro * beat
        cands = [(9, s, dd)]
    if not cands:
        s = max(0.0, min(dur - L - 0.5, dur * 0.3)); cands = [(0, s, s + k_intro * beat)]
    sc, start, drop = max(cands)
    start = max(0.0, float(start))
    sect = {'start': round(start, 3), 'end': round(start + L, 3), 'drop': round(float(drop), 3), 'drop_in_edit': round(float(drop - start), 3), 'length': L}
    inside = [round(float(b - start), 3) for b in beats if start - 1e-6 <= b < start + L]
    accents = []
    for b in beats[(beats >= start) & (beats < start + L)]:
        if at(low, [b]).item() > 0.45:
            accents.append(round(float(b - start), 3))
    out = {'song': os.path.basename(src), 'duration': round(dur, 2), 'bpm': round(float(bpm), 2), 'beat': round(float(beat), 4),
           'beats': [round(float(b), 3) for b in beats], 'downbeats': [round(float(b), 3) for b in downs],
           'drops': drops[:12], 'section': sect, 'beats_in_edit': inside, 'accents_in_edit': accents}
    wj(os.path.join(P, 'work', 'beats.json'), out)
    # picture: energy over the whole song, beats, drops, chosen section
    Wd, Hd = 1800, 320
    img = np.full((Hd, Wd, 3), 18, np.uint8)
    xs = lambda t: int(t / dur * (Wd - 20)) + 10
    cv2.rectangle(img, (xs(start), 0), (xs(start + L), Hd), (60, 45, 20), -1)
    tt = np.linspace(0, dur, Wd - 20)
    ev = at(rms, tt); ev = ev / (ev.max() + 1e-9)
    for k in range(len(tt) - 1):
        cv2.line(img, (k + 10, Hd - 30 - int(ev[k] * (Hd - 80))), (k + 11, Hd - 30 - int(ev[k + 1] * (Hd - 80))), (90, 200, 255), 1)
    for b in beats:
        cv2.line(img, (xs(b), Hd - 26), (xs(b), Hd - 18), (160, 160, 160), 1)
    for d in drops[:6]:
        cv2.line(img, (xs(d['t']), 30), (xs(d['t']), Hd - 30), (60, 60, 230), 1)
    cv2.line(img, (xs(drop), 20), (xs(drop), Hd - 20), (40, 40, 255), 3)
    for m in range(0, int(dur) + 1, 15):
        label(img, f'{m // 60}:{m % 60:02d}', (xs(m), Hd - 4), .4)
    label(img, f'{bpm:.1f} BPM   section {tc(start)}-{tc(start + L)}   drop {tc(drop)} (= {drop - start:.2f} s into the edit)', (12, 22), .6)
    imwrite(os.path.join(P, 'work', 'energy.png'), img)
    print(f'  {bpm:.1f} BPM (beat {beat:.3f} s), {len(beats)} beats; best {L:.0f} s section {start:.2f}-{start + L:.2f} s, drop at {drop:.2f} s ({drop - start:.2f} s into the edit)')
    print('  other drops:', ', '.join(f"{d['t']:.1f}s" for d in drops[:6]))
    print('  wrote', os.path.join(P, 'work', 'beats.json'), 'and energy.png')


if __name__ == '__main__':
    main()

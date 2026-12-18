"""mix <project>: the song section + the camera sound kit on the edit's events, about -14 LUFS with true peaks
under -1 dBTP, muxed with work/picture.mp4 -> out/final.mp4 (+ out/final_720p.mp4, a small copy for phones).
Sounds come from assets/sfx (the skill author's own recordings). plan.json: "sfx_auto": true places them from the
events; "sfx": [{"at": 3.2, "name": "shutter_2", "db": -12}] adds more; "sfx_mute": ["whip"] turns a kind off."""
import json, os, re, subprocess as sp, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

SR = 48000


def levels(path):
    r = sp.run([exe('ffmpeg'), '-hide_banner', '-nostats', '-i', str(path), '-vn', '-af', 'loudnorm=I=-14:TP=-1.5:print_format=json', '-f', 'null', '-'],
               capture_output=True, encoding='utf-8', errors='replace')
    t = r.stderr; j = json.loads(t[t.rfind('{'):t.rfind('}') + 1])
    return float(j['input_i']), float(j['input_tp'])


def edges(x, a_ms=3, b_ms=30):
    x = x.copy(); a, b = int(SR * a_ms / 1000), int(SR * b_ms / 1000)
    if len(x) > a + b:
        x[:a] *= np.linspace(0, 1, a)[:, None]; x[-b:] *= np.linspace(1, 0, b)[:, None]
    return x


def auto_cues(plan):
    cues = []; sh = [1, 3, 2, 4]; q = 0
    cut_times = [s['t'] for s in plan['shots']][1:]
    fl_times = {round(f['at'], 3) for f in plan.get('flashes', [])}
    for f in plan.get('flashes', []):
        cues.append((f['at'] - 2 / 30, 'flash', -16)); cues.append((f['at'], f'shutter_{sh[q % 4]}', -11)); q += 1
    for w in plan.get('windows', []):
        if w.get('kind') == 'tiles':
            n = 3; d = (w['end'] - w['at']) / n
            for k in range(n):
                cues.append((w['at'] + k * d, 'tick', -17))
        else:
            cues.append((w['at'], 'tick', -15))
    for w in plan.get('whips', []):
        cues.append((w['at'] - 0.09, 'whip', -26))   # short and quiet: never a loud whoosh
    for t in plan.get('titles', []):
        n = len(str(t['text']).replace('|', '').replace(' ', ''))
        per = t.get('frames_per_letter', 1) / 30
        for k in range(0, n, 3):
            cues.append((t['at'] + k * per, 'tick', -21))
    for p in plan.get('places', []):
        cues.append((p['at'], 'sub', -15))
    rec = plan.get('rec', {})
    if rec is True or (isinstance(rec, dict) and rec.get('on', True)):
        cues.append(((rec.get('start', 0.23) if isinstance(rec, dict) else 0.23), 'beep', -20))
    for k, t in enumerate(cut_times):  # a shutter on every other plain cut
        if round(t, 3) not in fl_times and k % 2 == 0:
            cues.append((t, f'shutter_{sh[q % 4]}', -14)); q += 1
    return cues


def main():
    a = sys.argv[1:]
    if not a:
        raise SystemExit('usage: mix <project>')
    P = project(a[0]); plan = load_plan(P); L = plan['length']
    song = os.path.join(P, 'work', 'song.wav')
    if not os.path.exists(song):
        raise SystemExit('no song yet: run  song <file|URL> <project>')
    start = plan.get('song', {}).get('start')
    if start is None:
        start = rj(os.path.join(P, 'work', 'beats.json'))['section']['start']
    n = int(round(L * SR))
    music = read_audio(song, SR, 2, start=start, dur=L + 0.1)[:n]
    if len(music) < n:
        music = np.vstack([music, np.zeros((n - len(music), 2), np.float32)])
    t = np.arange(n) / SR
    music *= np.interp(t, [0, 0.015, L - 0.6, L], [0, 1, 1, 0])[:, None].astype(np.float32)
    music *= 10 ** (plan.get('music_db', 0) / 20)
    cues = (auto_cues(plan) if plan.get('sfx_auto', True) else []) + [(c['at'], c['name'], c.get('db', -14)) for c in plan.get('sfx', [])]
    mute = set(plan.get('sfx_mute', []))
    fx = np.zeros_like(music); kit = {}; used = []
    for at, name, db in sorted(cues):
        if any(name.startswith(m) for m in mute) or at < 0 or at >= L:
            continue
        if name not in kit:
            p = os.path.join(ASSETS, 'sfx', name + '.wav')
            if not os.path.exists(p):
                print(f'  no sound called {name} in assets/sfx: skipped'); kit[name] = None; continue
            kit[name] = edges(read_audio(p, SR, 2))
        x = kit[name]
        if x is None:
            continue
        peak = np.abs(x).max() + 1e-9
        onset = int(np.argmax(np.abs(x).max(1) > 0.25 * peak))
        pos = int(round(at * SR)) - onset
        if pos < 0:
            x = x[-pos:]; pos = 0
        seg = x[:max(0, n - pos)] * (10 ** (db / 20) / peak)
        fx[pos:pos + len(seg)] += seg; used.append({'at': round(at, 3), 'name': name, 'db': db})
    # music around -16 LUFS first, effects ride on top, then the whole thing to -14 with a smooth peak limiter
    tmp = os.path.join(P, 'work', 'mix.wav')
    write_wav(tmp, music); li, _ = levels(tmp); music *= 10 ** ((-16 - li) / 20)
    audio = music + fx
    for _ in range(3):
        blk = 240
        pk = np.abs(audio).max(1); pk = np.r_[pk, np.zeros((-len(pk)) % blk)].reshape(-1, blk).max(1)
        g = np.minimum(1, 0.80 / np.maximum(pk, 1e-6))
        for k in range(len(g) - 2, -1, -1):
            g[k] = min(g[k], g[k + 1] + 0.05)        # look ahead: start reducing before a peak
        for k in range(1, len(g)):
            g[k] = min(g[k], g[k - 1] + 0.012)       # recover slowly
        audio *= np.interp(np.arange(n) / blk, np.arange(len(g)) + 0.5, g)[:, None].astype(np.float32)
        write_wav(tmp, audio); li, tp = levels(tmp)
        audio *= 10 ** ((-14 - li) / 20)
    audio = np.clip(audio, -0.98, 0.98)
    write_wav(tmp, audio); li, tp = levels(tmp)
    if tp > -2.0:  # the AAC encode adds up to ~1 dB of peak: keep the final file under -1 dBTP
        audio *= 10 ** ((-2.0 - tp) / 20); write_wav(tmp, audio); li, tp = levels(tmp)
    wj(os.path.join(P, 'work', 'sfx_map.json'), used)
    pic = os.path.join(P, 'work', 'picture.mp4')
    if not os.path.exists(pic):
        raise SystemExit('no picture yet: run  render <project>')
    out = os.path.join(P, 'out', 'final.mp4')
    run([exe('ffmpeg'), '-v', 'error', '-y', '-i', pic, '-i', tmp, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k',
         '-shortest', '-movflags', '+faststart', out])
    small = os.path.join(P, 'out', 'final_720p.mp4')
    w, h = plan['size']; sw, shh = (1280, 720) if w >= h else (720, 1280)
    run([exe('ffmpeg'), '-v', 'error', '-y', '-i', out, '-vf', f'scale={sw}:{shh}', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24',
         '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', small])
    print(f'  {len(used)} sounds placed; mix {li:.1f} LUFS, {tp:.1f} dBTP')
    print('  wrote', out, f'({os.path.getsize(out) / 1e6:.1f} MB) and', small, f'({os.path.getsize(small) / 1e6:.1f} MB)')


if __name__ == '__main__':
    main()

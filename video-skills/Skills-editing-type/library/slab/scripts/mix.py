"""The sound of an edit: the voice, one effect for every move, and a bed only when the creator gives one.

    python mix.py <project dir> --kit <EditKit> --pack <71 SFX PACK> [--music file] [--music-db -24]
                  [--sfx full|soft|none] [--lufs -14]

Reads work/voice.wav, work/cues.json ([{"t", "k"}]) and work/songs.json ([{"file", "t", "end", "from"}], the songs a scene plays),
both written by the build, and writes work/mix.wav. A song is full where nobody speaks and soft under the voice.
The effects come from the creator's own kit (assets/EditKit); the pack in the repo stands in when it is not there.
"""
import argparse, json, os, re, subprocess, sys
import numpy as np
import soundfile as sf

SR = 48000
# what is heard for each move: kit sounds (they take turns), the stand-in from the pack, dB under full scale, seconds
SOUNDS = {
    'slide': (['whoosh-soft', 'whoosh'], 'clean-fast-swooshaiff-14784.mp3', -21, 0.5),
    'zoom': (['whoosh-air'], 'fast-whoosh-118248.mp3', -23, 0.8),
    'dim': (['whoosh-deep'], 'mixkit-cinematic-wind-swoosh-1471.wav', -23, 0.9),
    'land': (['pop', 'pop-soft'], 'Pop Bubble Sound Effect.mp3', -18, 0.25),
    'drop': (['pop-soft'], 'Pop Bubble Sound Effect.mp3', -17, 0.25),
    'item': (['tap'], 'mouse click.mp3', -21, 0.2),
    'title': (['whoosh-air'], 'ES_Jump Swish - SFX Producer.mp3', -25, 0.6),
    'label': (['whoosh-soft'], 'Fast Whoosh Sound Effect.mp3', -23, 0.35),
    'under': (['paper'], 'smooth_pencil_sfx.MP3', -25, 0.3),
    'move': (['whoosh-soft'], 'clean-fast-swooshaiff-14784.mp3', -26, 0.35),
    'type': (['key'], 'keyboard press.mp3', -24, 0.16),
    'click': (['click'], 'mouse click.mp3', -15, 0.2),
    'crack': (['glass'], 'Heavy object Hit and body thud sound effect.mp3', -14, 0.7),
    'cross': (['whip'], 'smooth_pencil_sfx.MP3', -19, 0.2),
    'flip': (['paper'], 'Paper Flip Sound Effect.mp3', -20, 0.28),
    'fill': (['whoosh-air'], 'ES_Riser Suction 5 - SFX Producer.mp3', -22, 0.9),
    'roll': (['whoosh-air'], 'Digital counting.mp3', -22, 0.8),
}
SOFT = {'slide', 'zoom', 'dim', 'label'}
REPEAT = {'type': (8, 0.078), 'flip': (4, 0.13)}             # played again and again: a hand typing, pages turning


def decode(path, channels=2):
    r = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-vn', '-ac', str(channels), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
    if r.returncode:
        sys.exit(f'mix: cannot read {path}')
    return np.frombuffer(r.stdout, np.float32).reshape(-1, channels).copy()


def effect(path, longest):
    """The sound cut to length at full scale, and the second in it that has to meet the move."""
    x = decode(path)
    level = np.convolve(np.abs(x).max(1), np.ones(240) / 240, 'same')
    first = int(np.argmax(level > level.max() * 0.04))
    x, level = x[first:first + int(longest * SR)], level[first:first + int(longest * SR)]
    fade = min(len(x) // 2, int(0.05 * SR))
    x[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None] ** 1.5
    return x / (np.abs(x).max() + 1e-9), int(np.argmax(level))


def integrated(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-i', path, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='replace')
    return float(re.findall(r'I:\s+(-?[\d.]+|-inf) LUFS', r.stderr)[-1].replace('-inf', '-99'))


def speaking(voice):
    """How much the voice is heard at each sample, 0 to 1: it opens 0.12 s before a word and closes softly after it."""
    step = SR // 100
    level = np.sqrt((voice[:len(voice) // step * step].reshape(-1, step) ** 2).mean(1))
    if not len(level) or level.max() < 1e-4:
        return np.zeros(len(voice), np.float32)
    on = np.convolve((level > level.max() * 0.06).astype(np.float32), np.ones(41), 'same') > 0        # the breath between two words is not silence
    soft = np.convolve(np.pad(on.astype(np.float32), 12, 'edge'), np.ones(25) / 25, 'valid')
    return np.interp(np.arange(len(voice)) / step, np.arange(len(soft)) + 0.5, soft).astype(np.float32)


def played(s, n, speech):
    """One song from its second `from`, as loud as the voice where nobody speaks and 14 dB softer under it."""
    at, long = int(s['t'] * SR), int(max(0, min(n / SR, s['end'] + 0.25) - s['t']) * SR)
    x = decode(s['file'])[int(s.get('from', 0) * SR):][:long]
    if not len(x):
        return at, x
    x = x * (10 ** (-19 / 20) / (np.sqrt((x ** 2).mean()) + 1e-9))
    x *= (10 ** (-14 * speech[at:at + len(x)] / 20))[:, None]
    up, down = min(len(x), int(0.05 * SR)), min(len(x), int(0.45 * SR))
    x[:up] *= np.linspace(0, 1, up, dtype=np.float32)[:, None]; x[-down:] *= np.linspace(1, 0, down, dtype=np.float32)[:, None]
    return at, x


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('project'); ap.add_argument('--kit', default=''); ap.add_argument('--pack', default='')
    ap.add_argument('--music'); ap.add_argument('--music-db', type=float, default=-24)
    ap.add_argument('--sfx', choices=['full', 'soft', 'none'], default='full'); ap.add_argument('--lufs', type=float, default=-14)
    ap.add_argument('--length', type=float, default=0)
    a = ap.parse_args()
    work = os.path.join(a.project, 'work')
    voice = decode(os.path.join(work, 'voice.wav'), 1)[:, 0]
    cues = json.load(open(os.path.join(work, 'cues.json'), encoding='utf-8'))
    n = max(len(voice), int(a.length * SR)); voice = np.pad(voice, (0, n - len(voice)))

    # the voice: rumble out, level where it speaks brought to -18 dBFS
    voice = voice - np.convolve(voice, np.ones(1200) / 1200, 'same')
    blocks = voice[:n // 2400 * 2400].reshape(-1, 2400); rms = np.sqrt((blocks ** 2).mean(1)); loud = rms[rms > rms.max() * 0.12]
    spoken = len(loud) > 0 and rms.max() > 1e-4
    if spoken:
        voice *= 10 ** (-18 / 20) / np.sqrt((loud ** 2).mean())
    mix = np.stack([voice, voice], 1)

    fx, cache, turn, used, last = np.zeros((n, 2), np.float32), {}, {}, 0, {}
    for c in cues if a.sfx != 'none' else []:
        k = c['k']
        if k not in SOUNDS or (a.sfx == 'soft' and k not in SOFT) or c['t'] - last.get(k, -9) < 0.06:
            continue
        last[k] = c['t']
        names, stand_in, db, longest = SOUNDS[k]
        name = names[turn.get(k, 0) % len(names)]; turn[k] = turn.get(k, 0) + 1
        path = next((p for p in (os.path.join(a.kit, 'sfx', name + '.wav'), os.path.join(a.pack, stand_in)) if os.path.isfile(p)), None)
        if not path:
            continue
        x, hit = cache.setdefault(path, effect(path, longest))
        times, every = REPEAT.get(k, (1, 0))
        for r in range(times):
            i = int((c['t'] + r * every) * SR) - hit
            g = 10 ** ((db - 1.5 * (r % 3)) / 20)
            s = x[-i:] if i < 0 else x
            i = max(0, i); s = s[:n - i]
            fx[i:i + len(s)] += s * g
        used += 1
    top = np.abs(fx).max()
    if top > 0.3:                                          # many at once stay under the voice
        fx = np.tanh(fx / 0.3) * 0.3
    mix = mix + fx

    listed = os.path.join(work, 'songs.json')
    songs = json.load(open(listed, encoding='utf-8')) if os.path.isfile(listed) else []
    speech = speaking(voice) if songs else None
    for s in songs:
        at, x = played(s, n, speech)
        mix[at:at + len(x)] += x

    if a.music:
        bed = decode(a.music); bed = np.tile(bed, (n // len(bed) + 1, 1))[:n]
        bed *= 10 ** ((-18 + a.music_db) / 20) / (np.sqrt((bed ** 2).mean()) + 1e-9)
        up, down = int(0.3 * SR), int(1.0 * SR)
        bed[:up] *= np.linspace(0, 1, up, dtype=np.float32)[:, None]; bed[-down:] *= np.linspace(1, 0, down, dtype=np.float32)[:, None]
        mix = mix + bed

    raw, out = os.path.join(work, 'mix_raw.wav'), os.path.join(work, 'mix.wav')
    sf.write(raw, mix.astype(np.float32), SR, subtype='FLOAT')
    level = integrated(raw)
    gain = a.lufs - level if spoken else 0.0
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', raw, '-af', f'volume={gain:.2f}dB,alimiter=limit=0.82:attack=3:release=60:level=false', '-ar', str(SR), '-c:a', 'pcm_s16le', out], check=True)
    os.remove(raw)
    extra = (f', {len(songs)} song' + ('s' if len(songs) > 1 else '') if songs else '') + (', music' if a.music else '')
    print(f'mix: {used} effects{extra}, {integrated(out):.1f} LUFS' + ('' if spoken else ' (no voice yet)'))


if __name__ == '__main__':
    main()

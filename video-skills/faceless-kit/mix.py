"""The sound of an edit: the voice, one effect for every move, and a bed only when the creator gives one.

    python mix.py <project dir> --sounds <sounds.json of the style> --kit <EditKit> --pack <71 SFX PACK> [--music file] [--music-db -24]
                  [--sfx full|soft|none] [--lufs -14]

Reads work/voice.wav, work/cues.json ([{"t", "k"}], with "until" for a sound that lasts as long as its move) and work/songs.json ([{"file", "t", "end", "from"}], the songs a scene plays),
both written by the build, and writes work/mix.wav. A song is full where nobody speaks and soft under the voice.
The effects come from the creator's own kit (assets/EditKit); the pack in the repo stands in when it is not there.
A style whose sounds.json has "own" uses the creator's own files (--own) before both. "db" is then how loud one is beside the voice, to the ear on a phone.
Nothing covers the voice: every effect and every song that is played is turned down by itself where a word is said, to 10 dB under that word, and a mix in which a word stands
less than 7 dB above all the rest (music that is too loud) is refused. What is bright in them (a tick, a chime, dust) also stays under the consonants: k, t and s
lie above 2000 Hz, are far softer than the vowels, and are what tells one word from another.
"""
import argparse, json, os, re, subprocess, sys
import numpy as np
import soundfile as sf

SR = 48000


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


def ear(x, low=60.0):
    """How loud each 100 ms is to the ear, 50 ms apart: what lies under `low` Hz counts little, what a voice is made of counts more."""
    x = x.mean(1) if x.ndim > 1 else x
    x = np.pad(x, (0, max(0, SR // 10 - len(x)))); hz = np.fft.rfftfreq(len(x), 1 / SR)
    y = np.fft.irfft(np.fft.rfft(x) / np.sqrt(1 + (low / np.maximum(hz, 1)) ** 4) * (1 + 0.58 / (1 + (1500 / np.maximum(hz, 1)) ** 2)), len(x)) ** 2
    total = np.concatenate([[0], np.cumsum(y)]); at = np.arange(0, len(x) - SR // 10 + 1, SR // 20)
    return np.sqrt((total[at + SR // 10] - total[at]) / (SR // 10))


PHONE = 250.0       # under this a phone plays next to nothing


def own_effect(path, sound, long, semitones=0):
    """One of the creator's effects, cut to length with an end that dies away, as loud as the voice to the ear on a phone; and the sample in it that meets the move."""
    x = decode(path); level = np.convolve(np.abs(x).max(1), np.ones(240) / 240, 'same')
    first = max(0, int(np.argmax(level > level.max() * 0.04)) - 96); x = x[first:]
    if semitones:
        at = np.arange(0, len(x) - 1, 2 ** (semitones / 12)); x = np.stack([np.interp(at, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1).astype(np.float32)
    whole = len(x) <= int(long * SR); x = x[:int(long * SR)]
    f = np.fft.rfft(x, axis=0); hz = np.fft.rfftfreq(len(x), 1 / SR)
    x = np.fft.irfft(f * (1 / (1 + (90 / np.maximum(hz, 1)) ** 4))[:, None], len(x), axis=0).astype(np.float32)          # no rumble
    x[:48] *= np.linspace(0, 1, len(x[:48]), dtype=np.float32)[:, None]
    fade = min(len(x) // 2, int((0.02 if whole else 0.35) * SR)); x[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None] ** (1 if whole else 2)
    gain = min(1 / (ear(x, PHONE).max() + 1e-6), 10 ** (4 / 20) / (ear(x).max() + 1e-6))                                 # a dull one is not made to boom on headphones
    level = np.convolve(np.abs(x).max(1), np.ones(480) / 480, 'same')
    return x * gain, int(np.argmax(level > level.max() * 0.3)) if sound.get('at') == 'start' else int(np.argmax(np.convolve(np.abs(x).max(1), np.ones(240) / 240, 'same')))


def chosen(cues, sounds, apart):
    """One thing is heard at a time: of two that would fall within `apart` seconds only the one of the higher rank stays, and of two alike the first.
    What lasts (typing, a ticking clock) runs on under the others."""
    lasting = [c for c in cues if c.get('until', c['t']) - c['t'] > 0.4]; kept = []
    for c in sorted((c for c in cues if c not in lasting), key=lambda c: (-sounds[c['k']].get('rank', 7), c['t'])):
        if all(abs(c['t'] - other['t']) >= apart - 1e-6 for other in kept):
            kept.append(c)
    return sorted(kept + lasting, key=lambda c: c['t'])


CLEAR, LEAST = 10.0, 7.0      # dB: an effect stays this far under every word; with music and all together no word may stand closer than LEAST


def spoken_words(work, voice):
    """[(start, end, how loud to the ear, the word)] of every word; without words.json every 0.2 s in which somebody speaks."""
    file = os.path.join(work, 'words.json'); loud = ear(voice, PHONE); words = []
    if os.path.isfile(file):
        given = json.load(open(file, encoding='utf-8')); given = given if isinstance(given, list) else given['words']
        words = [(float(w['s']), max(float(w['e']), float(w['s']) + 0.1), w['w']) for w in given]
    if not words:
        words = [(i / 20, i / 20 + 0.2, f'{i / 20:.1f} s') for i in range(0, len(loud), 4)]
    row = [(s, e, float(np.sqrt((loud[int(s * 20):max(int(s * 20) + 1, int(e * 20) - 1)] ** 2).mean() if int(s * 20) < len(loud) else 0)), w) for s, e, w in words]
    most = max((r[2] for r in row), default=0)
    return [r for r in row if r[2] > most * 0.04 and r[2] > 1e-4]


def under_words(fx, words, clear=CLEAR):
    """The effects, or a song that is played, turned down wherever they would come closer than CLEAR to a word; in the pauses they are as they were."""
    loud = ear(fx, PHONE); room = np.full(len(loud), np.inf)
    for s, e, level, _ in words:                           # the 100 ms from i / 20 on touch the word
        i, j = max(0, int((s - 0.14) * 20) + 1), int((e + 0.04) * 20) + 1
        room[i:j] = np.minimum(room[i:j], level * 10 ** (-clear / 20))
    gain = np.minimum(1, room / (loud + 1e-9))
    gain = np.pad(gain, 2, 'edge'); gain = np.array([gain[max(0, i - 1):i + 2].min() for i in range(len(gain))])
    gain = np.convolve(np.pad(gain, 1, 'edge'), np.ones(3) / 3, 'valid')[2:-2]                  # opens and closes in a tenth of a second, never above what is needed
    return fx * np.interp(np.arange(len(fx)) / SR, np.arange(len(gain)) / 20 + 0.05, gain).astype(np.float32)[:, None]


SHARP = 8.0      # dB: how far the bright part of an effect stays under the consonants


def treble(x):
    """What lies above 2000 Hz, where the consonants are."""
    hz = np.fft.rfftfreq(len(x), 1 / SR); part = np.clip((hz - 1700) / 600, 0, 1)
    return np.fft.irfft(np.fft.rfft(x, axis=0) * (part[:, None] if x.ndim > 1 else part), len(x), axis=0).astype(np.float32)


def under_consonants(fx, voice, words):
    """The bright part of the effects turned down under every word, below how loud the consonants of that word are; the rest of them stays as it is.
    A word with hardly any ("itu", "dua") counts as 9 dB softer than usual, or a sound would lose all its brightness there."""
    loud = ear(treble(voice)); at = lambda s, e: loud[int(s * 20):max(int(s * 20) + 1, int(e * 20) - 1)]
    said = [float(np.sqrt((at(s, e) ** 2).mean())) if len(at(s, e)) else 0.0 for s, e, _, _ in words]; least = float(np.median(said)) * 10 ** (-9 / 20)
    if least < 1e-6:                                      # a voice without any, a test tone
        return fx
    top = treble(fx)
    return fx - top + under_words(top, [(s, e, max(level, least), w) for (s, e, _, w), level in zip(words, said)], SHARP)


def closest(rest, words):
    """The word that stands least above all that is not the voice: (dB, word, second)."""
    loud = ear(rest, PHONE); found = (99.0, '', 0.0)
    for s, e, level, w in words:
        part = loud[int(s * 20):max(int(s * 20) + 1, int(e * 20) - 1)]
        if len(part):
            found = min(found, (float(20 * np.log10(level / (np.sqrt((part ** 2).mean()) + 1e-9))), w, s))
    return found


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
    ap.add_argument('project'); ap.add_argument('--sounds', required=True); ap.add_argument('--kit', default=''); ap.add_argument('--pack', default=''); ap.add_argument('--own', default='')
    ap.add_argument('--music'); ap.add_argument('--music-db', type=float, default=-24)
    ap.add_argument('--sfx', choices=['full', 'soft', 'none'], default='full'); ap.add_argument('--lufs', type=float, default=-14)
    ap.add_argument('--length', type=float, default=0)
    a = ap.parse_args()
    work = os.path.join(a.project, 'work')
    table = json.load(open(a.sounds, encoding='utf-8')); SOUNDS, SOFT, REPEAT = table['sounds'], table['soft'], table['repeat']
    OWN = {**table.get('own', {}), **{f'thing:{k}': v for k, v in table.get('things', {}).items()}}
    files = {os.path.splitext(f)[0]: os.path.join(a.own, f) for f in sorted(os.listdir(a.own))} if a.own and os.path.isdir(a.own) else {}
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
    mine = {k: [f for f in s['files'] if f in files] for k, s in OWN.items()}
    heard = ear(voice, PHONE); speech_level = float(np.sqrt((heard[heard > heard.max() * 0.12] ** 2).mean())) if spoken else 10 ** (-18 / 20)
    if OWN:
        cues = chosen([c for c in cues if c['k'] in OWN and (mine[c['k']] or c['k'] in SOUNDS)], OWN, table.get('apart', 0))
    steps = [0, 2, 4, 7, 9]
    for c in cues if a.sfx != 'none' else []:
        k = c['k']
        if (k not in SOUNDS and not mine.get(k)) or (a.sfx == 'soft' and k not in SOFT) or c['t'] - last.get(k, -9) < 0.06:
            continue
        if mine.get(k):                                    # the creator's own effects come first
            sound = OWN[k]; row = turn.get(k, (0, 0)); row = (row[0] + 1, row[1] + 1 if c['t'] - last.get(k, -9) < 1.6 else 0) if k in turn else (0, 0); turn[k] = row
            last[k] = c['t']; name = mine[k][row[0] % len(mine[k])]; up = steps[min(row[1], 4)] if sound.get('rise') else 0
            lasts = max(0.15, c['until'] - c['t']) if 'until' in c else None; every = sound.get('every')
            long = min(sound['long'], lasts + 0.12) if lasts and sound.get('at') == 'start' and not every else sound['long']
            key = (name, round(long, 2), up, sound.get('at'))
            if key not in cache:
                cache[key] = own_effect(files[name], sound, long, up)
            x, hit = cache[key]; level = speech_level * 10 ** (sound['db'] / 20)
            for r in range(max(1, int((lasts or 0.5) / every)) if every else 1):
                i = int((c['t'] + r * (every or 0)) * SR) - hit; s = (x[-i:] if i < 0 else x) * level * (0.8 if r % 2 else 1); i = max(0, i); s = s[:max(0, n - i)]
                fx[i:i + len(s)] += s
            used += 1
            continue
        last[k] = c['t']
        names, stand_in, db, longest = SOUNDS[k]
        count = turn.get(k, (0, 0))[0]; name = names[count % len(names)]; turn[k] = (count + 1, 0)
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
    most = 0.5 if files and OWN else 0.3                   # many at once stay under the voice
    if np.abs(fx).max() > most:
        fx = np.tanh(fx / most) * most
    words = spoken_words(work, voice) if spoken else []
    if words:
        fx = under_consonants(under_words(fx, words), voice, words)
    alone = mix.copy(); mix = mix + fx

    listed = os.path.join(work, 'songs.json')
    songs = json.load(open(listed, encoding='utf-8')) if os.path.isfile(listed) else []
    speech = speaking(voice) if songs else None
    sung = np.zeros((n, 2), np.float32)
    for s in songs:
        at, x = played(s, n, speech)
        sung[at:at + len(x)] += x
    mix = mix + (under_consonants(under_words(sung, words), voice, words) if songs and words else sung)

    before = mix.copy()
    if a.music:
        bed = decode(a.music); bed = np.tile(bed, (n // len(bed) + 1, 1))[:n]
        bed *= 10 ** ((-18 + a.music_db) / 20) / (np.sqrt((bed ** 2).mean()) + 1e-9)
        up, down = int(0.3 * SR), int(1.0 * SR)
        bed[:up] *= np.linspace(0, 1, up, dtype=np.float32)[:, None]; bed[-down:] *= np.linspace(1, 0, down, dtype=np.float32)[:, None]
        mix = mix + bed

    near = closest(mix - alone, words) if words else (99.0, '', 0.0)
    if near[0] < LEAST:
        less, music = 0, mix - before
        while a.music and less < 40 and closest(before - alone + music * 10 ** (-less / 20), words)[0] < LEAST:
            less += 1
        sys.exit(f'mix: "{near[1]}" at {near[2]:.1f} s is only {near[0]:.0f} dB louder than what sounds with it, so it is not understood. '
                 + (f'The music is too loud: --music-db {a.music_db - less:.0f}, or a calmer piece of music.' if a.music and less < 40 else 'Is the voice there, and does work/words.json belong to it? Run the voice command again.'))

    raw, out = os.path.join(work, 'mix_raw.wav'), os.path.join(work, 'mix.wav')
    sf.write(raw, mix.astype(np.float32), SR, subtype='FLOAT')
    level = integrated(raw)
    gain = a.lufs - level if spoken else 0.0
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', raw, '-af', f'volume={gain:.2f}dB,alimiter=limit=0.82:attack=3:release=60:level=false', '-ar', str(SR), '-c:a', 'pcm_s16le', out], check=True)
    os.remove(raw)
    extra = (f', {len(songs)} song' + ('s' if len(songs) > 1 else '') if songs else '') + (', music' if a.music else '')
    print(f'mix: {used} effects{extra}, {integrated(out):.1f} LUFS' + (f', every word at least {near[0]:.0f} dB above the rest' if words and near[0] < 99 else '' if spoken else ' (no voice yet)'))


if __name__ == '__main__':
    main()

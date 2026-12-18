"""Lightbox step 1: cut the raw take and tighten the pauses.

python -X utf8 cut.py <video dir>

Reads work/clip.json: {"title", "src": "raw/take.mp4", "segments": [[src_start, src_end], ...]} in source seconds, play order.
Pauses longer than 0.25 s inside or between segments become ~0.15 s . 12 ms audio fades at every join.
Writes work/clip.mp4 (the take's own size, 30 fps, its own colour), work/voice.wav, work/words.json, work/transcript.txt, work/cuts.json."""
import os, subprocess, sys
import numpy as np
import soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import FFMPEG, TAG709, ff, probe, rj, wj, wt, transcribe, source_colour, FPS

FADE = 0.012
MAXP, KEEP_A, KEEP_B = 0.25, 0.09, 0.06      # a pause above MAXP keeps KEEP_A after the word and KEEP_B before the next


def speech_runs(x, sr, thr_db=None):
    """[(start, end)] of sound above the floor, 10 ms hops."""
    h = int(sr * 0.01)
    n = len(x) // h
    r = np.sqrt(np.mean(x[:n * h].reshape(n, h) ** 2, axis=1) + 1e-12)
    db = 20 * np.log10(r)
    db = np.convolve(db, np.ones(3) / 3, 'same')
    top = np.percentile(db, 92)
    floor = np.percentile(db, 6)
    thr = thr_db if thr_db is not None else max(floor + 8, top - 30)
    on = db > thr
    runs, i = [], 0
    while i < n:
        if on[i]:
            j = i
            while j < n and on[j]:
                j += 1
            if j - i >= 4:
                runs.append([i * 0.01, j * 0.01])
            i = j
        else:
            i += 1
    return runs, thr


def main():
    d = os.path.abspath(sys.argv[1])
    work = os.path.join(d, 'work')
    clip = rj(os.path.join(work, 'clip.json'))
    src = os.path.join(d, clip.get('src', 'raw/take.mp4'))
    full = os.path.join(work, 'src.wav')
    ff(['-i', src, '-vn', '-ac', '1', '-ar', '48000', full])
    x, sr = sf.read(full)
    pieces = []
    for a, b in clip['segments']:
        a, b = float(a), float(b)
        runs, thr = speech_runs(x[int(a * sr):int(b * sr)], sr, clip.get('thr_db'))
        if not runs:
            pieces.append([a, b])
            continue
        # merge sounds closer than MAXP into one piece
        merged = [runs[0][:]]
        for r in runs[1:]:
            if r[0] - merged[-1][1] <= MAXP:
                merged[-1][1] = r[1]
            else:
                merged.append(r[:])
        for r in merged:
            if r[1] - r[0] < 0.08:
                continue
            s = max(0.0, r[0] - KEEP_B)
            e = min(b - a, r[1] + KEEP_A)
            pieces.append([a + s, a + e])
    # snap to the frame grid so picture and sound stay together
    snap = [[round(round(a * FPS) / FPS, 4), round(round(b * FPS) / FPS, 4)] for a, b in pieces]
    out = [snap[0]]
    for p in snap[1:]:
        if 0 <= p[0] - out[-1][1] < 0.001:
            out[-1][1] = p[1]
        else:
            out.append(p)
    wj(os.path.join(work, 'cuts.json'), out)
    fc, vs = [], []
    col = source_colour(src)
    for k, (a, b) in enumerate(out):
        fc.append(f'[0:v]trim=start={a:.4f}:end={b:.4f},setpts=PTS-STARTPTS,fps={FPS}{"," + col if col else ""},setsar=1[v{k}]')
        fc.append(f'[0:a]atrim=start={a:.4f}:end={b:.4f},asetpts=PTS-STARTPTS,aresample=48000,'
                  f'afade=t=in:d={FADE},afade=t=out:st={max(0, b - a - FADE):.4f}:d={FADE}[a{k}]')
        vs.append(f'[v{k}][a{k}]')
    fc.append(''.join(vs) + f'concat=n={len(out)}:v=1:a=1[v][a]')
    mov = os.path.join(work, 'clip.mov')
    graph, tail = ';'.join(fc), ['-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-crf', '13', '-preset', 'medium', '-pix_fmt', 'yuv420p', *TAG709, '-c:a', 'pcm_s16le', mov]
    if len(graph) < 24000:
        ff(['-i', src, '-filter_complex', graph, *tail])
    else:                                  # Windows command lines stop at 32k characters: long cuts go through a file
        g = os.path.join(work, 'cut_graph.txt'); wt(g, graph)
        if subprocess.run([FFMPEG, '-hide_banner', '-y', '-loglevel', 'error', '-i', src, '-/filter_complex', g, *tail], stderr=subprocess.DEVNULL).returncode:
            ff(['-i', src, '-filter_complex_script', g, *tail])
        os.remove(g)
    ff(['-i', mov, '-c:v', 'copy', '-an', os.path.join(work, 'clip.mp4')])
    ff(['-i', mov, '-vn', '-ac', '1', '-ar', '48000', os.path.join(work, 'voice.wav')])
    os.remove(mov); os.remove(full)
    dur = probe(os.path.join(work, 'clip.mp4'))['dur']
    print(f'cut: {len(out)} pieces, {dur:.2f} s (was {sum(b - a for a, b in clip["segments"]):.2f} s)')
    wav = os.path.join(work, 'clip16k.wav')
    ff(['-i', os.path.join(work, 'voice.wav'), '-ac', '1', '-ar', '16000', wav])
    words, segs = transcribe(wav, lang=clip.get('lang'))
    for w in words:                       # clip.json "fix": {"got": "cut"} corrects misheard words
        w['w'] = clip.get('fix', {}).get(w['w'], w['w'])
    wj(os.path.join(work, 'words.json'), {'words': words, 'segments': segs, 'duration': round(dur, 3)})
    wt(os.path.join(work, 'transcript.txt'), '\n'.join(f'[{s["s"]:6.2f}-{s["e"]:6.2f}] {s["text"]}' for s in segs) + '\n')
    for w in words:
        print(f"{w['w']}[{w['s']:.2f}]", end=' ')
    print()


if __name__ == '__main__':
    main()

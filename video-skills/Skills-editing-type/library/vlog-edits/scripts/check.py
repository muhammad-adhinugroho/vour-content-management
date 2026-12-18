"""check <project>: scores the edit against reference/guardrails.json (plan timing, the decoded picture and sound)
-> out/check.md, and draws out/sheet.jpg (6 frames a second of the render) to look at."""
import os, subprocess as sp, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mix import levels


def onsets(path):
    y = read_audio(path, 22050, 1)
    if len(y) < 4096:
        return []
    hop, nf = 256, 1024; n = 1 + (len(y) - nf) // hop
    idx = np.arange(nf)[None, :] + hop * np.arange(n)[:, None]
    S = np.log1p(30 * np.abs(np.fft.rfft(y[idx] * np.hanning(nf), axis=1)))
    fl = np.maximum(0, np.diff(S, axis=0)).sum(1)
    fl = fl - np.convolve(fl, np.ones(43) / 43, 'same'); thr = np.percentile(fl, 75) + 0.5 * fl.std()
    out = []; last = -1e9
    for k in range(1, len(fl) - 1):
        if fl[k] > thr and fl[k] >= fl[k - 1] and fl[k] >= fl[k + 1] and (k - last) * hop / 22050 > 0.08:
            out.append(k * hop / 22050); last = k
    return out


def main():
    a = sys.argv[1:]
    if not a:
        raise SystemExit('usage: check <project>')
    P = project(a[0]); plan = load_plan(P); G = rj(os.path.join(SKILL, 'reference', 'guardrails.json'))
    fps = plan['fps']; L = plan['length']; spans, N = shot_spans(plan)
    final = os.path.join(P, 'out', 'final.mp4')
    rows = []
    def row(name, val, rng, fmt='{:.2f}', why=''):
        ok = rng[0] - 1e-9 <= val <= rng[1] + 1e-9
        rows.append((name, fmt.format(val), f'{rng[0]:g} - {rng[1]:g}', 'ok' if ok else 'FIX', why))
    lens = np.array([(b - a) / fps for a, b in spans])
    row('length (s)', L, G['seconds'])
    row('cuts per second', (len(spans) - 1) / L, G['cuts_per_s'])
    row('shortest shot (s)', lens.min(), G['shot_s'], why='a flash-frame stub reads as a glitch')
    row('longest shot (s)', lens.max(), G['shot_s'])
    row('median shot (s)', float(np.median(lens)), G['median_shot_s'])
    fl = sorted(plan.get('flashes', []), key=lambda f: f['at'])
    row('white flashes per 10 s', len(fl) / L * 10, G['flashes_per_10s'])
    if fl:
        row('frames per flash (max)', max(f.get('frames', 4) for f in fl), G['flash_frames'], '{:.0f}')
        if len(fl) > 1:
            gaps = np.diff([f['at'] for f in fl]); row('shortest gap between flashes (s)', gaps.min(), G['flash_gap_s'])
        row('white share of screen time', sum(f.get('frames', 4) for f in fl) / N, G['white_share'])
    win = sorted(plan.get('windows', []), key=lambda w: w['at'])
    runs = []  # back-to-back windows (the opening tile cascade) count as one run
    for w in win:
        if runs and w['at'] - runs[-1][1] <= 0.12:
            runs[-1][1] = max(runs[-1][1], w['end'])
        else:
            runs.append([w['at'], w['end']])
    row('window runs per 10 s', len(runs) / L * 10, G['window_runs_per_10s'])
    if win:
        wl = [b - a for a, b in runs]
        row('longest window run (s)', max(wl), G['window_run_s']); row('shortest window run (s)', min(wl), G['window_run_s'])
        row('window share of screen time', sum(wl) / L, G['window_share'])
        sl = [w.get('size', 0.3) for w in win if w.get('kind', 'slide') == 'slide']
        if sl:
            row('slide window width (share of frame)', max(sl), G['window_width'])
    ti = plan.get('titles', [])
    for t in ti:
        row(f'title "{t["text"]}" on screen (s)', t['end'] - t['at'], G['title_s'])
    places = plan.get('places', [])
    sections = max(1, len(ti))
    row('place names per title section', len(places) / sections, G['places_per_section'])
    drop = plan.get('song', {}).get('drop_in_edit')
    for p in places:
        row(f'place "{p["text"]}" on screen (s)', p['end'] - p['at'], G['place_s'])
    if drop is not None and places:
        row('place name vs the drop (frames)', abs(places[0]['at'] - drop) * fps, G['drop_offset_frames'], '{:.1f}', 'the name lands on the drop')
    wh = plan.get('whips', [])
    row('whips per 10 s', len(wh) / L * 10, G['whips_per_10s'])
    eff = np.zeros(N, bool)
    for f in fl:
        c = int(round(f['at'] * fps)); eff[max(0, c - 2):c - 2 + f.get('frames', 4)] = True
    for w in win:
        eff[int(round(w['at'] * fps)):int(round(w['end'] * fps))] = True
    for t in ti:
        eff[int(round(t['at'] * fps)):int(round(t['at'] * fps)) + 12] = True  # the type-on
    for p in places:
        eff[int(round(p['at'] * fps)):int(round(p['end'] * fps))] = True
    for w in wh:
        c = int(round(w['at'] * fps)); eff[max(0, c - 3):c + w.get('frames', 8) - 3] = True
    row('share of time with an effect', eff.mean(), G['effects_share'])
    bp = os.path.join(P, 'work', 'beats.json')
    if os.path.exists(bp):
        B = rj(bp); beat = B['beat']; start = plan.get('song', {}).get('start', B['section']['start'])
        bg = np.array([b - start for b in B['beats'] if start - 1 <= b <= start + L + 1])
        halves = np.sort(np.r_[bg, bg[:-1] + np.diff(bg) / 2]) if len(bg) > 1 else bg
        cuts = np.array([s['t'] for s in plan['shots'][1:]])
        if len(cuts) and len(halves):
            off = np.array([np.abs(halves - c).min() for c in cuts])
            row('cuts within 50 ms of a beat or half beat', float((off <= 0.05).mean()), G['cuts_on_beat_50ms'])
            rows.append(('worst cut off the grid (frames)', f'{off.max() * fps:.1f}', '', '', 'move it to the nearest beat'))
    # the file itself
    if os.path.exists(final):
        info = probe(final); v = info['video'] or {}
        rows.append(('file', f"{v.get('w')}x{v.get('h')} {v.get('fps', 0):.2f} fps {info['duration']:.2f} s", '', 'ok' if v.get('w') and abs(info['duration'] - L) < 0.2 else 'FIX', ''))
        li, tp = levels(final)
        row('loudness (LUFS)', li, G['lufs'], '{:.1f}'); row('true peak (dBTP)', tp, G['true_peak_db'], '{:.1f}')
        on = onsets(final); row('sound hits per second', len(on) / L, G['hits_per_s'])
        # white silhouettes really on screen?
        w, h = 240, int(240 * (v.get('h') or 1080) / (v.get('w') or 1920))
        r = sp.run([exe('ffmpeg'), '-v', 'error', '-i', final, '-vf', f'scale={w}:{h}', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], capture_output=True)
        frames = np.frombuffer(r.stdout, np.uint8).reshape(-1, h, w, 3)
        g = frames.min(axis=3)
        white = (g > 238).mean(axis=(1, 2))
        planned = sorted({c for f in fl for c in range(int(round(f['at'] * fps)) - 2, int(round(f['at'] * fps)) - 2 + f.get('frames', 4))})
        seen = sum(1 for c in planned if c < len(white) and white[c] > 0.01)
        if planned:
            rows.append(('planned white frames that show a white figure', f'{seen}/{len(planned)}', '', 'ok' if seen >= 0.8 * len(planned) else 'FIX', 'no person found? mark another shot'))
        # contact sheet: 6 frames a second
        thumbs = []
        tw, th = (256, 144) if w >= h else (144, 256)
        for k in range(0, len(frames), 5):
            im = cv2.resize(frames[k], (tw, th)); label(im, f'{k} {k / fps:.2f}s', (4, 14), .38); thumbs.append(im)
        imwrite(os.path.join(P, 'out', 'sheet.jpg'), grid(thumbs, 12 if w >= h else 15, 2), 86)
    else:
        rows.append(('final.mp4', 'missing', '', 'FIX', 'run render + mix'))
    good = sum(1 for r in rows if r[3] == 'ok'); scored = sum(1 for r in rows if r[3])
    md = ['# Guardrail check', '', f'{good}/{scored} in range. Ranges: reference/guardrails.json (see reference/GUARDRAILS.md).', '',
          '| Measure | Edit | Range | | Note |', '|---|---|---|---|---|']
    md += [f'| {r[0]} | {r[1]} | {r[2]} | {r[3]} | {r[4]} |' for r in rows]
    wtext(os.path.join(P, 'out', 'check.md'), '\n'.join(md) + '\n')
    for r in rows:
        print(f'  {r[3] or "  ":3s}  {r[0]}: {r[1]}' + (f'  (range {r[2]})' if r[2] else '') + (f'  {r[4]}' if r[3] == 'FIX' and r[4] else ''))
    print(f'  {good}/{scored} in range -> out/check.md; contact sheet -> out/sheet.jpg')


if __name__ == '__main__':
    main()

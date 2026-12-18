"""check.py <project>
Scores out/final.mp4 and plan.json against reference/guardrails.json: shot lengths, cuts a second, white flashes (planned AND
found in the picture), effect and B&W share, the red word, device rates and lengths, beat offsets in frames, sound effects and
music hits a second, loudness, grade. Writes out/CHECK.md + out/check.json, a contact sheet out/sheet.jpg (3 frames a second)
and out/cuts.jpg (the frames around every cut)."""
import argparse, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from timeline import Timeline, MONO
import soundfile as sf

a = argparse.ArgumentParser(); a.add_argument('project'); A = a.parse_args()
P = A.project
T = Timeline(P)
G = rj(os.path.join(SKILL, 'reference', 'guardrails.json'))
final = os.path.join(P, 'out', 'final.mp4')
need(final, 'run  render  and  mix  first')
END, LEAD = T.END, T.LEAD
info = probe(final)
rows = []
def test(name, val, lo, hi, why=''):
    ok = lo <= val <= hi
    st = 'PASS' if ok else ('WARN' if name in G.get('soft', []) else 'FAIL')
    rows.append((name, val, lo, hi, st, why))

# ---------------------------------------------------------------- picture facts from the plan
starts = [r['start'] for r in T.shots]
lens = [r['len'] for r in T.shots]
body = lens[1:] if len(lens) > 1 else lens
test('length_s', round(info['duration'], 3), *G['length_s'], 'brief: 20-30 s, never over 30')
test('lead_f', LEAD, *G['lead_f'], 'reference opens on 2-3 black frames')
test('hook_shot_f', lens[0], *G['hook_shot_f'], 'reference holds the opening rep 92 frames under the title')
test('lead_min_f', min(body), *G['lead_min_f'], 'reference shortest lead shot 12 frames')
test('lead_median_f', float(np.median(body)), *G['lead_median_f'], 'reference median 20 frames')
test('lead_max_body_f', max(body[:-1] or body), *G['lead_max_body_f'], 'reference longest body shot 54 frames (the fly)')
hook = sum(1 for s in starts if s < G['hook_s'] * FPS)
test('hook_cps', round(hook / G['hook_s'], 3), *G['hook_cps'], 'reference: 5 lead shots in the first 5 s')
test('body_cps', round((len(starts) - hook) / max(0.1, (END - G['hook_s'] * FPS) / FPS), 3), *G['body_cps'], 'reference 1.13 a second after the hook')
fl = [(r['start'], r['flash']) for r in T.shots if r['flash']]
test('flash_per_10s', round(len(fl) / (END / FPS) * 10, 2), *G['flash_per_10s'], 'reference 8 white previews + 2 accents in 14.8 s')
if fl:
    test('flash_f max', max(f for _, f in fl), *G['flash_f'], 'reference holds 3-7 frames')
    test('flash_f min', min(f for _, f in fl), *G['flash_f'], '')
    if len(fl) > 1:
        test('flash_min_spacing_f', min(b[0] - a_[0] for a_, b in zip(fl, fl[1:])), G['flash_min_spacing_f'], 10 ** 6, 'reference 15 frames between starts')
        test('flash_min_empty_f', min(b[0] - (a_[0] + a_[1]) for a_, b in zip(fl, fl[1:])), G['flash_min_empty_f'], 10 ** 6, 'reference 11+ frames without white')
eff = np.zeros(END, bool); mono = np.zeros(END, bool); layers = np.zeros(END, int)
for r in T.shots:
    if r['flash']:
        eff[r['start']:r['start'] + r['flash'] + r['bridge']] = True
        layers[r['start']:r['start'] + r['flash'] + r['bridge']] += 1
for d in T.devices:
    eff[d['s']:d['s'] + d['n']] = True; layers[d['s']:d['s'] + d['n']] += 1
    if d['type'] in MONO:
        mono[d['s']:d['s'] + d['n']] = True
span = END - LEAD
test('effect_share', round(eff[LEAD:].sum() / span, 3), *G['effect_share'], 'reference 54-69% of frames carry an effect')
test('clean_share', round(1 - eff[LEAD:].sum() / span, 3), *G['clean_share'], 'reference 30-46% clean graded footage')
test('mono_layer_share', round(mono[LEAD:].sum() / span, 3), *G['mono_layer_share'], 'reference 47% with B&W footage on screen')
test('max_layers', int(layers.max()), 0, G['max_layers'], 'reference never stacks more than two')
titles = [d for d in T.devices if d['type'] == 'title']
test('title_count', len(titles), G['title_count'], G['title_count'], 'one red word, once')
if titles:
    test('title_f', titles[0]['n'], *G['title_f'], 'reference 73 frames')
    test('title_share', round(titles[0]['n'] / END, 3), *G['title_share'], '')
for k, (lo, hi, flo, fhi) in G['devices'].items():
    ds = [d for d in T.devices if d['type'] == k]
    rate = len(ds) / (END / FPS) * 10
    if k == 'outro':
        test('outro count', len(ds), lo, hi, 'the closing band, once')
    else:
        test(f'{k} per 10 s', round(rate, 2), lo, hi, '')
    if ds:
        test(f'{k} frames', max(d['n'] for d in ds), flo, fhi, '')
# beat sync: every cut and device start (steps: its end) against the half-beat grid
off = []
if T.beats:
    g = np.array(T.beats['grid']) * FPS
    hb = np.sort(np.concatenate([g, (g[:-1] + g[1:]) / 2]))
    ev = [r['start'] for r in T.shots[1:]] + [d['s'] + (d['n'] if d['type'] == 'steps' else 0) for d in T.devices if d['type'] not in ('focus',)]
    off = [float(np.abs(hb - e).min()) for e in ev]
    test('sync max frames', round(max(off), 2), 0, G['sync_frames'], 'cuts and device starts within 1.5 frames of a beat or half beat')

# ---------------------------------------------------------------- decoded picture: white, red, grade
sw, shh = 480, 270
white_frames, red, bw, Y, C, Sa, Wm = [], 0, 0, [], [], [], []
thumbs = []
for t, f in enumerate(read_frames(final, 0, END, (sw, shh))):
    nb = (f.min(2) > 235).astype(np.uint8)
    if nb.mean() > 0.036:
        n, lab, st, _ = cv2.connectedComponentsWithStats(nb, 8)
        white_frames.append(t if st[1:, 4].max() / nb.size > 0.036 else -1)
    b, g_, r_ = [f[..., i].astype(np.int16) for i in range(3)]
    if ((r_ > 150) & (g_ < 80) & (b < 80)).mean() > 0.002:
        red += 1
    if t >= LEAD:
        y = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
        mx = f.max(2).astype(np.float32); mn = f.min(2).astype(np.float32)
        sat = ((mx - mn) / (mx + 1e-3)).mean()
        if sat < 0.06:
            bw += 1
        Y.append(y.mean()); C.append(y.std()); Sa.append(sat); Wm.append((r_ - b).mean())
    if t % 10 == 0:
        thumbs.append(label(cv2.resize(f, (240, 135), interpolation=cv2.INTER_AREA), f'{t} {t / FPS:.1f}s', 0.38))
skip = set()
for d in T.devices:
    if d['type'] in ('steps', 'border'):
        skip |= set(range(d['s'], d['s'] + d['n']))
wf = sorted(x for x in white_frames if x >= 0 and x not in skip)
runs = []
for x in wf:
    if runs and x - runs[-1][1] <= 1:
        runs[-1][1] = x
    else:
        runs.append([x, x])
test('white runs found / planned', len(runs), max(1, len(fl) - 2) if fl else 0, len(fl) + 3, 'flashes the eye can see (person big enough)')
test('whole_bw_share', round(bw / span, 3), *G['whole_bw_share'], 'the lifter stays in colour')
test('luma', round(float(np.mean(Y)), 1), *G['luma'], 'reference 68')
test('contrast', round(float(np.mean(C)), 1), *G['contrast'], 'reference 59')
test('saturation', round(float(np.mean(Sa)), 3), *G['saturation'], 'reference .372')
test('warmth', round(float(np.mean(Wm)), 1), *G['warmth'], 'reference +0.8 (R minus B)')

# ---------------------------------------------------------------- sound
r = subprocess.run([FF, '-hide_banner', '-nostats', '-i', final, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                   capture_output=True, text=True, encoding='utf-8', errors='replace')
I = re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr); TP = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', r.stderr)
lufs = float(I[-1]) if I else -70.0; tp = float(TP[-1]) if TP else 0.0
test('lufs', lufs, *G['lufs'], 'a music edit for YouTube / TikTok')
test('true peak dBTP', tp, -60, G['true_peak_max'], '')
mixj = os.path.join(P, 'work', 'mix.json')
ev = rj(mixj)['events'] if os.path.exists(mixj) else []
fr = sorted(e['frame'] for e in ev); cues = [f for k, f in enumerate(fr) if k == 0 or f - fr[k - 1] > 6]
test('sfx cues per s', round(len(cues) / (END / FPS), 2), *G['sfx_per_s'], 'a sound-design breakdown placed 1.49 cues a second (sounds within 6 frames = one cue)')
bad = [e['sound'] for e in ev if re.search('whip|whoosh|swoosh', e['sound'])]
test('whoosh / whip sounds', len(bad), 0, 0, 'never on a gym edit')
wav = os.path.join(P, 'work', 'mix.wav')
if os.path.exists(wav):
    x, sr = sf.read(wav, dtype='float32', always_2d=True)
    m = x.mean(1); N_, H_ = 1024, sr // 100
    nfr = 1 + (len(m) - N_) // H_
    frm = np.lib.stride_tricks.as_strided(m, shape=(nfr, N_), strides=(m.strides[0] * H_, m.strides[0]))
    Sx = np.abs(np.fft.rfft(frm * np.hanning(N_), axis=1)); fq = np.fft.rfftfreq(N_, 1 / sr)
    flux = np.maximum(0, np.diff(np.log1p(Sx[:, (fq >= 3000) & (fq < 11000)] * 100), axis=0)).sum(1)
    thr = np.median(flux) + flux.std()
    pk = np.where((flux[1:-1] > flux[:-2]) & (flux[1:-1] >= flux[2:]) & (flux[1:-1] > thr))[0] + 1
    keep = []
    for p_ in pk:
        if not keep or p_ - keep[-1] >= 6:
            keep.append(p_)
    hits = np.array(keep) / 100.0
    test('hits_per_s', round(len(hits) / (len(m) / sr), 2), *G['hits_per_s'], 'reference 5.8 treble attacks a second (music + effects)')
    if len(hits):
        test('hits_window_max', int(max(((hits >= h) & (hits < h + 1)).sum() for h in hits)), 0, G['hits_window_max'], 'reference densest second 12')

# ---------------------------------------------------------------- report + sheets
imwrite(os.path.join(P, 'out', 'sheet.jpg'), grid(thumbs, 8), 86)
cells = []
for s in starts[1:13]:
    for t in (s - 1, s, s + 1, s + 3):
        if 0 <= t < END:
            cells.append(t)
cuts = []
for t in cells:
    for f in read_frames(final, t, 1, (320, 180)):
        cuts.append(label(f.copy(), f'{t}', 0.4))
if cuts:
    imwrite(os.path.join(P, 'out', 'cuts.jpg'), grid(cuts, 8), 86)
passed = sum(1 for x in rows if x[4] == 'PASS'); fails = [x for x in rows if x[4] == 'FAIL']; warns = [x for x in rows if x[4] == 'WARN']
md = [f'# Check: {passed}/{len(rows)} pass, {len(fails)} fail, {len(warns)} warn', '',
      f'{os.path.basename(final)}: {info.get("w")}x{info.get("h")} {info.get("fps", 0):.0f} fps {info["duration"]:.2f} s, sound: {info["audio"]}.',
      f'{len(T.shots)} shots, {len(T.devices)} devices, {len(fl)} planned white flashes, {len(runs)} white runs seen in the picture, '
      f'red word on {red} frames, {len(ev)} sound effects. Sheets: out/sheet.jpg (every 10th frame), out/cuts.jpg (around the cuts).', '',
      '|Test|Value|Allowed|Status|Why|', '|---|---:|---|---|---|']
for n, v, lo, hi, st, why in rows:
    hi_s = '' if hi >= 10 ** 6 else hi
    md.append(f'|{n}|{v}|{lo} - {hi_s}|{st}|{why}|')
md += ['', 'Fix the FAILs first (pacing, then flashes, then sync, then sound, then the look). WARNs are measured against one reference',
       'and depend on your song and footage: fix them when the contact sheet agrees.']
wt(os.path.join(P, 'out', 'CHECK.md'), '\n'.join(md) + '\n')
wj(os.path.join(P, 'out', 'check.json'), {'width': info.get('w'), 'height': info.get('h'), 'fps': round(info.get('fps', 0)), 'duration': info['duration'],
                                          'audio': info['audio'], 'lufs': lufs, 'true_peak': tp, 'white_runs': len(runs), 'red_frames': red,
                                          'passed': passed, 'total': len(rows), 'fails': [x[0] for x in fails], 'warns': [x[0] for x in warns]})
print('\n'.join(md[:3]))
for x in fails + warns:
    print(f'  {x[4]} {x[0]} = {x[1]} (allowed {x[2]} - {x[3] if x[3] < 10 ** 6 else ""})')
print(f'{os.path.join(P, "out", "CHECK.md")}\n{os.path.join(P, "out", "sheet.jpg")}\n{os.path.join(P, "out", "cuts.jpg")}')

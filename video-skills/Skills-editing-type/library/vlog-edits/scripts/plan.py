"""plan <project> --picks 12.4*,55.0,... --title "ONE DAY|TWO WHEELS" --place SINGAPORE [--length 18]
     [--titles "COFFEE RUN|FIRST@9.6"] [--sub "JUST HIT"] [--seed 1]
Drafts plan.json on the song's beat grid inside the guardrails: cuts on beats, the place name on the drop, white
flashes (into the picks marked * = the vlogger is in the shot), windows, whips, titles. Picks are SOURCE seconds in
the order they should play; fewer picks than slots -> the rest are filled from the contact-sheet moments
(--picks auto = all of them). Edit plan.json afterwards: it is the real edit."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *


def arg(a, name, default=None):
    return a[a.index('--' + name) + 1] if '--' + name in a else default


def main():
    a = sys.argv[1:]
    if not a:
        raise SystemExit(__doc__)
    P = project(a[0])
    B = rj(os.path.join(P, 'work', 'beats.json')); S = rj(os.path.join(P, 'work', 'shots.json'))
    sect = B['section']; beat = B['beat']
    L = float(arg(a, 'length', sect['length']))
    if L > sect['length'] + 0.01:
        raise SystemExit(f'--length {L} is longer than the song section ({sect["length"]} s): run song again with --length {L:.0f}')
    drop = sect['drop_in_edit']
    m = min((0.5, 1, 2, 3), key=lambda k: abs(k * beat - 0.6))   # beats per ordinary shot (~0.6 s)
    st = m * beat
    # ---------------------------------------------------------------- cuts
    intro = []
    t = drop - st
    while t > 0.29:
        intro.append(t); t -= st
    cuts = [0.0] + sorted(intro)
    if len(cuts) > 1 and cuts[1] < 0.29:
        cuts.pop(1)
    nplace = max(1, round(0.95 / beat)); place_end = drop + nplace * beat
    cuts += [drop, place_end]
    pattern = [1, 2, 1, 1, 2, 1, 2] if st < 0.5 else [1, 1, 2, 1, 1, 1, 2, 1]  # keeps the mean shot near 0.55 s
    t = place_end; k = 0
    while True:
        mult = pattern[k % len(pattern)] if 2 * st <= 1.07 else 1
        t += mult * st; k += 1
        if t > L - 0.35:
            break
        cuts.append(t)
    cuts = [round(c, 3) for c in cuts]
    n = len(cuts)
    # ---------------------------------------------------------------- picks
    raw = arg(a, 'picks', 'auto')
    picks = []
    if raw != 'auto':
        for x in raw.split(','):
            x = x.strip()
            if x:
                picks.append((float(x.rstrip('*')), x.endswith('*')))
    moments = [mo for mo in S['moments'] if not mo.get('text')]
    shots_by = {s['id']: s for s in S['shots']}
    moments = [mo for mo in moments if shots_by[mo['shot']]['dur'] >= 0.7] or S['moments']
    if len(picks) < n:
        need = n - len(picks); used = [p for p, _ in picks]; total = S['length']
        parts = np.linspace(0, total, need + 1)
        for q in range(need):
            cand = [mo for mo in moments if parts[q] <= mo['t'] < parts[q + 1] and all(abs(mo['t'] - u) > 3 for u in used)] \
                or [mo for mo in moments if all(abs(mo['t'] - u) > 3 for u in used)] or moments
            best = max(cand, key=lambda mo: mo.get('motion', 0))
            picks.append((best['t'], False)); used.append(best['t'])
        if raw == 'auto':
            print(f'  auto picks: {len(picks)} moments by motion, spread over the source')
        else:
            print(f'  {need} slots filled with high-motion moments (pick more yourself for a better edit)')
    if len(picks) > n:
        print(f'  {len(picks) - n} picks left over (the song section has {n} slots): dropped the last ones')
        picks = picks[:n]
    def motion_at(t):
        for s in S['shots']:
            if s['start'] <= t < s['end']:
                return s['motion']
        return 5
    shots = []
    for k, (c, (src, person)) in enumerate(zip(cuts, picks)):
        sh = {'t': c, 'src': round(src, 2), 'speed': 1.0 if motion_at(src) > 2.5 else 1.3, 'zoom': 1.04, 'push': 0.03}
        if person:
            sh['person'] = True
        shots.append(sh)
    # ---------------------------------------------------------------- devices
    seed = int(arg(a, 'seed', 1)); rng = np.random.default_rng(seed)
    flashes = []; target = max(2, round(0.70 * L))
    di = cuts.index(drop)
    cand = [k for k in range(1, n) if k != di + 1]
    if any(sh.get('person') for sh in shots):  # the white figure needs a person: only the shots marked *
        cand = [k for k in cand if shots[k].get('person')]
    pri = sorted(cand, key=lambda k: (not shots[k].get('person'), (k * 7 + seed) % 5))
    chosen = {di} if di > 0 else set()
    for k in pri:
        if len(chosen) >= target:
            break
        if all(abs(cuts[k] - cuts[j]) >= 0.5 for j in chosen):
            chosen.add(k)
    flashes = [{'at': cuts[k], 'frames': 4} for k in sorted(chosen)]
    windows = []
    for k in range(1, di + 1):   # the opening builds: the next shot arrives in tiles before each intro cut
        a0 = cuts[k - 1] + (0.1 if k == 1 else 0.07)
        if cuts[k] - a0 > 0.15:
            windows.append({'at': round(a0, 3), 'end': cuts[k], 'kind': 'tiles'})
    runs_target = max(2, round(0.35 * L)); corners = ['br', 'tl', 'bl', 'tr']; ci = 0
    slots = [k for k in range(di + 2, n) if k not in chosen and k != di + 1] + [k for k in range(di + 2, n) if k in chosen]
    step = max(1, (n - di - 2) // max(1, runs_target - 1))
    picks_w = sorted(slots[:0] + [k for k in range(di + 3, n, step)])[:runs_target - (1 if windows else 0)]
    for k in picks_w:
        a0 = max(cuts[k - 1] + 0.1, cuts[k] - 0.45)
        windows.append({'at': round(a0, 3), 'end': cuts[k], 'kind': 'slide', 'corner': corners[ci % 4], 'size': 0.3}); ci += 1
    whips = []; wt = max(1, round(0.25 * L)); dirs = ['right', 'up', 'left', 'in']
    wc = [di + 1] + [k for k in range(di + 2, n) if k not in chosen]
    for q, k in enumerate(wc):
        if len(whips) >= wt or k >= n:
            break
        if all(abs(cuts[k] - w['at']) > 1.2 for w in whips):
            whips.append({'at': cuts[k], 'dir': dirs[len(whips) % 4], 'frames': 8})
    title = arg(a, 'title', 'ONE DAY|IN THE CITY')
    titles = [{'text': title, 'at': 0.07, 'end': drop}]
    for part in (arg(a, 'titles', '') or '').split(';'):
        if '@' in part:
            txt, at = part.rsplit('@', 1); at = float(at)
            nxt = [c for c in cuts if c > at + 2.2]
            titles.append({'text': txt.strip(), 'at': at, 'end': nxt[0] if nxt else min(L, at + 2.6)})
    place = arg(a, 'place', 'THE CITY')
    places = [{'text': place, 'at': drop, 'end': round(place_end, 3), 'behind': True, 'exit': 'wipe'}]
    plan = {'length': L, 'fps': FPS, 'size': [1920, 1080] if '--vertical' not in a else [1080, 1920],
            'song': {'start': sect['start'], 'bpm': B['bpm'], 'drop_in_edit': drop},
            'shots': shots, 'titles': titles, 'places': places, 'flashes': flashes, 'windows': windows, 'whips': whips,
            'rec': {'on': True, 'sub': arg(a, 'sub'), 'start': 0.23, 'timecode': True},
            'grade': {'warm': 1.0, 'sat': 1.28, 'exposure': 1.0, 'contrast': 1.0, 'vignette': 0.075},
            'sfx_auto': True, 'sfx': []}
    wj(os.path.join(P, 'plan.json'), plan)
    print(f'  plan.json: {L:.1f} s at {B["bpm"]:.0f} BPM, {n} shots (cut every {m:g} beat{"s" if m != 1 else ""} = {st:.2f} s), '
          f'drop + {place} at {drop:.2f} s, {len(flashes)} flashes, {len(windows)} windows, {len(whips)} whips')
    for k, sh in enumerate(shots):
        end = shots[k + 1]['t'] if k + 1 < n else L
        print(f'    {k + 1:2d}  {sh["t"]:6.2f}-{end:6.2f}s  src {tc(sh["src"])}  x{sh["speed"]}{"  person" if sh.get("person") else ""}')


if __name__ == '__main__':
    main()

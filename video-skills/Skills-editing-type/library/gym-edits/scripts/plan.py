"""plan.py <project> [--shots 4,9@612.3,12,...] [--word DISCIPLINE] [--force]
Writes a DRAFT plan.json: the shots you chose (numbers from the contact sheets, in the order you want them; @seconds sets the
in-point in work/proxy.mp4) laid on the beat grid of work/beats.json with the reference rhythm and devices. Read it, then change
anything: which lift goes where, in-points, zoom and centre (crop out burned-in text), which devices sit on which shot."""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

a = argparse.ArgumentParser()
a.add_argument('project'); a.add_argument('--shots', default=''); a.add_argument('--word', default='DISCIPLINE')
a.add_argument('--force', action='store_true')
A = a.parse_args()
P = A.project
out = os.path.join(P, 'plan.json')
if os.path.exists(out) and not A.force:
    sys.exit('plan.json already exists (your edits are in it). Use --force to replace it with a new draft.')
need(os.path.join(P, 'work', 'shots.json'), 'run  get  first')
need(os.path.join(P, 'work', 'beats.json'), 'run  song  first')
shots = {s['id']: s for s in rj(os.path.join(P, 'work', 'shots.json'))['shots']}
B = rj(os.path.join(P, 'work', 'beats.json'))
grid = np.array(B['grid']); period = B['beat']; length = B['section']['length']; lead = B['section']['lead']
END = int(round(length * FPS)); LEAD = int(round(lead * FPS))
# half-beat positions in frames, with their names
half = []
for k in range(len(grid)):
    half.append((grid[k] * FPS, f'b{k}'))
    nxt = grid[k + 1] if k + 1 < len(grid) else grid[k] + period
    half.append(((grid[k] + nxt) / 2 * FPS, f'b{k}.5'))
hf = np.array([h[0] for h in half])
def snap(f, lo=None, hi=None):
    """nearest half beat to frame f (inside lo..hi), as (frame, name)"""
    ok = np.ones(len(hf), bool)
    if lo is not None: ok &= hf >= lo
    if hi is not None: ok &= hf <= hi
    if not ok.any():
        return int(round(f)), f'f{int(round(f))}'
    i = np.where(ok)[0][np.argmin(np.abs(hf[ok] - f))]
    return int(round(hf[i])), half[i][1]

if A.shots.strip():
    picks = []
    for tok in A.shots.split(','):
        tok = tok.strip()
        if not tok:
            continue
        sid, _, at = tok.partition('@')
        if int(sid) not in shots:
            sys.exit(f'shot #{sid} is not in work/shots.json')
        picks.append((int(sid), float(at) if at else None))
else:
    # no choice given (the selftest): every shot long enough and not too dark, spread over the source
    cand = [s for s in shots.values() if s['frames'] >= 20 and s['luma'] > 25]
    picks = [(s['id'], None) for s in cand]
if not picks:
    sys.exit('no shots to use')

# the reference rhythm, in frames at 30 fps (from the study): (length, flash frames, devices [(type, offset, frames, extra)])
CYCLE_A = [
    (15, 3, []), (16, 4, []), (20, 4, []),
    (33, 0, [('vertical', 0, 33, {'from': 'right'})]),
    (54, 0, [('whip', 0, 3, {'dir': 1}), ('diagonal', 11, 21, {'dir': 1}), ('diagonal', 32, 21, {'dir': -1})]),
    (21, 0, [('panels', 5, 15, {})]),
    (21, 0, [('rise', 4, 14, {})]),
    (17, 3, []), (17, 4, []),
    (20, 0, [('whip', 0, 3, {'dir': -1}), ('steps', -10, 10, {})]),
    (33, 0, [('diagonal', 9, 22, {'pivot': True})]),
    (16, 0, []), (18, 6, []), (21, 5, []),
]
CYCLE_B = [
    (18, 4, []), (16, 4, [('border', 0, 4, {})]),
    (21, 0, [('panels', 3, 15, {})]),
    (33, 0, [('vertical', 0, 30, {'from': 'left'})]),
    (20, 5, []),
    (17, 0, [('whip', 0, 3, {'dir': 1})]),
    (30, 0, [('diagonal', 6, 22, {'dir': -1})]),
    (21, 0, [('rise', 4, 14, {})]),
    (16, 3, []), (18, 4, []),
    (20, 0, [('flicker', 4, 12, {'word': False})]),
]
FINAL = (35, 6, [('outro', -25, 25, {})])

# 1. the hook: one shot from the lead to about 3.1 s, the title band inside it
hook_end, hook_name = snap(3.1 * FPS, 2.6 * FPS, 3.6 * FPS)
title_at, title_name = snap(0.5 * FPS, 0.3 * FPS, 0.75 * FPS)
slots = [{'start': LEAD, 'name': f'f{LEAD}', 'len': hook_end - LEAD, 'flash': 0,
          'dev': [('focus', 0, 2, {}), ('title', title_at - LEAD, max(55, min(85, hook_end - 7 - title_at)), {})], 'hook': True}]
# 2. the body: cycles A, B, A ... snapped to half beats, until the last shot
final_start, final_name = snap(END - FINAL[0], END - 48, END - 24)
cur, cname = hook_end, hook_name
cycle = CYCLE_A + CYCLE_B
k = 0
while True:
    L, fl, dev = cycle[k % len(cycle)]
    nxt, nname = snap(cur + L, cur + 10)
    if nxt > final_start - 10:
        break
    slots.append({'start': cur, 'name': cname, 'len': nxt - cur, 'flash': fl, 'dev': dev})
    cur, cname = nxt, nname; k += 1
if final_start - cur >= 10:
    L, fl, dev = cycle[k % len(cycle)]
    slots.append({'start': cur, 'name': cname, 'len': final_start - cur, 'flash': fl, 'dev': [d for d in dev if d[0] in ('whip', 'border')]})
    cur, cname = final_start, final_name
slots.append({'start': cur, 'name': cname, 'len': END - cur, 'flash': FINAL[1], 'dev': FINAL[2]})

# flashes: at least 15 frames between two, at least 11 frames without white between them
last = -99
for s in slots:
    if s['flash']:
        if s['start'] - last < 15 + 0:
            s['flash'] = 0
        else:
            last = s['start'] + s['flash']
            last = s['start']

# 3. shots into the slots, in your order; a shot used again starts later in its source
used = {}
plan_shots, devices = [], []
edges = ['left', None, 'right', None]
for n, s in enumerate(slots):
    sid, at = picks[n % len(picks)]
    sh = shots[sid]
    nxt_flash = slots[n + 1]['flash'] if n + 1 < len(slots) else 0
    need_s = (s['len'] + nxt_flash + 3) / FPS
    span = sh['end'] - sh['start'] - 0.1
    speed = 1.0
    if span < need_s:
        speed = round(max(0.5, span / need_s), 3)
    room = max(0.0, span - need_s * speed)
    if at is not None and n < len(picks):
        src = at
    else:
        rep = used.get(sid, 0)
        src = sh['start'] + 0.05 + (room * (0.35 + 0.5 * rep)) % max(room, 1e-6) if room > 0 else sh['start'] + 0.05
    used[sid] = used.get(sid, 0) + 1
    row = {'at': s['name'], 'src': round(src, 3), 'speed': speed, 'shot': sid, 'label': f'#{sid}'}
    if s.get('hook'):
        row.update(zoom=1.12, zoom_to=1.2)
    else:
        row.update(zoom=1.04, zoom_to=1.1)
    e = edges[n % 4]
    if e:
        row['edge'] = e
    if s['flash']:
        row['flash'] = s['flash']
    plan_shots.append(row)
    for (typ, off, fr, extra) in s['dev']:
        if off < 0:
            f0 = s['start'] + s['len'] + off
            name = f'f{f0}'
        elif typ in ('focus', 'whip', 'border') and off == 0:
            f0, name = s['start'], s['name']
        else:
            f0, name = snap(s['start'] + off, s['start'] + 2, s['start'] + s['len'] - 6)
        fr = int(min(fr, s['start'] + s['len'] - f0)) if typ not in ('title',) else fr
        if typ == 'focus':
            name = f'f{f0}'
        if fr >= 2:
            devices.append({'type': typ, 'at': name, 'frames': fr, **extra})

plan = {
    'version': 1, 'fps': FPS, 'size': [1920, 1080], 'length': round(END / FPS, 4), 'lead': LEAD,
    'word': A.word.upper(), 'word_color': '#DE171A',
    'song': {'start': B['section']['start'], 'bpm': B['bpm']},
    'grade': {'teal': 1.0, 'warm_skin': 1.0, 'exposure': 0.0, 'contrast': 1.0, 'desat': 0.12},
    'shots': plan_shots, 'devices': devices, 'pool': [], 'sfx': 'auto',
}
wj(out, plan)
lens = np.diff([s['start'] for s in slots] + [END])
print(f'plan.json: {len(plan_shots)} shots, {len(devices)} devices, {sum(1 for s in plan_shots if s.get("flash"))} white flashes, '
      f'{END} frames ({END / FPS:.2f} s). Shot lengths {lens.min()}/{int(np.median(lens))}/{lens.max()} frames (min/median/max).')
print('This is a draft: put the strongest lifts on the flashes and the devices, set in-points ("src") on the best moment of each rep,')
print('crop away any burned-in text with "zoom"/"center", then  matte  and  render.')

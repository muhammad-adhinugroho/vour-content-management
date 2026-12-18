"""matte.py <project> [plan shot numbers ...] [--model rvm|birefnet]
Cuts the person out of every source frame the plan uses (plus a few frames around each shot) and caches the colour frames, the
cut-outs and the frames for the B&W plates in work/cache. Robust Video Matting (a video model: it remembers the frames before, so
edges don't flicker) runs on the CPU through onnxruntime. Prints how much of each shot is person and draws work/sheets/matte.jpg."""
import argparse, os, sys, time, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from timeline import Timeline, cache_paths

a = argparse.ArgumentParser()
a.add_argument('project'); a.add_argument('only', nargs='*', type=int); a.add_argument('--model', default='rvm')
a.add_argument('--redo', action='store_true')
A = a.parse_args()
P = A.project
T = Timeline(P)
need(T.proxy, 'run  get  first')
os.makedirs(os.path.join(P, 'work', 'cache'), exist_ok=True)
col, pool = T.needed()
if A.only:
    keep = set()
    for k in A.only:
        r = T.shots[k - 1]
        keep |= {T.src(r['i'], j) for j in range(-6, r['len'] + 12)}
    col = [n for n in col if n in keep]
todo = [n for n in col if A.redo or not os.path.exists(cache_paths(P, n)[1])]
print(f'{len(col)} source frames in the plan, {len(todo)} to cut out; {len(pool)} B&W plate frames', flush=True)
MW, MH = 960, 540  # the cut-out is made at half size and scaled up when it is used

import onnxruntime as ort
so = ort.SessionOptions(); so.log_severity_level = 3
so.intra_op_num_threads = max(1, min(4, (os.cpu_count() or 4) - 1))
RVM = os.path.join(HOME, 'models', 'rvm_mobilenetv3_fp32.onnx')
BIR = os.path.join(HOME, 'models', 'birefnet-lite.onnx')
BIR_URL = ('https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx', 224005088)


def birefnet():
    if not (os.path.exists(BIR) and os.path.getsize(BIR) == BIR_URL[1]):
        print(f'downloading BiRefNet lite ({BIR_URL[1] // 1000000} MB, once)', flush=True)
        os.makedirs(os.path.dirname(BIR), exist_ok=True)
        urllib.request.urlretrieve(BIR_URL[0], BIR + '.part'); os.replace(BIR + '.part', BIR)
    return ort.InferenceSession(BIR, so, providers=['CPUExecutionProvider'])


model = A.model
sess = None
if model == 'rvm':
    try:
        sess = ort.InferenceSession(RVM, so, providers=['CPUExecutionProvider'])
        names = [i.name for i in sess.get_inputs()]
        z = np.zeros((1, 1, 1, 1), np.float32)
        sess.run(None, {'src': np.zeros((1, 3, MH, MW), np.float32), 'r1i': z, 'r2i': z, 'r3i': z, 'r4i': z,
                        'downsample_ratio': np.array([0.4], np.float32)})
    except Exception as e:  # missing or broken model: the picture model instead
        print(f'Robust Video Matting did not run ({e}); using BiRefNet lite', flush=True)
        model = 'birefnet'
if model == 'birefnet':
    sess = birefnet()


def bir_one(f_rgb):
    x = cv2.resize(f_rgb, (1024, 1024), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    x = (x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    y = sess.run(None, {sess.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0].squeeze()
    y = 1 / (1 + np.exp(-y))
    return cv2.resize(y, (MW, MH), interpolation=cv2.INTER_CUBIC)


# contiguous runs (small gaps filled), each read once from the proxy, 8 frames of warm-up for the video model
runs = []
for n in todo:
    if runs and n - runs[-1][1] <= 8:
        runs[-1][1] = n
    else:
        runs.append([n, n])
t0 = time.time(); done = 0
want = set(todo)
for r0, r1 in runs:
    warm = max(0, r0 - 8) if model == 'rvm' else r0
    z = np.zeros((1, 1, 1, 1), np.float32); rec = [z, z, z, z]
    for k, f in enumerate(read_frames(T.proxy, warm, r1 - warm + 1, (T.PW, T.PH))):  # streamed: one frame in memory at a time
        n = warm + k
        small = cv2.cvtColor(cv2.resize(f, (MW, MH), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB)
        if model == 'rvm':
            x = (small.astype(np.float32) / 255).transpose(2, 0, 1)[None]
            for _ in range(3 if k == 0 else 1):
                fgr, pha, *rec = sess.run(None, {'src': x, 'r1i': rec[0], 'r2i': rec[1], 'r3i': rec[2], 'r4i': rec[3],
                                                 'downsample_ratio': np.array([0.4], np.float32)})
            al = pha[0, 0]
        else:
            al = bir_one(small) if n in want else None
        if n not in want or al is None:
            continue
        c, ap, _ = cache_paths(P, n)
        imwrite(c, f, 94)
        imwrite(ap, (np.clip(al, 0, 1) * 255 + 0.5).astype(np.uint8))
        done += 1
    el = time.time() - t0
    print(f'  {done}/{len(todo)} frames  {el:.0f} s  ({el / max(1, done):.2f} s a frame)', flush=True)

# frames for the B&W plates (no cut-out needed)
gp = [n for n in pool if not os.path.exists(cache_paths(P, n)[2])]
for n in gp:
    for f in read_frames(T.proxy, n, 1, (960, 540), gray=True):
        imwrite(cache_paths(P, n)[2], f, 92)

# how much of each shot is person + a sheet of the cut-outs over red
rep, cells = [], []
for r in T.shots:
    cov = []
    for j in (0, r['len'] // 2, max(0, r['len'] - 1)):
        ap = cache_paths(P, T.src(r['i'], j))[1]
        al = imread(ap, cv2.IMREAD_GRAYSCALE) if os.path.exists(ap) else None
        cov.append(float((al > 127).mean()) if al is not None else -1)
    rep.append({'shot': r['i'] + 1, 'label': r['label'], 'person_share': [round(c, 3) for c in cov]})
    n = T.src(r['i'], 0)
    c, ap, _ = cache_paths(P, n)
    if os.path.exists(c) and os.path.exists(ap):
        im = cv2.resize(imread(c), (320, 180), interpolation=cv2.INTER_AREA)
        al = cv2.resize(imread(ap, cv2.IMREAD_GRAYSCALE), (320, 180)).astype(np.float32)[..., None] / 255
        red = np.zeros_like(im); red[:] = (40, 30, 200)
        cell = (im * al + red * (1 - al)).astype(np.uint8)
        label(cell, f'{r["i"] + 1} {r["label"]}  {cov[0] * 100:.0f}% person', 0.42)
        cells.append(cell)
imwrite(os.path.join(P, 'work', 'sheets', 'matte.jpg'), grid(cells, 6), 88)
wj(os.path.join(P, 'work', 'matte.json'), {'model': model, 'frames': len(col), 'shots': rep})
low = [x for x in rep if 0 <= x['person_share'][0] < 0.03]
print('cut-outs ready: work/cache, sheet work/sheets/matte.jpg (person over red: look at it).')
if low:
    print('almost no person found in shots ' + ', '.join(str(x['shot']) for x in low) +
          ': a white flash or a device behind the lifter needs a visible person, so put those effects on other shots.')

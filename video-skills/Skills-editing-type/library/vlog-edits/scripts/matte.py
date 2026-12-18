"""matte <project> [a-b ...]: person cut-out (alpha) for the white silhouette flash and for putting the place name
behind the subject. Robust Video Matting (ONNX, CPU is fine); IS-Net if RVM is missing. With no ranges it mattes
exactly the frames plan.json needs. Alphas go to work/alpha/<proxy frame>.png (960x540); a sheet to work/mattes.jpg."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

MW, MH = 960, 540


def needed_from_plan(P):
    plan = load_plan(P); fps = plan['fps']
    spans, N = shot_spans(plan); shots = plan['shots']; need = set()
    for fl in plan.get('flashes', []):
        k = cut_index(spans, fl['at'], fps); a, b = spans[k]; n = int(fl.get('frames', 4))
        for i in range(a, min(b, a + max(1, n - 2) + 1)):
            need.add(src_frame(shots[k], a, i, fps))
    for pl in plan.get('places', []):
        if not pl.get('behind', True):
            continue
        for i in range(int(round(pl['at'] * fps)), min(N, int(round(pl['end'] * fps)))):
            k = shot_at(spans, i); need.add(src_frame(shots[k], spans[k][0], i, fps))
    return need


def runs(frames, gap=4):
    out = []
    for f in sorted(frames):
        if out and f - out[-1][1] <= gap:
            out[-1][1] = f
        else:
            out.append([f, f])
    return out


class RVM:
    def __init__(self, path):
        import onnxruntime as ort
        o = ort.SessionOptions(); o.intra_op_num_threads = max(1, min(4, (os.cpu_count() or 4) - 1))
        self.s = ort.InferenceSession(path, o, providers=['CPUExecutionProvider'])
        self.reset()

    def reset(self):
        self.rec = [np.zeros((1, 1, 1, 1), np.float32)] * 4

    def __call__(self, bgr):
        x = (bgr[:, :, ::-1].astype(np.float32) / 255).transpose(2, 0, 1)[None].copy()
        feed = {'src': x, 'r1i': self.rec[0], 'r2i': self.rec[1], 'r3i': self.rec[2], 'r4i': self.rec[3],
                'downsample_ratio': np.array([0.4], np.float32)}
        fgr, pha, *self.rec = self.s.run(None, feed)
        return (np.clip(pha[0, 0], 0, 1) * 255 + .5).astype(np.uint8)


class ISNet:
    def __init__(self, path):
        import onnxruntime as ort
        self.s = ort.InferenceSession(path, providers=['CPUExecutionProvider']); self.name = self.s.get_inputs()[0].name

    def reset(self):
        pass

    def __call__(self, bgr):
        x = cv2.resize(bgr, (1024, 1024))[:, :, ::-1].astype(np.float32) / 255
        x = ((x - [0.485, 0.456, 0.406]) / 1.0).transpose(2, 0, 1)[None].astype(np.float32)
        m = self.s.run(None, {self.name: x})[0][0, 0]
        m = (m - m.min()) / (m.max() - m.min() + 1e-9)
        return cv2.resize((m * 255).astype(np.uint8), (bgr.shape[1], bgr.shape[0]))


def grabcut(bgr):
    """Last resort when no person is found: the main subject in the middle of the frame."""
    s = cv2.resize(bgr, (320, 180)); m = np.zeros((180, 320), np.uint8)
    bg, fg = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    try:
        cv2.grabCut(s, m, (90, 20, 140, 155), bg, fg, 3, cv2.GC_INIT_WITH_RECT)
    except cv2.error:
        return np.zeros(bgr.shape[:2], np.uint8)
    a = np.where((m == 1) | (m == 3), 255, 0).astype(np.uint8)
    return cv2.GaussianBlur(cv2.resize(a, (bgr.shape[1], bgr.shape[0])), (9, 9), 3)


def model():
    d = os.path.join(DATA, 'models')
    for name, cls in (('rvm_mobilenetv3_fp32.onnx', RVM), ('isnet.onnx', ISNet)):
        p = os.path.join(d, name)
        if os.path.exists(p):
            return cls(p), name
    raise SystemExit('no cut-out model: run  node vlog.mjs setup')


def main():
    a = sys.argv[1:]
    if not a:
        raise SystemExit('usage: matte <project> [from-to seconds ...]')
    P = project(a[0])
    if len(a) > 1:
        need = set()
        for r in a[1:]:
            x, y = [float(v) for v in r.split('-')]
            need.update(range(int(round(x * FPS)), int(round(y * FPS)) + 1))
    else:
        need = needed_from_plan(P)
    od = os.path.join(P, 'work', 'alpha'); os.makedirs(od, exist_ok=True)
    need = {f for f in need if f >= 0 and not os.path.exists(os.path.join(od, f'{f:06d}.png'))}
    if not need:
        print('  all mattes already made'); return
    m, name = model()
    proxy = os.path.join(P, 'work', 'proxy.mp4')
    print(f'  {len(need)} frames with {name}', flush=True)
    sheet = []; weak = 0; done = 0; empty = []
    for f0, f1 in runs(need):
        warm = max(0, f0 - 6)  # the recurrent model settles over a few frames
        frames = read_frames(proxy, warm / FPS, f1 - warm + 1, MW, MH)
        m.reset()
        if frames:
            for _ in range(2):
                m(frames[0])
        for k, fr in enumerate(frames):
            f = warm + k
            al = m(fr)
            if f < f0 or f not in need:
                continue
            if (al > 128).mean() < 0.006:  # nobody in the shot: no white figure here (move that flash to a shot with the person)
                al = np.zeros_like(al); weak += 1; empty.append(f)
            imwrite(os.path.join(od, f'{f:06d}.png'), al)
            done += 1
            if f in (f0, f1) and len(sheet) < 24:
                th = cv2.resize(fr, (320, 180)); mm = cv2.cvtColor(cv2.resize(al, (320, 180)), cv2.COLOR_GRAY2BGR)
                im = np.hstack([th, mm]); label(im, f'{f / FPS:.2f}s', (6, 20), .5); sheet.append(im)
        print(f'    {done}/{len(need)}', flush=True)
    imwrite(os.path.join(P, 'work', 'mattes.jpg'), grid(sheet, 3), 85)
    print(f'  done: {done} mattes. Sheet: work/mattes.jpg')
    if empty:
        try:
            plan = load_plan(P); spans, _ = shot_spans(plan); bad = []
            for fl in plan.get('flashes', []):
                k = cut_index(spans, fl['at'], plan['fps'])
                if src_frame(plan['shots'][k], spans[k][0], spans[k][0], plan['fps']) in empty:
                    bad.append(fl['at'])
            if bad:
                print('  NO PERSON found for the flashes at', ', '.join(f'{t:.2f}s' for t in bad), '-> move them to cuts into shots with the person (or pick another moment)')
        except SystemExit:
            print(f'  {weak} frames with no person found')


if __name__ == '__main__':
    main()

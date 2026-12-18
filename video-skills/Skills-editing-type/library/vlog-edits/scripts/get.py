"""get <video file | URL> <project>: copy or download the footage, make a 1080p30 working proxy, find the shots and
draw numbered contact sheets (thumbnail + source time + length + a TEXT? flag for burned-in captions).
look <project> <from-to> [--every 0.25]: a finer sheet of one stretch of the source (to pick the exact moment)."""
import os, shutil, subprocess as sp, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

TW, TH = 384, 216


def text_flag(th):
    """Rough hint that a thumbnail has burned-in captions or a watermark (small bright strokes in the lower or top band)."""
    g = cv2.cvtColor(th, cv2.COLOR_BGR2GRAY)
    hits = 0.0
    for y0, y1 in ((int(TH * .70), int(TH * .95)), (int(TH * .03), int(TH * .16))):
        band = g[y0:y1, int(TW * .12):int(TW * .88)]
        top = cv2.morphologyEx(band, cv2.MORPH_TOPHAT, np.ones((7, 7), np.uint8))
        m = ((top > 70) & (band > 200)).astype(np.uint8)
        n, _, st, _ = cv2.connectedComponentsWithStats(m)
        small = [s for s in st[1:] if 3 <= s[3] <= 18 and s[2] <= 30 and s[4] >= 4]
        if len(small) >= 6:
            ys = np.array([s[1] + s[3] / 2 for s in small])
            if np.sum(np.abs(ys - np.median(ys)) < 4) >= 6:  # strokes on one line = text
                hits += 1
    return hits > 0


def proxy_and_scan(src, P):
    info = probe(src)
    if not info['video']:
        raise SystemExit(f'{src} has no video stream')
    w, h = info['video']['w'], info['video']['h']
    os.makedirs(os.path.join(P, 'work', 'thumbs'), exist_ok=True)
    for f in os.listdir(os.path.join(P, 'work', 'thumbs')):
        os.remove(os.path.join(P, 'work', 'thumbs', f))
    if w / h >= 1.5:
        fit = 'scale=1920:1080:force_original_aspect_ratio=increase:flags=bicubic,crop=1920:1080'
        chain = f'[0:v]{fit},fps=30,setsar=1,split=3[p][g][t]'
    else:  # vertical or square footage: blurred fill behind the whole picture
        chain = ('[0:v]fps=30,split=2[a][b];[a]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,boxblur=30:2,eq=brightness=-0.08[bg];'
                 '[b]scale=-2:1080[fg];[bg][fg]overlay=(W-w)/2:0,setsar=1,split=3[p][g][t]')
    chain += ';[g]scale=160:90,format=gray[g2];[t]fps=2,scale=384:216[t2]'
    proxy = os.path.join(P, 'work', 'proxy.mp4')
    a = [exe('ffmpeg'), '-v', 'error', '-y', '-i', src, '-filter_complex', chain,
         '-map', '[p]', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-g', '15', '-pix_fmt', 'yuv420p', '-threads', '4', proxy,
         '-map', '[t2]', '-q:v', '4', os.path.join(P, 'work', 'thumbs', 't%06d.jpg'),
         '-map', '[g2]', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']
    print(f'  making the 1080p30 working proxy and scanning shots ({info["duration"]:.0f} s of video)...', flush=True)
    p = sp.Popen(a, stdout=sp.PIPE)
    diffs, motion, bright = [], [], []
    prev = None; prevh = None; n = 0; fs = 160 * 90
    while True:
        b = p.stdout.read(fs * 300)
        if not b:
            break
        arr = np.frombuffer(b, np.uint8)
        for k in range(len(arr) // fs):
            g = arr[k * fs:(k + 1) * fs].reshape(90, 160).astype(np.int16)
            hst = np.bincount((g // 8).ravel(), minlength=32).astype(np.float32) / fs
            if prev is None:
                diffs.append(0.0); motion.append(0.0)
            else:
                d = np.abs(g - prev).mean()
                diffs.append(float(0.5 * np.abs(hst - prevh).sum() * 100 + d))
                motion.append(float(d))
            bright.append(float(g.mean())); prev = g; prevh = hst; n += 1
            if n % 1800 == 0:
                print(f'    {n / 30:.0f} s', flush=True)
    if p.wait() != 0:
        raise SystemExit('ffmpeg could not read the video')
    d = np.array(diffs); m = np.array(motion)
    cuts = [0]
    for i in range(1, len(d)):
        lo, hi = max(0, i - 15), min(len(d), i + 16)
        local = np.median(d[lo:hi])
        if d[i] > max(22.0, 3.5 * local + 6) and d[i] == d[max(0, i - 2):i + 3].max() and i - cuts[-1] >= 6:
            cuts.append(i)
    cuts.append(len(d))
    shots = []
    for k in range(len(cuts) - 1):
        a0, b0 = cuts[k], cuts[k + 1]
        shots.append({'id': k + 1, 'start': round(a0 / 30, 3), 'end': round(b0 / 30, 3), 'dur': round((b0 - a0) / 30, 3),
                      'motion': round(float(m[a0 + 1:b0].mean()) if b0 - a0 > 1 else 0.0, 2), 'bright': round(float(np.mean(bright[a0:b0])), 1)})
    return shots, len(d) / 30


def sheets(P, shots, total):
    thumbs = sorted(os.listdir(os.path.join(P, 'work', 'thumbs')))
    def thumb_at(t):
        k = min(len(thumbs) - 1, max(0, int(round(t * 2))))
        return imread(os.path.join(P, 'work', 'thumbs', thumbs[k])) if thumbs else None
    moments = []
    for s in shots:
        times = [s['start'] + min(s['dur'] / 2, 0.6)]
        t = times[0] + 3.0
        while t < s['end'] - 0.8:
            times.append(t); t += 3.0
        for j, t in enumerate(times):
            moments.append({'n': len(moments) + 1, 'shot': s['id'], 't': round(t, 2)})
    flagged = 0
    imgs = []
    for mo in moments:
        th = thumb_at(mo['t'])
        if th is None:
            continue
        th = cv2.resize(th, (TW, TH))
        mo['text'] = bool(text_flag(th))
        s = shots[mo['shot'] - 1]
        mo['motion'] = s['motion']
        im = th.copy()
        cv2.rectangle(im, (0, 0), (TW, 26), (0, 0, 0), -1)
        label(im, f"#{mo['n']}  {tc(mo['t'])}  shot {mo['shot']} ({s['dur']:.1f}s)", (6, 18), .5)
        bar = int(min(1.0, s['motion'] / 12.0) * (TW - 12))
        cv2.rectangle(im, (6, TH - 8), (6 + bar, TH - 4), (80, 200, 255), -1)
        if mo['text']:
            flagged += 1
            cv2.rectangle(im, (TW - 74, 30), (TW - 4, 54), (0, 0, 200), -1)
            label(im, 'TEXT?', (TW - 68, 48), .5)
        imgs.append(im)
    per = 36
    d = os.path.join(P, 'work', 'sheets'); os.makedirs(d, exist_ok=True)
    for f in os.listdir(d):
        os.remove(os.path.join(d, f))
    pages = []
    for k in range(0, len(imgs), per):
        f = os.path.join(d, f'sheet_{k // per + 1:02d}.jpg'); imwrite(f, grid(imgs[k:k + per], 6), 82); pages.append(f)
    return moments, pages, flagged


def look(P, rng, every):
    a, b = [float(x) for x in rng.split('-')]
    proxy = os.path.join(P, 'work', 'proxy.mp4')
    n = max(1, int(round((b - a) / every)))
    imgs = []
    for k in range(min(n, 48)):
        t = a + k * every
        fr = read_frames(proxy, t, 1, TW, TH)
        if not fr:
            break
        im = fr[0].copy(); label(im, f'{t:.2f}s', (6, 20), .6); imgs.append(im)
    out = os.path.join(P, 'work', f'look_{a:.1f}-{b:.1f}.jpg'); imwrite(out, grid(imgs, 6), 85)
    print(out)


if __name__ == '__main__':
    args = [x for x in sys.argv[1:]]
    if args and args[0] == 'look':
        every = float(args[args.index('--every') + 1]) if '--every' in args else 0.25
        look(project(args[1]), args[2], every); sys.exit(0)
    if len(args) < 2:
        raise SystemExit('usage: get <video file | URL> <project>')
    src, P = args[0], project(args[1])
    if is_url(src):
        src = download(src, os.path.join(P, 'source'), False, P)
    else:
        if not os.path.exists(src):
            raise SystemExit(f'no such file: {src}')
        dst = os.path.join(P, 'source', os.path.basename(src))
        if os.path.abspath(src) != os.path.abspath(dst):
            shutil.copy2(src, dst)
        src = dst
    shots, total = proxy_and_scan(src, P)
    moments, pages, flagged = sheets(P, shots, total)
    wj(os.path.join(P, 'work', 'shots.json'), {'source': os.path.basename(src), 'length': round(total, 2), 'shots': shots, 'moments': moments})
    print(f'  {len(shots)} shots, {len(moments)} moments on {len(pages)} contact sheets ({flagged} flagged TEXT? = maybe burned-in captions)')
    for p in pages:
        print('   ', p)
    print('  next: look at every sheet, then  song <file|URL> <project>')

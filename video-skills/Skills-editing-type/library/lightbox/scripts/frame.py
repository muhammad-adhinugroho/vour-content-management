"""Lightbox step 2: frame the cut take as 9:16, locked like a tripod.

python -X utf8 frame.py <video dir> [--head 0.36] [--top 0.19] [--x 0.5]

The face is found across the clip (YuNet) and the crop is fixed on its median, so the camera never moves. The style needs room
above the head (words and reels go behind it) and below the chin (captions, glass cards). A 16:9 take has neither, so when the
scaled picture doesn't fill 1920 px the wall above is extended from the top rows and the bottom falls into a dark gradient.
A vertical take is only scaled and placed. The colour is never touched.
Writes work/aroll.mp4 (1080x1920), work/frame.json (head box, chin, seams) and work/aroll_sheet.png."""
import os, sys
import numpy as np, cv2, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import FFMPEG, TO709, TAG709, W, H, FPS, probe, frames, face_detector, faces, imwrite, rj, wj


def opt(n, dv):                        # --head / --top / --x on the command line win over clip.json "frame": {...}
    if '--' + n in sys.argv:
        return float(sys.argv[sys.argv.index('--' + n) + 1])
    p = os.path.join(os.path.abspath(sys.argv[1]), 'work', 'clip.json')
    return float((rj(p).get('frame') or {}).get(n, dv)) if os.path.exists(p) else dv


def main():
    d = os.path.abspath(sys.argv[1]); work = os.path.join(d, 'work')
    src = os.path.join(work, 'clip.mp4'); p = probe(src); sw, sh = p['w'], p['h']
    sc = 640 / sw; dw, dh = 640, int(sh * sc) // 2 * 2
    det = face_detector(dw, dh); got = []
    for f in frames(src, dw, dh, fps=2):
        r = faces(det, f.copy())
        if r:
            b = max(r, key=lambda q: q[2] * q[3]); got.append([b[0] / sc, b[1] / sc, b[2] / sc, b[3] / sc, b[5] / sc])
    if not got:
        sys.exit('no face found in work/clip.mp4: check the cut, or film the face bigger')
    g = np.median(np.array(got), 0)
    fx, fy, fw, fh, nose = g
    head_top = fy - fh * 0.34            # hair / cap above the detector's box
    chin = fy + fh * 1.02
    head_h = chin - head_top
    want = opt('head', 0.39) * H
    s = want / head_h
    s = max(s, W / sw, 1.0 if sh < H else s)
    top = opt('top', 0.172) * H           # where the head starts
    oy = int(round(top - head_top * s))  # y of the picture's top edge on the canvas
    oy = min(oy, 0) if sh * s >= H and oy > 0 and sh > sw else oy
    cw = W / s
    x0 = float(np.clip(nose - cw * opt('x', 0.5), 0, sw - cw))
    ph = int(round(sh * s))
    bot = oy + ph
    print(f'face {fw:.0f}x{fh:.0f} nose {nose:.0f}  scale {s:.2f}  picture y {oy}..{bot}  crop x {x0:.0f}..{x0 + cw:.0f}')
    # steady wall colour for the top extension: the median of the top rows over the clip
    rows = []
    M = np.array([[s, 0, -x0 * s], [0, s, oy]], np.float32)
    for k, f in enumerate(frames(src, sw, sh, fps=1)):
        rows.append(f[2:8].mean(0))
        
    row = np.median(np.array(rows), 0).astype(np.float32)[None]          # 1 x sw x 3
    row = cv2.GaussianBlur(row, (1, 1), 0)
    wall = cv2.warpAffine(np.repeat(row, 4, 0), np.array([[s, 0, -x0 * s], [0, 1, 0]], np.float32), (W, 4), flags=cv2.INTER_CUBIC)[1:2]
    wall = np.repeat(wall, max(oy, 1), 0)
    rng = np.random.default_rng(3)
    grain = rng.normal(0, 1.6, (max(oy, 1), W, 1)).astype(np.float32)
    fade_h = 90                                                            # blend the live picture's first rows into the wall
    a = np.clip(np.arange(fade_h) / fade_h, 0, 1)[:, None, None].astype(np.float32); a = a * a * (3 - 2 * a)
    # bottom: gradient to near black; the canvas below the picture is a soft dark surface
    FADE = int(opt('fade', 150))           # only the last rows above the seam fade, so shirt and hands keep their colour
    g_top = min(bot, H) - FADE
    yy = np.arange(H, dtype=np.float32)
    dark = np.clip((yy - g_top) / FADE, 0, 1); dark = dark * dark * (3 - 2 * dark)
    if bot >= H:
        dark = np.clip((yy - H * 0.86) / (H * 0.14), 0, 1) ** 1.5 * 0.45
    dark = dark[:, None, None]
    base = np.zeros((H, W, 3), np.float32); base[:] = (13, 12, 12)
    if bot < H:
        lift = np.exp(-((yy - bot - 160) / 210) ** 2)[:, None, None] * 9
        xx = np.exp(-((np.arange(W) - W * 0.5) / 520) ** 2)[None, :, None]
        base += lift * xx
    out = os.path.join(work, 'aroll.mp4')
    enc = subprocess.Popen([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS),
                            '-i', '-', '-vf', TO709, *TAG709, '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-g', '15', '-movflags', '+faststart', out],
                           stdin=subprocess.PIPE)
    n = 0; sheet = []
    for f in frames(src, sw, sh):
        c = cv2.warpAffine(f, M, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        if s > 1.05:
            c = np.clip(c + 0.45 * (c - cv2.GaussianBlur(c, (0, 0), 1.6)), 0, 255)
        if oy > 0:
            c[:oy] = wall + grain
            c[oy:oy + fade_h] = wall[:1] * (1 - a) + c[oy:oy + fade_h] * a
        c = c * (1 - dark) + base * dark if bot < H else c * (1 - dark)
        c = np.clip(c, 0, 255).astype(np.uint8)
        enc.stdin.write(c.tobytes())
        if n % max(1, int(p['dur'] * FPS / 8)) == 0 and len(sheet) < 8:
            sheet.append(cv2.resize(c, (270, 480), interpolation=cv2.INTER_AREA))
        n += 1
    enc.stdin.close(); enc.wait()
    imwrite(os.path.join(work, 'aroll_sheet.png'), np.hstack(sheet))
    wj(os.path.join(work, 'frame.json'), {'scale': s, 'x0': x0, 'oy': oy, 'bot': bot, 'head_top': head_top * s + oy, 'chin': chin * s + oy,
                                          'nose_x': (nose - x0) * s, 'frames': n, 'dur': n / FPS})
    print(f'wrote work/aroll.mp4 ({n} frames), head {head_top * s + oy:.0f}, chin {chin * s + oy:.0f}')


if __name__ == '__main__':
    main()

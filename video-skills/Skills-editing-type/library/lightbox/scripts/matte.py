"""Lightbox step 3: cut the person out, only for the beats where something goes behind the head.

python -X utf8 matte.py <video dir> <start-end> [<start-end> ...]     (seconds on the edit)

The mask comes from `hyperframes remove-background` (local, free; it keeps caps and hats, MODNet loses them). The edge is then pulled
in ~2 px and softened so no light wall shows around the head. Writes work/fg_<k>.webm (VP9 + alpha, 1080x1920), work/fg.json
[{file, s, e}] and work/matte_sheet.png. LOOK at the sheet: cap and hair whole, no wall fringe."""
import os, subprocess, sys
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import FFMPEG, TO709, TAG709, W, H, FPS, ff, frames, imwrite, wj


LIFT = np.array([2, 2, 3], np.int16)      # B, G, R


def alpha_frames(path):
    p = subprocess.Popen([FFMPEG, '-hide_banner', '-loglevel', 'error', '-c:v', 'libvpx-vp9', '-i', path, '-vf', 'alphaextract,format=gray',
                          '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(W * H)
        if len(b) < W * H:
            break
        yield np.frombuffer(b, np.uint8).reshape(H, W)


def main():
    d = os.path.abspath(sys.argv[1]); work = os.path.join(d, 'work')
    hf = [os.environ['LB_NODE'], os.environ['LB_NPX']] if os.environ.get('LB_NPX') else (['npx.cmd'] if os.name == 'nt' else ['npx'])
    hf += ['-y', os.environ.get('LB_HF', 'hyperframes@0.10.0')]
    out, sheet = [], []
    for k, rg in enumerate(sys.argv[2:]):
        s, e = [round(float(v) * FPS) / FPS for v in rg.split('-')]
        tag = f'{int(s * FPS)}_{int(e * FPS)}'; part, raw = os.path.join(work, f'rb_{tag}.mp4'), os.path.join(work, f'rb_{tag}.webm')
        if not os.path.exists(raw) or os.path.getmtime(raw) < os.path.getmtime(os.path.join(work, 'aroll.mp4')):
            ff(['-ss', f'{s:.4f}', '-i', os.path.join(work, 'aroll.mp4'), '-frames:v', str(int(round((e - s) * FPS))), '-an', '-c:v', 'libx264', '-crf', '8',
                '-pix_fmt', 'yuv420p', *TAG709, part])
            r = subprocess.run(hf + ['remove-background', part, '-o', raw], shell=os.name == 'nt' and not os.environ.get('LB_NPX'), capture_output=True, text=True, encoding='utf-8', errors='replace')
            if r.returncode:
                sys.exit('remove-background failed:\n' + (r.stdout + r.stderr)[-1500:])
        path = os.path.join(work, f'fg_{k}.webm')
        enc = subprocess.Popen([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{W}x{H}', '-r', str(FPS),
                                '-i', '-', '-vf', TO709 + ',format=yuva420p', *TAG709, '-c:v', 'libvpx-vp9', '-crf', '10', '-b:v', '0', '-pix_fmt', 'yuva420p', '-deadline', 'realtime', '-cpu-used', '6',
                                '-row-mt', '1', '-auto-alt-ref', '0', '-g', '15', path], stdin=subprocess.PIPE)
        ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)); n = 0; tot = int(round((e - s) * FPS))
        for f, a in zip(frames(part, W, H), alpha_frames(raw)):
            m = cv2.erode(a, ker)
            m = cv2.GaussianBlur(m, (0, 0), 1.3)
            # the renderer reads transparent video ~2 levels dark (measured 2026-11-30); lift it so the person never changes when the cut-out is on
            enc.stdin.write(np.dstack([np.clip(f.astype(np.int16) + LIFT, 0, 255).astype(np.uint8), m]).tobytes())
            if n % max(1, tot // 3) == 0 and len(sheet) < 24:
                bg = np.zeros_like(f); bg[:] = (40, 160, 40); t = m[:, :, None] / 255.0
                sheet.append(cv2.resize((f * t + bg * (1 - t)).astype(np.uint8)[:960], (405, 360), interpolation=cv2.INTER_AREA))
            n += 1
        enc.stdin.close(); enc.wait()
        out.append({'file': f'fg_{k}.webm', 's': round(s, 4), 'e': round(s + n / FPS, 4)})
        print(path, n, 'frames')
    wj(os.path.join(work, 'fg.json'), out)
    imwrite(os.path.join(work, 'matte_sheet.png'), np.hstack(sheet))


if __name__ == '__main__':
    main()

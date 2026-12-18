"""Test media for selftest only (made in code, nothing downloaded): a 14 s synthetic 'vlog' with a walking figure in
five coloured streets, and a 24 s 120 BPM beat with a drop at 8 s. usage: synth.py <out dir>"""
import os, subprocess as sp, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *


def clip(path, W=1280, H=720, secs=14):
    enc = sp.Popen([exe('ffmpeg'), '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '30', '-i', '-',
                    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', path], stdin=sp.PIPE)
    skies = [((235, 170, 90), (120, 200, 250)), ((200, 120, 60), (90, 150, 240)), ((250, 200, 150), (60, 90, 200)),
             ((180, 100, 140), (90, 180, 255)), ((230, 160, 80), (140, 220, 250))]
    yy = np.linspace(0, 1, H)[:, None, None]
    for i in range(secs * 30):
        sc = min(4, i // 84); t = i / 30
        top, bot = np.array(skies[sc], np.float32)
        f = (top * (1 - yy) + bot * yy).repeat(W, 1).astype(np.uint8)
        f = np.ascontiguousarray(f)
        for b in range(9):  # 'buildings' that slide past
            x = int((b * 190 - t * (60 + 40 * sc)) % (W + 200)) - 100
            h = 180 + (b * 53 % 160)
            cv2.rectangle(f, (x, H - 140 - h), (x + 150, H - 140), (40 + 20 * (b % 3), 60 + 15 * sc, 90 + 10 * b), -1)
            for wy in range(H - 120 - h, H - 160, 40):
                cv2.rectangle(f, (x + 20, wy), (x + 50, wy + 20), (180, 220, 240), -1)
        cv2.rectangle(f, (0, H - 140), (W, H), (60, 70, 80), -1)
        cx = int(W * (0.3 + 0.4 * ((i % 84) / 84))); base = H - 120; sw = np.sin(t * 9) * 18
        skin, cloth = (120, 160, 210), (40, 40, 50)
        cv2.circle(f, (cx, base - 300), 34, skin, -1, cv2.LINE_AA)
        cv2.ellipse(f, (cx, base - 190), (52, 85), 0, 0, 360, cloth, -1, cv2.LINE_AA)
        for s in (-1, 1):
            cv2.line(f, (cx + s * 18, base - 120), (cx + s * 18 + int(s * sw), base), cloth, 26, cv2.LINE_AA)
            cv2.line(f, (cx + s * 45, base - 240), (cx + s * 70 + int(-s * sw), base - 150), cloth, 20, cv2.LINE_AA)
        enc.stdin.write(f.tobytes())
    enc.stdin.close(); enc.wait()


def beat(path, secs=24, bpm=120, drop=8.0, sr=48000):
    n = secs * sr; y = np.zeros(n, np.float32); b = 60 / bpm
    t = np.arange(int(0.35 * sr)) / sr
    kick = np.sin(2 * np.pi * (50 + 90 * np.exp(-t * 30)) * t) * np.exp(-t * 9)
    hat = np.random.default_rng(1).normal(0, 1, int(0.05 * sr)) * np.exp(-np.arange(int(0.05 * sr)) / sr * 90)
    snare = np.random.default_rng(2).normal(0, 1, int(0.2 * sr)) * np.exp(-np.arange(int(0.2 * sr)) / sr * 22)
    k = 0
    while k * b < secs - 0.4:
        p = int(k * b * sr); on = k * b >= drop
        y[p:p + len(hat)] += 0.10 * hat
        if on or k % 4 == 0:
            y[p:p + len(kick)] += (0.8 if on else 0.25) * kick[:n - p]
        if on and k % 2 == 1:
            y[p:p + len(snare)] += 0.35 * snare[:n - p]
        k += 1
    tt = np.arange(n) / sr
    pad = 0.06 * np.sin(2 * np.pi * 220 * tt) + 0.04 * np.sin(2 * np.pi * 277 * tt)
    bass = np.where(tt >= drop, 0.18 * np.sin(2 * np.pi * 55 * tt), 0)
    y = (y + pad + bass).astype(np.float32); y /= np.abs(y).max() * 1.1
    write_wav(path, np.stack([y, y], 1), sr)


if __name__ == '__main__':
    d = sys.argv[1]; os.makedirs(d, exist_ok=True)
    clip(os.path.join(d, 'test-vlog.mp4')); beat(os.path.join(d, 'test-beat.wav'))
    print('  test media in', d)

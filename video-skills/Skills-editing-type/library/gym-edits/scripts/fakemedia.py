"""fakemedia.py <out.mp4> <out.wav>   (selftest only)
Makes test material in code, so the selftest needs no download and ships no footage or music: a 40 s 1280x720 clip of a figure
lifting a bar in front of changing "gym" walls (a hard cut every 2-3 s), and a 60 s 140 BPM kick / clap / hat loop that gets
louder at 20 s."""
import os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import soundfile as sf

out_v, out_a = sys.argv[1], sys.argv[2]
W, H, R = 1280, 720, 30
rng = np.random.default_rng(7)
walls = [((60, 70, 65), (120, 130, 125)), ((40, 45, 60), (90, 100, 130)), ((70, 60, 50), (140, 120, 100)), ((30, 30, 30), (110, 110, 110))]
p = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(R), '-i', 'pipe:0',
                      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', out_v], stdin=subprocess.PIPE)
cuts = np.cumsum(rng.uniform(2.0, 3.2, 30)); scene = 0
for i in range(40 * R):
    t = i / R
    scene = int(np.searchsorted(cuts, t))
    c0, c1 = walls[scene % 4]
    img = np.zeros((H, W, 3), np.uint8)
    img[:] = c0
    for k in range(6):  # racks and windows
        x = (k * 230 + scene * 97) % W
        cv2.rectangle(img, (x, 120), (x + 120, 560), c1, -1)
        cv2.rectangle(img, (x + 10, 130), (x + 110, 250), (200, 210, 205), -1)
    cv2.rectangle(img, (0, 560), (W, H), (25, 28, 26), -1)
    cx = W // 2 + int(120 * np.sin(scene * 1.7)); ph = np.sin(t * 2 * np.pi / 1.6)
    s = 1.0 + 0.25 * (scene % 3)
    skin, shirt = (95, 135, 190), (40, 40, 45)
    head = (cx, int(230 - 20 * ph))
    cv2.ellipse(img, (cx, int(400 - 10 * ph)), (int(70 * s), int(150 * s)), 0, 0, 360, shirt, -1)  # body
    cv2.circle(img, head, int(48 * s), skin, -1)
    hy = int(300 - 120 * ph)
    for side in (-1, 1):
        sx = cx + side * int(70 * s)
        cv2.line(img, (sx, 330), (sx + side * 60, hy), skin, int(30 * s))
        cv2.line(img, (cx + side * 40, 540), (cx + side * 60, 700), shirt, int(40 * s))
    cv2.line(img, (cx - 260, hy), (cx + 260, hy), (30, 30, 30), 12)
    for side in (-1, 1):
        cv2.rectangle(img, (cx + side * 260 - 18, hy - 70), (cx + side * 260 + 18, hy + 70), (20, 20, 20), -1)
    img = cv2.add(img, rng.integers(0, 8, img.shape, dtype=np.uint8))
    p.stdin.write(img.tobytes())
p.stdin.close(); p.wait()

sr = 48000; bpm = 140; beat = 60 / bpm; n = int(60 * sr)
y = np.zeros(n, np.float32)
tt = np.arange(int(0.25 * sr)) / sr
kick = (np.sin(2 * np.pi * (50 + 120 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 9)).astype(np.float32)
clap = (rng.standard_normal(int(0.12 * sr)) * np.exp(-np.arange(int(0.12 * sr)) / sr * 35)).astype(np.float32)
hat = (rng.standard_normal(int(0.04 * sr)) * np.exp(-np.arange(int(0.04 * sr)) / sr * 120)).astype(np.float32)
hat = np.convolve(hat - np.convolve(hat, np.ones(8) / 8, 'same'), np.ones(3) / 3, 'same')  # band-limited, like a real hat
k = 0
while k * beat / 2 < 59.5:
    t = k * beat / 2; i = int(t * sr); loud = 1.0 if 20 <= t < 45 else 0.45
    if k % 2 == 0:
        y[i:i + len(kick)] += kick[:n - i] * 0.8 * loud
    if k % 4 == 2:
        y[i:i + len(clap)] += clap[:n - i] * 0.35 * loud
    y[i:i + len(hat)] += hat[:n - i] * 0.25 * loud
    k += 1
bass = np.sin(2 * np.pi * 55 * np.arange(n) / sr).astype(np.float32) * 0.15 * ((np.arange(n) / sr >= 20) & (np.arange(n) / sr < 45))
y = (y + bass) / max(1e-6, np.abs(y + bass).max()) * 0.5
sf.write(out_a, np.stack([y, y], 1), sr, subtype='PCM_16')
print('test clip and beat made')

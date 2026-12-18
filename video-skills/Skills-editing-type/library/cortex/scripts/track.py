"""Face track of the take for Cortex: YuNet on every frame of work/take.mp4 -> work/track.json
{"rows": [[face x, y, w, h, eye-centre x, y] or null, ...]} in the take's pixels, one row per frame.
Usage: python -X utf8 -I track.py <video dir>   (cortex.mjs take runs it)"""
import cv2, numpy as np, json, os, sys, subprocess
P = os.path.abspath(sys.argv[1]); WK = os.path.join(P, 'work'); FF = os.environ.get('CORTEX_FFMPEG') or 'ffmpeg'
MODEL = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'face_detection_yunet_2023mar.onnx')
tk = json.load(open(os.path.join(WK, 'take.json'), encoding='utf-8')); SW, SH = tk['w'], tk['h']
k = 640 / max(SW, SH); w, h = int(SW * k) // 2 * 2, int(SH * k) // 2 * 2; kx, ky = w / SW, h / SH
det = cv2.FaceDetectorYN.create(MODEL, '', (w, h), 0.5, 0.3, 50)
p = subprocess.Popen([FF, '-v', 'error', '-i', os.path.join(WK, 'take.mp4'), '-vf', f'scale={w}:{h}', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE)
rows = []; prev = None
while True:
    b = p.stdout.read(w * h * 3)
    if len(b) < w * h * 3: break
    _, r = det.detect(np.frombuffer(b, np.uint8).reshape(h, w, 3))
    if r is None: rows.append(None); continue
    # the biggest face, or the one closest to the last frame's face when two are close in size
    v = max(r, key=lambda q: q[2] * q[3] - (0 if prev is None else .5 * q[2] * abs(q[0] + q[2] / 2 - prev)))
    prev = v[0] + v[2] / 2
    rows.append([round(float(v[0] / kx), 1), round(float(v[1] / ky), 1), round(float(v[2] / kx), 1), round(float(v[3] / ky), 1),
                 round(float((v[4] + v[6]) / 2 / kx), 1), round(float((v[5] + v[7]) / 2 / ky), 1)])
p.wait()
json.dump({'rows': rows}, open(os.path.join(WK, 'track.json'), 'w', encoding='utf-8'))
found = sum(r is not None for r in rows)
print(f'face found in {found} of {len(rows)} frames ({100 * found / max(1, len(rows)):.0f}%)' + ('' if found > .6 * len(rows) else '  <- low: Cortex needs the face in view, facing the camera'))

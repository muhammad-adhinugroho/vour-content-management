"""Local narration (Kokoro-82M, Apache-2.0, $0), only when there is no recording of the user.
  voice.py <video dir> [--voice am_michael] [--speed 0.93]
Reads <dir>/script.txt: one poster line per line; "| 0.4" at the end = the silence after it (default 0.28 s).
Writes work/voice.wav (48 kHz mono) and prints where each line starts."""
import sys, os, argparse
from pathlib import Path
import numpy as np, soundfile as sf
a = argparse.ArgumentParser(); a.add_argument('dir'); a.add_argument('--voice', default='am_michael'); a.add_argument('--speed', type=float, default=0.93); a = a.parse_args()
HOME = Path(os.environ.get('AMETHYST_HOME', Path.home() / '.amethyst')); K = HOME / 'kokoro'; K.mkdir(parents=True, exist_ok=True)
U = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
sys.path.insert(0, str(Path(__file__).resolve().parent)); from get import get
for n, size in (('kokoro-v1.0.onnx', 325532387), ('voices-v1.0.bin', 28214398)):
    p = K / n
    if p.exists(): continue
    sib = Path.home() / '.faceless-videos/kokoro' / n
    if sib.exists():
        try: os.link(sib.resolve(), p); continue
        except OSError: pass
    print('downloading', n, f'({size / 1e6:.0f} MB, once)', flush=True); get(U + n, p, size)
from kokoro_onnx import Kokoro
k = Kokoro(str(K / 'kokoro-v1.0.onnx'), str(K / 'voices-v1.0.bin')); out = []; t = 0
for ln in (Path(a.dir) / 'script.txt').read_text(encoding='utf-8').splitlines():
    ln = ln.strip()
    if not ln or ln.startswith('#'): continue
    tx, _, g = ln.partition('|'); g = float(g) if g.strip() else 0.28
    x, sr = k.create(tx.strip(), voice=a.voice, speed=a.speed, lang='en-gb' if a.voice[0] == 'b' else 'en-us')
    th = np.abs(x) > 0.012; i0 = max(0, int(np.argmax(th)) - 240); i1 = len(x) - int(np.argmax(th[::-1])) + 700; x = x[i0:i1]
    print(f'{t:6.2f}  {tx.strip()}'); out += [x, np.zeros(int(g * sr))]; t += len(x) / sr + g
x = np.concatenate(out); n = int(len(x) * 48000 / sr); x = np.interp(np.arange(n) * sr / 48000, np.arange(len(x)), x)
sf.write(Path(a.dir) / 'work/voice.wav', x, 48000); print(f'work/voice.wav {n/48000:.2f} s')

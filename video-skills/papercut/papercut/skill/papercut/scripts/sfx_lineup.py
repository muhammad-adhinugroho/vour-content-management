#!/usr/bin/env python3
"""A numbered line-up of every sound effect in the demo, each played twice alone, so the user can point at one."""
import os, subprocess, numpy as np, soundfile as sf
from PIL import Image, ImageDraw, ImageFont
P = os.environ.get('PAPERCUT_PROJECT', os.getcwd()); S = os.path.expanduser('~/.claude/skills/papercut/sfx')
O = f'{P}/work/lineup'; SR = 48000; SLOT = 2.4
L = [('drop', 'the bass slam', ['drop'], '0:00, 0:08, 0:17'),
     ('pop', 'word pops', ['pop_1', 'pop_3'], 'on most words'),
     ('click', 'clicks', ['click_1', 'click_3'], 'bars, stickers and pictures landing, all through'),
     ('glitch', 'glitch crackle', ['glitch'], '0:00, 0:04, 0:06, 0:15, 0:17, 0:18, 0:19'),
     ('swish', 'swish (rising hiss)', ['swish'], '0:02, 0:07, 0:09, 0:12'),
     ('whoosh', 'whoosh + boom', ['whoosh_boom'], '0:04, 0:11, 0:15'),
     ('boom', 'sub boom', ['boom_1', 'boom_3'], '0:06, 0:08, 0:09, 0:11, 0:13, 0:17, 0:18, 0:19'),
     ('thump', 'low thump', ['thump'], '0:00, 0:04, 0:13, 0:14'),
     ('portal', 'portal hit', ['mask_hit'], '0:01, 0:19'),
     ('ding', 'ding (tone)', ['ding'], '0:06, 0:14'),
     ('bleeps', 'computer bleeps', ['bleeps'], '0:09, 0:14'),
     ('riser', 'riser before the drop', ['prerise'], '0:15-0:17')]
font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 150); small = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 54)
N = int(SLOT * len(L) * SR); out = np.zeros((N, 2)); lst = []
for k, (key, name, files, where) in enumerate(L):
    t0 = k * SLOT
    for j, f in enumerate([files[0], files[-1]]):
        x, _ = sf.read(f'{S}/{f}.wav'); x = x if x.ndim == 2 else np.stack([x, x], 1)
        i = int((t0 + 0.45 + j * 0.95) * SR); n = min(len(x), N - i, int(0.9 * SR)); out[i:i + n] += x[:n]
    im = Image.new('RGB', (1920, 1080), (239, 239, 240)); d = ImageDraw.Draw(im)
    d.text((140, 330), f'{k + 1}', font=font, fill=(210, 40, 54)); d.text((380, 330), name, font=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 96), fill=(12, 12, 12))
    d.text((380, 500), f'in the demo: {where}', font=small, fill=(110, 110, 110))
    fn = f'{O}/c{k:02d}.png'; im.save(fn); lst.append(f"file '{fn}'\nduration {SLOT}")
lst.append(f"file '{O}/c{len(L) - 1:02d}.png'")
open(f'{O}/list.txt', 'w').write('\n'.join(lst) + '\n')
peak = np.abs(out).max(); out *= 0.7 / peak
sf.write(f'{O}/lineup.wav', out.astype(np.float32), SR)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{O}/list.txt', '-i', f'{O}/lineup.wav', '-vf', 'fps=30,format=yuv420p',
                '-c:v', 'libx264', '-crf', '20', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', os.path.join(P, 'work', 'Papercut-Sound-Lineup.mp4')], check=True)
print('ok', len(L))

"""Transcribe the raw take with word times, to choose the lines. python -X utf8 words.py <video dir>  -> work/take_words.txt"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ff, transcribe, wt, wj
d = os.path.abspath(sys.argv[1]); w = os.path.join(d, 'work', 'take16k.wav'); ff(['-i', os.path.join(d, 'raw', 'take.mp4'), '-vn', '-ac', '1', '-ar', '16000', w])
ws, segs = transcribe(w, lang=sys.argv[sys.argv.index('--lang') + 1] if '--lang' in sys.argv else None); wj(os.path.join(d, 'work', 'take_words.json'), {'words': ws, 'segments': segs}); out = '\n'.join(f"[{s['s']:7.2f}-{s['e']:7.2f}] {s['text']}" for s in segs); wt(os.path.join(d, 'work', 'take_words.txt'), out + '\n'); os.remove(w); print(out)

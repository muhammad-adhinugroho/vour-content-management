/* The smallest edit (5.6 s): hook on the face, one huge word and a clip behind the head, a full-screen scene with a real 3D object, a glass card on the face.
   Selftest renders it with a marble bust as the speaker. Every time is a spoken word's time from work/words.json. A 55 s edit: ../editing-2027/scenes.js */
import { el, each, text, label, pen, scene, faceReturn, bigWord, reelsRow, captions, stack, glass, grid, cue, prog, eIO, rev, start, ACC } from './lightbox.js';
import { obj, stopwatch } from './objects.js';

export function edit(words) {
  // on the face: the hook, small italic line + big bold line under the chin
  stack([{ html: 'Say it', it: true, size: 78, t: 0.1, gap: 48 }, { html: 'once', size: 112, t: 0.5 }], { out: 1.0 });
  // behind the head (needs a matte over these seconds): the user's own clips, then one huge word
  reelsRow(['bust', 'bust', 'bust', 'bust', 'bust'], { s: 0.95, e: 1.5, y: 120, w: 300, h: 490, speed: 120 });
  bigWord('SHOW', { s: 1.55, e: 2.2, y: 300, size: 318 });
  // full screen: light spotlight ground, cast shadow, one 3D object that acts on the word, italic line, red label, pen stroke
  { const s = 2.3, e = 4.3, g = scene({ s, e, inn: 'circle', out: 'blur', ground: 'spot', gopt: { shadow: 'window' } });
    text(g, 'when it takes', { cls: 'it', y: 330, size: 100, t: 2.4 });
    grid(g, { cy: 900, r: 580, t: 2.4 });
    obj(g, { x: 540, y: 900, size: 820, t: 2.4, s, e, build: stopwatch({ inAt: 2.35, press: 2.7, hand: (t) => 120 * eIO(prog(t, 2.75, 0.9)), wedge: (t) => ({ red: 120 * eIO(prog(t, 2.75, 0.9)) }) }) });
    cue(2.72, 'click', 3); for (let i = 0; i < 6; i++) cue(2.85 + i * 0.12, 'tick', -3);
    label(g, 'two minutes', { y: 1480, size: 120, t: 2.9 });
    text(g, 'not two hours', { cls: 'it', y: 1620, size: 92, t: 3.4 }); pen(g, { line: [318, 1634, 764, 1618], t: 3.7, dur: 0.3, width: 9 }); }
  faceReturn(4.3);
  // on the face again: the dark glass card, a light running round its edge, one row per thing said
  { const c = glass({ s: 4.45, e: 9, y: 1200, h: 300 });
    c.inn.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><span class="ghead">How it works</span><span class="pill">2 steps</span></div>';
    [['Film it once', 4.55, 110], ['Claude edits it', 4.95, 200]].forEach(([h, t, y], i) => {
      const r = el(c.inn, 'grow', { top: y + 'px' }, `<span class="gnum">0${i + 1}</span><span class="gtx">${h}</span>`); rev(r, t, { y: 24, blur: 9 }); cue(t, 'click');
      const n = r.querySelector('.gnum'); each((tt) => { n.style.color = i === 1 || tt < 4.95 ? ACC : '#6d7172'; }); }); }
  captions(words, [[0, 1.02], [2.28, 9]]);
  start();
}

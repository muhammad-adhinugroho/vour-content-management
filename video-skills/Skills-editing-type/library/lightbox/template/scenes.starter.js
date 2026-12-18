/* Starter: copy to comp/scenes.js and write the edit. Every time is a spoken word's time from work/words.json. */
import { W, H, el, each, rev, text, label, select, pen, tile, cutout, scene, split, faceReturn, dimRoom, bigWord, reelsRow, captions, stack, glass, grid, rings, leaf, loops, cue, prog, eOut, lerp, start } from './lightbox.js';
import { obj, stopwatch, bulb, hero } from './objects.js';
// For a spoken coding example use hero(g,{id:'terminal',s:1.1,e:3,beat:1.6}) instead of the stopwatch.
export function edit(words) {
  stack([{ html: 'Say it', it: true, size: 78, t: 0.1, gap: 48 }, { html: 'once', size: 102, t: 0.7 }], { out: 1.0 });
  const g = scene({ s: 1.1, e: 3.0, inn: 'circle', out: 'blur', ground: 'spot', gopt: { shadow: 'window' } });
  text(g, 'then', { cls: 'it', y: 360, size: 96, t: 1.2 }); grid(g, { cy: 900, t: 1.2 });
  obj(g, { x: 540, y: 900, size: 800, t: 1.2, s: 1.1, e: 3.0, build: stopwatch({ inAt: 1.1, press: 1.5, hand: (t) => 120 * prog(t, 1.5, 1), wedge: (t) => ({ red: 120 * prog(t, 1.5, 1) }) }) });
  label(g, 'show it', { y: 1480, size: 120, t: 1.6 });
  faceReturn(3.0);
  captions(words, [[0, 1.05], [1.05, 3.05]]);
  start();
}

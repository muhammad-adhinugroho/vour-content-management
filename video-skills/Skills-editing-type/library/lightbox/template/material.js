/* The user's own material in Lightbox's look: windows for code, a terminal, a web page or article, a repository card, and
   their screen recordings. Each can be highlighted (stabilo) on the word that is being said.
   Pictures and logos come from work/tech.json, recordings from work/shots.json. */
import { el, each, rev, cue, mark, prog, eIO, lerp, clamp } from './lightbox.js';
import { screen } from './assets/tech/tech.js';

// win(parent, 'code'|'terminal'|'browser'|'repo', {x, y, w, h, t, out, ...}); every time is a word's time.
//   code:     title, lines: [['const a = 1', t], ...], first (number of the first line), cps
//   terminal: title, lines: [['$ npm i zod', t], ['added 1 package', t], ...]      "$ " is typed, the rest is output
//   browser:  picture: 'repo.png', title: 'github.com/...', focus: [['a phrase on it', t], ...]   zooms in on each phrase
//   repo:     owner, name, about, facts: [['stars', '12.4k', t], ...]     only what the attachment shows
// returns {el, layer, find, mark}: mark('a phrase', t) runs the highlighter over it
export function win(parent, kind, o) {
  const { t, out = null } = o, w = screen(parent, kind, { ...o, lines: o.lines?.map(([s, at = t]) => [s, at]), facts: o.facts?.map(([k, v, at = t + 0.2]) => [k, v, at]) });
  rev(w.el, t, { out, y: 70, blur: 16, s: 0.96, dur: 0.36, ...(o.rev || {}) });
  cue(t, 'card', -3);
  each((tt) => { if (tt >= t - 0.1 && (out === null || tt < out + 0.4)) w.update(tt); });
  (o.lines ?? []).forEach(([s, at = t]) => (kind === 'code' || s.startsWith('$ ') ? s.trim() && cue(at, 'type', -5) : cue(at, 'tick', -3)));
  (o.focus ?? []).forEach(([, at]) => cue(at - 0.4, 'whooshS', -5));
  (o.facts ?? []).forEach(([, , at = t + 0.2]) => cue(at, 'click', -2));
  w.mark = (phrase, at, m = {}) => mark(w.layer, w.find(phrase), { t: at, ...m });
  return w;
}

// a screen recording in a window. name: its key in work/shots.json, which also sets when it plays.
// zoom: [[t, cx, cy, z], ...] moves in on a part of it: cx, cy in shares of the recording (0 to 1), z 1 to 4
export function recording(name, o) {
  const box = document.getElementById('shot-' + name);
  if (!box) throw new Error(`no recording "${name}" in work/shots.json`);
  const { x, y, w, h, t = +box.dataset.s, out = +box.dataset.e - 0.2, zoom = [] } = o;
  Object.assign(box.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  const title = box.querySelector('.ks-title'), cam = box.querySelector('.ks-cam'); title.textContent = o.title ?? '';
  const bw = w, bh = h - 72, ar = +box.dataset.w / +box.dataset.h, cw = Math.max(bw, bh * ar), ch = cw / ar;       // the recording covers the window
  Object.assign(cam.style, { width: cw + 'px', height: ch + 'px' });
  const place = (cx, cy, z) => ({ x: clamp(cx * cw * z - bw / 2, 0, cw * z - bw), y: clamp(cy * ch * z - bh / 2, 0, ch * z - bh), z });
  const stops = [place(0.5, 0.5, 1), ...zoom.map(([at, cx, cy, z]) => ({ ...place(cx, cy, z), t: at }))];
  rev(box, t, { out, y: 70, blur: 16, s: 0.96, dur: 0.36 }); cue(t, 'card', -3); zoom.forEach(([at]) => cue(at, 'whooshS', -5));
  each((tt) => {
    let v = stops[0]; stops.slice(1).forEach((s) => { const p = eIO(prog(tt, s.t, 0.5)); v = { x: lerp(v.x, s.x, p), y: lerp(v.y, s.y, p), z: lerp(v.z, s.z, p) }; });
    cam.style.transform = `translate(${-v.x.toFixed(2)}px,${-v.y.toFixed(2)}px) scale(${v.z.toFixed(4)})`;
  });
  return { el: box, layer: cam, mark: (r, at, m = {}) => mark(cam, [{ x: r[0] * cw, y: r[1] * ch, w: r[2] * cw, h: r[3] * ch }], { t: at, ...m }) };
}

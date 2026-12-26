// What a faceless page finds out about itself when a build asks: things cut off, on top of each other, flickering, or coming too late.
// It reads the page the way every style marks it:
//   #root the page · .visual the picture of a scene · .w a word, .label a label · .solid a body, .mark what is drawn on one
//   data-masked: it fades out before it reaches the words beside it, so it covers none
//   .handle the name at the bottom · data-whole="name" has to be whole · data-fit="text" has to fit its box
// inspect() also takes mayLeave(node, t): a thing the camera has moved in on may run off the page; also: more seconds to look at.
// Each check gets a scene {sc: {start, end}, box, wrong(text)} and show(t), which draws the page at a second.
import { FPS } from './words.js';

const W = 1080, H = 1920;

/** What nobody may have to look at: a thing or a word that is cut off, text that does not fit its card, a picture over the words. */
export function inspect({ sc, box, wrong }, show, { mayLeave = () => false, also = [] } = {}) {
  const root = document.getElementById('root'), from = sc.start + 0.93, to = sc.end - 0.1, found = new Set(), visible = (d) => { for (let n = d; n && n !== box; n = n.parentElement) if (Number(getComputedStyle(n).opacity) < 0.1) return false; return getComputedStyle(d).visibility === 'visible'; };
  for (const t of [...(from < to ? [from, (from + to) / 2, to] : [(sc.start + sc.end) / 2]), ...also]) {
    show(t - 1 / FPS); box.style.transform = 'none';
    const before = new Map([...box.querySelectorAll('[data-whole]')].map((d) => { const r = d.getBoundingClientRect(); return [d, [r.left, r.top]]; }));
    show(t); box.style.transform = 'none';                                       // at rest: the cuts move whole scenes off the screen
    const r0 = root.getBoundingClientRect(), k = r0.width / W, rect = (d) => { const r = d.getBoundingClientRect(); return { l: (r.left - r0.left) / k, r: (r.right - r0.left) / k, t: (r.top - r0.top) / k, b: (r.bottom - r0.top) / k }; };
    const outside = (a, b, by) => a.l < b.l - by || a.r > b.r + by || a.t < b.t - by || a.b > b.b + by, page = { l: 0, r: W, t: 0, b: H };
    const things = [...box.querySelectorAll('[data-whole]')].filter(visible), words = [...box.querySelectorAll('.w, .label')].filter(visible);
    for (const d of things) {
      const a = rect(d);
      const now = d.getBoundingClientRect(), [x, y] = before.get(d) ?? [now.left, now.top], flies = Math.hypot(now.left - x, now.top - y) / k > 4;      // on its way in, it comes from outside
      if (!flies && !mayLeave(d, t) && outside(a, page, 3)) found.add(`"${d.dataset.whole}" is cut off by the edge of the screen. Give it more room or show less beside it.`);
      for (let n = d.parentElement; n && n !== box; n = n.parentElement) if (getComputedStyle(n).overflow === 'hidden' && outside(a, rect(n), 3)) found.add(`"${d.dataset.whole}" is cut off by what it lies in.`);
      if (d.dataset.masked === undefined) for (const w of words) { const b = rect(w); if (a.l < b.r - 24 && a.r > b.l + 24 && a.t < b.b - 24 && a.b > b.t + 24) { found.add(`"${d.dataset.whole}" lies over the words "${w.textContent.trim() || 'on the label'}".`); break; } }
    }
    const solids = [...box.querySelectorAll('.solid')].filter(visible);
    for (const m of [...box.querySelectorAll('.mark')].filter((d) => visible(d) && !d.closest('[data-layout-allow-occlusion]'))) {
      const a = rect(m), name = m.closest('[data-whole]')?.dataset.whole ?? 'a logo';
      for (const s of solids) if (!s.contains(m) && m.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) {
        const b = rect(s), lap = Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
        if (lap > 0.04 * (a.r - a.l) * (a.b - a.t)) found.add(`the picture on "${name}" is covered by "${s.dataset.whole ?? 'a card'}".`);
      }
    }
    // the circle at the foot of a chapter (edge: true) is the one thing the name may lie on: the references do the same
    const name = document.querySelector('.handle'), n = name && rect(name), over = (d) => { const a = rect(d); return n && a.l < n.r && a.r > n.l && a.t < n.b - 4 && a.b > n.t + 4; };
    for (const d of [...things, ...words]) if (over(d) && !mayLeave(d, t)) found.add(`"${d.dataset.whole ?? d.textContent.trim()}" lies over the name at the bottom. Give the scene less height.`);
    for (const w of words) if (outside(rect(w), page, 30)) found.add(`the word "${w.textContent.trim()}" is cut off by the edge of the screen.`);
    for (const d of box.querySelectorAll('[data-fit]')) if (d.scrollWidth > d.clientWidth + 2 || d.scrollHeight > d.clientHeight + 2) found.add(`"${d.dataset.fit.slice(0, 60)}" does not fit its card. Write less in it.`);
  }
  found.forEach(wrong);
}

/** Whether anything in here can be seen: something with a surface, a line or letters that is not hidden. */
export function seen(node, ink = 1) {
  const css = getComputedStyle(node), left = ink * Number(css.opacity), { width, height } = node.getBoundingClientRect();
  if (left < 0.05 || css.display === 'none') return false;
  const paints = /^(canvas|img|video|path|line|circle|ellipse|rect|polygon|polyline|text)$/i.test(node.tagName) || css.backgroundImage !== 'none' || !/^(rgba\(.*, 0\)|transparent)$/.test(css.backgroundColor) || css.boxShadow !== 'none' || parseFloat(css.borderTopWidth) > 0 || [...node.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
  return (paints && css.visibility === 'visible' && width + height > 12) || [...node.children].some((c) => seen(c, left));
}

/** Goes through a scene frame by frame for what a still never shows: something that is there, gone and there again within three
 *  frames, or jumps away and back, and an old text under a new one. show(t) draws the scene; it is looked at without its cut. */
export function watch({ sc, box, wrong }, show) {
  const found = new Set(), said = (d) => (d.dataset.whole ?? d.textContent.trim()).slice(0, 40) || d.className, held = [];
  const all = [...box.querySelectorAll('*')].filter((d) => d.dataset.whole !== undefined || [...d.childNodes].some((n) => n.nodeType === 3 && n.data.trim())), words = all.filter((d) => d.classList.contains('w'));
  // text that is written while it is seen: where each of its words stood a frame ago
  const typed = new Map(), written = (d) => {
    const node = [...d.childNodes].find((n) => n.nodeType === 3), old = typed.get(d); if (!node || old?.text === node.data) return;
    const from = d.getBoundingClientRect(), range = document.createRange(), at = new Map();
    for (const { index } of node.data.matchAll(/\S+/g)) { range.setStart(node, index); range.setEnd(node, index + 1); const r = range.getBoundingClientRect(); at.set(index, r.top - from.top); }
    if (old) for (const [i, top] of at) if (old.at.has(i) && node.data.slice(0, i + 1) === old.text.slice(0, i + 1) && Math.abs(old.at.get(i) - top) > 12) return void (typed.set(d, { text: node.data, at }), found.add(`the word "${/^\S+/.exec(node.data.slice(i))[0]}" changes its line while it is being typed. Set the whole text first and only make its letters visible.`));
    typed.set(d, { text: node.data, at });
  };
  for (let f = Math.round(sc.start * FPS); f < Math.round(sc.end * FPS); f++) {
    show(f / FPS); box.style.transform = 'none'; all.forEach(written);
    held.push(all.map((d) => { const r = d.getBoundingClientRect(), on = d.checkVisibility({ opacityProperty: true, visibilityProperty: true }); return { on, at: [r.left, r.top, r.width, r.height] }; }));
    if (held.length > 6) held.shift();
    const now = held.at(-1), near = (a, b, j) => Math.abs(a.at[j] - b.at[j]) < 1.5;
    // before, a, one or two frames of something else, c, after: what bounces or shakes on purpose is never still round it
    for (let gap = 2; gap + 2 < held.length; gap++) all.forEach((d, k) => {
      const [before, a] = held.slice(-gap - 3, -gap - 1).map((h) => h[k]), mid = held.slice(-gap - 1, -2).map((h) => h[k]), [c, after] = held.slice(-2).map((h) => h[k]);
      if (a.on === c.on && mid.every((m) => m.on !== a.on)) found.add(`"${said(d)}" flickers at ${((f - 2) / FPS).toFixed(2)} s: it ${a.on ? 'is gone' : 'shows'} for ${gap - 1} frame${gap > 2 ? 's' : ''}.`);
      else if (a.on && c.on && a.at.some((x, j) => near(before, a, j) && near(a, c, j) && near(c, after, j) && mid.every((m) => m.on && Math.abs(m.at[j] - x) > 12))) found.add(`"${said(d)}" jumps at ${((f - 2) / FPS).toFixed(2)} s and back again. Give it its place from the start.`);
    });
    const seen = words.map((d) => ({ d, a: all.indexOf(d), ink: Number(d.style.opacity || 1) })).filter((w) => now[w.a].on && w.ink > 0.3);
    for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) {
      const [p, q] = [seen[i], seen[j]].map((w) => now[w.a].at), lap = Math.max(0, Math.min(p[0] + p[2], q[0] + q[2]) - Math.max(p[0], q[0])) * Math.max(0, Math.min(p[1] + p[3], q[1] + q[3]) - Math.max(p[1], q[1]));
      if (lap > 0.35 * Math.min(p[2] * p[3], q[2] * q[3])) found.add(`"${said(seen[i].d)}" and "${said(seen[j].d)}" lie over each other at ${(f / FPS).toFixed(2)} s.`);
    }
  }
  [...found].slice(0, 6).forEach(wrong);
}

/** A picture that only comes late leaves a hole over the words: it is there soon after the cut. show(t) draws the scene without its cut;
 *  most: the seconds it may take; how: what to do about it. */
export function late({ sc, box, wrong }, show, most, how = 'Give what comes first an earlier word, or none: then it is there from the cut.') {
  const visual = box.querySelector('.visual'), from = sc.start, end = Math.min(sc.end - 0.1, from + 6); if (!visual) return;
  let t = from + 0.2; for (; t < end; t += 0.1) { show(t); if (seen(visual)) break; }
  if (t - from > most) wrong(`nothing but text is on the screen for ${(t - from).toFixed(1)} s, the picture comes too late. ${how}`);
}

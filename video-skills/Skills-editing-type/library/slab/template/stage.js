// Sets the text, puts the scenes on screen and moves them. Every frame is a pure function of t; one paused GSAP timeline
// drives it (the HyperFrames contract).
import { FADE, FPS, SPIN, arrivePx, arriveShare, clamp, dimIn, dimOut, float, inkOf, leavePx, leaveShare, pop, settle } from './motion.js';
import { makePlan } from './plan.js';
import { KINDS } from './slab.js';
import { BOLD, COLUMN, SPACE, W, compose, pad, wide, wordsOf } from './type.js';
import { DRAW, cast, el, tools } from './visuals.js';
import { loadPictures } from './assets/tech/pictures.js';

/** The page: the text column, where a scene may start and end, and the middle everything is balanced around. */
const H = 1920, TOP = 130, MIDDLE = 880;
/** Where scenes end. With the creator's name below them a little higher: words rise into place from FROM_BELOW under it. */
let BOTTOM = 1560;
/** Baseline of a line box that is as high as its font size (Inter Tight). */
const BASE = 0.864;
/** The longest a scene may stand without its picture, in seconds. */
const EMPTY = 0.8;
const FROM_SIDE = 99, FROM_BELOW = 72;
const GLYPHS = {
  '*': '<path d="M50 4C54 36 64 46 96 50C64 54 54 64 50 96C46 64 36 54 4 50C36 46 46 36 50 4Z"/>',
  x: '<circle cx="50" cy="50" r="45"/><path d="M34 34L66 66M66 34L34 66" stroke="#fff" stroke-width="9" stroke-linecap="round"/>',
  v: '<circle cx="50" cy="50" r="45"/><path d="M30 52L45 66L70 36" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  '>': '<path d="M12 50H84M56 20L86 50L56 80" stroke="currentColor" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
};

/* ------------------------------------------------------------ setting text */


/** Width of every word at 1 px font size, measured once in the real font. */
function measure(root, blocks) {
  const line = el(root, 'measure');
  const k = root.getBoundingClientRect().width / W || 1;
  const probes = blocks.flatMap((b) => wordsOf(b).map((w) => ({ w, d: el(line, look(w, b), {}, w.text) })));
  for (const { w, d } of probes) w.wide = (d.getBoundingClientRect().width / (100 * k)) * (w.bold ? BOLD : 1);
  line.remove();
}
const look = (w, block) => `w${w.bold ? ' b' : ''}${w.italic ? ' i' : ''}${w.label ? ' on-label' : ''}${block.medium ? ' m' : ''}${block.type === 'title' ? ' title' : ''}`;

/** Puts composed text at y. from: 'below' | 'above' | 'side', where its words come from. */
function setText(box, text, y, page, from, ui) {
  const fade = (t) => (page.end === null ? 1 : 1 - clamp((t - (page.end - FADE)) / FADE));
  const show = (d, t, on) => { const f = on ? fade(t) : 0; d.style.visibility = f > 0.001 ? 'inherit' : 'hidden'; return f; };
  for (const r of text.rows) {
    const top = y + r.y, base = top + (r.h - r.size) / 2 + BASE * r.size;
    const side = from === 'side' || r.type === 'bullet' || (from === 'above' && r !== text.rows[0]);      // from above they would fall through the line over them
    let x = r.x + (r.indent ?? 0);
    if (r.icon) {
      const s = r.iconSize, t0 = r.words[0].t, d = el(box, 'bullet', { left: r.x, top: base - r.size * 0.36 - s / 2, width: s, height: s });
      if (GLYPHS[r.icon]) d.innerHTML = `<svg viewBox="0 0 100 100" fill="currentColor">${GLYPHS[r.icon]}</svg>`; else ui.mark(d, r.icon, s, { at: t0 });
      ui.each((t) => { d.style.opacity = show(d, t, t >= t0).toFixed(3); d.style.transform = `scale(${pop(t - t0).toFixed(4)})`; });
    }
    r.words.forEach((w, i) => {
      const size = r.size * (w.bold ? BOLD : 1), first = w.label && r.words[i - 1]?.label !== w.label;
      if (first) labelBox(box, r, i, x, top, ui, show);
      if (w.label) x += first ? pad * r.size : 0;
      const at = { left: x, top: base - BASE * size, fontSize: size };
      if (w.label) el(r.label, look(w, r.block), { ...at, left: x - r.labelX, top: at.top - r.labelY }, w.text);
      else if (r.type === 'title') titleWord(box, w, at, ui, show);
      else {
        const d = el(box, look(w, r.block), at, w.text), dx = side ? FROM_SIDE : 0, dy = side ? 0 : from === 'above' ? -FROM_BELOW : FROM_BELOW;
        ui.each((t) => { const left = settle(t - w.t), f = show(d, t, t >= w.t - 1e-4); d.style.opacity = (f * inkOf(left)).toFixed(3); d.style.transform = `translate(${(dx * left).toFixed(2)}px,${(dy * left).toFixed(2)}px)`; });
      }
      w.x0 = x; x += w.wide * r.size; w.x1 = x; w.base = base;
      x += (w.label && r.words[i + 1]?.label !== w.label ? pad * r.size : 0) + SPACE * r.size;
    });
    for (const g of new Set(r.words.map((w) => w.under).filter(Boolean))) underline(box, r.words.filter((w) => w.under === g), r.size, ui, show);
  }
}

/** The black label: the box opens from the left over words that are already there. */
function labelBox(box, r, i, x, top, ui, show) {
  const words = r.words.slice(i).filter((w) => w.label === r.words[i].label), width = wide(words, r.size), t0 = words[0].t;
  const h = r.size * 1.3, y = top + (r.h - h) / 2, d = el(box, 'label', { left: x, top: y, height: h, boxShadow: cast(118, 0.62, 2) });
  r.label = el(d, 'label-in'); r.labelX = x; r.labelY = y;                 // clips the words to the part that is open
  ui.each((t) => { d.style.opacity = show(d, t, t >= t0 - 1e-4).toFixed(3); d.style.width = `${(width * (1 - settle(t - t0 + 2 / FPS, 24))).toFixed(1)}px`; });
}

/** A chapter name: every letter grows in its own place. */
function titleWord(box, w, at, ui, show) {
  const d = el(box, 'w title', at), letters = [...w.text].map((ch) => el(d, 'letter', {}, ch));
  const frames = clamp((ui.end - w.t) * FPS * 0.6, 8, 26);                    // full size well before the cut, however soon that comes
  ui.each((t) => { const left = settle(t - w.t, frames), f = show(d, t, t >= w.t - 1e-4); d.style.opacity = (f * inkOf(left)).toFixed(3); for (const l of letters) l.style.transform = `scale(${(1 - 0.75 * left).toFixed(4)})`; });
}

/** A stroke of the pen under the words, thin at both ends. */
function underline(box, words, size, ui, show) {
  const x0 = words[0].x0 - size * 0.08, x1 = words.at(-1).x1 + size * 0.08, w = x1 - x0, t0 = words.at(-1).t + 0.05, th = size * 0.075, y = words[0].base + size * 0.2;
  const d = el(box, 'under', { left: x0, top: y, width: w, height: th * 4 });
  d.innerHTML = `<svg viewBox="0 0 ${w} ${th * 4}"><path d="M0 ${th * 2.6} Q${w * 0.45} ${-th * 0.3} ${w} ${th * 1.5} Q${w * 0.5} ${th * 1.1} 0 ${th * 2.6}Z" fill="currentColor"/></svg>`;
  ui.each((t) => { d.style.opacity = show(d, t, t >= t0).toFixed(3); d.style.clipPath = `inset(-20px ${(100 * settle(t - t0, 22)).toFixed(1)}% -20px 0)`; });
}

/* ------------------------------------------------------------ what lies behind a scene */

function ghost(box, id, y, ui) {
  const d = el(box, 'ghost', { left: W / 2, top: y }), m = ui.mark(d, id, 760); m.style.filter = 'grayscale(1)';
  ui.each((t) => { d.style.transform = `scale(${(1 + (t - ui.start) * 0.012).toFixed(4)})`; });
}
/** Dotted lines that breathe a little. */
function grid(box, y, ui) {
  const n = 7, step = 122, half = 470, s = el(box, 'grid', { left: W / 2 - half, top: y - half, width: 2 * half, height: 2 * half });
  s.innerHTML = `<svg viewBox="${-half} ${-half} ${2 * half} ${2 * half}">${'<line/>'.repeat(2 * n)}${'<circle r="6"/>'.repeat(n * n)}</svg>`;
  const lines = [...s.querySelectorAll('line')], dots = [...s.querySelectorAll('circle')];
  ui.each((t) => {
    const at = (i, phase) => (i - (n - 1) / 2) * step + 11 * Math.sin(t * 0.9 + i * 1.3 + phase), xs = lines.slice(0, n).map((_, i) => at(i, 0)), ys = lines.slice(n).map((_, i) => at(i, 2));
    lines.forEach((l, i) => { const v = i < n ? xs[i] : ys[i - n]; for (const [k, x] of i < n ? [['x1', v], ['x2', v], ['y1', -half], ['y2', half]] : [['y1', v], ['y2', v], ['x1', -half], ['x2', half]]) l.setAttribute(k, x.toFixed(1)); });
    dots.forEach((c, i) => { c.setAttribute('cx', xs[i % n].toFixed(1)); c.setAttribute('cy', ys[Math.floor(i / n)].toFixed(1)); });
  });
}
/** Two large signs of the subject, cut off by opposite corners, turning. */
function corners(box, id, ui) {
  for (const [x, y] of id === '?' ? [[150, 150], [850, 1600]] : [[70, 92], [W - 82, H - 80]]) {
    const d = el(box, 'corner', { left: x, top: y });
    if (id === '?') d.innerHTML = '<svg viewBox="0 0 100 140"><path d="M22 44C22 22 34 10 51 10C69 10 81 22 81 39C81 63 57 63 57 86V94H42V84C42 58 65 58 65 40C65 31 60 25 51 25C42 25 37 32 37 44Z M42 106H58V122H42Z" fill="none" stroke="#d6d6d6" stroke-width="2.6" stroke-linejoin="round"/></svg>';
    else ui.mark(d, id, 440);
    ui.each((t) => { d.style.transform = `rotate(${(id === '?' ? 9 * Math.sin(t * 0.8 + x) + (x > 500 ? 26 : 200) : t * SPIN).toFixed(2)}deg)`; });
  }
}

/* ------------------------------------------------------------ scenes */

function build(sc, i, scenes, data, root, notes, problems) {
  const box = el(root, 'scene'), updates = []; box.id = sc.id;
  const say = (text) => notes.push(`scene "${sc.id}": ${text}`), wrong = (text) => problems.push(`scene "${sc.id}": ${text}`), ui = tools({ data, each: (fn) => updates.push(fn), start: sc.start, end: sc.end, index: i, note: say, wrong });
  const pages = sc.pages.map((p) => ({ ...p, above: compose(p.above), below: compose(p.below) }));
  const tall = (side) => Math.max(0, ...pages.map((p) => p[side].h));
  const kind = KINDS[sc.show?.kind], size = kind ? { ...kind.size(sc.show, data.media, data.objects) } : { w: 0, h: 0 };
  const a = tall('above'), b = tall('below'), badges = sc.show?.badges?.length ?? 0;
  const solid = sc.show?.kind === 'slab', gapA = kind && a ? (solid ? 74 : 52) + (badges ? 80 : 0) : 0, gapB = kind && b ? (solid ? 150 : 92) + (badges > 1 || sc.show?.guest ? 60 : 0) : 0;
  const room = BOTTOM - TOP - a - b - gapA - gapB, k = kind && !size.fixed ? clamp(room / size.h, 0.55, 1) : 1, vh = size.h * k;
  const total = a + gapA + vh + gapB + b;
  let top = kind ? clamp(MIDDLE - total / 2, TOP, Math.max(TOP, BOTTOM - total)) : (MIDDLE + 40) - total / 2;
  if (size.fixed) top = Math.max(TOP, 520 - (a + b) / 2);
  const visualY = size.fixed ?? top + a + gapA, middle = kind ? visualY + vh / 2 : MIDDLE + 40;

  if (sc.grid ?? (i === 0 && sc.show?.kind !== 'pendant')) grid(box, size.fixed ? 760 : middle, ui);
  if (sc.ghost) ghost(box, sc.ghost, middle, ui);
  if (sc.corners) corners(box, sc.corners, ui);
  for (const p of pages) if (p.below.rows.length) setText(box, p.below, size.fixed ? top + a : kind ? visualY + vh + gapB : top + a, p, kind && !size.fixed ? 'below' : size.fixed ? 'below' : 'side', ui);
  for (const p of pages) if (p.above.rows.length) setText(box, p.above, top + (a - p.above.h) / 2, p, kind ? 'above' : 'side', ui);
  if (kind) {
    const g = el(box, 'visual', { left: (W - size.w) / 2, top: visualY, width: size.w, height: size.h });
    DRAW[sc.show.kind](g, sc.show, ui, size);
    ui.each((t) => { g.style.transform = `translateY(${float(t, i, size.fixed ? 0 : 13).toFixed(2)}px) scale(${k.toFixed(4)})`; });
  }
  if (!size.fixed && (total > BOTTOM - TOP + 2 || (kind && room / size.h < 0.55))) say('too much for one screen. Use fewer words, a lower picture (h), or a new page with ---.');
  for (const p of pages) for (const t of [p.above, p.below]) if (t.over) wrong(`"${t.rows.flatMap((r) => r.words).slice(0, 5).map((w) => w.text).join(' ')} ..." stands in ${t.rows.length} lines, ${t.rows.length - t.over} is the most. Break it where the voice breathes, with --- on a line of its own: the text changes, the picture stays.`);
  for (const p of pages) for (const t of [p.above, p.below]) if (t.w > COLUMN + 4) say(`a line is ${Math.round(t.w)} px wide, over the ${COLUMN} px column. Shorten the label or the title.`);
  return { sc, box, updates, say, wrong, next: scenes[i + 1]?.cut, last: i === scenes.length - 1 };
}

/** What nobody may have to look at: a thing or a word that is cut off, text that does not fit its card, a picture over the words. */
function inspect({ sc, box, wrong }, show) {
  const root = document.getElementById('root'), from = sc.start + 0.93, to = sc.end - 0.1, found = new Set(), visible = (d) => { for (let n = d; n && n !== box; n = n.parentElement) if (Number(getComputedStyle(n).opacity) < 0.1) return false; return getComputedStyle(d).visibility === 'visible'; };
  for (const t of from < to ? [from, (from + to) / 2, to] : [(sc.start + sc.end) / 2]) {
    show(t - 1 / FPS); box.style.transform = 'none';
    const before = new Map([...box.querySelectorAll('[data-whole]')].map((d) => { const r = d.getBoundingClientRect(); return [d, [r.left, r.top]]; }));
    show(t); box.style.transform = 'none';                                       // at rest: the cuts move whole scenes off the screen
    const r0 = root.getBoundingClientRect(), k = r0.width / W, rect = (d) => { const r = d.getBoundingClientRect(); return { l: (r.left - r0.left) / k, r: (r.right - r0.left) / k, t: (r.top - r0.top) / k, b: (r.bottom - r0.top) / k }; };
    const outside = (a, b, by) => a.l < b.l - by || a.r > b.r + by || a.t < b.t - by || a.b > b.b + by, page = { l: 0, r: W, t: 0, b: H };
    const things = [...box.querySelectorAll('[data-whole]')].filter(visible), words = [...box.querySelectorAll('.w, .label')].filter(visible);
    for (const d of things) {
      const a = rect(d);
      const now = d.getBoundingClientRect(), [x, y] = before.get(d) ?? [now.left, now.top], flies = Math.hypot(now.left - x, now.top - y) / k > 4;      // on its way in, it comes from outside
      if (!flies && outside(a, page, 3)) found.add(`"${d.dataset.whole}" is cut off by the edge of the screen. Give it more room or show less beside it.`);
      for (let n = d.parentElement; n && n !== box; n = n.parentElement) if (getComputedStyle(n).overflow === 'hidden' && outside(a, rect(n), 3)) found.add(`"${d.dataset.whole}" is cut off by what it lies in.`);
      for (const w of words) { const b = rect(w); if (a.l < b.r - 24 && a.r > b.l + 24 && a.t < b.b - 24 && a.b > b.t + 24) { found.add(`"${d.dataset.whole}" lies over the words "${w.textContent.trim() || 'on the label'}".`); break; } }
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
    for (const d of [...things, ...words]) if (over(d)) found.add(`"${d.dataset.whole ?? d.textContent.trim()}" lies over the name at the bottom. Give the scene less height.`);
    for (const w of words) if (outside(rect(w), page, 30)) found.add(`the word "${w.textContent.trim()}" is cut off by the edge of the screen.`);
    for (const d of box.querySelectorAll('[data-fit]')) if (d.scrollWidth > d.clientWidth + 2 || d.scrollHeight > d.clientHeight + 2) found.add(`"${d.dataset.fit.slice(0, 60)}" does not fit its card. Write less in it.`);
  }
  found.forEach(wrong);
}

/** Whether anything in here can be seen: something with a surface, a line or letters that is not hidden. */
function seen(node, ink = 1) {
  const css = getComputedStyle(node), left = ink * Number(css.opacity), { width, height } = node.getBoundingClientRect();
  if (left < 0.05 || css.display === 'none') return false;
  const paints = /^(canvas|img|video|path|line|circle|ellipse|rect|polygon|polyline|text)$/i.test(node.tagName) || css.backgroundImage !== 'none' || !/^(rgba\(.*, 0\)|transparent)$/.test(css.backgroundColor) || css.boxShadow !== 'none' || parseFloat(css.borderTopWidth) > 0 || [...node.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
  return (paints && css.visibility === 'visible' && width + height > 12) || [...node.children].some((c) => seen(c, left));
}

/** Goes through a scene frame by frame for what a still never shows: something that is there, gone and there again within three
 *  frames, or jumps away and back, and an old text under a new one. show(t) draws the scene; it is looked at without its cut. */
function watch({ sc, box, wrong }, show) {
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

const WAY = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
function frame({ sc, box, updates, next, last }, t) {
  const on = t >= sc.start - 1e-4 && (last || t < sc.end - 1e-4);
  box.style.display = on ? 'block' : 'none';
  if (!on) return 0;
  const after = t - sc.start, before = sc.end - t, share = arriveShare(after), going = last ? 0 : leaveShare(before);
  let x = 0, y = 0, s = 1, dim = 0;
  if (WAY[sc.cut]) { x -= WAY[sc.cut][0] * arrivePx(after); y -= WAY[sc.cut][1] * arrivePx(after); }
  if (WAY[next]) { x += WAY[next][0] * leavePx(before); y += WAY[next][1] * leavePx(before); }
  if (sc.cut === 'open') s *= 1 + 0.12 * share;
  if (sc.cut === 'in') s *= 1 - 0.16 * share;
  if (sc.cut === 'out') s *= 1 + 0.29 * share;
  if (next === 'in') s *= 1 + 0.09 * going;
  if (next === 'out') s *= 1 - 0.08 * going;
  if (sc.cut === 'dim') dim = dimIn(after);
  if (next === 'dim') dim = Math.max(dim, dimOut(before));
  box.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${s.toFixed(5)})`;
  box.style.filter = dim > 0.01 ? `blur(${(15 * dim).toFixed(1)}px)` : 'none';
  for (const fn of updates) fn(t);
  return dim;
}

/** scenes, handle: what scenes.js exports. data: what the build found out (build.mjs). Returns the timeline of the page, ready to be registered. */
export async function start({ scenes, handle }, data) {
  const root = document.getElementById('scenes'), images = [...Object.values(data.marks), ...Object.values(data.media), ...Object.values(data.objects)].flatMap((m) => [m.src, m.cast]).filter(Boolean);
  await Promise.all([
    loadPictures(images), ...['400 100px InterTight', '500 100px InterTight', '700 100px InterTight'].map((f) => document.fonts.load(f, 'Ag')), document.fonts.load('500 40px Menlo'),
  ]);
  const plan = makePlan(scenes, data), notes = [], problems = [];
  const sides = plan.scenes.flatMap((sc) => sc.pages.flatMap((p) => [p.above, p.below]));
  for (const side of sides) for (const b of side) b.medium = b.type === 'bullet' || side.some((x) => x.type === 'title');      // lists and the line over a chapter name
  measure(root, sides.flat());
  const name = handle ?? data.handle;                                             // the creator's name; handle = '' in scenes.js leaves it out
  if (name) { el(document.getElementById('root'), 'handle', {}, name); BOTTOM = 1510; }
  const stage = plan.scenes.map((sc, i) => build(sc, i, plan.scenes, data, root, notes, problems));
  const icons = document.querySelector('canvas[data-kit-icon]') ? await import('./assets/kit/kit.js').then(async ({ mountKit }) => mountKit((await import('./assets/kit/kit-data.js')).KIT, { accent: '#252525', ink: '#252525' })) : null;
  const shade = document.getElementById('dim');
  const at = (t) => { let dim = 0; for (const s of stage) dim = Math.max(dim, frame(s, t)); shade.style.opacity = dim.toFixed(3); icons?.renderAt(t); };
  const clock = { t: 0 }, tl = gsap.timeline({ paused: true });
  tl.to(clock, { t: plan.dur, duration: plan.dur, ease: 'none', onUpdate: () => at(clock.t) }, 0);
  // a picture that only comes late leaves a hole over the words: it is there soon after the cut, and acts or clears up on its word
  if (window.__slabInspect) for (const s of stage) {
    const visual = s.box.querySelector('.visual'), from = s.sc.start, end = Math.min(s.sc.end - 0.1, from + 6); if (!visual) continue;
    let t = from + 0.2; for (; t < end; t += 0.1) { frame(s, t); if (seen(visual)) break; }
    if (t - from > EMPTY) s.wrong(`nothing but text is on the screen for ${(t - from).toFixed(1)} s, the picture comes too late. Give what comes first an earlier word, or none: then it is there from the cut.`);
  }
  if (window.__slabInspect) stage.forEach((s) => { inspect(s, at); watch(s, (t) => frame(s, t)); });                  // only when the build asks: it is not needed to play
  at(0);
  window.__slab = { notes, problems, scenes: plan.scenes.map((sc) => ({ id: sc.id, start: sc.start, end: sc.end, cut: sc.cut })) };
  return { timeline: tl };      // in an object: a GSAP timeline is itself a promise, one that never ends while it is paused
}

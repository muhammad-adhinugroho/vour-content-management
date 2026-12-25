// Sets the text, puts the scenes on screen and moves them. Every frame is a pure function of t; one paused GSAP timeline
// drives it (the HyperFrames contract).
import { FADE, FPS, SPIN, arrivePx, arriveShare, clamp, dimIn, dimOut, float, inkOf, leavePx, leaveShare, pop, settle } from './motion.js';
import { makePlan } from './plan.js';
import { KINDS } from './slab.js';
import { DRAW, cast, el, tools } from './visuals.js';
import { loadPictures } from './assets/tech/pictures.js';

/** The page: the text column, where a scene may start and end, and the middle everything is balanced around. */
const W = 1080, H = 1920, COLUMN = 850, TOP = 130, BOTTOM = 1560, MIDDLE = 880;
/** Words that matter are heavier and a little larger. */
const BOLD = 1.13, SPACE = 0.232;
/** Text sizes, and the most lines each one is used for. */
const SIZES = [[104, 2], [98, 3], [92, 4], [88, 5], [80, 6], [72, 7], [64, 9], [56, 99]];
/** Baseline of a line box that is as high as its font size (Inter Tight). */
const BASE = 0.864;
const FROM_SIDE = 99, FROM_BELOW = 72;
const GLYPHS = {
  '*': '<path d="M50 4C54 36 64 46 96 50C64 54 54 64 50 96C46 64 36 54 4 50C36 46 46 36 50 4Z"/>',
  x: '<circle cx="50" cy="50" r="45"/><path d="M34 34L66 66M66 34L34 66" stroke="#fff" stroke-width="9" stroke-linecap="round"/>',
  v: '<circle cx="50" cy="50" r="45"/><path d="M30 52L45 66L70 36" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  '>': '<path d="M12 50H84M56 20L86 50L56 80" stroke="currentColor" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
};

/* ------------------------------------------------------------ setting text */

const wordsOf = (b) => b.units.flatMap((u) => u.words).filter((w) => !w.hidden && w.text);

/** Width of every word at 1 px font size, measured once in the real font. */
function measure(root, blocks) {
  const line = el(root, 'measure');
  const probes = blocks.flatMap((b) => wordsOf(b).map((w) => ({ w, d: el(line, look(w, b), {}, w.text) })));
  for (const { w, d } of probes) w.wide = (d.getBoundingClientRect().width / 100) * (w.bold ? BOLD : 1);
  line.remove();
}
const look = (w, block) => `w${w.bold ? ' b' : ''}${w.italic ? ' i' : ''}${w.label ? ' on-label' : ''}${block.medium ? ' m' : ''}${block.type === 'title' ? ' title' : ''}`;

/** Words that stay together: a label is one piece (unless it is wider than the column), everything else can break. */
function pieces(words) {
  const out = [];
  for (const w of words) { const last = out.at(-1); if (w.label && last?.[0].label === w.label) last.push(w); else out.push([w]); }
  return out;
}
const pad = 0.3;
const wide = (words, size) => words.reduce((s, w, i) => s + w.wide * size + (i ? SPACE * size : 0) + (w.label && words[i - 1]?.label !== w.label ? pad * size : 0) + (w.label && words[i + 1]?.label !== w.label ? pad * size : 0), 0);

/** Breaks a line of words into as few lines as fit, as even as possible. */
function wrap(words, size, max) {
  const all = pieces(words).flatMap((p) => (wide(p, size) > max ? p.map((w) => [w]) : [p])), n = all.length, best = Array(n + 1).fill(null);
  best[n] = { lines: 0, waste: 0, next: null };
  for (let i = n - 1; i >= 0; i--) for (let j = i + 1; j <= n; j++) {
    const width = wide(all.slice(i, j).flat(), size);
    if (width > max && j > i + 1) break;
    const rest = best[j], lines = rest.lines + 1, waste = rest.waste + (max - width) ** 2;
    if (!best[i] || lines < best[i].lines || (lines === best[i].lines && waste < best[i].waste)) best[i] = { lines, waste, next: j };
  }
  const out = [];
  for (let i = 0; i < n; i = best[i].next) out.push(all.slice(i, best[i].next).flat());
  return out;
}

/** The rows of one block of text at a size: what is on them, how high they are, where they start. */
function rowsOf(blocks, size) {
  const rows = [], bullets = blocks.filter((b) => b.type === 'bullet').length, icon = size * 0.86, indent = icon + size * 0.38;
  const bulletGap = [0, 60, 96, 78, 54, 36][Math.min(5, bullets)];
  blocks.forEach((b, k) => {
    const words = wordsOf(b), before = blocks[k - 1];
    if (!words.length) return;
    let gap = !before ? 0 : before.type === b.type ? (b.type === 'bullet' ? bulletGap : 0) : b.type === 'title' || before.type === 'title' ? 14 : 46;
    if (b.type === 'title') {
      const s = Math.round(clamp(COLUMN / wide(words, 1), 84, 190));
      return void rows.push({ type: 'title', words, size: s, h: s * 1.06, gap });
    }
    for (const line of wrap(words, size, b.type === 'bullet' ? COLUMN - indent : COLUMN)) {
      const label = line.some((w) => w.label), bold = line.some((w) => w.bold);
      rows.push({ type: b.type, words: line, size, indent: b.type === 'bullet' ? indent : 0, icon: b.type === 'bullet' && gap !== null && line[0] === words[0] ? b.icon : null, iconSize: icon, h: size * (label ? 1.42 : bold ? 1.2 : 1.13), gap: (gap ?? 0) + (label && (rows.length || gap) ? size * 0.12 : 0), block: b });
      gap = 0;
    }
  });
  return rows;
}

/** Picks the largest size at which a block of text keeps to its lines, and places every row. */
function compose(blocks) {
  if (!blocks.length) return { rows: [], h: 0, w: 0 };
  const list = blocks.some((b) => b.type === 'bullet');
  let rows, size;
  for (const [s, most] of SIZES) {
    if (list && s > 88) continue;
    size = s; rows = rowsOf(blocks, s);
    const lines = rows.filter((r) => r.type !== 'title').length, fits = rows.every((r) => r.type === 'title' || wide(r.words, r.size) + r.indent <= COLUMN + 1);
    if (fits && lines <= most) break;
  }
  for (const r of rows) r.w = wide(r.words, r.size) + (r.indent ?? 0);
  // bullets share one left edge; three lines round a heavy one step to the right like stairs
  const listX = Math.max(115, (W - Math.max(0, ...rows.filter((r) => r.type === 'bullet').map((r) => r.w))) / 2);
  const heavy = rows.length === 3 && rows.every((r) => r.type === 'text') && rows[1].words.every((w) => w.bold) && rows[1].w > Math.max(rows[0].w, rows[2].w) && !rows.some((r) => r.words.some((w) => w.label));
  let y = 0;
  rows.forEach((r, i) => {
    y += r.gap; r.y = y; y += r.h;
    r.x = r.type === 'bullet' ? listX : heavy && i === 0 ? (W - rows[1].w) / 2 : heavy && i === 2 ? (W + rows[1].w) / 2 - r.w : (W - r.w) / 2;
  });
  return { rows, h: y, w: Math.max(...rows.map((r) => r.w)), size };
}

/** Puts composed text at y. from: 'below' | 'above' | 'side', where its words come from. */
function setText(box, text, y, page, from, ui) {
  const fade = (t) => (page.end === null ? 1 : 1 - clamp((t - (page.end - FADE)) / FADE));
  const show = (d, t, on) => { const f = on ? fade(t) : 0; d.style.visibility = f > 0.001 ? 'inherit' : 'hidden'; return f; };
  for (const r of text.rows) {
    const top = y + r.y, base = top + (r.h - r.size) / 2 + BASE * r.size;
    const side = from === 'side' || r.type === 'bullet';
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
  ui.each((t) => { const left = settle(t - w.t), f = show(d, t, t >= w.t - 1e-4); d.style.opacity = (f * inkOf(left)).toFixed(3); for (const l of letters) l.style.transform = `scale(${(1 - 0.75 * left).toFixed(4)})`; });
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

function build(sc, i, scenes, data, root, notes) {
  const box = el(root, 'scene'), updates = []; box.id = sc.id;
  const say = (text) => notes.push(`scene "${sc.id}": ${text}`), ui = tools({ data, each: (fn) => updates.push(fn), start: sc.start, end: sc.end, index: i, note: say });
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
  for (const p of pages) for (const t of [p.above, p.below]) if (t.w > COLUMN + 4) say(`a line is ${Math.round(t.w)} px wide, over the ${COLUMN} px column. Shorten the label or the title.`);
  return { sc, box, updates, say, next: scenes[i + 1]?.cut, last: i === scenes.length - 1 };
}

/** Whether anything in here can be seen: something with a surface, a line or letters that is not hidden. */
function seen(node, ink = 1) {
  const css = getComputedStyle(node), left = ink * Number(css.opacity), { width, height } = node.getBoundingClientRect();
  if (left < 0.05 || css.display === 'none') return false;
  const paints = /^(canvas|img|video|path|line|circle|ellipse|rect|polygon|polyline|text)$/i.test(node.tagName) || css.backgroundImage !== 'none' || !/^(rgba\(.*, 0\)|transparent)$/.test(css.backgroundColor) || css.boxShadow !== 'none' || parseFloat(css.borderTopWidth) > 0 || [...node.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
  return (paints && css.visibility === 'visible' && width + height > 12) || [...node.children].some((c) => seen(c, left));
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
  const plan = makePlan(scenes, data), notes = [];
  const sides = plan.scenes.flatMap((sc) => sc.pages.flatMap((p) => [p.above, p.below]));
  for (const side of sides) for (const b of side) b.medium = b.type === 'bullet' || side.some((x) => x.type === 'title');      // lists and the line over a chapter name
  measure(root, sides.flat());
  const stage = plan.scenes.map((sc, i) => build(sc, i, plan.scenes, data, root, notes));
  if (handle) el(document.getElementById('root'), 'handle', {}, handle);
  const icons = document.querySelector('canvas[data-kit-icon]') ? await import('./assets/kit/kit.js').then(async ({ mountKit }) => mountKit((await import('./assets/kit/kit-data.js')).KIT, { accent: '#252525', ink: '#252525' })) : null;
  const shade = document.getElementById('dim');
  const at = (t) => { let dim = 0; for (const s of stage) dim = Math.max(dim, frame(s, t)); shade.style.opacity = dim.toFixed(3); icons?.renderAt(t); };
  const clock = { t: 0 }, tl = gsap.timeline({ paused: true });
  tl.to(clock, { t: plan.dur, duration: plan.dur, ease: 'none', onUpdate: () => at(clock.t) }, 0);
  // a picture drawn by hand is the only one that can leave its scene empty
  for (const s of stage) if (s.sc.show?.kind === 'draw') { frame(s, s.sc.start + 0.25); if (!seen(s.box.querySelector('.visual'))) s.say('nothing is drawn yet when the scene starts. Show it from the cut and let it act on its word.'); }
  at(0);
  window.__slab = { notes, scenes: plan.scenes.map((sc) => ({ id: sc.id, start: sc.start, end: sc.end, cut: sc.cut })) };
  return { timeline: tl };      // in an object: a GSAP timeline is itself a promise, one that never ends while it is paused
}

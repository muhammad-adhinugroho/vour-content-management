// Draws the pictures of life.js. Each function gets its box (g), its picture with times (v), the drawing tools (ui) and its size, and
// registers what moves. One light for everything: from the upper left.
import { BOX } from './life.js';
import { fillDays, mark } from './marks.js';
import { FPS, clamp, easeInOut, inkOf, lerp, rise, settle } from './motion.js';

const px = (n) => `${Math.round(n * 100) / 100}px`;
export function el(parent, cls = '', css = {}, text = '') {
  const d = document.createElement('div');
  if (cls) d.className = cls;
  for (const [k, v] of Object.entries(css)) d.style[k] = typeof v === 'number' && !/opacity|zIndex|fontWeight|lineHeight|flex/.test(k) ? px(v) : v;
  if (text) d.textContent = text;
  parent.appendChild(d);
  return d;
}
/** Always the same "random" numbers, so every frame of every render agrees. */
export function random(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** The pointer of the references: dark, with a soft shadow. at(t) says where its tip is, [x, y], or null when it is not there. */
export function cursor(g, each, at, size = 74) {
  const c = el(g, 'cursor', { left: 0, top: 0, width: size, height: size * 1.12 });
  c.innerHTML = '<svg viewBox="0 0 90 100"><path d="M4 2 L84 56 L47 60 L27 95Z" fill="#3a3a3a"/></svg>';
  each((t) => { const p = at(t); c.style.visibility = p ? 'inherit' : 'hidden'; if (p) { c.style.opacity = (p[2] ?? 1).toFixed(3); c.style.transform = `translate(${px(p[0])},${px(p[1])})`; } });
}

/** One dashed box that is pulled open from its upper left corner at t. Returns where its open corner is at a moment. */
export function dashed(g, each, { x, y, w, h, t, cls = 'dash', name }) {
  const d = el(g, cls, { left: x, top: y, width: w, height: h }); if (name) d.dataset.whole = name;
  d.innerHTML = '<svg><rect x="2" y="2" rx="3"/></svg>';
  const r = d.querySelector('rect'), open = (now) => 1 - settle(now - t + 1 / FPS, 13);
  each((now) => { const k = open(now); d.style.visibility = now >= t - 1e-4 ? 'inherit' : 'hidden'; r.setAttribute('width', Math.max(4, w * k - 4).toFixed(1)); r.setAttribute('height', Math.max(4, h * Math.min(1, k * 1.15) - 4).toFixed(1)); });
  return (now) => [x + w * clamp(open(now)), y + h * clamp(open(now) * 1.15)];
}

/* ------------------------------------------------------------ things and people */

/** What happens on the word. k: how far it is, 0 before the word, 1 when it has settled; since: seconds since the word. Returns x, y, turn, size. */
const ACT = {
  nudge: ({ k }) => ({ turn: -2.6 * k, size: 1 + 0.07 * k }),
  drop: ({ since }) => { const f = clamp(since / 0.22), b = since > 0.22 ? Math.abs(Math.sin((since - 0.22) * 15)) * Math.exp(-(since - 0.22) * 8) : 0; return { y: -90 * (1 - f * f) - 26 * b, turn: 3 * (1 - f) }; },
  shake: ({ since }) => ({ turn: since > 0 ? 5 * Math.sin(since * 34) * Math.exp(-since * 4.2) : 0, size: 1 + (since > 0 ? 0.04 * Math.exp(-since * 3) : 0) }),
  lift: ({ k }) => ({ y: -58 * k, turn: 2 * k, size: 1 + 0.04 * k }),
  sink: ({ k }) => ({ y: 64 * k, size: 1 - 0.08 * k, turn: 1.6 * k }),
  shrink: ({ k }) => ({ size: 1 - 0.3 * k }),
  breathe: ({ k }) => ({ size: 1 + 0.035 * k }),
  restless: ({ since }) => ({ turn: since > 0 ? 1.7 * Math.sin(since * 9) * Math.exp(-since * 1.1) : 0, x: since > 0 ? 7 * Math.sin(since * 6.3) * Math.exp(-since * 1.1) : 0, size: 1.02 }),
  climb: ({ k }) => ({ x: 34 * k, y: -52 * k }),
  sway: ({ since }) => ({ turn: since > 0 ? 2.4 * Math.sin(since * 4) * Math.exp(-since * 0.7) : 0 }),
};
/** The hands of a clock run up to the time that is said, the last hours of them on its word. dial: {x, y, r} in pixels of the picture. */
function hands(body, dial, k, v, ui) {
  const r = dial.r * k, d = el(body, 'hands', { left: dial.x * k - r, top: dial.y * k - r, width: 2 * r, height: 2 * r });
  d.innerHTML = '<svg viewBox="-100 -100 200 200"><g class="h"><path d="M-4.2 14L-4.6 -46Q0 -53 4.6 -46L4.2 14Z"/></g><g class="m"><path d="M-3 16L-3.2 -74Q0 -80 3.2 -74L3 16Z"/></g><circle r="8"/><circle r="2.6" fill="#9a9a9a"/></svg>';
  const [h, m] = d.querySelectorAll('g'), from = v.clock - 245;
  ui.each((t) => {
    const now = t < v.act.t - 0.25 ? from + (t - ui.start) * 2 : lerp(from + (v.act.t - 0.25 - ui.start) * 2, v.clock, 1 - settle(t - v.act.t + 0.25, 26));
    h.setAttribute('transform', `rotate(${(now * 0.5).toFixed(2)})`); m.setAttribute('transform', `rotate(${(now * 6).toFixed(2)})`);
  });
}
/** A thing or person, w wide, with its shadow, at (x, y). */
function figure(g, ui, id, x, y, w) {
  const p = ui.data.stock.things[id] ?? ui.data.stock.figures[id]; if (!p) throw new Error(`"${id}" was not staged by the build`);
  const k = w / p.w, h = p.h * k, body = el(g, 'body', { left: x, top: y, width: w, height: h });
  el(body, 'cast', { width: (p.w + p.room) * k, height: (p.h + p.room) * k, backgroundImage: `url(${p.cast})` });
  el(body, 'picture', { width: w, height: h, backgroundImage: `url(${p.src})` }).dataset.whole = id;
  return { body, w, h, k, dial: p.dial, grid: p.grid, src: p.src, still: id in ui.data.stock.things };
}
/** The width at which it fits into w x h. */
const inside = (ui, id, w, h) => { const p = ui.data.stock.things[id] ?? ui.data.stock.figures[id]; return p ? p.w * Math.min(w / p.w, h / p.h) : w; };
const standing = (g, v, ui, size) => {
    const it = figure(g, ui, v.id, 0, 0, size.w), { body, w, h, k, dial, grid } = it;
    if (v.clock !== undefined) hands(body, dial, k, v, ui);
    if (v.days) fillDays(body, grid, k, v.days, ui);
    if (v.mark) mark(body, w, h, v.mark, ui, it);
    ui.each((t) => {
      const since = t - v.act.t, a = { x: 0, y: 0, turn: 0, size: 1, ...ACT[v.act.how]({ since, k: since < 0 ? 0 : 1 - settle(since, 20) }) };
      // it never stands quite still: a slow turn from the cut to the end
      const turn = a.turn + 1.1 * Math.sin((t - ui.start) * 0.9 + ui.seed * 1.7);
      body.style.transform = `translate(${px(a.x)},${px(a.y)}) rotate(${turn.toFixed(3)}deg) scale(${a.size.toFixed(4)})`;
    });
};

/** A picture inside another one: under a number, over boxes. It hits on the word t. */
function under(g, ui, id, f, x, y, t) {
  const { body } = figure(g, ui, id, x, y, f.w);
  ui.each((now) => { const since = now - t; body.style.transform = `rotate(${(1.1 * Math.sin((now - ui.start) * 0.9 + ui.seed * 1.7)).toFixed(3)}deg) scale(${(1 + 0.014 * (now - ui.start) + (since > 0 ? 0.06 * Math.exp(-since * 5) * Math.sin(Math.min(1, since / 0.12) * Math.PI / 2) : 0)).toFixed(4)})`; });
}

/** Several pictures down the page, each from its side on its word, its label beside it. What is still to come waits there as a shadow. */
function chain(g, v, ui, size) {
  const n = v.list.length, row = size.h / n, gap = n > 3 ? 14 : 26;
  v.list.forEach((x, i) => {
    const left = (i + ui.seed) % 2 === 0, wide = n === 2 ? 620 : 540, w = inside(ui, x.id, wide, row - gap), f = figure(g, ui, x.id, 0, 0, w), cx = left ? 66 + Math.max(w, wide * 0.8) / 2 : size.w - 66 - Math.max(w, wide * 0.8) / 2, y = i * row + (row - f.h) / 2;
    Object.assign(f.body.style, { left: px(cx - w / 2), top: px(y) });
    if (x.mark) mark(f.body, f.w, f.h, x.mark, ui, f);
    const edge = left ? cx + w / 2 + 34 : 92, room = left ? size.w - 92 - edge : cx - w / 2 - 34 - edge;      // the camera moves in a little, so the words keep off the edge
    label(g, ui, { x: edge, y: y + f.h / 2, w: room, title: x.label, t: x.t, align: left ? 'left' : 'right', size: n === 2 ? 104 : n === 3 ? 92 : 78, lines: 3 });
    const way = left ? -1 : 1, next = v.list[i + 1]?.t ?? Infinity, far = Math.min(130, (left ? cx - w / 2 : size.w - cx - w / 2) - 22);
    ui.each((t) => {
      const since = t - x.t, k = i === 0 ? 1 : since < 0 ? 0 : 1 - settle(since, 20), hit = since > 0 ? Math.exp(-since * 6) * Math.sin(Math.min(1, since / 0.12) * Math.PI / 2) : 0, past = clamp((t - next) / 0.3);
      f.body.style.opacity = (i === 0 ? 1 : since < 0 ? 0.13 : lerp(0.35, 1, clamp(since / 0.16))).toFixed(3); f.body.style.filter = k < 0.995 ? `blur(${(since < 0 ? 13 : 13 * (1 - clamp(since / 0.2))).toFixed(1)}px)` : 'none';
      f.body.style.transform = `translate(${px(way * (since < 0 ? 0 : far) * (1 - k))},${px(5 * Math.sin((t - ui.start) * 1.1 + i * 2))}) rotate(${(way * (since < 0 ? 0 : 6) * (1 - k) + 1.1 * Math.sin((t - ui.start) * 0.9 + i)).toFixed(2)}deg) scale(${((since < 0 || i === 0 ? 1 : 0.84 + 0.16 * k) + 0.07 * hit - 0.03 * past).toFixed(4)})`;
    });
  });
}

/* ------------------------------------------------------------ one thing from several sides, and what belongs to it */

/** A label that comes on its word: a heavy line and, when there is one, a small one under it. shown(t): 0 to 1, for a label that goes away again. */
function label(g, ui, { x, y, w, title, text, t, align, size = 56, lines = 2, shown = () => 1 }) {
  const d = el(g, 'tie', { left: x, top: y, width: w, textAlign: align }), a = el(d, 'w tie-title', { fontSize: size, width: w }, title), b = text && el(d, 'tie-text', { width: w }, text);
  while (size > 34 && (a.scrollWidth > w + 1 || a.offsetHeight > size * (1.24 * lines + 0.12))) a.style.fontSize = px(size -= 2);
  a.dataset.fit = title; if (b) b.dataset.fit = text;
  d.style.transform = `translateY(${px(-d.offsetHeight / 2)})`;
  ui.each((now) => { const since = now - t, on = since >= -1e-4 ? shown(now) : 0; d.style.visibility = on > 0.01 ? 'inherit' : 'hidden'; a.style.opacity = (on * inkOf(since)).toFixed(3); a.style.transform = `translateY(${px(rise(since))})`; if (b) { b.style.opacity = (on * inkOf(since - 0.12)).toFixed(3); b.style.transform = `translateY(${px(rise(since - 0.12))})`; } });
  return { d, h: d.offsetHeight };
}

function close(g, v, ui, size) {
  const world = el(g, 'world', { width: size.w, height: size.h }), w = inside(ui, v.id, 470, 900), at = { x: (size.w - w) / 2, y: 0 }, f = figure(world, ui, v.id, at.x, 0, w), middle = { x: size.w / 2, y: size.h / 2 };
  at.y = middle.y - f.h / 2; f.body.style.top = px(at.y);
  const NEAR = 1.62, GAP = 30, EDGE = 96, room = { left: at.x - GAP - 62, right: at.x - GAP - 62, top: 560, bottom: 560 }, used = {};
  const stops = v.list.map((x, i) => {
    const k = (used[x.side] = (used[x.side] ?? 0) + 1), side = x.side === 'left' || x.side === 'right', many = v.list.filter((o) => o.side === x.side).length, lw = Math.min(room[x.side], (size.w - 2 * EDGE) / NEAR);
    const y = side ? at.y + f.h * (many === 1 ? [0.34, 0.56, 0.42][i] : 0.2 + (0.6 * (k - 1)) / (many - 1)) : x.side === 'top' ? at.y - 62 : at.y + f.h + 62, lx = x.side === 'left' ? at.x - GAP - lw : x.side === 'right' ? at.x + f.w + GAP : middle.x - lw / 2;
    const next = v.list[i + 1]?.t ?? v.back, shown = (t) => Math.max(1 - clamp((t - next + 0.64) / 0.13), clamp((t - v.back - 0.1) / 0.25));
    label(world, ui, { x: lx, y, w: lw, title: x.label, t: x.t, align: x.side === 'left' ? 'right' : x.side === 'right' ? 'left' : 'center', size: 46, shown });
    // gone before the camera leaves, there when it has arrived: no label is ever cut by the edge of the screen
    // near: the label stands whole at its side of the screen, the thing runs off at the other one
    return { t: x.t, x: x.side === 'left' ? lx + (middle.x - EDGE) / NEAR : x.side === 'right' ? lx + lw - (size.w - EDGE - middle.x) / NEAR : middle.x, y: side ? y : x.side === 'top' ? y + 130 : y - 130, z: NEAR };
  });
  const whole = { ...middle, z: 1 }, way = [...stops, { t: v.back, ...whole }];
  ui.each((t) => {
    const c = way.reduce((a, s) => { const p = easeInOut((t - s.t + 0.5) / 0.58); return { x: lerp(a.x, s.x, p), y: lerp(a.y, s.y, p), z: lerp(a.z, s.z, p) }; }, whole), z = c.z * (1 + 0.004 * (t - ui.start));
    world.style.transform = `translate(${px(middle.x - z * c.x)},${px(middle.y - z * c.y)}) scale(${z.toFixed(5)})`;
    f.body.style.transform = `rotate(${(0.9 * Math.sin((t - ui.start) * 0.8 + ui.seed)).toFixed(3)}deg)`;
  });
}

function map(g, v, ui, size) {
  const n = v.list.length, w = inside(ui, v.id, 820, n > 4 ? 520 : 700), half = (size.w - 2 * 60 - 40) / 2, rows = n > 4 ? 3 : 2;
  // over and under the subject there is room for large words; beside it there is none. The first two stand over it, like the start of a line
  const SPOT = { 2: [[1, 0], [1, 1]], 3: [[0, 0], [2, 0], [1, 1]], 4: [[0, 0], [2, 0], [0, 1], [2, 1]], 5: [[0, 0], [2, 0], [0, 1], [2, 1], [1, 2]] }[n], line = v.list.some((x) => x.text) ? 210 : 140, f = figure(g, ui, v.id, (size.w - w) / 2, 0, w), all = rows * line + f.h + 100, top = (size.h - all) / 2;
  f.body.style.top = px(top + line + 50);
  v.list.forEach((x, i) => {
    if (!Number.isFinite(x.t)) return;
    const [side, row] = SPOT[i], y = row === 0 ? top + line / 2 : top + line + f.h + 100 + line * (row - 0.5), wide = side === 1 ? 900 : half;
    label(g, ui, { x: side === 0 ? 60 : side === 2 ? size.w - 60 - half : (size.w - wide) / 2, y, w: wide, title: x.title, text: x.text, t: x.t, align: 'center', size: 98 });
  });
  const beats = v.list.map((x) => x.t).filter((t) => t >= ui.start && Number.isFinite(t));
  ui.each((t) => { const hit = beats.reduce((s, b) => s + (t > b ? Math.exp(-(t - b) * 5) * Math.sin(Math.min(1, (t - b) / 0.12) * Math.PI * 0.5) : 0), 0); f.body.style.transform = `rotate(${(1.1 * Math.sin((t - ui.start) * 0.9 + ui.seed)).toFixed(3)}deg) scale(${(1 + 0.05 * hit).toFixed(4)})`; });
}

/* ------------------------------------------------------------ numbers */

/** A number on its way: the text of `to` with its number k of the way from the one in `from` (or nothing). It keeps its commas and points.
 *  `from` is read as it is written until then; one with another unit or more decimals does not count up, it gives way: "45 menit" is never "45 jam". */
export function counted(to, from, k) {
  const NUMBER = /\d[\d.,]*\d|\d/, read = (s) => { const m = NUMBER.exec(s)?.[0] ?? '0', grouped = /^\d{1,3}([.,]\d{3})+$/.test(m); return { m, n: Number(grouped ? m.replace(/[.,]/g, '') : m.replace(',', '.')), grouped, sep: grouped ? /[.,]/.exec(m)[0] : null, dec: grouped ? 0 : (m.split(/[.,]/)[1] ?? '').length, point: /,/.test(m) ? ',' : '.' }; };
  const b = read(to), was = from && read(from), a = was ? was.n : 0, n = a + (b.n - a) * k; if (k >= 1) return to;
  if (was && (k <= 0 || was.dec !== b.dec || Boolean(was.sep) !== Boolean(b.sep) || from.replace(NUMBER, '') !== to.replace(NUMBER, ''))) return from;
  let s = n.toFixed(b.dec); if (b.dec) s = s.replace('.', b.point); if (b.sep) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, b.sep);
  return to.replace(NUMBER, s);
}
function amount(g, v, ui, size) {
  const d = el(g, 'amount', { width: size.w }, v.to), s = Math.min(330, Math.min(size.w, 920) / Math.max(ui.width(v.to, 780), v.from ? ui.width(v.from, 780) : 0));
  Object.assign(d.style, { fontSize: px(s), lineHeight: px(330) }); d.dataset.whole = v.to;
  const from = Math.max(ui.start + 0.05, v.t - (v.id ? 0.55 : 1.3));
  ui.each((t) => {
    const k = v.from ? clamp((t - (v.t - 0.75)) / 0.75) : clamp((t - from) / Math.max(0.2, v.t - from)), there = t >= v.t;
    d.style.visibility = v.from || t >= from ? 'inherit' : 'hidden'; d.textContent = counted(v.to, v.from, there ? 1 : 1 - (1 - k) ** 2.2);
    d.style.opacity = (there ? 1 : 0.34 + 0.3 * k).toFixed(3); d.style.transform = `scale(${(there ? 1 + 0.07 * Math.exp(-(t - v.t) * 7) : 0.95).toFixed(4)})`;
  });
  if (v.id) under(g, ui, v.id, size.pic, (size.w - size.pic.w) / 2, 330 + 40, v.t);
}

/** 5729876 as it is read: 5.729.876, or 5,729,876 in English. A year is no such number, and is written as a name. */
export function grouped(n, language) { const [whole, part] = String(n).split('.'), en = language === 'en'; return `${whole.length > 3 ? whole.replace(/\B(?=(\d{3})+$)/g, en ? ',' : '.') : whole}${part ? `${en ? '.' : ','}${part}` : ''}`; }
function ribbon(g, v, ui, size) {
  const n = v.points.length, values = v.points.map((p) => p.value), low = Math.min(...values), high = Math.max(...values), xs = values.map((_, i) => 190 + (i * (size.w - 380)) / (n - 1)), ys = values.map((y) => (high === low ? 480 : 640 - (330 * (y - low)) / (high - low)));
  // a smooth line through all of them, on past both edges
  const at = (x) => { if (x <= xs[0]) return ys[0] + (xs[0] - x) * 0.16; if (x >= xs[n - 1]) return ys[n - 1] - (x - xs[n - 1]) * 0.1 * Math.sign(ys[n - 2] - ys[n - 1] || 1); const i = xs.findLastIndex((p) => p <= x), p = (x - xs[i]) / (xs[i + 1] - xs[i]), s = p * p * (3 - 2 * p); return lerp(ys[i], ys[i + 1], s); };
  const N = 90, pts = Array.from({ length: N + 1 }, (_, i) => { const x = -40 + ((size.w + 80) * i) / N; return [x, at(x), 15 + 17 * (0.5 + 0.5 * Math.sin(i * 0.11 + 0.6))]; }), path = `M${pts.map(([x, y, h]) => `${x.toFixed(1)} ${(y - h).toFixed(1)}`).join('L')}L${pts.slice().reverse().map(([x, y, h]) => `${x.toFixed(1)} ${(y + h).toFixed(1)}`).join('L')}Z`;
  const wrap = el(g, 'ribbon', { width: size.w, height: size.h }); wrap.innerHTML = `<svg viewBox="0 0 ${size.w} ${size.h}"><path d="${path}" fill="#0b0b0b"/></svg>`;
  ui.each((t) => { const done = v.points.findLastIndex((p) => t >= p.t), next = v.points[done + 1], from = done < 0 ? 60 : xs[done], x = next ? lerp(from, xs[done + 1], easeInOut((t - (next.t - 0.5)) / 0.5)) : lerp(from, size.w + 60, easeInOut((t - v.points[done].t - 0.1) / 0.8)); wrap.style.clipPath = `inset(-200px ${px(size.w - x)} -200px -60px)`; });
  v.points.forEach((p, i) => {
    // over the ribbon as far as the text reaches, or its rise would run through the number
    const value = `${v.before ?? ''}${grouped(p.value, ui.data.language)}${v.unit ?? ''}`, most = (size.w - 120) / n, fs = Math.min(n > 3 ? 74 : n > 2 ? 104 : 150, most / ui.width(value, 780)), w = ui.width(value, 780) * fs + 8, left = clamp(xs[i] - w / 2, 56, size.w - 56 - w);
    const under = Array.from({ length: 9 }, (_, k) => at(left + (w * k) / 8)), d = el(g, 'ribbon-value', { left, top: Math.min(...under) - 58 - fs * 1.1, fontSize: fs }, value), nw = ui.width(p.name, 520) * 60, name = el(g, 'ribbon-name', { left: clamp(xs[i] - nw / 2, 56, size.w - 56 - nw), top: Math.max(...under) + 58 }, p.name);
    d.dataset.whole = value;
    ui.each((t) => { const since = t - p.t; for (const [e, wait] of [[d, 0], [name, 0.1]]) { const s = since - wait; e.style.visibility = s >= -1e-4 ? 'inherit' : 'hidden'; e.style.opacity = inkOf(s).toFixed(3); e.style.transform = `translateY(${px(rise(s))})`; } });
  });
}

/* ------------------------------------------------------------ what the user attached */

/** Small dashed boxes under a card, one beside the other: where something is from, and from when. */
function origin(g, ui, texts, y, width, t) {
  const S = 44, sizes = texts.map((x) => ui.width(x, 620) * S + 56), k = Math.min(1, (width - 26 * (texts.length - 1)) / sizes.reduce((a, b) => a + b, 0));
  let x = (width - sizes.reduce((a, b) => a + b * k, 0) - 26 * (texts.length - 1)) / 2;
  texts.forEach((text, i) => {
    const w = sizes[i] * k; dashed(g, ui.each, { x, y, w, h: 88, t: t + i * 0.12, name: text });
    const d = el(g, 'origin', { left: x, top: y, width: w, fontSize: S * k }, text); ui.each((now) => { const s = now - t - i * 0.12 - 0.2; d.style.visibility = s >= 0 ? 'inherit' : 'hidden'; d.style.opacity = clamp(0.2 + s * 3).toFixed(3); });
    x += w + 26;
  });
}
function photo(g, v, ui, size) {
  const { w, h } = size.card, m = ui.data.media[v.file], card = el(g, 'card', { left: (size.w - w) / 2, top: 0, width: w, height: h }), rec = m.video && document.getElementById(`rec-${ui.seed}`), view = rec ? (card.appendChild(rec), rec) : el(card, 'shot', { backgroundImage: `url(${m.src})` });
  card.dataset.whole = v.file; Object.assign(view.style, { width: px(w), height: px(h) });
  ui.each((t) => { view.style.transform = `scale(${(1.03 + 0.02 * (t - ui.start)).toFixed(5)})`; });
  const known = [v.source, v.date].filter(Boolean); if (known.length) origin(g, ui, known, h + 62, size.w, ui.start + 0.5);
}

/* ------------------------------------------------------------ boxes */

/** The smallest text in a box that can be read on a phone, in px. */
const SMALLEST = 46;
function boxes(g, v, ui, size) {
  const h = BOX, gap = 58, spots = [], widths = v.list.map((x) => ui.width(x.text, 720)), room = 100, from = v.id ? size.pic.h + 80 : 0;
  if (v.id) under(g, ui, v.id, size.pic, (size.w - size.pic.w) / 2, 0, v.list[0].t);
  v.list.forEach((x, i) => {
    const s = Math.min(104, (size.w - room) / widths[i]); if (s < SMALLEST) ui.wrong(`"${x.text}" is too long to be read in a box. Take the words that matter, ${Math.floor((x.text.length * s) / SMALLEST)} letters at the most, and let the others stand in the text over it.`);
    const w = Math.min(size.w, widths[i] * s + room), left = (size.w - w) / 2, top = from + i * (h + gap);
    const corner = dashed(g, ui.each, { x: left, y: top, w, h, t: x.t, name: x.text });
    const d = el(g, 'boxed-text', { left, top: top + (h - s) / 2, width: w, fontSize: s }, x.text);
    ui.each((t) => { const since = t - x.t - 0.27; d.style.visibility = since >= 0 ? 'inherit' : 'hidden'; d.style.opacity = (0.18 + 0.82 * clamp(since / 0.4)).toFixed(3); d.style.transform = `translateY(${px(26 * settle(since, 18))})`; });
    spots.push({ t: x.t, from: [left, top], corner });
  });
  // the pointer goes from box to box and pulls each one open; after the last it leaves
  const first = spots[0], last = spots.at(-1), away = last.t + 1.1;
  cursor(g, ui.each, (t) => {
    if (t < first.t - 0.4 || t > away + 0.4) return null;
    const i = spots.findLastIndex((s) => t >= s.t), here = i < 0 ? [Math.max(first.from[0] - 120, -60), first.from[1] + 260] : spots[i].corner(t), next = spots[i + 1];
    if (t > away) return [here[0] + 90 * easeInOut((t - away) / 0.4), here[1] + 120 * easeInOut((t - away) / 0.4), 1 - clamp((t - away) / 0.3)];
    const p = next ? easeInOut((t - (next.t - 0.36)) / 0.34) : 0;
    return [lerp(here[0], next?.from[0] ?? here[0], p), lerp(here[1], next?.from[1] ?? here[1], p), clamp((t - (first.t - 0.4)) / 0.15)];
  });
}

/** The clipping: whole and a little askew, then near the words that prove it: they stay dark, a dashed box is drawn round them, the rest fades. */
function clip(g, v, ui, size) {
  const { w, h } = size.card, T = 140, H = size.room + 2 * T, pane = el(g, 'pane', { left: 0, top: -T, width: size.w, height: H }), world = el(pane, 'world', { width: size.w, height: H }), x = (size.w - w) / 2, y = T + (size.room - h) / 2, middle = { x: size.w / 2, y: H / 2 };
  const card = el(world, 'cutting', { left: x, top: y, width: w, height: h }), shot = { backgroundImage: `url(${v.cut.src})`, backgroundSize: `${px(w)} ${px(h)}` };
  card.dataset.whole = 'the clipping'; card.dataset.masked = '';
  // the paper clips what is printed on it; the dashed boxes and the pointer are drawn over it and may reach past its edge
  const paper = el(card, 'paper', { width: w, height: h }); el(paper, 'print', { width: w, height: h, ...shot });
  origin(g, ui, [v.cut.source, v.cut.date].filter(Boolean), size.room + 58, size.w, ui.start + 0.45);
  const veil = el(paper, 'veil', { width: w, height: h }), spots = v.cut.proof ?? [];
  const boxes = spots.map((b) => ({ x: b.x * w - 3, y: b.y * h - 5, w: b.w * w + 6, h: b.h * h + 10 }));
  for (const b of boxes) el(paper, 'print', { left: b.x, top: b.y, width: b.w, height: b.h, ...shot, backgroundPosition: `${px(-b.x)} ${px(-b.y)}` });
  const l = Math.min(...boxes.map((b) => b.x)), r = Math.max(...boxes.map((b) => b.x + b.w)), a = Math.min(...boxes.map((b) => b.y)), z = v.near === undefined ? 1 : clamp(Math.min(820 / (r - l), (size.room * 0.8) / (Math.max(...boxes.map((b) => b.y + b.h)) - a)), Math.min(1.15, 990 / (r - l)), 2.2), to = v.near === undefined ? middle : { x: x + (l + r) / 2, y: y + (a + Math.max(...boxes.map((b) => b.y + b.h))) / 2 };
  boxes.forEach((b, i) => { const t = v.near + 0.35 + i * 0.22, corner = dashed(card, ui.each, { x: b.x - 9, y: b.y - 6, w: b.w + 18, h: b.h + 12, t, cls: 'dash thin' }); cursor(card, ui.each, (now) => (now < t - 0.05 || now > t + (i === boxes.length - 1 ? 1.1 : 0.22) ? null : [...corner(now), 1 - clamp((now - t - 0.8) / 0.25)]), 74 / z); });
  ui.each((t) => {
    const p = v.near === undefined ? 0 : easeInOut((t - v.near + 0.45) / 0.75), s = lerp(1, z, p) * (1 + 0.006 * (t - ui.start)), at = lerp(-70, T - 14, p);
    world.style.transform = `translate(${px(middle.x - s * lerp(middle.x, to.x, p))},${px(middle.y - s * lerp(middle.y, to.y, p))}) scale(${s.toFixed(5)})`;
    card.style.transform = `rotate(${(-2 * (1 - p)).toFixed(3)}deg)`; veil.style.opacity = (0.8 * p).toFixed(3); card.style.boxShadow = `0 0 0 rgba(0,0,0,0), ${px(8)} ${px(12)} ${px(20)} rgba(0,0,0,${(0.16 * (1 - 0.7 * p)).toFixed(3)}), ${px(30)} ${px(46)} ${px(72)} rgba(0,0,0,${(0.34 * (1 - 0.7 * p)).toFixed(3)})`;
    pane.style.webkitMaskImage = pane.style.maskImage = p > 0.001 ? `linear-gradient(transparent ${px(at)}, #000 ${px(at + 64)}, #000 ${px(H - at - 64)}, transparent ${px(H - at)})` : 'none';
  });
}

export const DRAW = { clip, thing: standing, person: standing, points: standing, chain, boxes, close, map, amount, ribbon, photo };

/* ------------------------------------------------------------ round a scene */

/** Light that falls through a window: two soft slanting bands that wander over the page. */
export function light(box, each, seed) {
  const d = el(box, 'light'), way = seed % 2 ? 1 : -1; d.style.setProperty('--slant', `${way * 58}deg`);
  each((t) => { d.style.transform = `translate(${px(way * (26 * Math.sin(t * 0.33 + seed) + 10))},${px(14 * Math.cos(t * 0.27 + seed))})`; });
}
const CORNERS = [[[0, 0], [1, 1]], [[1, 0], [0, 1]]];
/** Two things of the topic close to the eye, out of focus, in opposite corners: they fill the page and give it depth. taken: what must stay
 *  free, as [x, y, w, h]; a corner without room stays empty. Returns how many there are. */
export function around(box, ids, each, seed, ui, taken) {
  const W = 1080, H = 1920, over = (r) => taken.reduce((s, q) => s + Math.max(0, Math.min(r[0] + r[2], q[0] + q[2]) - Math.max(r[0], q[0])) * Math.max(0, Math.min(r[1] + r[3], q[1] + q[3]) - Math.max(r[1], q[1])), 0);
  const place = ([right, low], id) => {
    for (const long of [680, 600, 520, 440, 370, 310]) for (const out of [0.2, 0.3, 0.4, 0.48]) {
      const p = ui.data.stock.things[id] ?? ui.data.stock.figures[id], w = inside(ui, id, long, long), h = (p.h * w) / p.w, x = right ? W - w * (1 - out) : -w * out, y = low ? H - h * (1 - out * 0.7) - 20 : -h * out * 0.7 + 20;
      // it turns and drifts inward until the cut: the room it takes is counted where it ends, so it never comes to lie at a word
      const s = ui.end - ui.start, a = ((10 + 2.6 * s) * Math.PI) / 180, tw = w * Math.cos(a) + h * Math.sin(a), th = h * Math.cos(a) + w * Math.sin(a), far = 9 * s + 22;
      if (over([x + w / 2 - tw / 2 - (right ? far : 0), y + h / 2 - th / 2 - (low ? far * 0.7 : 0), tw + far, th + far * 0.7]) < 1) return { x, y, w, h };
    }
    return null;
  };
  const tries = CORNERS.map((pair) => pair.map((c, i) => ({ c, id: ids[i % ids.length], at: place(c, ids[i % ids.length]) }))), size = (all) => all.reduce((s, q) => s + (q.at ? q.at.w * q.at.h : 0), 0), best = size(tries[seed % 2]) >= size(tries[1 - (seed % 2)]) * 0.8 ? tries[seed % 2] : tries[1 - (seed % 2)];
  let n = 0;
  for (const { c, id, at } of best) if (at) {
    const hold = el(box, 'around', { left: at.x, top: at.y, width: at.w, height: at.h }), { body } = figure(hold, ui, id, 0, 0, at.w), i = n++, way = c[0] ? 1 : -1; delete body.querySelector('.picture').dataset.whole;
    each((t) => { const s = t - ui.start; body.style.transform = `translate(${px(-way * 9 * s + 8 * Math.sin(s * 0.9 + i))},${px((c[1] ? -1 : 1) * 6 * s)}) rotate(${(way * (10 + 2.6 * s) * (i ? -1 : 1)).toFixed(2)}deg)`; });
  }
  return n;
}
/** A round field of fine lines and dots that fades out to its edge. */
export function dots(box, x, y, each, d = 780) {
  const n = 7, step = d / 7, s = el(box, 'dots', { left: x - d / 2, top: y - d / 2, width: d, height: d }), at = Array.from({ length: n }, (_, i) => (i + 0.5) * step);
  s.innerHTML = `<svg viewBox="0 0 ${d} ${d}">${at.map((v) => `<path d="M${v} 0V${d}M0 ${v}H${d}" stroke="#d6d6d6" stroke-width="2.4"/>`).join('')}${at.flatMap((a) => at.map((b) => `<circle cx="${a}" cy="${b}" r="6" fill="#9d9d9d"/>`)).join('')}</svg>`;
  each((t) => { s.style.transform = `scale(${(1 + 0.012 * Math.sin(t * 0.8)).toFixed(4)})`; });
}

/** A star of thin arms that taper to a round tip, with soft valleys between them. */
const arm = (n, reach, core) => {
  const at = (a, r) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`, step = (Math.PI * 2) / n;
  return `M${at(-step / 2, core)}${Array.from({ length: n }, (_, i) => { const a = i * step, tip = 0.018, foot = 0.2; return `Q${at(a - foot, core * 1.75)} ${at(a - tip, reach)}Q${at(a, reach * 1.035)} ${at(a + tip, reach)}Q${at(a + foot, core * 1.75)} ${at(a + step / 2, core)}`; }).join('')}Z`;
};
const blot = (n, reach, core) => { let d = ''; const p = Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? core : reach; return [Math.cos(a) * r, Math.sin(a) * r]; }); p.forEach((q, i) => { const m = p[(i + 1) % p.length], mid = [(q[0] + m[0]) / 2, (q[1] + m[1]) / 2]; d += i ? `Q${q[0]} ${q[1]} ${mid[0]} ${mid[1]}` : `M${mid[0]} ${mid[1]}`; }); const a = p[0], b = p[1]; return `${d}Q${a[0]} ${a[1]} ${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}Z`; };
/** The black shapes in two opposite corners: one kind in a whole video. They only frame, so they may run off the page. */
export const ORNAMENTS = { spikes: arm(5, 372, 56), blots: blot(5, 430, 95), ribbon: null };
export function ornament(box, kind, each, seed) {
  const flip = seed % 2;
  if (kind === 'ribbon') {
    for (const [y, turn, k] of flip ? [[190, 14, 1], [1690, -9, -1]] : [[230, -12, 1], [1650, 10, -1]]) {
      const d = el(box, 'ornament', { left: 540, top: y });
      d.innerHTML = '<svg style="left:-760px;top:-120px" width="1520" height="240" viewBox="0 0 1520 240"><path d="M0 170C330 20 620 40 860 120S1300 210 1520 60L1520 96C1290 262 1090 226 850 160S340 74 0 206Z" fill="#0b0b0b"/></svg>';
      each((t) => { d.firstChild.style.transform = `translateX(${px(26 * Math.sin(t * 0.7 + y))}) rotate(${turn}deg) scaleY(${k})`; });
    }
    return;
  }
  for (const [i, [x, y]] of (flip ? [[1046, 34], [18, 1868]] : [[30, 50], [1066, 1862]]).entries()) {
    const d = el(box, 'ornament', { left: x, top: y });
    d.innerHTML = `<svg width="2" height="2" viewBox="0 0 2 2"><path d="${ORNAMENTS[kind]}" fill="#0b0b0b"/></svg>`;
    each((t) => { d.firstChild.style.transform = `rotate(${((i ? -1 : 1) * 24 * t + seed * 40 + i * 70).toFixed(2)}deg)`; });
  }
}

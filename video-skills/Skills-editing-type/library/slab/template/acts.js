// Draws the pictures in which something happens: things that work, travel, search, pile up, guard, race and turn into each other. A plate with words on it only
// repeats the sentence; here the sentence is played. Each function gets its box (g), its picture with times (v) and the drawing tools (ui), like those of visuals.js.
import { clamp, easeInOut, float, lerp, pop, settle } from './motion.js';
import { TONE, TONES } from './colours.js';
import { cast, el, figure, random, solidThing } from './visuals.js';
import { triesOf } from './slab.js';

const px = (n) => `${Math.round(n * 100) / 100}px`, TURN = Math.PI * 2;
/** Gone after a hit: 1 at first, swinging out. */
const swing = (a, stiff = 7.5, loose = 3.2) => (a < 0 ? 0 : 1 - Math.exp(-loose * a) * Math.cos(stiff * a));

/* ------------------------------------------------------------ what every act is made of */

/** What a scene names, as a thing of its own: an object or mascot as it is, a logo on its tile, words on a coloured label. (x, y) is its middle. It is moved with
 *  put(now, {dx, dy, s, sx, turn, ink}). loose: it may leave what it lies in. act: when a 3D model plays its part, when it is not its own word; state: what it is told. */
function thing(g, item, { x, y, size, tone = 0, loose = false, act, state }, ui) {
  const { mark, t = ui.start - 1, reveal, label } = item, m = ui.data.marks[mark], box = el(g, 'act', { left: x, top: y });
  if (!m) throw new Error(`"${mark}" was not staged by the build`);
  let w, h, face, model;
  if (m.type === 'object') {
    const k = size / Math.max(m.w, m.h); w = m.w * k; h = m.h * k;
    const f = figure(box, m, -w / 2, -h / 2, w, h, ui, { t, act: act ?? reveal ?? Math.max(t, ui.start) + 0.35, state, auto: false }); face = f.box; model = f.model;
  } else if (m.type === 'text') {
    const words = el(box, 'act-word', { fontSize: Math.min(size * 0.3, (size * 1.75) / Math.max(3, m.text.length * 0.54)) }, m.text);
    w = words.offsetWidth + size * 0.34; h = size * 0.5;
    const body = ui.solid(box, { x: -w / 2, y: -h / 2, w, h, r: h * 0.34, tone: TONES[tone % 6], shadow: h * 0.7, name: m.text });
    Object.assign(words.style, { left: 0, top: 0, width: px(w), lineHeight: px(h) }); body.appendChild(words); face = words;
  } else {
    w = h = size * 0.86;
    face = ui.solid(box, { x: -w / 2, y: -h / 2, w, h, r: w * 0.24, shadow: w * 0.42, name: mark }); ui.mark(face, mark, w * 0.66, { at: t });
  }
  if (loose) for (const d of [box, ...box.querySelectorAll('[data-whole]')]) delete d.dataset.whole;
  box.dataset.layoutAllowOverlap = box.dataset.layoutAllowOcclusion = '';
  const jump = ui.reveal(face, reveal, size * 0.055), under = label ? el(box, 'act-label', { top: h / 2 + 16 }, label) : null, from = reveal ?? t;
  if (under) under.dataset.whole = label;
  return { box, w, h, model, put(now, { dx = 0, dy = 0, s = 1, sx = 1, turn = 0, ink = 1 } = {}) {
    const on = now >= t - 1e-6 && ink > 0.01;
    box.style.visibility = on ? 'inherit' : 'hidden'; if (!on) return; model?.draw(now);
    const k = s * jump(now);
    box.style.opacity = ink < 0.995 ? ink.toFixed(3) : 1; box.style.transform = `translate(${px(dx)},${px(dy)}) rotate(${turn.toFixed(2)}deg) scale(${(k * sx).toFixed(4)},${k.toFixed(4)})`;
    if (under) under.style.opacity = (now < from ? 0 : 1 - settle(now - from, 12)).toFixed(3);
  } };
}

/** A green tick or a red cross on a round plate, landing at t. */
function sign(g, kind, x, y, d, t, ui) {
  const box = el(g, 'act-sign', { left: x - d / 2, top: y - d / 2, width: d, height: d, background: kind === 'v' ? TONE.emerald : TONE.coral, boxShadow: `inset 3px 3px 3px rgba(255,255,255,.4), ${cast(d * 0.4)}` });
  box.innerHTML = `<svg viewBox="0 0 100 100" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"><path d="${kind === 'v' ? 'M29 52L44 67L72 35' : 'M35 35L65 65M65 35L35 65'}"/></svg>`;
  ui.each((now) => { box.style.visibility = now >= t ? 'inherit' : 'hidden'; box.style.transform = `scale(${pop(now - t).toFixed(4)})`; });
  return box;
}

/** Bits of colour flying off a point at t, upwards more than down: the words stand below. */
function burst(g, x, y, t, ui, { n = 20, far = 260, seed = 1 } = {}) {
  const R = random(seed * 31 + ui.seed * 7 + 3), long = 0.95;
  const bits = Array.from({ length: n }, (_, i) => {
    const d = 14 + 18 * R(), a = ((i + 0.7 * R()) / n) * TURN, box = el(g, 'act-bit', { left: x - d / 2, top: y - d / 2, width: d, height: d * (i % 3 ? 1 : 0.5), background: TONES[i % 6], borderRadius: i % 2 ? '50%' : 5 });
    return { box, ax: Math.cos(a) * far * (0.55 + 0.6 * R()), ay: (Math.sin(a) > 0 ? 0.42 : 1) * Math.sin(a) * far * (0.55 + 0.6 * R()), spin: 500 * (R() - 0.5) };
  });
  ui.each((now) => { const a = (now - t) / long, on = a >= 0 && a < 1, p = 1 - (1 - a) ** 3; for (const b of bits) { b.box.style.visibility = on ? 'inherit' : 'hidden'; if (on) b.box.style.transform = `translate(${px(b.ax * p)},${px(b.ay * p + 60 * a * a)}) rotate(${(b.spin * a).toFixed(1)}deg) scale(${(1 - a * a).toFixed(3)})`; } });
}

/** A ring running out from a point: something has been hit, or has arrived. */
function wave(g, x, y, d, t, ui, { colour = TONE.azure, grow = 0.6, long = 0.6 } = {}) {
  const box = el(g, 'act-wave', { left: x - d / 2, top: y - d / 2, width: d, height: d, borderColor: colour });
  ui.each((now) => { const a = (now - t) / long, on = a >= 0 && a < 1; box.style.visibility = on ? 'inherit' : 'hidden'; if (on) { box.style.transform = `scale(${(1 + grow * (1 - (1 - a) ** 2)).toFixed(3)})`; box.style.opacity = ((1 - a) * 0.9).toFixed(3); } });
}

/** A soft wheel of light turning behind what has just come. */
function rays(g, x, y, d, t, ui, colour = TONE.yellow) {
  const box = el(g, 'act-rays', { left: x - d / 2, top: y - d / 2, width: d, height: d, background: `repeating-conic-gradient(${colour} 0 15deg, transparent 15deg 30deg)` });
  ui.each((now) => { const p = now < t ? 0 : 1 - settle(now - t, 18); box.style.visibility = p > 0.01 ? 'inherit' : 'hidden'; box.style.opacity = (0.34 * p).toFixed(3); box.style.transform = `rotate(${((now - ui.start) * 24).toFixed(1)}deg) scale(${(0.6 + 0.4 * p).toFixed(3)})`; });
}

/** A dashed way from one point to another, bending once each way. at(u): a point of it. grow(now, p): the part of it that is there, its dashes running on. */
function way(svg, [x0, y0], [x1, y1], { colour = '#5b647c', width = 5, bend = 0.55, sideways = false } = {}) {
  const c0 = sideways ? [lerp(x0, x1, bend), y0] : [x0, lerp(y0, y1, bend)], c1 = sideways ? [lerp(x1, x0, bend), y1] : [x1, lerp(y1, y0, bend)];
  const at = (u) => { const a = (1 - u) ** 3, b = 3 * u * (1 - u) ** 2, c = 3 * u * u * (1 - u), d = u ** 3; return [a * x0 + b * c0[0] + c * c1[0] + d * x1, a * y0 + b * c0[1] + c * c1[1] + d * y1]; };
  const line = document.createElementNS(svg.namespaceURI, 'path');
  for (const [k, v] of Object.entries({ fill: 'none', stroke: colour, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-dasharray': '2 15' })) line.setAttribute(k, v);
  svg.appendChild(line);
  return { at, grow(now, p) {
    line.style.visibility = p > 0.01 ? 'inherit' : 'hidden'; if (p <= 0.01) return;
    line.setAttribute('d', Array.from({ length: 25 }, (_, i) => { const [x, y] = at((p * i) / 24); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join(' ')); line.setAttribute('stroke-dashoffset', (-now * 60).toFixed(1));
  } };
}

/** What stands on a screen, as lines of colour: 'code', 'text' or 'table'. write(n): n of its lines are there, the last one half written; it scrolls along. */
function written(view, what, W, H, seed) {
  const R = random(seed + 5), page = el(view, 'act-page'), pitch = what === 'table' ? 72 : 50, fits = Math.floor((H - 30) / pitch), rows = [];
  view.style.backgroundColor = what === 'code' ? '#1d2233' : '#fff';
  const bar = (row, x, w, h, colour, r = h / 2) => row.push(el(page, 'act-bar', { left: x, top: 26 + rows.length * pitch + (24 - h) / 2, width: w, height: h, background: colour, borderRadius: r }));
  for (let i = 0; i < 46; i++) {
    const row = [];
    if (what === 'code') {
      let x = 34 + [0, 1, 1, 2, 2, 1, 2, 1, 0][i % 9] * 44; const colours = [TONE.emerald, TONE.azure, TONE.yellow, '#8d97b5', '#a08bff', TONE.coral];
      for (let k = 0, n = 1 + Math.floor(R() * 3); k < n && x < W - 120; k++) { const w = Math.min(70 + 170 * R(), W - 40 - x); bar(row, x, w, 20, colours[Math.floor(R() * 6)]); x += w + 18; }
    } else if (what === 'text') {
      if (i % 6 === 0) bar(row, 34, W * (0.36 + 0.2 * R()), 30, TONES[(i / 6) % 6]); else bar(row, 34, (W - 68) * (i % 6 === 5 ? 0.45 : 0.86 + 0.14 * R()), 18, '#cfd6e4');
    } else {
      const cw = (W - 40) / 4;
      if (!i) bar(row, 20, W - 40, 54, TONE.emerald, 12);
      for (let c = 0; c < 4; c++) bar(row, 40 + c * cw, cw * (0.35 + 0.35 * R()), 18, i ? (c === 3 ? [TONE.emerald, TONE.orange, TONE.azure][Math.floor(R() * 3)] : '#cfd6e4') : 'rgba(255,255,255,.85)');
    }
    rows.push(row);
  }
  return (n) => { rows.forEach((row, i) => { const p = clamp(n - i) * row.length; row.forEach((d, k) => { d.style.transform = `scaleX(${clamp(p - k).toFixed(3)})`; }); }); page.style.transform = `translateY(${px(-Math.max(0, n - fits) * pitch)})`; };
}
/** The three buttons of a window. */
const buttons = (parent, x, y) => [TONE.coral, TONE.yellow, TONE.emerald].forEach((c, i) => el(parent, 'act-dot', { left: x + i * 34, top: y, background: c }));

/* ------------------------------------------------------------ the acts */

export const ACTS = {
  work(g, v, ui, { w, h, keys }) {
    const W = 760, H = 430, x = (w - W) / 2, code = v.makes === 'code', screen = ui.solid(g, { x, y: 0, w: W, h: H, r: 34, tone: code ? '#2a3047' : '#eef1f7', shadow: 122, name: 'the screen' });
    buttons(screen, 30, 24);
    const write = written(el(screen, 'view', { left: 10, top: 66, width: W - 20, height: H - 76, borderRadius: 22 }), v.makes, W - 20, H - 76, ui.seed), stop = v.done ?? Infinity;
    // bits of work go up from the hands into the screen
    const bits = Array.from({ length: 5 }, (_, i) => el(g, 'act-bit', { left: w / 2 - 34, top: H + 60, width: 68, height: 20, borderRadius: 10, background: TONES[i] }));
    const typing = (t) => ({ typing: clamp((stop - t) * 6) }), who = thing(g, v.who, { x: w / 2, y: H + 50 + 192, size: 396, act: v.done === undefined ? Infinity : v.done, state: typing }, ui);
    ui.each((t) => {
      const on = t - ui.start, busy = clamp((stop - t) * 4), beat = Math.abs(Math.sin(on * Math.PI * 2.7)) * busy;
      write(3.4 + Math.min(on, stop - ui.start) * (code ? 3 : 3.4));
      who.put(t, { dy: 9 * beat - (t > stop ? 46 * Math.abs(Math.sin((t - stop) * 7)) * Math.exp(-(t - stop) * 2.6) : 0), turn: 1.8 * Math.sin(on * 5.4) * busy });
      bits.forEach((b, i) => { const p = ((on * 1.15 + i / 5) % 1), side = (i % 2 ? 1 : -1) * (150 + 26 * i); b.style.opacity = (Math.sin(Math.PI * p) * busy).toFixed(3); b.style.transform = `translate(${px(side * (1 - 0.4 * p))},${px(70 - 190 * p)}) scale(${(1 - 0.35 * p).toFixed(3)})`; });
    });
    if (keys) {
      const m = ui.data.marks[v.who.mark]?.model ? 640 : 600; const at = el(g, 'thing', { left: w / 2 - m / 2, top: h - 176, width: m, height: m * 0.262 }); at.dataset.whole = 'the keyboard'; solidThing(at, 'keyboard', m, m * 0.262, ui, { state: typing });
    }
    if (v.done !== undefined) { burst(g, x + W - 30, 30, v.done + 0.1, ui, { far: 210 }); sign(g, 'v', x + W - 30, 30, 132, v.done, ui); }
  },

  scan(g, v, ui, { w }) {
    const W = 840, H = 540, x0 = (w - W) / 2, D = 330, Z = 1.75, file = ui.data.media[v.what], panel = ui.solid(g, { x: x0, y: 0, w: W, h: H, r: 34, tone: v.what === 'code' ? '#2a3047' : '#eef1f7', shadow: 122, name: 'what is searched' });
    const spot = [W * 0.44, H * 0.6], layer = (parent) => {
      if (file) { parent.style.backgroundImage = `url(${file.src})`; parent.style.backgroundSize = 'cover'; parent.style.backgroundPosition = 'top'; return () => {}; }
      const write = written(parent, v.what, W - 20, H - 20, ui.seed); return (t) => write(9 + (t - ui.start) * 0.5);
    };
    const base = layer(el(panel, 'view', { left: 10, top: 10, width: W - 20, height: H - 20, borderRadius: 24 })), found = [], red = (parent) => found.push(el(parent, 'act-spot', { left: spot[0] - 180, top: spot[1] - 34, width: 360, height: 68 }));
    red(panel.firstChild);
    // the lens shows the same page once more, larger, and only the part under it
    const lens = el(g, 'act-lens', { left: -D / 2, top: -D / 2, width: D, height: D }), glass = el(lens, 'act-glass'), inside = el(glass, '', { position: 'absolute', left: 0, top: 0, width: W - 20, height: H - 20, transformOrigin: '0 0', overflow: 'hidden' }), near = layer(inside);
    red(inside); el(glass, 'act-shine'); const S = D * 1.6, tool = el(lens, 'thing', { left: 0, top: 0, width: S, height: S }); tool.dataset.whole = 'the magnifying glass'; const rim = solidThing(tool, 'loupe', S, S, ui); { rim.pose(0, 0, 0); const [mx, my] = rim.spot([0, 0, 0]), [ex] = rim.spot([1, 0, 0]), k = D / 2 / (ex - mx); Object.assign(tool.style, { transformOrigin: '0 0', transform: `translate(${px(D / 2 - mx * k)},${px(D / 2 - my * k)}) scale(${k.toFixed(4)})` }); }
    const hit = v.finds ? thing(glass, { ...v.finds, reveal: undefined, t: v.t }, { x: D / 2 - 18, y: D / 2 - 18, size: D * 0.62, loose: true }, ui) : null;
    ui.each((t) => {
      const a = t - ui.start, p = easeInOut((t - v.t + 0.5) / 0.5), x = lerp(W * 0.42 + W * 0.26 * Math.sin(a * 2.3 - 1.2), spot[0], p), y = lerp(H * 0.47 + H * 0.27 * Math.sin(a * 3.7 + 0.4), spot[1], p), s = 1 + 0.12 * Math.sin(Math.PI * clamp((t - v.t) / 0.34));
      base(t); near(t);
      lens.style.transform = `translate(${px(x0 + 10 + x)},${px(10 + y)}) scale(${s.toFixed(4)}) rotate(${(3 * Math.sin(a * 2.1) * (1 - p)).toFixed(2)}deg)`;
      inside.style.transform = `translate(${px(D / 2 - 18 - x * Z)},${px(D / 2 - 18 - y * Z)}) scale(${Z})`; inside.style.opacity = hit ? (1 - 0.72 * clamp((t - v.t) / 0.2)).toFixed(3) : 1;
      for (const f of found) f.style.opacity = t < v.t ? 0 : (0.45 + 0.25 * Math.cos((t - v.t) * 7)).toFixed(3);
      hit?.put(t, { s: pop(t - v.t), turn: 7 * Math.sin((t - v.t) * 9) * Math.exp(-(t - v.t) * 1.6) });
    });
    wave(g, x0 + 10 + spot[0], 10 + spot[1], D, v.t, ui, { colour: TONE.coral });
  },

  collect(g, v, ui, { w, h, size }) {
    const cx = w / 2, cy = h - 236, into = thing(g, v.into, { x: cx, y: cy, size: 490, act: Math.min(...v.fly) + 0.1 }, ui);
    // set in rows by how wide each one is: words of different lengths never lie over each other
    const things = v.items.map((item, i) => thing(g, item, { x: 0, y: 0, size, tone: i }, ui)), rows = [];
    things.forEach((d, i) => { const row = rows.at(-1); if (row && row.w + d.w + 34 <= w) { row.w += d.w + 34; row.all.push(i); } else rows.push({ w: d.w, all: [i] }); });
    const spots = []; let y0 = 0; for (const row of rows) { const high = Math.max(...row.all.map((i) => things[i].h)); let x0 = cx - row.w / 2; for (const i of row.all) { spots[i] = [x0 + things[i].w / 2, y0 + high / 2 + (rows.length > 1 ? 0 : (i % 2 ? 26 : 0))]; x0 += things[i].w + 34; } y0 += high + 30; }
    things.forEach((d, i) => {
      const [x, y] = spots[i], go = v.fly[i];
      ui.each((t) => {
        const p = easeInOut((t - go) / 0.5), up = -170 * Math.sin(Math.PI * p); d.box.style.zIndex = p > 0 ? 2 : 1;      // the one that flies passes in front of those that wait
        d.put(t, { dx: x + (cx - x) * p, dy: y + (cy - 90 - y) * p + up + float(t, i * 1.3, 9) * (1 - p), s: 1 - 0.74 * p * p, turn: (3 * Math.sin(t * 1.7 + i)) * (1 - p) + 34 * p * (i % 2 ? 1 : -1), ink: 1 - clamp((p - 0.86) / 0.14) });
      });
      wave(g, cx, cy - 20, 380, go + 0.46, ui, { colour: TONES[i % 6], grow: 0.5, long: 0.45 });
    });
    g.appendChild(into.box); into.box.style.zIndex = 3;                            // in front: things go into it, not onto it
    const last = Math.max(...v.fly) + 0.5;
    ui.each((t) => { const k = v.fly.reduce((s, f) => { const a = t - f - 0.46; return s + (a < 0 ? 0 : Math.exp(-a * 7) * Math.sin(a * 22)); }, 0); into.put(t, { dy: -14 * k + (t > last ? -40 * Math.abs(Math.sin((t - last) * 6.5)) * Math.exp(-(t - last) * 3) : 0), s: 1 + 0.1 * k, turn: 1.4 * Math.sin((t - ui.start) * 1.6) }); });
    burst(g, cx, cy - 60, last, ui, { far: 250 });
  },

  belt(g, v, ui, { w, h }) {
    const n = v.items.length, PITCH = 330, size = 224, y = h - (v.items.some((i) => i.label) ? 300 : 212), cx = w / 2, long = ui.end - ui.start, at = v.at, gap = Math.max(0.62, n > 1 ? Math.min(1.1, (at.at(-1) - at[0]) / (n - 1)) : 0.9);
    const slots = at.map((t, i) => ({ t, i })); for (let t = at[0] - gap, i = -1; t > ui.start - 2 * gap; t -= gap, i--) slots.unshift({ t, i }); for (let t = at.at(-1) + gap, i = n; t < ui.end + 2 * gap; t += gap, i++) slots.push({ t, i });
    /** How far the belt has run: it brings the next thing under the press just before its word, and stands while the press comes down. */
    const run = (now) => slots.reduce((s, k) => s + easeInOut((now - k.t + 0.36) / 0.36), 0) * PITCH, home = slots.map((_, k) => (k + 1) * PITCH);
    const track = el(g, 'thing', { left: 0, top: y + size / 2 - 58, width: w, height: w * 0.196 }), rolling = solidThing(track, 'conveyor', w, w * 0.196, ui, { state: (t) => ({ run: -run(t) / (w * 0.95) }) }); void rolling;
    const who = thing(g, v.who, { x: cx, y: 130, size: 268 }, ui), head = el(g, 'thing', { left: cx - 118, top: 0, width: 236, height: 280 }), stamp = solidThing(head, 'press', 236, 280, ui); void stamp;
    const down = (now) => slots.reduce((s, k) => Math.max(s, clamp(1 - Math.abs(now - k.t - 0.13) / 0.13)), 0), rest = 282, low = y - size / 2 - 40;
    slots.forEach((k, j) => {
      const item = v.items[((k.i % n) + n) % n], named = item.said > ui.start + 0.35, box = el(g, '', { position: 'absolute', left: 0, top: 0 });
      const d = thing(box, { mark: item.mark, ...(named && k.i <= n - 1 ? { reveal: item.said } : {}) }, { x: cx, y, size, tone: ((k.i % n) + n) % n, act: k.t + 0.13 }, ui), ok = k.t >= at[0] - 0.01 ? sign(box, 'v', cx + size * 0.36, y - size * 0.36, 78, k.t + 0.16, ui) : null;
      ui.each((t) => { const x = home[j] - run(t), far = Math.abs(x), ink = 1 - clamp((far - 350) / 130), hit = clamp(1 - Math.abs(t - k.t - 0.15) / 0.12); box.style.transform = `translateX(${px(x)})`; d.put(t, { ink, s: 1 - 0.1 * clamp(far / 400), sx: 1 + 0.12 * hit }); if (ok) ok.style.opacity = ink.toFixed(3); });
      if (ok) wave(box, cx, y, 200, k.t + 0.13, ui, { colour: TONES[((k.i % n) + n) % n], grow: 0.7, long: 0.4 });
    });
    g.append(head, who.box);
    v.items.forEach((item, i) => { if (!item.label) return; const l = el(g, 'act-name', { top: h - 84 }, item.label), next = at[i + 1] ?? Infinity; l.dataset.whole = item.label; ui.each((t) => { const p = t < at[i] ? 0 : 1 - settle(t - at[i], 14); l.style.opacity = (p * clamp((next - 0.1 - t) / 0.08)).toFixed(3); l.style.transform = `translateX(${px(60 * (1 - p))})`; }); });
    ui.each((t) => {
      const d = down(t), top = lerp(rest, low, d); head.style.transform = `translateY(${px(top - 218)})`; who.put(t, { dy: 10 * d, s: 1 + 0.035 * d, turn: 1.4 * Math.sin((t - ui.start) * 2.2) });
    });
  },

  guard(g, v, ui, { w, h }) {
    const R = 288, bx = w - R - 14, by = h / 2, n = v.items.length, spots = { 1: [[0, -6]], 2: [[-92, -54], [92, 58]], 3: [[0, -112], [-112, 78], [112, 78]] }[n], broken = v.breaks ?? Infinity;
    const bubble = el(g, 'act-bubble', { left: bx - R, top: by - R, width: 2 * R, height: 2 * R }), tries = triesOf(v, ui.end);
    v.items.forEach((item, i) => { const [x, y] = spots[i], d = thing(g, item, { x: bx + x, y: by + y, size: n > 1 ? 222 : 330, tone: i }, ui); ui.each((t) => d.put(t, { dy: float(t, i * 1.4, 7), turn: 2.4 * Math.sin(t * 1.6 + i) + (t > broken ? 9 * Math.sin((t - broken) * 26) * Math.exp(-(t - broken) * 3) : 0) })); });
    for (const k of tries) { wave(g, bx, by, 2 * R, k, ui, { colour: TONE.azure, grow: 0.12, long: 0.5 }); wave(g, bx - R, by, 120, k, ui, { colour: TONE.coral, grow: 0.9, long: 0.4 }); }      // behind the shield: a ring that runs over its tick breaks it
    const shield = thing(g, { mark: 'shield' }, { x: bx + R * 0.72, y: by + R * 0.76, size: 190, act: v.t }, ui), size = 296, x0 = 152, from = thing(g, v.from, { x: x0, y: by, size, act: Infinity }, ui), touch = bx - R - size * 0.36 - x0;
    const hit = (t) => tries.reduce((s, k) => { const a = t - k; return s + (a < 0 ? 0 : Math.exp(-a * 5) * Math.sin(a * 20)); }, 0);
    ui.each((t) => {
      let dx = 0, turn = 2 * Math.sin((t - ui.start) * 2.4);
      for (const k of tries) { const a = t - k; if (a > -0.34 && a <= 0) dx = touch * clamp((a + 0.34) / 0.34) ** 2; else if (a > 0 && a < 0.95) { dx = touch * Math.exp(-a * 5.5) - 26 * Math.sin(a * 9) * Math.exp(-a * 4); turn += -24 * Math.exp(-a * 4) * Math.cos(a * 11); } }
      if (t > broken - 0.34) dx = (touch + 70) * easeInOut((t - broken + 0.34) / 0.5);
      from.put(t, { dx, turn });
      const k = hit(t), gone = t >= broken; bubble.style.visibility = gone ? 'hidden' : 'inherit'; bubble.style.transform = `scale(${(1 + 0.012 * Math.sin(t * 2) - 0.035 * k).toFixed(4)},${(1 + 0.012 * Math.sin(t * 2) + 0.03 * k).toFixed(4)})`;
      shield.put(t, { s: 1 + 0.16 * Math.max(0, k), turn: gone ? 70 * (1 - settle(t - broken, 20)) : 3 * Math.sin(t * 1.9), dy: gone ? 26 * (1 - settle(t - broken, 20)) : 0 });
    });
    if (tries.length) sign(g, 'x', x0 + size * 0.36, by - size * 0.52, 104, tries[0] + 0.06, ui);
    if (broken < Infinity) burst(g, bx, by, broken, ui, { n: 34, far: 380 });
  },

  stream(g, v, ui, { w, h, size }) {
    const n = v.to.length, top = 165, low = h - (v.to.some((x) => x.label) ? 190 : 125), step = Math.min(340, 760 / Math.max(1, n - 1)), svg = ui.wires(g, w, h).svg, SPAN = 1.05, EVERY = n > 1 ? 0.62 : 0.5;
    const ways = v.to.map((item, i) => { const x = w / 2 + (i - (n - 1) / 2) * step + (n === 1 ? 150 : 0), x0 = n === 1 ? w / 2 - 150 : w / 2; return { item, x, line: way(svg, [x0, top + 110], [x, low - size * 0.5], { colour: TONES[i % 6] }), begin: Math.max(ui.start - 0.2, item.reveal ?? ui.start - 0.2) }; });
    const carried = el(g, '', { position: 'absolute', left: 0, top: 0 });
    ways.forEach(({ item, x, line, begin }, i) => {
      const end = thing(g, item, { x, y: low, size, tone: i }, ui), trips = Array.from({ length: Math.min(26, Math.ceil((ui.end - begin) / EVERY)) }, (_, k) => begin + 0.12 + k * EVERY);
      ui.each((t) => { line.grow(t, t < begin ? 0 : 1 - settle(t - begin, 14)); const k = trips.reduce((s, s0) => { const a = t - s0 - SPAN; return s + (a < 0 ? 0 : Math.exp(-a * 9) * Math.sin(a * 24)); }, 0); end.put(t, { s: 1 + 0.08 * k, turn: 1.8 * Math.sin(t * 1.5 + i) }); });
      trips.forEach((s0, k) => { const d = thing(carried, { mark: v.carry[(k + i) % v.carry.length] }, { x: 0, y: 0, size: 124, loose: true, act: Infinity }, ui); ui.each((t) => { const u = (t - s0) / SPAN; if (u <= 0 || u >= 1) return void d.put(t, { ink: 0 }); const back = v.both && k % 2, [cx, cy] = line.at(back ? 1 - u : u); d.put(t, { dx: cx, dy: cy, ink: clamp(Math.sin(Math.PI * u) * 3.4), turn: 10 * Math.sin(u * 7 + k), s: 0.8 + 0.2 * Math.sin(Math.PI * u) }); }); });
    });
    const from = thing(g, v.from, { x: n === 1 ? w / 2 - 150 : w / 2, y: top, size: 326 }, ui);
    ui.each((t) => { const k = Math.max(0, Math.sin(((t - ui.start) / EVERY) * TURN)); from.put(t, { s: 1 + 0.035 * k, turn: 2 * Math.sin(t * 1.4) }); });
  },

  trail(g, v, ui, { w, h, pitch, size }) {
    const svg = ui.wires(g, w, h).svg, n = v.steps.length, spot = (i) => [i % 2 ? w - size * 0.62 : size * 0.62, size * 0.56 + i * pitch], ways = [];
    for (let i = 1; i < n; i++) { const [x0, y0] = spot(i - 1), [x1, y1] = spot(i), side = x1 > x0 ? 1 : -1, line = way(svg, [x0 + side * 20, y0 + size * 0.46], [x1 - side * size * 0.52, y1], { colour: TONES[(i - 1) % 6], width: 6 }); ways.push(line); const t0 = v.steps[i].t - 0.42; ui.each((t) => line.grow(t, clamp((t - t0) / 0.42))); }
    v.steps.forEach((step, i) => {
      const [x, y] = spot(i), d = thing(g, { ...step, label: undefined }, { x, y, size, tone: i }, ui), said = step.reveal ?? step.t;
      ui.each((t) => { const a = t - said; d.put(t, { s: pop(t - step.t) * (1 + 0.02 * Math.sin(t * 4 + i)), dy: float(t, i * 0.9, 13), turn: 4.5 * Math.sin(t * 2.2 + i) + (a > 0 ? 12 * Math.exp(-a * 4) * Math.sin(a * 16) : 0) }); });
      if (i) wave(g, x, y, size, said, ui, { colour: TONES[(i - 1) % 6], long: 0.5 });
      if (step.label) { const left = i % 2 === 0, room = w - size * 1.24 - 60, l = ui.fit(g, 'act-step', { left: left ? size * 1.24 + 10 : 50, top: y - 48, width: room, textAlign: left ? 'left' : 'right' }, step.label); ui.each((t) => { const p = t < said ? 0 : 1 - settle(t - said, 18); l.style.opacity = p.toFixed(3); l.style.transform = `translateX(${px((left ? 70 : -70) * (1 - p))})`; }); }
    });
    const runner = el(g, 'act-bit', { left: -15, top: -15, width: 30, height: 30, borderRadius: '50%', background: TONE.coral, boxShadow: cast(26) }), last = v.steps.at(-1).t + 0.5;
    ui.each((t) => { const i = v.steps.findIndex((s, k) => k && t < s.t && t > s.t - 0.42), u = i > 0 ? (t - v.steps[i].t + 0.42) / 0.42 : t > last ? ((t - last) * 0.9) % ways.length : -1, k = i > 0 ? i - 1 : Math.floor(Math.max(0, u)), at = u >= 0 && ways[k]?.at(i > 0 ? u : u - k); runner.style.visibility = at ? 'inherit' : 'hidden'; if (at) runner.style.transform = `translate(${px(at[0])},${px(at[1])})`; });
  },

  night(g, v, ui, { w }) {
    const D = 640, cx = w / 2, cy = D / 2, dawn = v.morning, sky = el(g, 'act-sky', { left: cx - D / 2, top: 0, width: D, height: D, boxShadow: `inset 0 0 0 14px #fff, ${cast(125)}` }), face = el(sky, 'act-in'), day = el(face, 'act-day'), R = random(ui.seed + 21);
    const stars = Array.from({ length: 18 }, (_, i) => el(face, 'act-star', { left: 60 + 520 * R(), top: 40 + 330 * R(), width: 6 + 9 * R(), opacity: 0.8 })), moon = thing(face, { mark: 'moon' }, { x: 0, y: 0, size: 178, loose: true }, ui), sun = thing(face, { mark: 'sun' }, { x: 0, y: 0, size: 214, loose: true }, ui);
    const hand = el(g, 'act-knob', { left: cx - 21, top: cy - 21, background: TONE.coral }), ticks = Array.from({ length: 12 }, (_, i) => el(sky, 'act-tick', { left: D / 2 - 4, top: 20, transformOrigin: `4px ${px(D / 2 - 20)}`, transform: `rotate(${i * 30}deg)` }));
    const who = thing(g, v.who, { x: cx, y: D + 10, size: 420 }, ui), sleeps = /sleep|nap/.test(v.who.mark), z = sleeps ? [0, 1, 2].map((i) => el(g, 'act-z', { left: cx + 130, top: D - 150, fontSize: 60 + i * 22 }, 'z')) : [];
    ui.each((t) => {
      const a = t - ui.start, p = dawn === Infinity ? 0 : easeInOut((t - dawn + 0.35) / 0.9), slow = Math.min(t, dawn), arc = -2.45 + 0.42 * (slow - ui.start) + 1.5 * p, rise = lerp(0.35, -0.95, p);
      day.style.opacity = p.toFixed(3); stars.forEach((s, i) => { s.style.opacity = ((0.45 + 0.5 * Math.sin(a * 3 + i * 1.9)) * (1 - p)).toFixed(3); });
      moon.put(t, { dx: D / 2 + 205 * Math.cos(arc), dy: D * 0.55 + 205 * Math.sin(arc) * 1.05, ink: 1 - p, turn: 5 * Math.sin(a) }); sun.put(t, { dx: D * 0.5 + 170 * Math.cos(rise - 0.9), dy: D * 0.5 + 168 * Math.sin(rise - 0.45), ink: clamp(p * 1.6), turn: a * 22 });
      const turn = (slow - ui.start) * 2.6 + (t > dawn ? 0.35 * swing(t - dawn) : 0) - Math.PI / 2; hand.style.transform = `translate(${px(Math.cos(turn) * (D / 2 - 7))},${px(Math.sin(turn) * (D / 2 - 7))})`;
      who.put(t, sleeps ? { s: 1 + 0.022 * Math.sin(a * 2.4) } : { dy: 9 * Math.abs(Math.sin(a * 8)) * (1 - p) - 40 * Math.abs(Math.sin(Math.max(0, t - dawn) * 7)) * Math.exp(-Math.max(0, t - dawn) * 2.6), turn: 1.8 * Math.sin(a * 5) });
      z.forEach((d, i) => { const u = (a * 0.55 + i / 3) % 1; d.style.opacity = (Math.sin(Math.PI * u) * (1 - p)).toFixed(3); d.style.transform = `translate(${px(90 * u + 16 * Math.sin(u * 9))},${px(-210 * u)}) rotate(${(14 * Math.sin(u * 8)).toFixed(1)}deg)`; });
    });
    void ticks;
  },

  clock(g, v, ui, { w }) {
    const D = 600, cx = w / 2, cy = D / 2, face = el(g, 'thing', { left: cx - D * 0.481, top: 0, width: D * 0.963, height: D }), n = Math.max(2, Math.round((v.t - ui.start) * 1.7)); face.dataset.whole = 'the clock';
    solidThing(face, 'timer', D * 0.963, D, ui, { act: v.t, state(t) {
      const left = clamp((v.t - t) / (v.t - ui.start)), p = 1 - left ** 1.6, over = t > v.t ? 0.09 * Math.exp(-(t - v.t) * 5) * Math.sin((t - v.t) * 26) : 0;
      return { minute: n * TURN * p + over, hour: (n * TURN * (p - 1)) / 12 + over / 2, second: t < v.t ? (t - ui.start) * 10.8 : (v.t - ui.start) * 10.8 + (Math.floor((t - v.t) * 2) * TURN) / 60, p, done: clamp((t - v.t) * 6) };
    } });
    ui.each((t) => { face.style.transform = `scale(${(1 + 0.05 * Math.sin(Math.PI * clamp((t - v.t) / 0.34))).toFixed(4)})`; });
    wave(g, cx, cy, D, v.t, ui, { colour: TONE.emerald, grow: 0.22 }); burst(g, cx, cy, v.t, ui, { n: 26, far: 420 });
    if (v.label) { const l = el(g, 'act-name', { top: D + 40 }, v.label); l.dataset.whole = v.label; ui.each((t) => { const p = t < v.t ? 0 : 1 - settle(t - v.t, 16); l.style.opacity = p.toFixed(3); l.style.transform = `translateY(${px(40 * (1 - p))})`; }); }
  },

  pick(g, v, ui, { w, h, size }) {
    const n = v.items.length, cx = w / 2, cy = h * 0.52, rx = w / 2 - size * 0.46, ry = 118, slice = TURN / n, take = v.take ?? -1;
    // it turns to each one as it is named, and once round before the one that is taken
    const stops = v.items.flatMap((it, i) => (it.reveal ? [{ t: it.reveal, i }] : [])).filter((s) => s.t < v.t - 0.2).sort((a, b) => a.t - b.t); if (take >= 0) stops.push({ t: v.t, i: take, last: true });
    let from = { t: ui.start, turn: stops.length ? -(stops[0].i - 1) * slice : 0 };
    const idle = stops[0]?.last ? 1.25 : 0;                                       // nobody is named before the choice: it goes round until then
    const legs = stops.map((s) => { const t0 = Math.max(from.t, s.t - (s.last ? 1.5 : 0.45)), a = from.turn + idle * (t0 - from.t); let to = -s.i * slice; while (to <= a + 0.01) to += TURN; if (s.last && s.t - from.t > 0.9 && to - a < 3) to += TURN; const leg = { ...s, a, b: to, t0 }; from = { t: s.t, turn: to }; return leg; });
    const turnAt = (t) => { if (!legs.length) return (t - ui.start) * 1.25; let r = legs[0].a - idle * Math.max(0, legs[0].t0 - t); for (const l of legs) if (t > l.t0) { const p = clamp((t - l.t0) / Math.max(0.05, l.t - l.t0)); r = lerp(l.a, l.b, l.last ? 1 - (1 - p) ** 2.4 : easeInOut(p)); } return r + (t < v.t ? 0.05 * Math.sin(t * 2.1) : 0); };
    if (take >= 0) rays(g, cx, cy, Math.min(760, w), v.t, ui);
    const things = v.items.map((item, i) => thing(g, item, { x: cx, y: cy, size, tone: i, act: i === take ? v.t + 0.1 : item.reveal ?? Infinity }, ui));
    ui.each((t) => {
      const turn = turnAt(t), p = t < v.t ? 0 : 1 - settle(t - v.t, 20);
      things.forEach((d, i) => { const a = i * slice + turn, deep = Math.cos(a), mine = i === take; d.box.style.zIndex = mine && p ? 40 : Math.round(20 + 10 * deep); const s = 0.78 + 0.24 * deep; d.put(t, { dx: Math.sin(a) * rx * (mine ? 1 - p : 1), dy: ry * deep * (mine ? 1 - p : 1) - (mine ? 0 : 60 * p) + float(t, i, 5), s: mine ? lerp(s, 1.42, p) : s * (1 - 0.2 * p), ink: mine ? 1 : (0.72 + 0.28 * ((deep + 1) / 2)) * (1 - 0.72 * p), turn: mine ? 3 * Math.sin((t - v.t) * 2) * p : 0 }); });
    });
    if (take >= 0) { wave(g, cx, cy, size * 1.4, v.t + 0.05, ui, { colour: TONE.emerald }); burst(g, cx, cy, v.t + 0.05, ui, { n: 26, far: 400 }); }
  },

  weigh(g, v, ui, { w, h }) {
    const size = 232, W = 880, H = W * 0.757, x0 = (w - W) / 2, y0 = h - H, frame = el(g, 'thing', { left: x0, top: y0, width: W, height: H }); frame.dataset.whole = 'the scale';
    let lean = 0; const scales = solidThing(frame, 'balance', W, H, ui, { auto: false, state: () => ({ lean }) });
    const both = [v.left, v.right].map((item, i) => thing(g, item, { x: 0, y: 0, size, tone: i ? 1 : 0, act: item.lands + 0.1 }, ui)), lands = [v.left, v.right].map((x) => x.lands), far = 13, says = [[lands[0], -8], [lands[1], 0], [v.t, v.heavy === 'left' ? -far : far]].sort((a, b) => a[0] - b[0]);
    if (lands[1] < lands[0]) says[0][1] = 8;
    ui.each((t) => {
      let was = 0, a = 1.1 * Math.sin((t - ui.start) * 1.8) * (t < v.t ? 1 : 0.4); for (const [at, to] of says) { a += (to - was) * swing(t - at); was = to; }
      lean = (a * Math.PI) / 180; scales.draw(t);
      [-1, 1].forEach((k, i) => { const [x, y] = scales.spot([k * Math.cos(lean), -k * Math.sin(lean) - 1.13, 0.2]), q = clamp((t - lands[i] + 0.3) / 0.3), won = (v.heavy === 'left') === (i === 0); both[i].put(t, { dx: x0 + x, dy: y0 + y + 10 - both[i].h / 2 - 360 * (1 - q * q), ink: clamp(q * 3), turn: a * 0.2, s: won && t > v.t ? 1 + 0.12 * (1 - settle(t - v.t)) : 1 }); });
    });
    burst(g, w / 2 + (v.heavy === 'left' ? -1 : 1) * W * 0.33, y0 + H * 0.5, v.t + 0.25, ui, { far: 230 });
  },

  wipe(g, v, ui, { w, h }) {
    const box = ui.solid(g, { w, h, r: 34, shadow: 126, name: 'the picture' }), view = el(box, 'view', { left: 10, top: 10, width: w - 20, height: h - 20, borderRadius: 25 }), shot = (f) => el(view, 'act-shot', { backgroundImage: `url(${ui.data.media[f].src})` });
    shot(v.before); const after = shot(v.after), bar = el(g, 'act-divider', { top: 10, height: h - 20 }), knob = el(bar, 'act-grip'); knob.innerHTML = '<svg viewBox="0 0 100 100" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"><path d="M34 30L16 50L34 70M66 30L84 50L66 70"/></svg>';
    const tags = (v.names ?? []).map((n, i) => { const d = el(g, 'act-tag', { top: 40, background: i ? TONE.emerald : TONE.navy, [i ? 'left' : 'right']: 40 }, n); d.dataset.whole = n; return d; });
    ui.each((t) => {
      const a = t - v.t, idle = 0.05 + 0.015 * Math.sin((t - ui.start) * 2.4), p = a < 0 ? idle : lerp(idle, 0.95, easeInOut(a / 0.85)) - 0.2 * easeInOut((a - 1.15) / 0.8) + (a > 1.95 ? 0.06 * Math.sin((a - 1.95) * 1.5) : 0);
      after.style.clipPath = `inset(0 ${(100 * (1 - p)).toFixed(2)}% 0 0)`; bar.style.transform = `translateX(${px(10 + (w - 20) * p)})`; knob.style.transform = `translate(-50%,-50%) scale(${(1 + 0.12 * Math.sin((t - ui.start) * 5) * (a < 0 ? 1 : 0)).toFixed(3)})`; box.style.transform = `scale(${(1 + 0.02 * clamp((t - ui.start) / (ui.end - ui.start))).toFixed(4)})`;
      if (tags[0]) tags[0].style.opacity = (1 - clamp((p - 0.42) / 0.12)).toFixed(3); if (tags[1]) tags[1].style.opacity = clamp((p - 0.42) / 0.12).toFixed(3);
    });
    burst(g, w / 2, h / 2, v.t + 0.75, ui, { n: 26, far: 420 });
  },

  develop(g, v, ui, { w, h }) {
    const box = ui.solid(g, { x: (w - (w - 90)) / 2, y: 0, w: w - 90, h, r: 34, shadow: 126, name: 'the picture' }), W = w - 90, view = el(box, 'view', { left: 10, top: 10, width: W - 20, height: h - 20, borderRadius: 25 }), shot = el(view, 'act-shot', { backgroundImage: `url(${ui.data.media[v.file].src})` }), gleams = v.steps.map(() => el(view, 'act-gleam')), n = v.steps.length;
    const chips = v.steps.map((s, i) => { const text = el(g, 'act-chip', { background: TONES[i % 6], boxShadow: cast(70), top: h * (0.14 + (0.72 * (i + 0.5)) / n) - 46, [i % 2 ? 'left' : 'right']: 0 }, s.title); text.dataset.whole = s.title; return text; });
    ui.each((t) => {
      const got = v.steps.reduce((s, x) => s + (t < x.t ? 0 : 1 - settle(t - x.t, 20)), 0) / n;
      shot.style.filter = `grayscale(${(1 - got).toFixed(3)}) brightness(${lerp(0.62, 1, got).toFixed(3)}) contrast(${lerp(0.72, 1.04, got).toFixed(3)}) blur(${lerp(9, 0, got).toFixed(2)}px)`; shot.style.transform = `scale(${(1.08 - 0.06 * got + 0.02 * clamp((t - ui.start) / 6)).toFixed(4)})`;
      gleams.forEach((d, i) => { const a = (t - v.steps[i].t) / 0.6; d.style.visibility = a > 0 && a < 1 ? 'inherit' : 'hidden'; d.style.transform = `translateX(${(lerp(-60, 160, a)).toFixed(1)}%) skewX(-16deg)`; });
      chips.forEach((d, i) => { const a = t - v.steps[i].t; d.style.visibility = a >= 0 ? 'inherit' : 'hidden'; d.style.transform = `translateY(${px(float(t, i * 1.4, 6))}) rotate(${(i % 2 ? 3 : -3)}deg) scale(${pop(a).toFixed(4)})`; });
    });
  },

  race(g, v, ui, { w, pitch }) {
    const n = v.items.length, x0 = 110, x1 = w - 176, size = 188;
    v.items.forEach((item, i) => {
      const y = i * pitch, tone = TONES[i % 6], track = el(g, 'act-track', { left: 0, top: y + 66, width: w, height: 150, background: `${tone}26` }), name = item.label ? ui.fit(g, 'act-lane', { left: 24, top: y, width: w - 60 }, item.label) : null, streaks = [0, 1, 2].map((k) => el(track, 'act-streak', { left: 0, top: 38 + k * 32, background: tone }));
      el(track, 'act-finish'); const runner = thing(g, { ...item, label: undefined }, { x: 0, y: y + 140, size, tone: i, act: i === v.wins ? v.t : Infinity }, ui), won = i === v.wins, pace = 0.52 + 0.08 * ((i * 3) % 4);
      ui.each((t) => {
        const q = clamp((t - ui.start) / (v.t - ui.start)), k = won ? 0.06 + 0.94 * q ** 1.1 : 0.06 + pace * q ** 0.95 * 0.8 + 0.06 * clamp((t - v.t) / 2), x = lerp(x0, x1, k), rush = t < v.t ? 1 : won ? Math.exp(-(t - v.t) * 9) : 0.35;
        runner.put(t, { dx: x, dy: -10 * Math.abs(Math.sin((t - ui.start) * 9 + i)) * rush - (won && t > v.t ? 52 * Math.abs(Math.sin((t - v.t) * 6.5)) * Math.exp(-(t - v.t) * 2.4) : 0), turn: 5 * rush });
        streaks.forEach((s, j) => { const long = (90 + 120 * k) * rush * (0.7 + 0.3 * Math.sin(t * 30 + j * 2)); s.style.width = px(Math.max(0, Math.min(long, x - size * 0.6))); s.style.transform = `translateX(${px(x - size * 0.52 - Math.min(long, x - size * 0.6))})`; s.style.opacity = (0.75 * rush).toFixed(3); });
        if (name) name.style.opacity = t < v.t || won ? 1 : 0.45;
      });
      if (won) { burst(g, x1, y + 130, v.t, ui, { n: 26, far: 260 }); wave(g, x1, y + 140, size, v.t, ui, { colour: TONE.emerald }); }
    });
    void n;
  },

  network(g, v, ui, { w, top, low }) {
    const cx = w / 2, H = low - top + 40, W = H * 0.949, beat = (t) => ((t - ui.start) * 1.5) % 1.5, net = el(g, 'thing', { left: cx - W / 2, top: top - 20, width: W, height: H }); net.dataset.whole = 'the network';
    solidThing(net, 'net', W, H, ui, { act: v.t, state: (t) => ({ beat: beat(t) }) });
    const ends = [v.in && thing(g, v.in, { x: cx, y: top - 74, size: 210, tone: 0 }, ui), v.out && thing(g, { ...v.out, t: v.t, reveal: undefined }, { x: cx, y: low + 78, size: 240, tone: 2 }, ui)];
    ui.each((t) => { ends[0]?.put(t, { dy: float(t, 0.4, 6), s: 1 + 0.04 * Math.exp(-(((beat(t) - 0.05) * 9) ** 2)) }); ends[1]?.put(t, { s: pop(t - v.t), turn: 5 * Math.exp(-(t - v.t) * 3) * Math.sin((t - v.t) * 16) }); });
    if (v.out) { wave(g, cx, low + 78, 210, v.t, ui, { colour: TONE.emerald }); burst(g, cx, low + 78, v.t, ui, { far: 300 }); }
  },

  becomes(g, v, ui, { w, h, size }) {
    const cx = w / 2, cy = size * 0.62, broad = (item) => { const m = ui.data.marks[item.mark]; return size * (m.type === 'object' ? clamp(m.w / m.h, 1, 1.3) : 1); }, was = thing(g, v.from, { x: cx, y: cy, size: broad(v.from), tone: 1 }, ui); rays(g, cx, cy, size * 1.42, v.t, ui, TONE.yellow); g.appendChild(was.box);
    const is = thing(g, { ...v.to, reveal: undefined }, { x: cx, y: cy, size: broad(v.to), tone: 2, act: v.t + 0.3 }, ui); void h;
    ui.each((t) => {
      const a = t - v.t, q = clamp((a + 0.14) / 0.34), near = clamp((a + 0.75) / 0.6), first = q < 0.5, thin = Math.abs(Math.cos(Math.PI * q)), shake = first ? near * near : 0;
      const on = t - ui.start, pose = { turn: 4.5 * Math.sin(on * 2.6) + 8 * shake * Math.sin(t * 46), sx: Math.max(0.03, thin), s: 1 + 0.028 * Math.sin(on * 5.2) + 0.1 * shake + (a > 0.2 ? 0.14 * Math.exp(-(a - 0.2) * 5) * Math.cos((a - 0.2) * 14) : 0), dy: -20 * Math.abs(Math.sin(on * 2.6)) };
      was.put(t, { ...pose, ink: first ? 1 : 0 }); is.put(t, { ...pose, ink: first ? 0 : 1 });
    });
    wave(g, cx, cy, size * 0.9, v.t, ui, { colour: TONE.coral }); wave(g, cx, cy, size * 0.9, v.t + 0.12, ui, { colour: TONE.azure }); burst(g, cx, cy, v.t + 0.02, ui, { n: 30, far: 400 });
  },

  pile(g, v, ui, { w, h }) {
    const R = random(ui.seed + 51), rows = [5, 4, 3, 2, 1], size = 206, sweep = v.clear ?? Infinity, spots = rows.flatMap((n, k) => Array.from({ length: n }, (_, i) => [w / 2 + (i - (n - 1) / 2) * 172 + 16 * (R() - 0.5), h - size * 0.48 - k * 122])).slice(0, v.n), first = Math.min(4, v.n - 1);
    const at = spots.map((_, i) => (i < first ? ui.start - 1 : lerp(ui.start + 0.1, v.t, (i - first + 1) / (v.n - first))));
    spots.forEach(([x, y], i) => {
      const d = thing(g, { mark: v.items[i % v.items.length], t: Math.min(ui.start - 1, at[i]) }, { x, y, size, loose: true, act: Infinity }, ui), lean = 26 * (R() - 0.5), off = [Math.cos(-0.4 - 2.3 * R()) * 700, -420 - 380 * R()], go = sweep + i * 0.035;
      ui.each((t) => {
        const q = clamp((t - at[i]) / 0.32), a = t - at[i] - 0.32, land = a > 0 ? Math.exp(-a * 9) * Math.abs(Math.sin(a * 20)) : 0, out = easeInOut((t - go) / 0.5);
        const shake = at.slice(i + 1).reduce((s, k) => { const b = t - k - 0.32; return s + (b < 0 || b > 0.4 ? 0 : Math.exp(-b * 12) * Math.sin(b * 34)); }, 0);
        d.put(t, { dy: -640 * (1 - q * q) - 26 * land + 3 * shake + off[1] * out, dx: off[0] * out, turn: lean * (0.3 + 0.7 * q) + 1.6 * shake + 220 * out * (i % 2 ? 1 : -1), s: 1 - 0.7 * out, ink: clamp(q * 4) * (1 - clamp((out - 0.6) / 0.4)) });
      });
    });
    if (sweep < Infinity) { burst(g, w / 2, h * 0.6, sweep + 0.35, ui, { n: 30, far: 420 }); sign(g, 'v', w / 2, h * 0.6, 300, sweep + 0.4, ui); }
  },
};

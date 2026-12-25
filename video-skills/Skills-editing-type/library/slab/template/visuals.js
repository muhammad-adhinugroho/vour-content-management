// Draws the pictures of slab.js. Everything solid is lit the same way: from the top left, with one long soft shadow.
// Each function gets its box (g), its picture with times (v) and the drawing tools (ui), and registers what moves.
import { FPS, clamp, easeInOut, float, lerp, pop, settle } from './motion.js';
import { CLUSTER, spotOf } from './slab.js';
import { picture } from './assets/tech/pictures.js';
import { findPhrases, screenWindow } from './assets/tech/screen.js';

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

/* ------------------------------------------------------------ light */

/** The object's own shape moved along 45 degrees, softer and lighter with distance. Fitted to the references. */
export function cast(length, dark = 0.6, power = 2.3, soft = 0.55, steps = 12) {
  const out = [];
  for (let i = 0, before = dark; i < steps; i++) {
    const after = dark * (1 - (i + 1) / steps) ** power, off = ((i + 0.5) / steps) * length;
    out.push(`${px(off)} ${px(off)} ${px(5 + soft * off)} rgba(0,0,0,${(before - after).toFixed(4)})`);
    before = after;
  }
  return out.join(',');
}
const EDGE = 'inset 3px 3px 2px #fff, inset -5px -5px 3px -1px rgba(0,0,0,.2)';
const DARK_EDGE = 'inset 4px 4px 3px -1px rgba(255,255,255,.34), inset -4px -4px 3px -1px rgba(0,0,0,.85)';

/** The tools a picture draws with. `each` runs a function on every frame the scene is on screen, `note` gives advice in the build. */
export function tools({ data, each, start, end, index, note }) {
  const ui = { data, each, start, end, note, el, settle, pop, clamp, lerp, easeInOut, random };

  /** A white (or dark) body with an edge and a shadow. */
  ui.solid = (g, { x = 0, y = 0, w, h, r = 24, dark = false, shadow = clamp(Math.min(w, h) * 0.42, 70, 130) }) =>
    el(g, `solid${dark ? ' dark' : ''}`, { left: x, top: y, width: w, height: h, borderRadius: r, boxShadow: `${dark ? DARK_EDGE : EDGE}, ${cast(shadow)}` });

  /** The same shadow for any flat shape, such as an SVG: three, each also cast by the one before. Within 1% of the one above.
   *  Not for CSS 3D: Safari, and so the Studio's preview, flattens what lies under a filter. */
  ui.shade = (node) => {
    node.style.filter = [[7, 14, 0.47], [21, 32, 0.23], [42, 28, 0.25]].map(([off, soft, dark]) => `drop-shadow(${off}px ${off}px ${soft}px rgba(0,0,0,${dark}))`).join(' ');
    return node;
  };

  /** What a badge shows, `size` px wide, in the middle of its parent. */
  ui.mark = (parent, id, size, o = {}) => {
    const m = data.marks[id];
    if (!m) throw new Error(`"${id}" was not staged by the build`);
    const box = el(parent, 'mark', { width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 });
    if (m.type === 'logo') { box.style.backgroundImage = `url(${m.src})`; if (m.tile) box.style.borderRadius = '23%'; }
    if (m.type === 'object') { const k = 1.12 / Math.max(m.w, m.h); Object.assign(box.style, { backgroundImage: `url(${m.src})`, backgroundSize: `${100 * k * m.w}% ${100 * k * m.h}%`, backgroundPosition: 'center', backgroundRepeat: 'no-repeat', overflow: 'visible' }); }
    if (m.type === 'picture') Object.assign(box.style, { backgroundImage: `url(${m.src})`, backgroundSize: 'cover', borderRadius: '22%' });
    if (m.type === 'text') { box.className = 'mark letters'; box.textContent = m.text; box.style.fontSize = px(Math.min(size * 0.62, (size * 1.35) / Math.max(1, m.text.length * 0.62))); }
    if (m.type === 'icon') {
      const c = document.createElement('canvas');
      Object.assign(c.dataset, { kitIcon: m.id, at: o.at ?? start, off: end, ink: o.ink ?? '#252525' });
      box.appendChild(c);
    }
    return box;
  };

  /** Keeps what a badge shows blurred until t, then clears it up with a small jump. Returns its size at a moment. */
  ui.reveal = (face, t, blur = 13) => {
    if (t === undefined) return () => 1;
    each((now) => { const left = now < t ? 1 : settle(now - t, 12); face.style.filter = left > 0.01 ? `blur(${px(blur * left)})` : 'none'; });
    return (now) => 1 + 0.13 * Math.sin(Math.PI * clamp((now - t) / 0.34));
  };

  /** A round badge with its middle at (x, y). It lands at t, or is there and clears up at reveal. Returns {box, place(x, y)}. */
  ui.badge = (g, id, { x, y, d = 212, t = start, reveal, size = 0.6, move = 0, seed = 0 }) => {
    const box = ui.solid(g, { x: x - d / 2, y: y - d / 2, w: d, h: d, r: d / 2, shadow: d * 0.42 });
    const jump = ui.reveal(ui.mark(box, id, d * size * (data.marks[id]?.tile ? 0.94 : 1), { at: t }), reveal, d * 0.075);
    let dx = 0, dy = 0;
    each((now) => {
      const on = now >= t - 1e-6;
      box.style.visibility = on ? 'inherit' : 'hidden';
      if (on) box.style.transform = `translate(${px(dx)},${px(dy + (move ? float(now, seed, move) : 0))}) scale(${(pop(now - t) * jump(now)).toFixed(4)})`;
    });
    return { box, place(nx, ny) { dx = nx - x; dy = ny - y; } };
  };

  /** Lines under the badges. line(x1, y1, x2, y2, {t}) draws itself from its first end; .to(...) moves it. */
  ui.wires = (g, w, h) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('class', 'wires'); s.style.width = px(w); s.style.height = px(h);
    g.appendChild(s);
    return {
      svg: s,
      line(x1, y1, x2, y2, { t = start, color = '#8a8a8a', width = 6, frames = 11 } = {}) {
        const l = document.createElementNS(s.namespaceURI, 'line');
        l.setAttribute('stroke', color); l.setAttribute('stroke-width', width); l.setAttribute('stroke-linecap', 'round');
        s.appendChild(l);
        const at = { x1, y1, x2, y2 };
        each((now) => {
          const p = now < t ? 0 : 1 - settle(now - t, frames);
          l.style.visibility = p > 0.001 ? 'inherit' : 'hidden';
          l.setAttribute('x1', at.x1.toFixed(2)); l.setAttribute('y1', at.y1.toFixed(2));
          l.setAttribute('x2', lerp(at.x1, at.x2, p).toFixed(2)); l.setAttribute('y2', lerp(at.y1, at.y2, p).toFixed(2));
        });
        return { to(a, b, c, d) { Object.assign(at, { x1: a, y1: b, x2: c, y2: d }); } };
      },
    };
  };

  /** The mouse: comes in from the lower right, presses at t. */
  ui.cursor = (g, x, y, t, size = 118) => {
    const c = el(g, 'cursor', { left: x, top: y, width: size, height: size });
    c.innerHTML = '<svg viewBox="0 0 100 100"><path d="M18 8 L18 80 L37 63 L50 92 L64 86 L51 58 L76 56 Z" fill="#fff" stroke="#0d0d0d" stroke-width="7" stroke-linejoin="round"/></svg>';
    each((now) => {
      const from = t - 0.75, left = settle(now - from, 24), press = clamp(1 - Math.abs(now - t - 0.05) / 0.12);
      c.style.visibility = now >= from ? 'inherit' : 'hidden';
      c.style.transform = `translate(${px(240 * left)},${px(330 * left)}) scale(${(1 - 0.16 * press).toFixed(3)})`;
    });
    return c;
  };
  ui.seed = index;
  return ui;
}

/* ------------------------------------------------------------ the slab */

const between = (a, b, p) => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), z: lerp(a.z, b.z, p) });
/** A camera over a page or recording: from where it is, to each stop in half a second. stops: [{t, x, y, z}] in pixels of the page. */
const camera = (from, stops, t, move = 0.5) => stops.reduce((v, s) => between(v, s, easeInOut((t - s.t + move * 0.8) / move)), from);

/** A box that opens over words from the left, like a mouse drawing over them. */
const opens = (d, t0, ui) => ui.each((t) => { d.style.clipPath = `inset(0 ${(100 * (t < t0 ? 1 : settle(t - t0, 14))).toFixed(1)}% 0 0)`; });

/** Whether a picture is dark at a box given in shares of it: there a selection turns white instead of blue. */
function isDark(im, b) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 16; c.height = 4;
  g.drawImage(im, b.x * im.naturalWidth, b.y * im.naturalHeight, b.w * im.naturalWidth, b.h * im.naturalHeight, 0, 0, 16, 4);
  const d = g.getImageData(0, 0, 16, 4).data; let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
  return sum / 64 < 105;
}

function screenshot(view, v, ui, W, H) {
  const m = ui.data.media[v.file], im = picture(m.src), ph = (W * im.naturalHeight) / im.naturalWidth;
  const page = el(view, 'page', { width: W, height: ph, backgroundImage: `url(${m.src})` });
  const boxes = (words) => spotOf(m, words, findPhrases).map((b) => ({ x: b.x * W, y: b.y * ph, w: b.w * W, h: b.h * ph }));
  const stop = (t, x, y, z) => ({ t, z, x: clamp(x * z - W / 2, 0, W * z - W), y: clamp(y * z - H * 0.47, 0, Math.max(0, ph * z - H)) });
  const read = ([words, t]) => {
    const bs = boxes(words), x0 = Math.min(...bs.map((b) => b.x)), x1 = Math.max(...bs.map((b) => b.x + b.w)), z = clamp((v.text ?? 50) / bs[0].h, 1, Math.max(1, Math.min(3.6, (W * 0.88) / (x1 - x0))));
    if (bs[0].h * z < 24) ui.note(`"${words}" is only ${Math.round(bs[0].h * z)} px high when it is read. Focus on fewer of its words.`);
    return stop(t, (x0 + x1) / 2, (bs[0].y + bs.at(-1).y + bs.at(-1).h) / 2, z);
  };
  for (const [words, t] of v.select ?? []) for (const [i, b] of boxes(words).entries()) opens(el(page, `selected${isDark(im, spotOf(m, words, findPhrases)[i]) ? ' turned' : ''}`, { left: b.x - b.h * 0.12, top: b.y - b.h * 0.14, width: b.w + b.h * 0.24, height: b.h * 1.28 }), t, ui);
  const stops = [...(v.focus ?? []).map(read), ...(v.select ?? []).map(read), ...(v.zoom ?? []).map(([t, x, y, z]) => stop(t, x * W, y * ph, z))].sort((a, b) => a.t - b.t);
  const whole = { x: 0, y: 0, z: 1 }, [first] = stops, wait = first ? first.t - ui.start : 0, room = Math.max(0, ph - H), long = ui.end - ui.start;
  // a page that is read right away is close from the cut; one that is read later comes closer until then
  const near = 0.85 * clamp(1 - (wait - 0.3) / 1.2);
  ui.each((t) => {
    const k = clamp((t - ui.start) / long), c = camera(first ? between(whole, first, near + (1 - near) * 0.22 * clamp((t - ui.start) / Math.max(0.5, wait)) ** 1.5) : whole, stops, t);
    // nothing to read: the page scrolls, or comes a little closer when all of it is already on the slab
    const go = !first && v.still !== true && room > 70 ? Math.min(room, 95 * long) * (k * k * (3 - 2 * k)) : 0, z = c.z * (1 + 0.045 * k);
    page.style.transform = `translate(${px(-c.x - (W * (z - c.z)) / 2)},${px(-c.y - go - (H * (z - c.z)) / 2)}) scale(${z.toFixed(4)})`;
  });
}

/** The build has put the recording into the page, cut to the seconds it plays; it moves into its slab here. */
function recording(view, v, ui, W, H) {
  const m = ui.data.media[v.file], cam = document.getElementById(`rec-${ui.seed}`), k = Math.max(W / m.w, H / m.h), w = m.w * k, h = m.h * k;
  view.appendChild(cam);
  Object.assign(cam.style, { width: px(w), height: px(h) });
  const stop = ([t, x, y, z]) => ({ t, z, x: clamp(x * w * z - W / 2, 0, w * z - W), y: clamp(y * h * z - H / 2, 0, h * z - H) });
  const stops = (v.zoom ?? []).map(stop);
  ui.each((t) => { const c = camera({ z: 1, x: (w - W) / 2, y: 0 }, stops, t); cam.style.transform = `translate(${px(-c.x)},${px(-c.y)}) scale(${c.z.toFixed(4)})`; });
}

/** Code, a terminal or a repo card. What is selected in a dark window turns white, as in the references. */
function windowed(view, v, ui, W, H) {
  const win = screenWindow(view, v.window, { ...v, x: 0, y: 0, w: W, h: H, size: 40, logo: v.window === 'repo' ? ui.data.marks.github?.tileSrc : undefined }), size = parseFloat(win.layer.style.fontSize);
  if (size < 31.5) ui.note(`the text in "${v.title}" is ${Math.round(size)} px high, a phone needs 32: at most 38 characters a line, 9 lines.`);
  for (const [words, t] of v.select ?? []) for (const b of win.find(words)) opens(el(win.layer, v.window === 'repo' ? 'selected' : 'picked', { left: b.x, top: b.y, width: b.w, height: b.h, lineHeight: `${b.h}px` }, v.window === 'repo' ? '' : words), t, ui);
  ui.each((t) => win.update(t));
}

/** Broken glass: rays from one point, and between two rays breaks at distances of their own. */
function shatter(box, w, h, t0, ui) {
  const R = random(ui.seed + 11), cx = w * (0.4 + 0.2 * R()), cy = h * (0.38 + 0.2 * R()), rays = 15, far = Math.hypot(w, h);
  const turns = Array.from({ length: rays }, (_, i) => ((i + 0.75 * R()) / rays) * Math.PI * 2), at = (i, r) => { const a = turns[i % rays]; return `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`; };
  let shards = '', gaps = '';
  for (let i = 0; i < rays; i++) {
    let near = [0, 0];
    for (let r = 50 + 90 * R(); near[0] < far; r *= 1.55 + 0.9 * R()) {
      const out = r > far * 0.6 ? [far, far] : [r, r * (0.72 + 0.56 * R())], light = R();
      const d = `M${at(i, near[0])} L${at(i, out[0])} L${at(i + 1, out[1])} L${at(i + 1, near[1])}Z`;
      shards += `<path d="${d}" fill="${light > 0.5 ? '#fff' : '#000'}" fill-opacity="${(Math.abs(light - 0.5) * 0.4).toFixed(3)}"/>`;
      gaps += `<path d="${d}" stroke-width="${(2.4 + 4.2 * R()).toFixed(1)}"/>`;
      near = out;
    }
  }
  const s = el(box, 'cracks', { borderRadius: 24 });
  s.innerHTML = `<svg viewBox="0 0 ${w} ${h}"><g>${shards}</g><g fill="none" stroke="#000" stroke-opacity=".3" transform="translate(2.5 2.5)">${gaps}</g><g fill="none" stroke="#f2f2f2">${gaps}</g></svg>`;
  ui.each((t) => {
    const f = (t - t0) * FPS, on = f >= -1e-6;
    s.style.visibility = on ? 'inherit' : 'hidden';
    s.style.clipPath = `circle(${px(on ? 60 + f * 330 : 0)} at ${px(cx)} ${px(cy)})`;
    const jolt = on ? 11 * Math.exp(-f / 3.2) : 0;
    box.style.transform = `translate(${px(jolt * Math.sin(f * 2.3))},${px(jolt * 0.6 * Math.cos(f * 2.9))}) rotate(${(jolt * 0.06 * Math.sin(f * 1.7)).toFixed(3)}deg)`;
  });
}

/* ------------------------------------------------------------ objects */

/** An object with its shadow, w x h pixels. body turns, box moves; what is put into the body goes along with it. */
function figure(g, o, x, y, w, h) {
  const box = el(g, 'thing', { left: x, top: y, width: w, height: h }), body = el(box, 'thing-turn'), k = w / o.w;
  const shade = el(body, 'thing-cast', { width: (o.w + o.room) * k, height: (o.h + o.room) * k, backgroundImage: `url(${o.cast})` });
  el(body, 'thing-body', { backgroundImage: `url(${o.src})` });
  return { box, body, shade };
}

/** What an object holds, thinks, says or carries. body is w x h; the hand of a mascot is at its upper right corner. */
function companions(body, v, ui, w, h) {
  if (v.holds) ui.badge(body, v.holds.mark, { x: w * 0.95, y: -h * 0.1, d: h * 0.46, t: v.holds.t, size: 0.64 });
  if (v.thinks) {
    const x = w * 0.74, y = -h * 0.29, bw = h * 0.72, bh = h * 0.42, { t } = v.thinks;
    const cloud = ui.solid(body, { x: x - bw / 2, y: y - bh / 2, w: bw, h: bh, r: h * 0.15, shadow: 80 });
    ui.mark(cloud, v.thinks.mark, h * 0.3);
    const dots = [[0.56, 0.0, 0.085], [0.5, 0.09, 0.055]].map(([dx, dy, d]) => ui.solid(body, { x: w * dx, y: h * dy, w: h * d, h: h * d, r: h * d * 0.36, shadow: 26 }));
    [dots[1], dots[0], cloud].forEach((d, i) => ui.each((now) => { const a = now - t - i * 0.07; d.style.visibility = a >= 0 ? 'inherit' : 'hidden'; d.style.transform = `scale(${pop(a).toFixed(4)})`; }));
  }
  if (v.says) {
    const s = el(body, 'says', { left: w * 0.8, top: -h * 0.24, fontSize: h * 0.56 }, v.says.text);
    ui.each((t) => { const a = t - v.says.t; s.style.visibility = a >= 0 ? 'inherit' : 'hidden'; s.style.transform = `rotate(${(11 + 5 * Math.sin(a * 2.4)).toFixed(2)}deg) scale(${pop(a).toFixed(4)})`; });
  }
  (v.tags ?? []).forEach((tag, i) => {
    const text = el(body, 'tag', {}, tag.text), tw = text.offsetWidth + 56, [ax, ay, side] = [[0.8, 0.08, 0], [0.86, 0.5, 0], [0.16, 0.66, 1]][i];
    const label = ui.solid(body, { x: ax * w - side * tw, y: ay * h, w: tw, h: 78, r: 18, shadow: 62 });
    label.appendChild(text);
    const jump = ui.reveal(text, tag.t, 9);
    ui.each((t) => { label.style.transform = `translateY(${px(float(t, i * 0.7, 5))}) scale(${jump(t).toFixed(4)})`; });
  });
}

/* ------------------------------------------------------------ all pictures */

const tint = (ui, id) => ui.data.marks[id]?.line ?? '#8a8a8a';

export const DRAW = {
  slab(g, v, ui, { w, h }) {
    const box = ui.solid(g, { w, h, r: 24, shadow: 128 }), W = w - 16, H = h - 16;
    const view = el(box, `view ${v.window ?? ''}${v.badges?.length ? ' badged' : ''}`, { left: 8, top: 8, width: W, height: H });
    if (v.window) windowed(view, v, ui, W, H);
    else if (ui.data.media[v.file].video) recording(view, v, ui, W, H);
    else screenshot(view, v, ui, W, H);
    if (v.crack !== undefined) shatter(box, w, h, v.crack, ui);
    const spots = [[84, -52, 170], [w - 84, h + 46, 158]];
    (v.badges ?? []).forEach((b, i) => ui.badge(g, b.mark, { x: spots[i][0], y: spots[i][1], d: spots[i][2], t: b.t, move: 9, seed: i + 0.5 }));
    if (v.guest) {
      const o = ui.data.objects[v.guest.mark], k = Math.min(330 / o.w, 270 / o.h), gw = o.w * k, gh = o.h * k, { box: f } = figure(g, o, w - gw * 0.84, h - gh * 0.62, gw, gh);
      ui.each((t) => { f.style.visibility = t >= v.guest.t - 1e-6 ? 'inherit' : 'hidden'; f.style.transform = `translateY(${px(float(t, 0.4, 5))}) scale(${pop(t - v.guest.t).toFixed(4)}) rotate(${(1.8 * Math.sin((t - ui.start) * 1.6)).toFixed(2)}deg)`; });
    }
    if (v.click) ui.cursor(g, 8 + v.click[1] * W, 8 + v.click[2] * H, v.click[0]);
  },

  hub(g, v, ui, { w, h }) {
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 85, n = v.around.length, d = n > 6 ? 136 : 160, wires = ui.wires(g, w, h), color = v.color ?? tint(ui, v.center);
    v.around.forEach((item, i) => {
      const spot = (t) => { const a = -Math.PI / 2 + 0.24 + (i / n) * Math.PI * 2 + (t - ui.start) * 0.13; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
      const [x, y] = spot(ui.start), line = wires.line(cx, cy, x, y, { t: item.t - 0.1, color, width: 6 }), b = ui.badge(g, item.mark, { x, y, d, t: item.t, reveal: item.reveal });
      ui.each((t) => { const [nx, ny] = spot(t); b.place(nx, ny); line.to(cx, cy, nx, ny); });
    });
    ui.badge(g, v.center, { x: cx, y: cy, d: 262, t: ui.start - 1 });
  },

  ring(g, v, ui, { w, h }) {
    const cx = w / 2, cy = h / 2, r = w / 2 - 107, s = ui.wires(g, w, h).svg;
    s.insertAdjacentHTML('beforeend', `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#3a3a3a" stroke-width="2.6" stroke-dasharray="15 11"/>`);
    ui.each((t) => { s.style.transform = `rotate(${((t - ui.start) * 5).toFixed(2)}deg)`; s.style.opacity = clamp((t - ui.start) / 0.3); });
    v.items.forEach((item, i) => { const a = -Math.PI / 2 + (i / v.items.length) * Math.PI * 2; ui.badge(g, item.mark, { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, t: item.t, reveal: item.reveal, move: 5, seed: i }); });
  },

  cluster(g, v, ui, { w, h }) {
    const at = CLUSTER[v.items.length], midX = (Math.max(...at.map((p) => p[0])) + Math.min(...at.map((p) => p[0]))) / 2, midY = (Math.max(...at.map((p) => p[1])) + Math.min(...at.map((p) => p[1]))) / 2;
    v.items.forEach((item, i) => ui.badge(g, item.mark, { x: w / 2 + at[i][0] - midX, y: h / 2 + at[i][1] - midY, d: 222, t: item.t, reveal: item.reveal, move: 8, seed: i * 1.7 }));
  },

  fan(g, v, ui, { w }) {
    const top = 165, below = 680, wires = ui.wires(g, w, 780), n = v.items.length;
    v.under.forEach((item, i) => {
      const x = w / 2 + (i - (v.under.length - 1) / 2) * 250;
      wires.line(w / 2 + (i - (v.under.length - 1) / 2) * 38, top + 90, x, below, { t: item.t - 0.22, color: '#333', width: 3.4 });
      ui.badge(g, item.mark, { x, y: below, d: 200, t: item.t });
    });
    // the middle tile lies on top, so it is drawn last
    v.items.map((item, i) => ({ item, k: i - (n - 1) / 2 })).sort((a, b) => Math.abs(b.k) - Math.abs(a.k)).forEach(({ item, k }) => {
      const tile = ui.solid(g, { x: w / 2 - 139, y: top - 139, w: 278, h: 278, r: 36, shadow: 92 });
      ui.mark(tile, item.mark, 172, { at: item.t });
      ui.each((t) => {
        const left = settle(t - item.t), on = t >= item.t;
        tile.style.visibility = on ? 'inherit' : 'hidden';
        tile.style.transform = `translate(${px(k * 165 * (1 - left))},${px(Math.abs(k) * 44 * (1 - left) + 90 * left)}) rotate(${(k * 19 * (1 - left)).toFixed(2)}deg) scale(${(1 - 0.3 * left).toFixed(3)})`;
      });
    });
  },

  flow(g, v, ui, { w, h }) {
    const n = v.steps.length, d = n > 3 ? 168 : 200, gap = n > 1 ? (h - n * d) / (n - 1) : 0, wires = ui.wires(g, w, h), y = (i) => d / 2 + i * (d + gap);
    const labels = v.steps.map((s) => (s.label ? el(g, 'step', {}, s.label) : null)), room = Math.max(0, ...labels.map((l) => l?.offsetWidth ?? 0));
    const x = (w - (room ? d + 44 + room : d)) / 2 + d / 2;
    v.steps.forEach((step, i) => {
      if (i) wires.line(x, y(i - 1), x, y(i), { t: step.t - 0.24, color: '#555', width: 5, frames: 9 });
      ui.badge(g, step.mark, { x, y: y(i), d, t: step.t, reveal: step.reveal });
      const l = labels[i];
      if (l) {
        l.style.left = px(x + d / 2 + 44); l.style.top = px(y(i) - 44);
        const said = step.said ?? step.t;
        ui.each((t) => { const left = settle(t - said); l.style.opacity = t < said ? 0 : 1 - 0.7 * left; l.style.transform = `translateX(${px(99 * left)})`; });
      }
    });
    if (v.carry) {
      const c = el(g, 'carried', { left: x - 34, top: -34, width: 68, height: 68 });
      ui.mark(c, v.carry, 64);
      ui.each((t) => {
        const last = v.steps.at(-1).t, k = ((t - last - 0.3) / 1.1) % (n - 1), i = Math.floor(k), p = easeInOut(k - i), go = t > last + 0.3;
        c.style.visibility = go ? 'inherit' : 'hidden';
        if (go) { c.style.transform = `translateY(${px(lerp(y(i), y(i + 1), p))})`; c.style.opacity = clamp(Math.sin(Math.PI * (k - i)) * 4); }
      });
    }
  },

  pendant(g, v, ui) {
    const wires = ui.wires(g, 1080, 1020);
    wires.line(540, 900, 540, 130, { t: ui.start - 1, color: '#8a8a8a', width: 13 });
    ui.badge(g, v.from, { x: 540, y: 880, d: 612, t: ui.start - 1, size: 0.6 });
    const b = ui.badge(g, v.item, { x: 540, y: 133, d: 300, t: ui.start - 1, reveal: v.t, size: 0.58 });      // a secret until its name is said
    ui.each((t) => b.place(540 + Math.sin((t - ui.start) * 1.5) * 5, 133));
  },

  swap(g, v, ui, { w, h }) {
    const y = h / 2, from = ui.badge(g, v.from, { x: 155, y, d: 262, t: v.seen }), wires = ui.wires(g, w, h);
    ui.badge(g, v.to, { x: w - 155, y, d: 290, t: v.next, move: 6 });
    wires.line(330, y, w - 350, y, { t: v.t + 0.1, color: '#333', width: 6 });
    wires.svg.insertAdjacentHTML('beforeend', `<path d="M${w - 378} ${y - 26} L${w - 344} ${y} L${w - 378} ${y + 26}" fill="none" stroke="#333" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`);
    const head = wires.svg.lastChild, cross = ui.wires(from.box, 262, 262);
    cross.line(52, 52, 210, 210, { t: v.t, color: '#252525', width: 15, frames: 9 });
    ui.each((t) => {
      const p = t < v.t ? 0 : 1 - settle(t - v.t, 14);
      head.style.opacity = t < v.t + 0.3 ? 0 : 1;
      from.box.querySelector('.mark').style.filter = p > 0.01 ? `grayscale(${p.toFixed(2)}) opacity(${(1 - 0.55 * p).toFixed(2)})` : 'none';
    });
  },

  phones(g, v, ui, { h }) {
    v.files.forEach((f, i) => {
      const box = ui.solid(g, { x: i * 288, y: 0, w: 270, h, r: 46, dark: true, shadow: 96 }), m = ui.data.media[f.mark], view = el(box, 'view', { left: 9, top: 9, width: 252, height: h - 18, borderRadius: 38 });
      if (m.video) { const cam = document.getElementById(`rec-${ui.seed}-${i}`); view.appendChild(cam); const k = Math.max(252 / m.w, (h - 18) / m.h); Object.assign(cam.style, { width: px(m.w * k), height: px(m.h * k), left: px((252 - m.w * k) / 2) }); }
      else Object.assign(view.style, { backgroundImage: `url(${m.src})`, backgroundSize: 'cover', backgroundPosition: 'top' });
      ui.each((t) => { const left = settle(t - f.t); box.style.visibility = t >= f.t ? 'inherit' : 'hidden'; box.style.transform = `translateY(${px(130 * left + float(t, i * 0.9, 9))})`; });
    });
  },

  notes(g, v, ui) {
    const n = v.list.length;
    v.list.forEach((note, i) => {
      const card = ui.solid(g, { x: 0, y: (n - 1) * 34, w: 864, h: 232, r: 40, shadow: i === n - 1 ? 110 : 60 });
      card.dataset.layoutAllowOverlap = card.dataset.layoutAllowOcclusion = '';
      if (note.mark) { const pic = el(card, '', { position: 'absolute', left: 40, top: 48, width: 136, height: 136 }); ui.mark(pic, note.mark, 118); }
      const text = el(card, 'note', { left: note.mark ? 208 : 52 });
      el(text, 'note-title', {}, note.title); if (note.text) el(text, 'note-text', {}, note.text);
      ui.each((t) => {
        const left = settle(t - note.t, 20), deeper = v.list.slice(i + 1).reduce((s, x) => s + (t < x.t ? 0 : 1 - settle(t - x.t, 20)), 0);
        card.style.visibility = t >= note.t ? 'inherit' : 'hidden';
        card.style.transform = `translateY(${px(-150 * left - 34 * deeper)}) scale(${(1 + 0.05 * left - 0.035 * deeper).toFixed(4)})`;
      });
    });
  },

  calendar(g, v, ui, { w, h }) {
    const box = ui.solid(g, { w, h, r: 46, shadow: 125 }), view = el(box, 'view', { left: 8, top: 8, width: w - 16, height: h - 16, borderRadius: 39, background: '#fff' });
    view.dataset.layoutAllowOverlap = '';                        // the days lie on top of each other
    const turns = Math.min(9, Math.max(1, Number(v.day) - 1 || 1)), first = Number(v.day) - turns;
    const sheets = Array.from({ length: turns + 1 }, (_, i) => { const s = el(view, 'sheet', { zIndex: turns - i }); el(s, 'day', {}, String(first + i)); if (v.year) el(s, 'year', {}, String(v.year)); return s; });
    el(view, 'month', {}, v.month);
    // the days are torn off faster and faster, and the last one stays
    ui.each((t) => sheets.forEach((s, i) => {
      const off = v.from + (v.t - v.from) * (1 - settle((i + 1) / FPS * (22 / turns), 26)), p = i === turns ? 0 : easeInOut((t - off) / 0.17);
      s.style.visibility = p < 1 ? 'inherit' : 'hidden';
      s.style.transform = `perspective(1500px) rotateX(${(p * 96).toFixed(1)}deg)`; s.style.filter = p > 0 ? `brightness(${(1 - 0.3 * p).toFixed(3)})` : 'none';
    }));
  },

  meter(g, v, ui, { w, h }) {
    const box = ui.solid(g, { w, h, r: 46, shadow: 120 }), n = v.bars ?? 1;
    if (v.label) el(box, 'meter-label', {}, v.label);
    for (let i = 0; i < n; i++) {
      const top = (v.label ? 128 : (h - n * 130 + 70) / 2) + i * 122 - (n > 1 && v.label ? 8 : 0), track = el(box, 'track', { left: 48, top, width: w - 96, height: 66 }), fill = el(track, 'fill');
      ui.each((t) => { const at = v.t + i * 0.24, k = lerp(v.to, v.from, t < at ? 1 : settle(t - at, 30)); fill.style.width = `${(100 * clamp(k)).toFixed(2)}%`; fill.style.opacity = k > 0.012 ? 1 : 0; });
    }
  },

  price(g, v, ui, { w, h }) {
    const box = ui.solid(g, { w, h, r: 54, shadow: 125 }), num = el(box, 'number', { top: v.label ? 62 : 88 }), split = (s) => /^(\D*)([\d.,]+)(.*)$/.exec(String(s));
    if (v.label) el(box, 'price-label', {}, v.label);
    const a = split(v.from), b = split(v.to), value = (m) => Number(m[2].replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'));
    const rolls = a && b && a[1] === b[1] && a[3] === b[3];
    ui.each((t) => {
      const left = t < v.t ? 1 : settle(t - v.t, 34);
      if (!rolls) { num.textContent = left > 0.5 ? v.from : v.to; num.style.transform = `translateY(${px(left > 0.5 ? -(1 - left) * 120 : left * 120)})`; num.style.opacity = Math.abs(left - 0.5) * 2; return; }
      const n = lerp(value(b), value(a), left), done = left < 0.004;
      num.textContent = done ? v.to : left === 1 ? v.from : b[1] + Math.round(n).toLocaleString(/\.\d{3}\b/.test(a[2] + b[2]) ? 'id-ID' : 'en-US') + b[3];
    });
  },

  prompt(g, v, ui, { w, h }) {
    const box = ui.solid(g, { w, h, r: 56, shadow: 125 }), text = el(box, 'typed'), shown = el(text, 'typed-text'), send = el(box, 'send', { left: w - 138, top: h - 138 });
    send.innerHTML = '<svg viewBox="0 0 100 100"><path d="M50 74V28M29 48L50 27L71 48" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    el(box, 'plus', { left: 50, top: h - 122 }, '+');
    ui.each((t) => {
      const n = v.keys.filter((k) => k <= t).length;
      shown.textContent = v.text.slice(0, n) + (n < v.text.length || Math.floor(t * 2.2) % 2 === 0 ? '▏' : ' ');
      const press = clamp(1 - Math.abs(t - v.sent - 0.06) / 0.13); send.style.transform = `scale(${(1 - 0.18 * press).toFixed(3)})`;
      send.style.background = n ? '#252525' : '#b9b9b9';
    });
    ui.cursor(g, w - 92, h - 84, v.sent);
  },

  files(g, v, ui) {
    v.names.forEach((f, i) => {
      const left0 = (i % 3) * 290, top = Math.floor(i / 3) * 350, box = ui.solid(g, { x: left0, y: top, w: 260, h: 320, r: 34, shadow: 96 });
      el(box, 'fold'); for (let k = 0; k < 3; k++) el(box, 'rule', { top: 92 + k * 34, width: [150, 176, 120][k] });
      const name = el(box, 'ext', {}, f.mark);
      if (f.reveal) ui.each((t) => { name.style.transform = `scale(${pop(t - f.reveal).toFixed(4)})`; });
      ui.each((t) => { const left = settle(t - f.t); box.style.visibility = t >= f.t ? 'inherit' : 'hidden'; box.style.transform = `translateX(${px(150 * left)}) translateY(${px(float(t, i * 0.8, 6))}) rotate(${(5 * left).toFixed(2)}deg)`; });
    });
  },

  bars(g, v, ui, { w, h }) {
    const n = v.rows.length, top = Math.max(...v.rows.map((r) => Math.abs(r.value))), bw = Math.min(210, (w - 60) / n - 44), full = h - 190;
    v.rows.forEach((r, i) => {
      const x = w / 2 + (i - (n - 1) / 2) * (bw + 44) - bw / 2, bar = ui.solid(g, { x, y: h - 90, w: bw, h: 10, r: 26, dark: r.value === top || v.lead === r.name, shadow: 84 });
      const num = el(g, 'bar-number', { left: x - 40, width: bw + 80 }), name = el(g, 'bar-name', { left: x - 40, width: bw + 80, top: h - 66 }, r.name);
      ui.each((t) => {
        const p = t < r.t ? 0 : 1 - settle(t - r.t, 30), tall = Math.max(14, (full * Math.abs(r.value) * p) / top);
        num.style.visibility = t >= r.t ? 'inherit' : 'hidden';
        name.style.opacity = 0.35 + 0.65 * p;                      // the names stand there from the start
        bar.style.height = px(tall); bar.style.top = px(h - 90 - tall); num.style.top = px(h - 90 - tall - 92);
        const digits = (String(r.value).split('.')[1] ?? '').length; num.textContent = (r.value * p).toFixed(digits) + (v.unit ?? '');
      });
    });
  },

  object(g, v, ui, { w, h, k, gap, head }) {
    let x = 0;
    v.items.forEach((item, i) => {
      const o = ui.data.objects[item.mark], ow = o.w * k[i], oh = o.h * k[i], n = v.items.length, { box, body, shade } = figure(g, o, x, head + (h - head - oh) / 2, ow, oh);
      if (n === 1) companions(body, v, ui, ow, oh);
      x += ow + gap;
      ui.each((t) => {
        const on = t >= item.t - 1e-6, sway = 1.6 * Math.sin((t - ui.start) * 1.25 + i * 2), a = v.acts === undefined || t < v.acts ? -1 : t - v.acts;
        let side = 0, y = n > 1 ? float(t, i * 0.7, 7) : 0, turn = sway, s = pop(t - item.t);
        if (a >= 0) {
          if (v.act === 'shake') turn += 15 * Math.exp(-a * 3.4) * Math.sin(a * 31);
          else if (v.act === 'lift') y -= 190 * (1 - settle(a, 34));
          else if (v.act === 'tip') {
            const p = 1 - settle(a, 22); turn += 74 * p + 7 * Math.exp(-a * 6) * Math.sin(a * 26); side = -oh * 0.27 * p; y -= oh * 0.1 * p;
            // lying down, its own shadow would point the wrong way: a plain one takes over
            shade.style.opacity = 1 - clamp(p * 3); box.style.filter = `drop-shadow(${px(26 * p)} ${px(26 * p)} ${px(20 * p)} rgba(0,0,0,${(0.38 * p).toFixed(3)}))`;
          }
          else { const p = clamp(a / 0.42); y -= 62 * Math.sin(Math.PI * p); turn += 7 * Math.sin(Math.PI * p); s *= 1 + 0.07 * Math.sin(Math.PI * p); }
        }
        box.style.visibility = on ? 'inherit' : 'hidden';
        box.style.transform = `translate(${px(side)},${px(y)}) scale(${s.toFixed(4)})`;
        body.style.transform = `rotate(${turn.toFixed(2)}deg)`;
      });
    });
    const spots = [[20, 30, 164], [w - 14, h - 26, 164]];
    (v.badges ?? []).forEach((b, i) => ui.badge(g, b.mark, { x: spots[i][0], y: spots[i][1], d: spots[i][2], t: b.t, move: 9, seed: i + 0.5 }));
  },

  tile(g, v, ui, { w, h }) {
    const box = ui.solid(g, { w, h, r: 78, shadow: 125 }), jump = ui.reveal(ui.mark(box, v.mark, w * 0.6), v.reveal, 24);
    ui.each((t) => { box.style.transform = `scale(${jump(t).toFixed(4)})`; });
  },

  draw(g, v, ui, size) { ui.at = v.at; v.paint(g, ui, size); },
};

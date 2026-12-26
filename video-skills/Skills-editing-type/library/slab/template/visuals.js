// Draws the pictures of slab.js. Everything solid is lit the same way: from the top left, with one long soft shadow.
// Each function gets its box (g), its picture with times (v) and the drawing tools (ui), and registers what moves.
import { FPS, clamp, easeInOut, float, lerp, pop, settle } from './motion.js';
import { ABOVE, CLUSTER, isFigure, isWhole, plateOf, spotOf } from './slab.js';
import { picture } from './assets/tech/pictures.js';
import { findPhrases, screenWindow } from './assets/tech/screen.js';
import { FILE_TONE, TONE, TONES, levelTone } from './colours.js';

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

/* ------------------------------------------------------------ the 3D models */

let world = null;
/** The studio that draws the models (world.js), handed over by the stage. */
export const useWorld = (w) => { world = w; };
/** A model in a box w x h. play: {t: when it comes, act: when its word is said, state(now): what a part of an act is told, auto: false: the caller paints it, off: not seen now}. */
export function solidThing(parent, id, w, h, ui, play = {}, more = {}) {
  const p = { t: ui.start - 1, act: ui.start + 0.35, auto: true, ...play }, m = world.mount(parent, id, w, h, { seed: ui.seed * 1.3 + (ui.count = (ui.count ?? 0) + 1), ...more });
  m.play = p; m.draw = (now) => { if (now >= p.t - 0.02 && !p.off) m.paint(now - ui.start, now - p.t, now - p.act, p.state?.(now)); };
  if (p.auto) ui.each(m.draw);
  return m;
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

const TONE_EDGE = 'inset 4px 4px 4px -1px rgba(255,255,255,.5), inset -4px -4px 4px -1px rgba(0,0,0,.24)';

/** The tools a picture draws with. `each` runs a function on every frame the scene is on screen, `note` gives advice in the build. */
export function tools({ data, each, start, end, index, note, wrong }) {
  const ui = { data, each, start, end, note, wrong, el, settle, pop, clamp, lerp, easeInOut, random };

  /** A white (or dark, or coloured: tone) body with an edge and a shadow. */
  ui.solid = (g, { x = 0, y = 0, w, h, r = 24, dark = false, tone, edge = false, name = 'a card', shadow = clamp(Math.min(w, h) * 0.42, 70, 130) }) => {
    const box = el(g, `solid${dark ? ' dark' : ''}`, { left: x, top: y, width: w, height: h, borderRadius: r, boxShadow: `${dark || tone ? (tone ? TONE_EDGE : DARK_EDGE) : EDGE}, ${cast(shadow)}` });
    if (tone) box.style.background = tone;
    if (!edge) box.dataset.whole = name;                                          // the page refuses to be built when it is cut off (inspect() in stage.js)
    return box;
  };
  /** A line or a paragraph that has to fit its box: the build stops when it does not. */
  ui.fit = (parent, cls, css, text) => { const d = el(parent, cls, css, text); d.dataset.fit = text; return d; };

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
    if (m.type === 'object') size *= 1.12;                                         // an object is as large as a logo looks, and always whole
    const box = el(parent, 'mark', { width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 });
    if (m.type === 'logo') { box.style.backgroundImage = `url(${m.src})`; if (m.tile) box.style.borderRadius = '23%'; }
    if (m.model) { const k = size / Math.max(m.w, m.h), w = m.w * k, h = m.h * k; solidThing(el(box, '', { position: 'absolute', left: (size - w) / 2, top: (size - h) / 2, width: w, height: h }), m.model, w, h, ui, { t: o.at ?? start - 1, act: o.act ?? o.at ?? start + 0.35 }, { shadow: false }); }
    else if (m.type === 'object') Object.assign(box.style, { backgroundImage: `url(${m.src})`, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' });
    if (m.type === 'picture') Object.assign(box.style, { backgroundImage: `url(${m.src})`, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' });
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

  /** A round badge with its middle at (x, y), or a square tile (tilt: degrees it leans). It lands at t, or is there and
   *  clears up at reveal. edge: it may run off the screen. Returns {box, place(x, y)}. */
  ui.badge = (g, id, { x, y, d = 212, t = start, reveal, size = 0.6, move = 0, seed = 0, tilt, edge }) => {
    const square = tilt !== undefined, box = ui.solid(g, { x: x - d / 2, y: y - d / 2, w: d, h: d, r: square ? d * 0.13 : d / 2, shadow: d * 0.42, edge, name: id });
    const jump = ui.reveal(ui.mark(box, id, d * size * (data.marks[id]?.tile ? 0.94 : 1), { at: t, act: reveal }), reveal, d * 0.075);
    let dx = 0, dy = 0;
    each((now) => {
      const on = now >= t - 1e-6;
      box.style.visibility = on ? 'inherit' : 'hidden';
      if (on) box.style.transform = `translate(${px(dx)},${px(dy + (move ? float(now, seed, move) : 0))}) scale(${(pop(now - t) * jump(now)).toFixed(4)})${square ? ` rotate(${(tilt + 2.2 * Math.sin((now - start) * 1.1 + seed)).toFixed(2)}deg)` : ''}`;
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
      line(x1, y1, x2, y2, { t = start, color = TONE.azure, width = 6, frames = 11 } = {}) {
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

/** The colour of the paper of a page: the pixel most of its left edge has. */
function ground(im) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 1; c.height = 24;
  g.drawImage(im, 0, 0, im.naturalWidth * 0.02, im.naturalHeight, 0, 0, 1, 24);
  const d = g.getImageData(0, 0, 1, 24).data, seen = {};
  for (let i = 0; i < d.length; i += 4) { const k = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`; seen[k] = (seen[k] ?? 0) + 1; }
  return Object.entries(seen).sort((a, b) => b[1] - a[1])[0][0];
}

function screenshot(view, v, ui, W, H) {
  const m = ui.data.media[v.file], im = picture(m.src), ph = (W * im.naturalHeight) / im.naturalWidth;
  // on a page in a phone's width the lines at the upper and lower edge fade out instead of being cut in half
  const sheet = m.phone ? el(view, 'fades') : view, page = el(sheet, 'page', { width: W, height: ph, backgroundImage: `url(${m.src})` });
  if (m.phone) view.style.backgroundColor = ground(im);
  const boxes = (words) => spotOf(m, words, findPhrases).map((b) => ({ x: b.x * W, y: b.y * ph, w: b.w * W, h: b.h * ph }));
  const stop = (t, x, y, z) => ({ t, z, x: clamp(x * z - W / 2, 0, W * z - W), y: clamp(y * z - H * 0.47, 0, Math.max(0, ph * z - H)) });
  const read = ([words, t]) => {
    const bs = boxes(words), x0 = Math.min(...bs.map((b) => b.x)), x1 = Math.max(...bs.map((b) => b.x + b.w)), z = clamp((v.text ?? 50) / bs[0].h, 1, Math.max(1, Math.min(3.6, (W * 0.88) / (x1 - x0))));
    const high = bs[0].h * (m.phone ? 1 : z);                                      // a page in a phone's width is not moved closer to
    if (high < 24) ui.note(`"${words}" is only ${Math.round(high)} px high when it is read. ${m.phone ? "Move in with zoom: [['kata', x, y, 2]]" : 'Focus on fewer of its words'}.`);
    // a little further off if that shows the lines round it from their first letter to their last
    const mid = (bs[0].y + bs.at(-1).y + bs.at(-1).h) / 2, whole = (near) => (m.lines ?? []).map((l) => ({ x: l.x * W, y: l.y * ph, w: l.w * W, h: l.h * ph }))
      .filter((l) => (m.phone || (l.x < x1 && l.x + l.w > x0)) && (near ? l.y + l.h > mid - (H * 0.47) / near && l.y < mid + (H * 0.53) / near : bs.some((b) => Math.abs(b.y - l.y) < 1)))
      .reduce(([a, b], l) => [Math.min(a, l.x), Math.max(b, l.x + l.w)], [x0, x1]);
    if (m.phone) return stop(t, W / 2, mid, 1);                                    // laid out for this width: nothing is cut off at its sides
    for (const lines of [(k) => whole(k), () => whole()]) for (let k = z; k >= 1 && bs[0].h * k >= Math.min(26, bs[0].h * z); k *= 0.97) {
      const [a, b] = lines(k);
      if ((b - a) * k <= W * 0.93) return stop(t, (a + b) / 2, mid, k);
    }
    const s = stop(t, (x0 + x1) / 2, mid, z), cut = `the line with "${words}" runs on past the edge of the slab`;
    if (m.narrow) ui.wrong(`${cut}. Show it in a phone's width, where lines are whole: ${m.narrow.join(', ')}.`); else ui.note(`${cut}. Focus on a shorter line, or ask for a narrower screenshot.`);
    if (x0 * z < s.x - 1 || x1 * z > s.x + W + 1) ui.wrong(`"${words}" does not fit on the slab in a size that reads. Focus on fewer of its words.`);
    return s;
  };
  for (const [words, t] of v.select ?? []) for (const [i, b] of boxes(words).entries()) opens(el(page, `selected${isDark(im, spotOf(m, words, findPhrases)[i]) ? ' turned' : ''}`, { left: b.x - b.h * 0.12, top: b.y - b.h * 0.14, width: b.w + b.h * 0.24, height: b.h * 1.28 }), t, ui);
  /** A close look at a spot: what is written there stands in it whole. When it does not, the nearest place where it does is named. */
  const close = ([t, x, y, z]) => {
    const cut = (s) => (m.lines ?? []).filter((l) => { const a = l.x * W * s.z - s.x, b = a + l.w * W * s.z, mid = (l.y + l.h / 2) * ph * s.z - s.y; return mid > H * 0.05 && mid < H * 0.95 && ((a < 16 && b > 5) || (a < W - 5 && b > W - 16)); });      // with a little room: a label has a frame
    const s = stop(t, x * W, y * ph, z), bad = cut(s);
    if (bad.length) {
      let better;
      for (let k = z; k >= 1 && !better; k -= 0.05) for (let d = 0; d < 0.4 && !better; d += 0.02) better = [x + d, x - d].filter((u) => u > 0 && u < 1).map((u) => [u, k]).find(([u, n]) => !cut(stop(t, u * W, y * ph, n)).length);
      const say = `zoom cuts through ${bad.slice(0, 3).map((l) => `"${l.text}"`).join(', ')} at the side of the slab. ${better ? `Whole: x ${better[0].toFixed(2)}, y ${y}, ${better[1].toFixed(2)} times.` : 'Move to a place where the lines are whole.'}`;
      if (m.phone || m.narrow) ui.wrong(say); else ui.note(say);
    }
    return s;
  };
  if (!v.focus && !v.select && !v.zoom && !v.click && v.crack === undefined && (m.lines?.length ?? 0) >= 8) ui.wrong(`a whole page of text, and nothing on it is pointed at, so it only fills the screen. Show the words that prove the sentence: focus: [['words on it', 'kata']]. What stands where: slab.mjs read <dir> ${v.file}`);
  const stops = [...(v.focus ?? []).map(read), ...(v.select ?? []).map(read), ...(v.zoom ?? []).map(close)].sort((a, b) => a.t - b.t);
  const whole = { x: 0, y: 0, z: 1 }, [first] = stops, wait = first ? first.t - ui.start : 0, room = Math.max(0, ph - H), long = ui.end - ui.start;
  // a page that is read right away is close from the cut; one that is read later comes closer until then
  const near = Math.max(0.55, 0.85 * clamp(1 - (wait - 0.3) / 1.2));
  ui.each((t) => {
    const k = clamp((t - ui.start) / long), c = camera(first ? between(whole, first, near + (1 - near) * 0.22 * clamp((t - ui.start) / Math.max(0.5, wait)) ** 1.5) : whole, stops, t);
    // nothing to read: the page scrolls, or comes a little closer when all of it is already on the slab
    const go = !first && v.still !== true && room > 70 ? Math.min(room, 95 * long) * (k * k * (3 - 2 * k)) : 0, z = c.z * (1 + (!first && room < 3 ? 0 : 0.045) * k);
    // it comes closer round what is read, and at an edge of the page round that edge, so no letter is pushed out of the slab
    const still = (from, room, all) => { const q = room * clamp(from / Math.max(1, all * c.z - room)); return (q + from) * (z / c.z) - q; };
    page.style.transform = `translate(${px(-still(c.x, W, W))},${px(-go - (first ? (H * 0.47 + c.y) * (z / c.z) - H * 0.47 : still(c.y, H, ph)))}) scale(${z.toFixed(4)})`;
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
  if (size < 31) ui.wrong(`the text in "${v.title}" is ${Math.round(size)} px high, a phone needs 32: at most 38 characters a line, 9 lines.`);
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

/** An object with its shadow, w x h pixels. body turns, box moves; what is put into the body goes along with it. A 3D model plays its part at play.act (solidThing). */
export function figure(g, o, x, y, w, h, ui, play) {
  const box = el(g, 'thing', { left: x, top: y, width: w, height: h }), body = el(box, 'thing-turn'), k = w / o.w;
  if (o.model) { const m = solidThing(body, o.model, w, h, ui, play); el(body, 'thing-body').dataset.whole = o.model; return { box, body, shade: m.shade, model: m }; }
  const shade = el(body, 'thing-cast', { width: (o.w + o.room) * k, height: (o.h + o.room) * k, backgroundImage: `url(${o.cast})` });
  el(body, 'thing-body', { backgroundImage: `url(${o.src})` }).dataset.whole = o.src.replace(/^.*\/|\.\w+$/g, '');
  return { box, body, shade };
}

/** An object that breaks: its own picture in pieces round one point, which spring apart a little and stay so. */
function shards(body, o, w, h, t0, ui, model) {
  const R = random(ui.seed + 61), rays = 11, cx = 0.46 + 0.08 * R(), cy = 0.44 + 0.1 * R(), turns = Array.from({ length: rays }, (_, i) => ((i + 0.6 * R()) / rays) * Math.PI * 2), at = (i, r) => { const a = turns[i % rays]; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  const parts = turns.flatMap((a, i) => { const near = 0.14 + 0.16 * R(), far = near + 0.14 + 0.14 * R(), mid = a + Math.PI / rays; return [[0, near], [near, far], [far, 1.6]].map(([r0, r1], k) => ({ way: [...(r0 ? [at(i, r0), at(i + 1, r0)] : [[cx, cy]]), at(i + 1, r1), at(i, r1)], x: Math.cos(mid) * w * (0.018 + 0.036 * k + 0.02 * R()), y: Math.sin(mid) * h * (0.018 + 0.036 * k + 0.02 * R()), turn: 7 * (R() - 0.5) })); });
  if (model) {                                                                    // the model is drawn on, and cut into its pieces on a sheet over it
    const over = document.createElement('canvas'), { room } = model, W = w + 2 * room, H = h + 2 * room, c = over.getContext('2d'); over.className = 'thing-solid'; over.width = Math.round(W); over.height = Math.round(H); Object.assign(over.style, { position: 'absolute', left: px(-room), top: px(-room), width: px(W), height: px(H) }); body.appendChild(over);
    return void ui.each((t) => { const on = t >= t0 - 1e-6, p = on ? 1 - settle(t - t0, 9) : 0; model.body.style.visibility = on ? 'hidden' : 'inherit'; over.style.visibility = on ? 'inherit' : 'hidden'; if (!on || model.body.width < 2) return; c.clearRect(0, 0, W, H); for (const s of parts) { c.save(); c.translate(room + s.x * p, room + s.y * p); c.translate(w * cx, h * cy); c.rotate((s.turn * p * Math.PI) / 180); c.translate(-w * cx, -h * cy); c.beginPath(); s.way.forEach(([u, v]) => c.lineTo(u * w, v * h)); c.closePath(); c.save(); c.clip(); c.drawImage(model.body, -room, -room, W, H); c.restore(); c.globalCompositeOperation = 'source-atop'; c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.5; c.stroke(); c.restore(); } });
  }
  const whole = body.querySelectorAll('.thing-body, .thing-cast'), pct = ([u, v]) => `${(100 * u).toFixed(1)}% ${(100 * v).toFixed(1)}%`;
  for (const s of parts) s.d = el(body, 'thing-body', { backgroundImage: `url(${o.src})`, clipPath: `polygon(${s.way.map(pct).join(', ')})`, filter: 'drop-shadow(5px 6px 3px rgba(0,0,0,.28))' });
  ui.each((t) => { const on = t >= t0 - 1e-6, p = on ? 1 - settle(t - t0, 9) : 0; whole.forEach((d) => { d.style.visibility = on && d.classList.contains('thing-body') ? 'hidden' : 'inherit'; }); for (const s of parts) { s.d.style.visibility = on ? 'inherit' : 'hidden'; s.d.style.transform = `translate(${px(s.x * p)},${px(s.y * p)}) rotate(${(s.turn * p).toFixed(2)}deg)`; } });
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

/** Who a picture is about: the mascot itself or a badge, standing on (x, foot), size pixels large. */
function subject(g, id, x, foot, size, ui) {
  if (!isFigure(id)) return void ui.badge(g, id, { x, y: foot - size * 0.42, d: size * 0.84, t: ui.start - 1 });
  const o = ui.data.objects[id], k = size / Math.max(o.w, o.h), { box } = figure(g, o, x - (o.w * k) / 2, foot - o.h * k, o.w * k, o.h * k, ui);
  ui.each((t) => { box.style.transform = `rotate(${(2 * Math.sin((t - ui.start) * 1.5)).toFixed(2)}deg)`; });
}

/** A white plate with a few words, a link of a chain. Its middle is at (x, y). */
function plate(g, text, x, y, { t, reveal }, ui, seed = 0) {
  const words = el(g, 'plate', {}, text), w = words.offsetWidth + 96, h = 128, box = ui.solid(g, { x: x - w / 2, y: y - h / 2, w, h, r: 26, name: text });
  box.appendChild(words);
  const jump = ui.reveal(words, reveal, 11);
  ui.each((now) => { box.style.visibility = now >= t - 1e-6 ? 'inherit' : 'hidden'; box.style.transform = `translateY(${px(float(now, seed, 5))}) scale(${(pop(now - t) * jump(now)).toFixed(4)})`; });
}

/** Words that would be too small on a square tile, on a coloured label as wide as they are. Moves like a badge: place(x, y). */
function tagged(g, text, { x, y, t, reveal, tone, tilt = 0, seed = 0 }, ui) {
  const size = Math.min(52, 300 / (text.length * 0.54)), h = 92, words = el(g, 'act-word', { fontSize: size, lineHeight: `${h}px` }, text), w = words.offsetWidth + 60, box = ui.solid(g, { x: x - w / 2, y: y - h / 2, w, h, r: 30, tone, shadow: 74, name: text });
  Object.assign(words.style, { left: 0, top: 0, width: px(w) }); box.appendChild(words);
  if (size < 30) ui.wrong(`"${text}" is too long for a label. One to three words name the thing.`);
  const jump = ui.reveal(words, reveal, 11); let dx = 0, dy = 0;
  ui.each((now) => { const on = now >= t - 1e-6; box.style.visibility = on ? 'inherit' : 'hidden'; if (on) box.style.transform = `translate(${px(dx)},${px(dy)}) scale(${(pop(now - t) * jump(now)).toFixed(4)}) rotate(${(tilt * 0.4 + 2.2 * Math.sin((now - ui.start) * 1.1 + seed)).toFixed(2)}deg)`; });
  return { box, place(nx, ny) { dx = nx - x; dy = ny - y; } };
}

/** A picture of the user, whole, in a box w x h. */
function shot(parent, file, css, ui) {
  const d = el(parent, 'shot', { ...css, backgroundImage: `url(${ui.data.media[file].src})` }); d.dataset.whole = file; return d;
}

/** A card with a heading, a number at its right and a text or a picture below, for versus. */
function side(g, v, { x = 0, y = 0, w = 864, h }, dark, ui) {
  const box = ui.solid(g, { x, y, w, h, r: 34, dark, tone: dark ? '#0f9d66' : undefined, shadow: 118, name: v.title }), small = w < 800, edge = small ? 28 : 46, left = v.mark ? edge + 86 : edge;
  if (v.mark) ui.mark(el(box, '', { position: 'absolute', left: edge - 6, top: 36, width: 66, height: 66 }), v.mark, 62, { ink: dark ? '#ffffff' : undefined });
  const note = v.note === undefined ? null : el(box, 'side-note', { right: edge }, String(v.note)), room = w - left - (note ? note.offsetWidth + 30 : 0) - edge;
  ui.fit(box, 'side-title', { left, width: room, ...(small ? { fontSize: 42 } : {}) }, v.title);
  if (v.picture) { shot(box, v.picture, { left: 16, top: 116, width: w - 32, height: h - 132 }, ui); return { box, note }; }
  if (v.text) { const text = ui.fit(box, 'side-text', { height: h - 134 }, v.text); return { box, note, text }; }
  return { box, note };
}

/** One page of a web site at a moment: p says how far its type, its colours and its layout have been designed, 0 to 1. */
function webPage(view, title, W, H, seed) {
  const mix = (a, b, p) => `rgb(${a.map((c, i) => Math.round(lerp(c, b[i], p))).join(',')})`, box = (cls, css) => el(view, cls, { position: 'absolute', ...css });
  const sky = box('', { left: 0, top: 0, width: W, height: H }), hero = box('', { left: 0, top: 0, width: W }), bar = box('', { left: 0, top: 0, width: W, height: 58, background: '#fff' });
  [0, 1, 2].forEach((i) => el(bar, '', { position: 'absolute', left: 24 + i * 30, top: 21, width: 17, height: 17, borderRadius: 9, background: '#d5d5d5' }));
  el(bar, '', { position: 'absolute', left: W * 0.24, top: 13, width: W * 0.52, height: 32, borderRadius: 16, background: '#ececec' });
  const head = box('site-title', { zIndex: 2 }), lines = [0, 1].map(() => box('', { height: 12, borderRadius: 6 })), button = box('', { borderRadius: 40 }), cards = [0, 1, 2].map(() => box('', {})), dots = cards.map((c) => el(c, '', { position: 'absolute', borderRadius: '50%' })), rules = cards.map((c) => [0, 1].map(() => el(c, '', { position: 'absolute', height: 10, borderRadius: 5 })));
  head.textContent = title; head.dataset.fit = title;
  const flat = Math.min(66, (W - 130) / (title.length * 0.5));                    // as large as it can be on one line
  return ({ type, color, layout }) => {
    const L = (a, b, p = layout) => px(lerp(a, b, p)), hue = seed * 9;
    // colours: the violet haze every template has, then paper, ink and one strong colour
    sky.style.background = mix([255, 255, 255], [244, 239, 228], color);
    hero.style.height = L(350, H); hero.style.background = `linear-gradient(120deg, ${mix([118 + hue, 92, 246], [244, 239, 228], color)}, ${mix([96, 150 + hue, 250], [244, 239, 228], color)})`;
    // type: a polite centred line, then a headline
    Object.assign(head.style, { left: L(60, 44), top: L(118, 104), width: L(W - 120, W * 0.6), height: L(76, 330), fontSize: px(lerp(lerp(Math.min(46, flat), flat, type), 94, type * layout)), fontWeight: Math.round(lerp(520, 850, type)), letterSpacing: `${lerp(-0.01, -0.055, type).toFixed(3)}em`, lineHeight: lerp(1.3, 0.96, type).toFixed(3), color: mix([255, 255, 255], [31, 42, 36], color), textAlign: layout < 0.5 ? 'center' : 'left', whiteSpace: layout < 0.02 ? 'nowrap' : 'normal' });
    lines.forEach((d, i) => Object.assign(d.style, { left: L(W / 2 - [210, 150][i], 48), top: L(212 + i * 26, 448 + i * 28), width: L([420, 300][i], [330, 250][i]), background: mix([225, 222, 255], [120, 124, 112], color) }));
    Object.assign(button.style, { left: L(W / 2 - 85, 48), top: L(272, 516), width: L(170, 210), height: L(48, 64), background: mix([255, 255, 255], [214, 74, 38], color) });
    cards.forEach((c, i) => {
      const w = (W - 120 - 48) / 3, to = [[W * 0.62, 58, W * 0.38, H * 0.56], [W * 0.62, 58 + H * 0.56, W * 0.19, H * 0.44], [W * 0.81, 58 + H * 0.56, W * 0.19, H * 0.44]][i], tone = [[31, 74, 58], [232, 178, 64], [214, 74, 38]][i];
      Object.assign(c.style, { left: L(60 + i * (w + 24), to[0]), top: L(390, to[1]), width: L(w, to[2]), height: L(190, to[3]), borderRadius: L(20, 0), background: mix([255, 255, 255], tone, color), boxShadow: `0 6px 22px rgba(60,50,120,${(0.16 * (1 - layout)).toFixed(3)})` });
      Object.assign(dots[i].style, { left: L(26, to[2] * 0.2), top: L(26, to[3] * 0.24), width: L(48, to[2] * 0.6), height: L(48, to[2] * 0.6), background: mix([150 + hue, 130, 250], tone.map((x) => Math.min(255, x * 1.35 + 26)), color) });
      rules[i].forEach((r, k) => Object.assign(r.style, { left: 26, top: 100 + k * 26, width: [w * 0.62, w * 0.44][k], background: '#dcdcea', opacity: 1 - layout }));
    });
  };
}

/* ------------------------------------------------------------ all pictures */

/** The colour of the lines from a subject: that of its logo. The mascot's logo has none of its own. */
const tint = (ui, id) => (/^cla(ude|wd)/.test(id) ? '#d97757' : ui.data.marks[id]?.line ?? TONE.azure);

export const DRAW = {
  slab(g, v, ui, { w, h }) {
    if (v.from) {                                                                 // whose screen it is, or who works on it, stands above on a line
      ui.wires(g, w, 300).line(w / 2, 150, w / 2, ABOVE + 20, { t: ui.start - 1, color: tint(ui, v.from), width: 6 });
      subject(g, v.from, w / 2, ABOVE - 46, 236, ui);
      g = el(g, '', { position: 'absolute', left: 0, top: ABOVE, width: w, height: h - ABOVE }); h -= ABOVE;
    }
    const box = ui.solid(g, { w, h, r: 24, shadow: 128 }), W = w - 16, H = h - 16;
    const view = el(box, `view ${v.window ?? ''}${v.badges?.length ? ' badged' : ''}`, { left: 8, top: 8, width: W, height: H });
    if (v.window) windowed(view, v, ui, W, H);
    else if (ui.data.media[v.file].video) recording(view, v, ui, W, H);
    else screenshot(view, v, ui, W, H);
    if (v.crack !== undefined) shatter(box, w, h, v.crack, ui);
    else if (isWhole(v, ui.data.media[v.file])) ui.each((t) => { box.style.transform = `scale(${(1 + 0.028 * clamp((t - ui.start) / (ui.end - ui.start))).toFixed(4)})`; });      // shown whole, so the slab comes closer instead of the picture
    const spots = [[84, -52, 170], [w - 84, h + 46, 158]];
    (v.badges ?? []).forEach((b, i) => ui.badge(g, b.mark, { x: spots[i][0], y: spots[i][1], d: spots[i][2], t: b.t, move: 9, seed: i + 0.5 }));
    if (v.guest) {
      const o = ui.data.objects[v.guest.mark], k = Math.min(330 / o.w, 270 / o.h), gw = o.w * k, gh = o.h * k, { box: f } = figure(g, o, w - gw * 0.84, h - gh * 0.62, gw, gh, ui, { t: v.guest.t, act: v.guest.t + 0.2 });
      ui.each((t) => { f.style.visibility = t >= v.guest.t - 1e-6 ? 'inherit' : 'hidden'; f.style.transform = `translateY(${px(float(t, 0.4, 5))}) scale(${pop(t - v.guest.t).toFixed(4)}) rotate(${(1.8 * Math.sin((t - ui.start) * 1.6)).toFixed(2)}deg)`; });
    }
    if (v.click) ui.cursor(g, 8 + v.click[1] * W, 8 + v.click[2] * H, v.click[0]);
  },

  hub(g, v, ui, { w, h }) {
    const cx = w / 2, cy = h / 2, n = v.around.length, d = n > 6 ? 136 : n > 5 ? 158 : 176, r = Math.min(w, h) / 2 - 95, wires = ui.wires(g, w, h), color = v.color ?? tint(ui, v.center);
    v.around.forEach((item, i) => {
      const spot = (t) => { const a = -Math.PI / 2 + 0.24 + (i / n) * Math.PI * 2 + (t - ui.start) * 0.13; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
      const [x, y] = spot(ui.start), line = wires.line(cx, cy, x, y, { t: item.t - 0.1, color, width: 6 }), m = ui.data.marks[item.mark], tilt = [-4, 5, 13, -11, 3, -7, 9, -3][i % 8], b = m.type === 'text' && m.text.length > 3 ? tagged(g, m.text, { x, y, t: item.t, reveal: item.reveal, tone: TONES[i % 6], tilt, seed: i }, ui) : ui.badge(g, item.mark, { x, y, d, t: item.t, reveal: item.reveal, size: 0.66, tilt, seed: i });
      const spark = el(g, 'act-bit', { left: -13, top: -13, width: 26, height: 26, borderRadius: '50%', background: TONES[i % 6] }), said = item.reveal ?? item.t;
      ui.each((t) => { const [nx, ny] = spot(t), u = (t - said + 0.3) / 0.34; b.place(nx, ny); line.to(cx, cy, nx, ny); spark.style.visibility = u > 0 && u < 1 ? 'inherit' : 'hidden'; spark.style.transform = `translate(${px(lerp(cx, nx, u))},${px(lerp(cy, ny, u))})`; });
    });
    ui.badge(g, v.center, { x: cx, y: cy, d: 262, t: ui.start - 1 });
  },

  ring(g, v, ui, { w, h }) {
    const cx = w / 2, cy = h / 2, r = w / 2 - 107, s = ui.wires(g, w, h).svg;
    s.insertAdjacentHTML('beforeend', `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${TONE.azure}" stroke-width="4" stroke-dasharray="15 11"/>`);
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
      wires.line(w / 2 + (i - (v.under.length - 1) / 2) * 38, top + 90, x, below, { t: item.t - 0.22, color: TONES[i % 6], width: 5 });
      ui.badge(g, item.mark, { x, y: below, d: 200, t: item.t });
    });
    // the middle tile lies on top, so it is drawn last
    v.items.map((item, i) => ({ item, k: i - (n - 1) / 2 })).sort((a, b) => Math.abs(b.k) - Math.abs(a.k)).forEach(({ item, k }) => {
      const tile = ui.solid(g, { x: w / 2 - 139, y: top - 139, w: 278, h: 278, r: 36, shadow: 92 });
      ui.mark(tile, item.mark, 172, { at: item.t });
      ui.each((t) => {
        const left = settle(t - item.t), on = t >= item.t;
        tile.style.visibility = on ? 'inherit' : 'hidden';
        tile.style.transform = `translate(${px(k * 252 * (1 - left))},${px(Math.abs(k) * 44 * (1 - left) + 90 * left)}) rotate(${(k * 19 * (1 - left)).toFixed(2)}deg) scale(${(1 - 0.3 * left).toFixed(3)})`;
      });
    });
  },

  flow(g, v, ui, size) {
    const { w, h } = size;
    const n = v.steps.length, { d, gap } = size, wires = ui.wires(g, w, h), y = (i) => d / 2 + i * (d + gap);
    const labels = v.steps.map((s) => (s.label ? el(g, 'step', {}, s.label) : null)), room = Math.max(0, ...labels.map((l) => l?.offsetWidth ?? 0));
    const x = (w - (room ? d + 44 + room : d)) / 2 + d / 2;
    v.steps.forEach((step, i) => {
      if (i) wires.line(x, y(i - 1), x, y(i), { t: step.reveal === undefined ? step.t - 0.24 : ui.start - 1, color: TONES[(i - 1) % 6], width: 6, frames: 9 });
      if (plateOf(step.mark)) plate(g, plateOf(step.mark), x, y(i), step, ui, i);
      else if (isFigure(step.mark)) {
        const o = ui.data.objects[step.mark], k = (d * 1.18) / Math.max(o.w, o.h), { box } = figure(g, o, x - (o.w * k) / 2, y(i) - (o.h * k) / 2, o.w * k, o.h * k, ui, { t: step.t, act: step.reveal ?? step.t + 0.2 }), jump = ui.reveal(box, step.reveal, 14);
        ui.each((t) => { box.style.visibility = t >= step.t - 1e-6 ? 'inherit' : 'hidden'; box.style.transform = `translateY(${px(float(t, i * 0.6, 5))}) scale(${(pop(t - step.t) * jump(t)).toFixed(4)})`; });
      } else ui.badge(g, step.mark, { x, y: y(i), d, t: step.t, reveal: step.reveal });
      const l = labels[i];
      if (l) {
        l.style.left = px(x + d / 2 + 44); l.style.top = px(y(i) - 44);
        const said = step.said ?? step.t;
        ui.each((t) => { const left = settle(t - said); l.style.opacity = t < said ? 0 : 1 - 0.7 * left; l.style.transform = `translateX(${px(99 * left)})`; });
      }
    });
    if (v.carry) {
      const c = el(g, 'carried', { left: x - 34, top: -34, width: 68, height: 68 }); g.insertBefore(c, wires.svg.nextSibling); c.dataset.layoutAllowOcclusion = '';      // it travels behind the steps
      ui.mark(c, v.carry, 64);
      ui.each((t) => {
        const last = v.steps.at(-1).said, k = ((t - last - 0.3) / 1.1) % (n - 1), i = Math.floor(k), p = easeInOut(k - i), go = t > last + 0.3;
        c.style.visibility = go ? 'inherit' : 'hidden';
        if (go) { c.style.transform = `translateY(${px(lerp(y(i), y(i + 1), p))})`; c.style.opacity = clamp(Math.sin(Math.PI * (k - i)) * 4); }
      });
    }
  },

  pendant(g, v, ui) {
    const wires = ui.wires(g, 1080, 1020);
    wires.line(540, 900, 540, 130, { t: ui.start - 1, color: tint(ui, v.from), width: 11 });
    ui.badge(g, v.from, { x: 540, y: 880, d: 612, t: ui.start - 1, size: 0.6, edge: true });
    const b = ui.badge(g, v.item, { x: 540, y: 133, d: 276, t: ui.start - 1, reveal: v.t, size: 0.64, tilt: 0 });      // a secret until its name is said
    ui.each((t) => b.place(540 + Math.sin((t - ui.start) * 1.5) * 5, 133));
  },

  swap(g, v, ui, { w, h }) {
    const y = h / 2, from = ui.badge(g, v.from, { x: 155, y, d: 262, t: v.seen }), wires = ui.wires(g, w, h);
    ui.badge(g, v.to, { x: w - 155, y, d: 290, t: v.next, move: 6 });
    wires.line(330, y, w - 350, y, { t: v.t + 0.1, color: TONE.emerald, width: 8 });
    wires.svg.insertAdjacentHTML('beforeend', `<path d="M${w - 378} ${y - 26} L${w - 344} ${y} L${w - 378} ${y + 26}" fill="none" stroke="${TONE.emerald}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`);
    const head = wires.svg.lastChild, cross = ui.wires(from.box, 262, 262);
    cross.line(52, 52, 210, 210, { t: v.t, color: TONE.coral, width: 17, frames: 9 });
    ui.each((t) => {
      const p = t < v.t ? 0 : 1 - settle(t - v.t, 14);
      head.style.opacity = t < v.t + 0.3 ? 0 : 1;
      from.box.querySelector('.mark').style.filter = p > 0.01 ? `grayscale(${p.toFixed(2)}) opacity(${(1 - 0.55 * p).toFixed(2)})` : 'none';
    });
  },

  cards(g, v, ui, { w }) {
    let y = v.from ? 300 : 0;
    if (v.from) {
      const wires = ui.wires(g, w, 330);
      wires.line(w / 2, 190, w / 2, 320, { t: ui.start - 1, color: tint(ui, v.from), width: 6 });
      subject(g, v.from, w / 2, 240, 270, ui);
    }
    v.list.forEach((c, i) => {
      const h = c.text ? 164 : 128, box = ui.solid(g, { x: 0, y, w: 864, h, r: 30, shadow: 104, name: c.title }), face = el(box, 'card-face'), left = c.mark ? 168 : 48;
      if (c.mark) ui.mark(el(face, '', { position: 'absolute', left: 40, top: h / 2 - 48, width: 96, height: 96 }), c.mark, 92, { at: c.reveal ?? c.t });
      ui.fit(face, 'card-title', { left, width: 864 - left - 40, top: c.text ? 32 : (h - 62) / 2 }, c.title);
      if (c.text) ui.fit(face, 'card-text', { left, width: 864 - left - 40 }, c.text);
      const jump = ui.reveal(face, c.reveal, 10);
      ui.each((t) => { const gone = settle(t - c.t); box.style.visibility = t >= c.t - 1e-6 ? 'inherit' : 'hidden'; box.style.transform = `translate(${px((i % 2 ? 13 : -13) + 170 * gone)},${px(float(t, i * 0.6, 5))}) scale(${(1 + (jump(t) - 1) * 0.25).toFixed(4)})`; });
      y += h + 30;
    });
  },

  versus(g, v, ui, { a, b, beside, h }) {
    const first = side(g, v.before, beside ? { w: 418, h } : { h: a }, false, ui), then = side(g, v.after, beside ? { x: 446, w: 418, h } : { y: a + 38, h: b }, true, ui);
    // the long one is written out word by word, as an answer comes in
    if (first.text) {
      const parts = v.before.text.split(/(?<=\s)/); first.text.textContent = '';
      const spans = parts.map((p) => el(first.text, 'word', {}, p)), long = clamp((v.t - ui.start) * 0.8, 0.5, 2.2);
      ui.each((t) => { const n = spans.length * (0.3 + (0.7 * (t - ui.start)) / long); spans.forEach((d, i) => { d.style.opacity = i < n ? 1 : 0; }); });
    }
    ui.each((t) => {
      const left = settle(t - v.t), on = t >= v.t - 1e-6;
      then.box.style.visibility = on ? 'inherit' : 'hidden'; then.box.style.transform = `translateX(${px(190 * left)})`;
      if (then.note) then.note.style.transform = `scale(${pop(t - v.t - 0.18).toFixed(4)})`;
      if (first.note) first.note.style.opacity = on ? 0.45 + 0.55 * left : 1;
    });
  },

  chat(g, v, ui, { w, rows }) {
    let y = 0;
    v.list.forEach((m, i) => {
      const me = m.who === 'me', { h, w: bw } = rows[i], x = me ? w - bw : 118, box = ui.solid(g, { x, y, w: bw, h, r: 40, dark: me, tone: me ? TONE.azure : undefined, shadow: 92, name: m.text.slice(0, 30) });
      if (rows[i].shot) shot(box, m.text, { left: 10, top: 10, width: bw - 20, height: h - 20, borderRadius: 32 }, ui); else ui.fit(box, 'said', { height: h - 40 }, m.text);
      const face = me ? null : ui.badge(g, m.who, { x: 48, y: y + 48, d: 96, t: m.t, size: 0.62 });
      // an answer that is still to come is being written: the three dots everybody knows, and nothing of what it says
      const from = Math.max(ui.start, v.list[i - 1]?.t ?? ui.start) + (i ? 0.3 : 0);
      if (!me && m.t - from > 0.5) {
        const wait = ui.solid(g, { x: 118, y, w: 178, h: 106, r: 40, shadow: 70, name: 'an answer being written' }), dots = [0, 1, 2].map((k) => el(wait, 'chat-dot', { left: 40 + k * 38 }));
        ui.each((t) => { wait.style.visibility = t >= from && t < m.t - 1e-6 ? 'inherit' : 'hidden'; wait.style.transform = `scale(${pop(t - from).toFixed(4)})`; dots.forEach((d, k) => { d.style.opacity = (0.35 + 0.65 * Math.max(0, Math.sin(t * 6 - k * 0.9))).toFixed(3); }); });
      }
      ui.each((t) => { const left = settle(t - m.t, 20); box.style.visibility = t >= m.t - 1e-6 ? 'inherit' : 'hidden'; box.style.transform = `translateY(${px(70 * left)}) scale(${(1 - 0.12 * left).toFixed(4)})`; if (face) face.box.style.zIndex = 1; });
      y += h + 28;
    });
  },

  sheet(g, v, ui, { w, h }) {
    const box = ui.solid(g, { w, h, r: 30, shadow: 122, name: v.name ?? 'the sheet' }), view = el(box, 'view', { left: 8, top: 8, width: w - 16, height: h - 16 }), W = w - 16, num = 64, n = v.head.length, cw = (W - num) / n, top = 140, rh = 78, last = v.rows.length + 1;
    const show = (x) => (typeof x === 'number' ? x.toLocaleString('id-ID') : String(x)), [col, from, to] = v.cells, X = (c) => num + c * cw, Y = (r) => top + r * rh;
    el(view, 'sheet-fx', {}, 'fx'); const fx = el(view, 'sheet-formula');
    v.head.forEach((_, c) => el(view, 'sheet-letter', { left: X(c), top: 84, width: cw }, String.fromCharCode(65 + c)));
    for (let r = 0; r <= last; r++) el(view, 'sheet-number', { top: Y(r), width: num, height: rh }, String(r + 1));
    const put = (text, r, c, cls = '') => ui.fit(view, `cell ${cls}${typeof text === 'number' ? ' right' : ''}`, { left: X(c), top: Y(r), width: cw, height: rh, lineHeight: px(rh) }, show(text));
    v.head.forEach((x, c) => put(x, 0, c, 'strong')); v.rows.forEach((row, r) => row.forEach((x, c) => put(x, r + 1, c)));
    put(v.total[0], last, 0, 'strong');
    const range = el(view, 'sheet-range', { left: X(col), top: Y(from + 1), width: cw, height: (to - from + 1) * rh }), at = el(view, 'sheet-at', { left: X(col), top: Y(last), width: cw, height: rh, lineHeight: px(rh) });
    ui.each((t) => {
      const typed = v.formula.slice(0, Math.ceil(v.formula.length * clamp((t - v.t) / Math.min(0.75, (v.done - v.t) * 0.85)))), done = t >= v.done;
      fx.textContent = t >= v.t ? typed : ''; at.textContent = done ? show(Math.round(v.value * 100) / 100) : t >= v.t ? typed : '';
      at.className = `sheet-at${done ? ' done' : ''}`; at.style.transform = `scale(${done ? (1 + 0.1 * Math.sin(Math.PI * clamp((t - v.done) / 0.34))).toFixed(4) : 1})`;
      range.style.opacity = t >= v.t ? (done ? 0.5 : 1) : 0;
    });
  },

  site(g, v, ui, { w }) {
    const many = v.copies.length > 1, k = many ? 0.46 : 1, spots = many ? v.copies.map((_, i) => [i % 2 ? 430 : 0, i * 300 * 0.86]) : [[0, 0]];
    v.copies.forEach((t0, i) => {
      const box = ui.solid(g, { x: spots[i][0], y: spots[i][1], w: 864 * k, h: 640 * k, r: 26 * k + 6, shadow: many ? 84 : 122, name: 'a web page' }), view = el(box, 'view', { left: 8 * k, top: 8 * k, width: 848, height: 624, transform: `scale(${k})`, transformOrigin: '0 0' });
      const paint = webPage(view, v.title, 848, 624, many ? i : 0), to = (now, at) => (now < at ? 0 : 1 - settle(now - at));
      ui.each((t) => { const left = settle(t - t0); box.style.visibility = t >= t0 - 1e-6 ? 'inherit' : 'hidden'; box.style.transform = `translateY(${px(120 * left)})`; paint({ type: to(t, v.type), color: to(t, v.color), layout: to(t, v.layout) }); });
    });
  },

  song(g, v, ui, { w, h }) {
    const { peaks, from, dur } = ui.data.songs[ui.seed], box = ui.solid(g, { w, h, r: 46, shadow: 122, name: v.title ?? v.file }), n = peaks.length, step = (w - 96) / n;
    if (ui.data.media[v.cover]) shot(box, v.cover, { left: 48, top: 48, width: 212, height: 212, borderRadius: 28 }, ui); else ui.mark(el(box, 'song-cover', { left: 48, top: 48, width: 212, height: 212 }), v.cover ?? 'headphones', 160);
    ui.fit(box, 'song-title', { left: 304, width: w - 352 }, v.title ?? v.file.replace(/\.\w+$/, '').replaceAll(/[-_]+/g, ' '));
    const button = el(box, 'song-button', { left: 304, top: 152 }), clock = el(box, 'song-clock', { left: 432, top: 152 }), time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    button.innerHTML = '<svg viewBox="0 0 100 100"><path d="M38 28L74 50L38 72Z" fill="#fff"/></svg><svg viewBox="0 0 100 100"><path d="M36 30V70M64 30V70" stroke="#fff" stroke-width="13" stroke-linecap="round"/></svg>';
    const bars = peaks.map((_, i) => el(box, 'song-bar', { left: 48 + i * step, top: 300, width: step * 0.62, height: 212 }));
    ui.each((t) => {
      const on = t >= v.t, up = on ? 1 - settle(t - v.t, 16) : 0, gone = clamp((t - v.t) / (v.end - v.t));
      [...button.children].forEach((d, i) => { d.style.visibility = (i === 1) === on ? 'inherit' : 'hidden'; }); button.style.transform = `scale(${(1 + (on ? 0.12 * Math.sin(Math.PI * clamp((t - v.t) / 0.3)) : 0)).toFixed(4)})`;
      clock.textContent = `${time(from + (on ? t - v.t : 0))} / ${time(dur)}`;
      bars.forEach((d, i) => { const near = Math.exp(-(((i + 0.5) / n - gone) ** 2) * 900), k = lerp(0.05, clamp(peaks[i] * (1 + (on ? 0.22 * near * Math.sin(t * 21 + i) : 0)), 0.05, 1), up); d.style.transform = `scaleY(${k.toFixed(4)})`; d.style.background = on && (i + 0.5) / n <= gone ? TONES[Math.floor((i * 6) / n)] : '#d3d8e3'; });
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
      const face = el(card, 'card-face'), jump = ui.reveal(face, note.reveal, 11);      // the first one is there from the cut, blurred until its word
      if (note.mark) { const pic = el(face, '', { position: 'absolute', left: 40, top: 48, width: 136, height: 136 }); ui.mark(pic, note.mark, 118); }
      const text = el(face, 'note', { left: note.mark ? 208 : 52 });
      el(text, 'note-title', {}, note.title); if (note.text) el(text, 'note-text', {}, note.text);
      ui.each((t) => {
        const left = settle(t - note.t, 20), deeper = v.list.slice(i + 1).reduce((s, x) => s + (t < x.t ? 0 : 1 - settle(t - x.t, 20)), 0);
        card.style.visibility = t >= note.t ? 'inherit' : 'hidden';
        card.style.transform = `translateY(${px(-150 * left - 34 * deeper)}) scale(${(1 + 0.05 * left - 0.035 * deeper + (jump(t) - 1) * 0.25).toFixed(4)})`;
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
      ui.each((t) => { const at = v.t + i * 0.24, k = lerp(v.to, v.from, t < at ? 1 : settle(t - at, 30)); fill.style.width = `${(100 * clamp(k)).toFixed(2)}%`; fill.style.opacity = k > 0.012 ? 1 : 0; fill.style.backgroundColor = levelTone(k); });
    }
  },

  counter(g, v, ui, { w }) {
    const row = el(g, 'counter'), size0 = 400, chars = [...v.to], probe = chars.map((ch) => el(row, 'counter-char', { fontSize: size0 }, ch));
    const zero = el(row, 'counter-char', { fontSize: size0, position: 'absolute', visibility: 'hidden' }, '0').offsetWidth, wide0 = chars.reduce((s, ch, i) => s + (/\d/.test(ch) ? Math.max(zero, probe[i].offsetWidth) : probe[i].offsetWidth), 0), k = Math.min(1, w / wide0), size = size0 * k, widths = probe.map((d) => d.offsetWidth * k), tall = size, step = size * 0.87, spins = chars.filter((ch) => /\d/.test(ch)).length;
    row.textContent = ''; Object.assign(row.style, { height: px(tall), top: px((400 - tall) / 2) });
    const before = String(v.from ?? '0').replace(/\D/g, '').padStart(spins, '0').slice(-spins);
    let nth = 0;
    chars.forEach((ch, i) => {
      const slot = el(row, 'counter-slot', { width: widths[i], height: tall });
      if (!/\d/.test(ch)) { slot.classList.add('still'); el(slot, 'counter-char', { fontSize: size, lineHeight: px(tall) }, ch); return; }
      // the further right a digit stands, the more often it goes round; all of them stop on the word, one a breath after the other
      const start = Number(before[nth]), turns = nth + 1, end = Number(ch) + 10 * turns, stopAt = v.t + 0.05 * (nth + 1 - spins), strip = el(slot, 'counter-strip'); nth++;
      for (let n = start; n <= end; n++) el(strip, 'counter-char', { fontSize: size, lineHeight: px(step), height: step }, String(n % 10));
      ui.each((t) => {
        // wide enough for every digit that passes; only the last one draws its place in to its own width
        const p = clamp((t - v.from_) / (stopAt - v.from_)); slot.style.width = px(lerp(Math.max(zero * k, widths[i]) * 1.03, widths[i], easeInOut((p - 0.72) / 0.28)));
        const gone = 1 - (1 - p) ** 3, over = t > stopAt ? 0.035 * Math.exp(-(t - stopAt) * 9) * Math.sin((t - stopAt) * 24) : 0;
        strip.style.transform = `translateY(${px((tall - step) / 2 - (lerp(0, end - start, gone) + over) * step)})`;
      });
    });
    ui.each((t) => { row.style.transform = `translateX(-50%) scale(${(t < v.t ? 1 : 1 + 0.05 * Math.sin(Math.PI * clamp((t - v.t) / 0.3))).toFixed(4)})`; });
    let y = 400;
    if (v.label) { ui.fit(g, 'counter-label', { top: y, width: w }, v.label); y += 84; }
    if (v.lit !== null) for (let i = 0; i < 10; i++) {
      const dot = ui.solid(g, { x: (w - 10 * 62 - 9 * 22) / 2 + i * 84, y: y + 30, w: 62, h: 62, r: 31, shadow: 40, name: 'a dot' });
      if (i < v.lit) { const ink = ui.solid(dot, { w: 62, h: 62, r: 31, tone: TONE.azure, shadow: 1, name: 'a dot' }); ui.each((t) => { ink.style.transform = `scale(${pop(t - v.t - i * 0.06).toFixed(4)})`; ink.style.visibility = t >= v.t + i * 0.06 ? 'inherit' : 'hidden'; }); }
    }
  },

  price(g, v, ui, { w, h }) {
    const box = ui.solid(g, { w, h, r: 54, shadow: 125 }), num = el(box, 'number', { top: v.label ? 62 : 88 }), split = (s) => /^(\D*)([\d.,]+)(.*)$/.exec(String(s));
    if (v.label) el(box, 'price-label', {}, v.label);
    const a = split(v.from), b = split(v.to), value = (m) => Number(m[2].replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'));
    const rolls = a && b && a[1] === b[1] && a[3] === b[3];
    ui.each((t) => {
      const left = t < v.t ? 1 : settle(t - v.t, 34);
      num.style.color = left < 0.5 && rolls && value(b) < value(a) ? '#0f9d66' : '';
      if (!rolls) { num.textContent = left > 0.5 ? v.from : v.to; num.style.transform = `translateY(${px(left > 0.5 ? -(1 - left) * 120 : left * 120)})`; num.style.opacity = Math.abs(left - 0.5) * 2; return; }
      const n = lerp(value(b), value(a), left), done = left < 0.004;
      num.textContent = done ? v.to : left === 1 ? v.from : b[1] + Math.round(n).toLocaleString(/\.\d{3}\b/.test(a[2] + b[2]) ? 'id-ID' : 'en-US') + b[3];
    });
  },

  prompt(g, v, ui, { w, h }) {
    // every letter has its place from the start and only becomes visible: a line that is broken anew while it is typed makes words jump
    const box = ui.solid(g, { w, h, r: 56, shadow: 125 }), text = el(box, 'typed'), caret = el(box, 'caret'), letters = v.text.split(/(?<=\s)/).flatMap((word) => { const one = el(text, 'typed-word'); return Array.from(word, (ch) => el(one, 'typed-letter', {}, ch)); });
    const x0 = text.offsetLeft, y0 = text.offsetTop, spot = letters.map((d) => ({ x: x0 + d.offsetLeft, y: y0 + d.offsetTop, r: x0 + d.offsetLeft + d.offsetWidth }));
    // the caret stands behind the last letter, and goes to the next line together with the letter that opens it
    const places = [spot[0], ...spot.map((p, i) => ({ x: /\s/.test(v.text[i]) && spot[i + 1]?.y > p.y ? p.x : p.r, y: p.y }))], send = el(box, 'send', { left: w - 138, top: h - 138 });
    send.innerHTML = '<svg viewBox="0 0 100 100"><path d="M50 74V28M29 48L50 27L71 48" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    el(box, 'plus', { left: 50, top: h - 122 }, '+');
    ui.each((t) => {
      const n = v.keys.filter((k) => k <= t).length, at = places[Math.min(n, places.length - 1)];
      letters.forEach((d, i) => { d.style.opacity = i < n ? 1 : 0; });
      caret.style.transform = `translate(${px(at.x)},${px(at.y)})`; caret.style.opacity = clamp((v.sent - t) / 0.12);      // steady, and gone once it is sent
      const press = clamp(1 - Math.abs(t - v.sent - 0.06) / 0.13); send.style.transform = `scale(${(1 - 0.18 * press).toFixed(3)})`;
      send.style.background = t >= v.keys[0] ? TONE.azure : '#b9c0cf';
    });
    ui.cursor(g, w - 92, h - 84, v.sent);
  },

  files(g, v, ui) {
    v.names.forEach((f, i) => {
      const left0 = (i % 3) * 290, top = Math.floor(i / 3) * 350, box = ui.solid(g, { x: left0, y: top, w: 260, h: 320, r: 34, shadow: 96 });
      el(box, 'fold'); for (let k = 0; k < 3; k++) el(box, 'rule', { top: 92 + k * 34, width: [150, 176, 120][k] });
      const name = el(box, 'ext', { background: FILE_TONE[f.mark.toLowerCase()] ?? TONES[i % 6] }, f.mark);
      if (f.reveal) ui.each((t) => { name.style.transform = `scale(${pop(t - f.reveal).toFixed(4)})`; });
      ui.each((t) => { const left = settle(t - f.t); box.style.visibility = t >= f.t ? 'inherit' : 'hidden'; box.style.transform = `translateX(${px(150 * left)}) translateY(${px(float(t, i * 0.8, 6))}) rotate(${(5 * left).toFixed(2)}deg)`; });
    });
  },

  timeline(g, v, ui, { w, h }) {
    const P = 172, X = 292, wires = ui.wires(g, w, h), mid = (i) => i * P + 75;
    v.list.forEach((c, i) => { if (i) wires.line(X, mid(i - 1), X, mid(i), { t: Math.max(ui.start, c.reveal - 0.12), color: TONES[(i - 1) % 6], width: 8 }); });
    v.list.forEach((c, i) => {
      const face = el(g, '', { position: 'absolute', left: 0, top: i * P, width: w, height: 150 }), left = X + (c.mark ? 82 : 52), room = w - left;
      ui.fit(face, 'line-date', { left: 0, width: X - (c.mark ? 78 : 48) }, c.date);
      ui.fit(face, 'card-title', { left, width: room, top: c.text ? 18 : 44 }, c.title);
      if (c.text) ui.fit(face, 'card-text', { left, width: room, top: 82 }, c.text);
      const jump = ui.reveal(face, c.reveal, 10); ui.each((t) => { face.style.transform = `scale(${(1 + (jump(t) - 1) * 0.2).toFixed(4)})`; });
      if (c.mark) ui.badge(g, c.mark, { x: X, y: mid(i), d: 116, t: ui.start - 1, reveal: c.reveal, seed: i });
      else { const dot = ui.solid(g, { x: X - 21, y: mid(i) - 21, w: 42, h: 42, r: 21, shadow: 40, name: c.title }), full = el(dot, 'full-dot', { background: TONES[i % 6] }); ui.each((t) => { full.style.transform = `scale(${pop(t - c.reveal).toFixed(4)})`; }); }
    });
  },

  trend(g, v, ui, { w, h }) {
    const box = ui.solid(g, { w, h, r: 38, shadow: 124, name: v.label ?? 'the line' }), top = Math.max(...v.points.map((p) => Math.abs(p.value))) || 1, n = v.points.length;
    if (v.label) ui.fit(box, 'trend-label', { left: 52, width: w - 104 }, v.label);
    const number = el(box, 'trend-number'), X = (i) => 96 + (i * (w - 192)) / (n - 1), Y = (value) => h - 118 - (Math.abs(value) / top) * (h - 410), wires = ui.wires(box, w, h), make = (tag, set) => { const d = document.createElementNS(wires.svg.namespaceURI, tag); for (const [k, x] of Object.entries(set)) d.setAttribute(k, x); wires.svg.appendChild(d); return d; };
    make('line', { x1: 52, x2: w - 52, y1: h - 118, y2: h - 118, stroke: '#dcdcdc', 'stroke-width': 4 });
    const area = make('path', { fill: 'rgba(46,139,255,.16)' }), line = make('path', { fill: 'none', stroke: TONE.azure, 'stroke-width': 14, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), tip = make('circle', { r: 22, fill: TONE.coral, stroke: '#fff', 'stroke-width': 8 });
    const names = v.points.map((p, i) => el(box, 'trend-name', { left: clamp(X(i) - 130, 30, w - 290), width: 260, top: h - 96, textAlign: X(i) < 170 ? 'left' : X(i) > w - 170 ? 'right' : 'center' }, String(p.name))), digits = Math.max(...v.points.map((p) => (String(p.value).split('.')[1] ?? '').length));
    ui.each((t) => {
      // the line is on its way before the word and there with it
      const on = [[X(0), Y(v.points[0].value)]]; let value = v.points[0].value;
      for (let i = 1; i < n; i++) {
        const p = easeInOut((t - v.points[i].t + 0.45) / 0.6); if (p <= 0) break;
        const a = v.points[i - 1], b = v.points[i]; value = lerp(a.value, b.value, p); on.push([lerp(X(i - 1), X(i), p), lerp(Y(a.value), Y(b.value), p)]);
      }
      const path = on.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' '), [x, y] = on.at(-1);
      line.setAttribute('d', path); area.setAttribute('d', `${path} L${x.toFixed(1)} ${h - 118} L${X(0)} ${h - 118} Z`); tip.setAttribute('cx', x.toFixed(1)); tip.setAttribute('cy', y.toFixed(1));
      number.textContent = `${value.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits })}${v.unit ?? ''}`;
      names.forEach((d, i) => { d.style.opacity = i && t < v.points[i].t ? 0.3 : 1; });
    });
  },

  compare(g, v, ui, { w, h }) {
    const box = ui.solid(g, { w, h, r: 36, shadow: 124, name: 'the table' }), n = v.columns.length, first = n > 2 ? 390 : 450, cw = (w - first - 24) / n;
    v.columns.forEach((id, i) => ui.mark(el(box, '', { position: 'absolute', left: first + i * cw + cw / 2 - 48, top: 40, width: 96, height: 96 }), id, 92));
    const sign = { v: '<path d="M20 53 L42 75 L82 27" stroke="#16B877"/>', x: '<path d="M28 28 L72 72 M72 28 L28 72" stroke="#FF5A47"/>' };
    v.rows.forEach((r, i) => {
      const y = 160 + i * 116, face = el(box, '', { position: 'absolute', left: 0, top: y, width: w, height: 116 });
      el(box, '', { position: 'absolute', left: 44, top: y, width: w - 88, height: 3, background: '#e4e4e4' });
      ui.fit(face, 'compare-title', { left: 46, width: first - 60 }, r.title);
      r.cells.forEach((c, k) => { const at = { left: first + k * cw, width: cw }; if (sign[c]) el(face, 'compare-sign', at).innerHTML = `<svg viewBox="0 0 100 100" fill="none" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">${sign[c]}</svg>`; else if (c) ui.fit(face, 'compare-cell', at, c); });
      const jump = ui.reveal(face, r.t, 10); ui.each((t) => { face.style.transform = `scale(${(1 + (jump(t) - 1) * 0.2).toFixed(4)})`; });
    });
  },

  guess(g, v, ui, { w, a }) {
    const box = ui.solid(g, { w, h: a, r: 40, shadow: 122, name: v.text }), text = ui.fit(box, 'guess-text', { left: 54, top: 38, width: w - 108, height: a - 60 }, `${v.text} `), slot = el(text, 'guess-slot', {}, v.words[0]), n = v.words.length, cw = (w - (n - 1) * 24) / n;
    const order = n > 2 ? [1, 0, 2] : [0, 1], plates = v.words.map((word, i) => { const at = { x: order[i] * (cw + 24), y: a + 46, w: cw, h: 122, r: 30, shadow: 84, name: word }, plain_ = ui.solid(g, at), dark = i ? null : ui.solid(g, { ...at, dark: true, tone: TONE.azure }); [plain_, dark].forEach((d) => d && ui.fit(d, 'guess-word', {}, word)); return { plain_, dark }; });
    ui.each((t) => {
      const taken = t >= v.t - 1e-6, turn = Math.floor((t - ui.start) / 0.3) % n;
      slot.className = `guess-slot${taken ? ' taken' : ''}`; slot.style.transform = `scale(${taken ? pop(t - v.t).toFixed(4) : 1})`;
      plates.forEach(({ plain_, dark }, i) => {
        plain_.style.transform = `translateY(${px(!taken && order[i] === turn ? -9 : 0)})`; plain_.style.opacity = taken ? (i ? 0.4 : 0) : 1;
        if (dark) { dark.style.visibility = taken ? 'inherit' : 'hidden'; dark.style.transform = `scale(${(1 + 0.08 * Math.sin(Math.PI * clamp((t - v.t) / 0.34))).toFixed(4)})`; }
      });
    });
  },

  call(g, v, ui, { w, h }) {
    const box = ui.solid(g, { w, h, r: 84, dark: true, shadow: 124, name: `the call from ${v.name}` }), face = el(box, 'card-face'), rings = [0, 1].map(() => el(face, 'call-ring', { left: w / 2 - 92, top: 96 })), who = el(face, 'call-who', { left: w / 2 - 92, top: 96 }, v.mark ? '' : [...String(v.name)][0].toUpperCase());
    if (v.mark) ui.mark(who, v.mark, 112, { ink: '#ffffff' });
    ui.fit(face, 'call-name', { left: 30, width: w - 60, top: 318 }, v.name); if (v.from) ui.fit(face, 'call-from', { left: 30, width: w - 60, top: 392 }, v.from);
    const [comes = 'Panggilan masuk', over = 'Panggilan berakhir'] = v.texts ?? [], status = el(face, 'call-from', { left: 30, width: w - 60, top: v.from ? 446 : 396 }), glyph = '<svg viewBox="0 0 100 100"><path d="M10 58 C10 38 90 38 90 58 L90 68 C90 73 86 75 82 74 L68 70 C64 69 63 66 63 62 L63 55 C55 52 45 52 37 55 L37 62 C37 66 36 69 32 70 L18 74 C14 75 10 73 10 68 Z" fill="#fff"/></svg>';
    const no = el(face, 'call-button', { background: '#e5483d' }), yes = el(face, 'call-button', { background: '#3aa757' }); no.innerHTML = yes.innerHTML = glyph; yes.firstChild.style.transform = 'rotate(-130deg)';
    ui.each((t) => {
      const talking = t >= v.answer, ended = t >= v.end, p = talking ? 1 - settle(t - v.answer, 12) : 0, sec = Math.max(0, Math.floor(Math.min(t, v.end) - v.answer));
      status.textContent = ended ? over : talking ? `00:${String(sec).padStart(2, '0')}` : comes;
      no.style.left = px(lerp(w * 0.27, w / 2, p) - 60); yes.style.left = px(w * 0.73 - 60); yes.style.opacity = 1 - p;
      no.style.transform = `scale(${(1 - 0.18 * clamp(1 - Math.abs(t - v.end - 0.05) / 0.14)).toFixed(3)})`; yes.style.transform = `scale(${(talking ? 1 : 1 + 0.06 * Math.sin((t - ui.start) * 9)).toFixed(3)})`;
      rings.forEach((r, i) => { const q = ((t - ui.start) * 0.8 + i * 0.5) % 1; r.style.transform = `scale(${(1 + 0.55 * q).toFixed(3)})`; r.style.opacity = ended ? 0 : (0.45 * (1 - q)).toFixed(3); });
      face.style.opacity = ended ? 0.55 + 0.45 * settle(t - v.end, 14) : 1;
    });
  },

  bars(g, v, ui, { w, h }) {
    const n = v.rows.length, top = Math.max(...v.rows.map((r) => Math.abs(r.value))), bw = Math.min(210, (w - 60) / n - 44), full = h - 190;
    v.rows.forEach((r, i) => {
      const x = w / 2 + (i - (n - 1) / 2) * (bw + 44) - bw / 2, bar = ui.solid(g, { x, y: h - 90, w: bw, h: 10, r: 26, tone: v.lead ? (v.lead === r.name ? TONE.emerald : '#b9c4da') : TONES[i % 6], shadow: 84 });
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
      const o = ui.data.objects[item.mark], ow = o.w * k[i], oh = o.h * k[i], n = v.items.length, { box, body, shade, model } = figure(g, o, x, head + (h - head - oh) / 2, ow, oh, ui, { t: item.t, act: v.act === 'break' ? Infinity : v.acts ?? Math.max(item.t, ui.start) + 0.3 });
      if (n === 1) companions(body, v, ui, ow, oh);
      if (v.act === 'break' && v.acts !== undefined) shards(body, o, ow, oh, v.acts, ui, model);
      x += ow + gap;
      ui.each((t) => {
        const on = t >= item.t - 1e-6, sway = 1.6 * Math.sin((t - ui.start) * 1.25 + i * 2), a = v.acts === undefined || t < v.acts ? -1 : t - v.acts;
        let side = 0, y = n > 1 ? float(t, i * 0.7, 7) : 0, turn = sway, s = pop(t - item.t);
        if (a >= 0) {
          if (v.act === 'break') { turn += 5 * Math.exp(-a * 7) * Math.sin(a * 40); s *= 1 + 0.06 * Math.exp(-a * 8); }
          else if (v.act === 'shake') turn += 15 * Math.exp(-a * 3.4) * Math.sin(a * 31);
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

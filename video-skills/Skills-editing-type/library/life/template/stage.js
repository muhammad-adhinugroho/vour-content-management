// Sets the text, puts the scenes on screen and moves them. Every frame is a pure function of t; one paused GSAP timeline drives it
// (the HyperFrames contract).
import { inspect, late, watch } from '../../../../faceless-kit/checks.js';
import { FPS, PUSH, SCATTER, arrivePx, arriveShare, blurIn, blurOut, clamp, float, gather, inkOf, leavePx, leaveShare, rise, textLeft } from './motion.js';
import { KINDS } from './life.js';
import { makePlan } from './plan.js';
import { SPACE, W, compose, pad, wordsOf } from './type.js';
import { DRAW, ORNAMENTS, around, cursor, dashed, dots, el, light, ornament, random } from './visuals.js';

/** Where a scene may start and end, and the middle it is balanced around. The name stands under it. */
const TOP = 118, BOTTOM = 1612, MIDDLE = 880;
/** Where a picture grows from, as a share of its height (.visual in life.css): from its feet, so it never sinks into the name. */
const FOOT = 0.82;
/** Baseline of a line box that is as high as its font size (Inter Tight). */
const BASE = 0.864;
/** The longest a scene may stand without its picture, in seconds. */
const EMPTY = 0.8;
/** Boxes are read, not seen: the words over them hold the scene a little longer. */
const READ = 2.4;
/** A number may let the sentence run up to it. */
const COUNT = 1.5;
const STAR = '<path d="M50 2C54 36 64 46 98 50C64 54 54 64 50 98C46 64 36 54 2 50C36 46 46 36 50 2Z"/>';

/* ------------------------------------------------------------ setting text */

const look = (w) => `w${w.bold ? ' b' : ''}${w.label ? ' boxed' : ''}`;
/** Width of every word at 1 px font size, measured once in the real font. */
function measure(root, blocks) {
  const line = el(root, 'measure'), k = root.getBoundingClientRect().width / W || 1;
  const probes = blocks.flatMap((b) => wordsOf(b).map((w) => ({ w, d: el(line, look(w), {}, w.text) })));
  for (const { w, d } of probes) w.wide = d.getBoundingClientRect().width / (100 * k);
  line.remove();
}

/** Puts composed text at y. */
function setText(box, text, y, page, ui) {
  const fade = (t) => (page.end === null ? 1 : textLeft(t, page.end - 1 / FPS));
  const show = (d, t, on) => { const f = on ? fade(t) : 0; d.style.visibility = f > 0.001 ? 'inherit' : 'hidden'; return f; };
  for (const r of text.rows) {
    const base = y + r.y + (r.h - r.size) / 2 + BASE * r.size;
    let x = r.x;
    if (r.point && r.first) {
      const s = r.size * 0.78, t0 = r.words[0].t, d = el(box, 'star', { left: r.x - 66, top: base - r.size * 0.36 - s / 2, width: s, height: s });
      d.innerHTML = `<svg viewBox="0 0 100 100" fill="#1b1b1b">${STAR}</svg>`;
      ui.each((t) => { const since = t - t0; d.style.opacity = show(d, t, since >= 0).toFixed(3); d.style.transform = `scale(${clamp(since / 0.25).toFixed(3)}) rotate(${(90 * (1 - clamp(since / 0.4))).toFixed(1)}deg)`; });
    }
    r.words.forEach((w, i) => {
      const first = w.label && r.words[i - 1]?.label !== w.label, last = w.label && r.words[i + 1]?.label !== w.label;
      if (first) {
        const run = r.words.slice(i).filter((o) => o.label === w.label), wide = run.reduce((s, o, k) => s + o.wide * r.size + (k ? SPACE * r.size : 0), 0) + 2 * pad * r.size, h = r.size * 1.5, corner = dashed(box, ui.each, { x, y: base - r.size * 0.36 - h / 2, w: wide, h, t: w.t, cls: 'dash label' });
        cursor(box, ui.each, (t) => { const since = t - w.t; return since < 0 || since > 1.1 || fade(t) < 0.9 ? null : [...corner(t), 1 - clamp((since - 0.8) / 0.25)]; }, 62);
        x += pad * r.size;
      }
      const at = { left: x, top: base - BASE * r.size, fontSize: r.size };
      if (r.big) letters(box, w, at, ui, show);
      else {
        const d = el(box, look(w), at, w.text);
        ui.each((t) => { const since = t - w.t, f = show(d, t, since >= -1e-4); d.style.opacity = (f * inkOf(since)).toFixed(3); d.style.transform = `translateY(${rise(since).toFixed(2)}px)`; });
      }
      x += w.wide * r.size + (last ? pad * r.size : 0) + SPACE * r.size;
    });
  }
}

/** The words that matter: every letter is in its own place from the start, comes when it likes, and grows until the word has closed up. */
function letters(box, w, at, ui, show) {
  const d = el(box, 'w b big', at, w.text), node = d.firstChild, range = document.createRange(), k = d.getBoundingClientRect().width / d.offsetWidth || 1, from = d.getBoundingClientRect().left;
  const places = [...w.text].map((ch, i) => { range.setStart(node, i); range.setEnd(node, i + 1); return (range.getBoundingClientRect().left - from) / k; });
  d.style.width = `${d.offsetWidth}px`; d.style.height = `${d.offsetHeight}px`; d.textContent = '';
  const next = random(w.text.length * 31 + Math.round(w.t * 30)), all = [...w.text].map((ch, i) => ({ l: el(d, 'letter', { left: places[i] }, ch), wait: Math.floor(next() * SCATTER) / FPS }));
  all[Math.floor(next() * all.length)].wait = 0;                                 // one of them is there on the word itself
  ui.each((t) => {
    d.style.opacity = show(d, t, t >= w.t - 1e-4).toFixed(3);
    for (const { l, wait } of all) { const since = t - w.t - wait; l.style.opacity = since >= -1e-4 ? inkOf(since).toFixed(3) : '0'; l.style.transform = `translateY(${(0.5 * rise(since)).toFixed(2)}px) scale(${gather(since).toFixed(4)})`; }
  });
}

/* ------------------------------------------------------------ scenes */

function build(sc, i, scenes, data, root, notes, problems, kind) {
  const box = el(root, 'scene'), updates = []; box.id = `scene-${sc.id}`;                 // "media" is a likely name for a scene, and one of the page's own
  const wrong = (text) => problems.push(`scene "${sc.id}": ${text}`), each = (fn) => updates.push(fn);
  const ui = { data, each, wrong, start: sc.start, end: sc.end, seed: i, width: (text, weight) => { const d = el(root, 'boxed-text', { fontSize: 100, visibility: 'hidden', fontWeight: weight }, text), w = d.offsetWidth / 100; d.remove(); return w; } };
  const v = sc.show, K = KINDS[v?.kind], size = K ? K.size(v, data.stock, data.media) : { w: 0, h: 0 };
  // where the text stands: under a thing, over a person or boxes, unless === says it
  const pages = sc.pages.map((p) => { const free = !p.above.length && K?.under === false; return { ...p, above: compose(free ? p.below : p.above), below: compose(free ? [] : p.below) }; });
  const tall = (side) => Math.max(0, ...pages.map((p) => p[side].h)), a = tall('above'), b = tall('below'), gapA = K && a ? { person: 74, points: 66, close: 0, map: 40, ribbon: 30, chain: 30 }[v.kind] ?? 64 : 0, gapB = K && b ? 72 : 0;
  const room = BOTTOM - TOP - a - b - gapA - gapB, k = K ? clamp(room / size.h, 0.4, 1) : 1, vh = size.h * k, total = a + gapA + vh + gapB + b;
  const top = clamp(MIDDLE - total / 2, TOP, Math.max(TOP, BOTTOM - total)), visualY = top + a + gapA;

  // nothing stands on an empty page: light, and in the corners something of the topic, or the black shapes when there is none
  const rows = pages.flatMap((p) => [[p.above, top + a - p.above.h], [p.below, K ? visualY + vh + gapB : top + a]]).flatMap(([text, y]) => text.rows.map((r) => [r.x - 20, y + r.y - 10, r.w + 40, r.h + 20])), pic = K ? [[(W - Math.min(size.w, 1080) * k * 0.94) / 2, visualY + vh * 0.02, Math.min(size.w, 1080) * k * 0.94, vh * 0.96]] : [];
  const own = document.querySelector('.handle'), name = own ? [[own.offsetLeft - own.offsetWidth / 2 - 12, own.offsetTop, own.offsetWidth + 24, own.offsetHeight]] : [];      // the creator's name stays free too
  if (sc.light) light(box, each, i);
  if (sc.dots) dots(box, W / 2, K ? visualY + vh / 2 : MIDDLE, each);
  const near = (data.around ?? []).filter((id) => ![v?.id, ...(v?.list ?? []).map((x) => x.id)].includes(id)), held = near.length && sc.near ? around(box, [near[(i * 2) % near.length], near[(i * 2 + 1) % near.length]], each, i, ui, [...rows, ...pic, ...name]) : 0;
  if (sc.framed && !held) ornament(box, kind, each, i);
  if (K) {
    const g = el(box, 'visual', { left: (W - size.w) / 2, top: visualY - FOOT * size.h * (1 - k), width: size.w, height: size.h });
    DRAW[v.kind](g, v, ui, size);
    each((t) => { g.style.transform = `translateY(${float(t, i).toFixed(2)}px) scale(${(k * (['thing', 'person'].includes(v.kind) ? 1 + PUSH * (t - sc.start) : 1)).toFixed(5)})`; });
  }
  for (const p of pages) if (p.above.rows.length) setText(box, p.above, top + a - p.above.h, p, ui);
  for (const p of pages) if (p.below.rows.length) setText(box, p.below, K ? visualY + vh + gapB : top + a, p, ui);
  if (K && room / size.h < 0.4) wrong('there is no room left for the picture. Use fewer words, or a new page of text with ---.');
  for (const p of pages) for (const t of [p.above, p.below]) if (t.over) wrong(`"${t.rows[0].words.map((w) => w.text).join(' ')} ..." stands in ${t.rows.length} lines, ${t.over} too many. Break it where the voice breathes, with --- on a line of its own: the text changes, the picture stays.`);
  return { sc, box, updates, wrong, next: scenes[i + 1]?.cut, last: i === scenes.length - 1 };
}

const WAY = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
function frame({ sc, box, updates, next, last }, t) {
  const on = t >= sc.start - 1e-4 && (last || t < sc.end - 1e-4);
  box.style.display = on ? 'block' : 'none';
  if (!on) return;
  const after = t - sc.start, before = sc.end - t, share = arriveShare(after), going = last ? 0 : leaveShare(before);
  let x = 0, y = 0, s = 1, blur = 0, ink = 1;
  if (WAY[sc.cut]) { x -= WAY[sc.cut][0] * arrivePx(after); y -= WAY[sc.cut][1] * arrivePx(after); }
  if (WAY[next] && !last) { x += WAY[next][0] * leavePx(before); y += WAY[next][1] * leavePx(before); }
  if (sc.cut === 'open') s *= 1 + 0.16 * share;
  if (sc.cut === 'in') s *= 1 - 0.2 * share;
  if (sc.cut === 'out') s *= 1 + 0.26 * share;
  if (next === 'in') s *= 1 + 0.1 * going;
  if (next === 'out') s *= 1 - 0.1 * going;
  if (sc.cut === 'blur') blur = blurIn(after);
  if (next === 'blur') blur = Math.max(blur, blurOut(before));
  if (sc.cut === 'fade') ink = clamp((after * FPS + 1) / 9);
  if (next === 'fade') ink = Math.min(ink, clamp((before * FPS - 1) / 8));
  for (const [name, value] of [['--sx', x], ['--sy', y], ['--sz', s]]) box.style.setProperty(name, value.toFixed(4));
  box.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${s.toFixed(5)})`;
  box.style.filter = blur > 0.01 ? `blur(${(16 * blur).toFixed(1)}px)` : 'none';
  box.style.opacity = ink.toFixed(3);
  for (const fn of updates) fn(t);
}

/** scenes, handle, ornament: what scenes.js exports. data: what the build found out. Returns the timeline of the page, ready to be registered. */
export async function start({ scenes, handle, ornament: shape }, data) {
  const root = document.getElementById('scenes'), images = [...Object.values(data.stock).flatMap((s) => Object.values(s)), ...Object.values(data.media), ...Object.values(data.cuts ?? {})].flatMap((m) => [m.src, m.cast]).filter(Boolean);
  await Promise.all([...images.map((src) => { const im = new Image(); im.src = src; return im.decode(); }), ...[420, 520, 620, 640, 720, 740, 780].map((w) => document.fonts.load(`${w} 100px InterTight`, 'Ag'))]);
  const plan = makePlan(scenes, data), notes = [], problems = [];
  if (shape !== undefined && !(shape in ORNAMENTS)) problems.push(`there is no ornament '${shape}'. There are: ${Object.keys(ORNAMENTS).join(', ')}.`);
  measure(root, plan.scenes.flatMap((sc) => sc.pages.flatMap((p) => [...p.above, ...p.below])));
  const name = handle ?? data.handle;                                             // the creator's name; handle = '' in scenes.js leaves it out
  if (name) el(document.getElementById('root'), 'handle', {}, name);
  const stage = plan.scenes.map((sc, i) => build(sc, i, plan.scenes, data, root, notes, problems, shape ?? 'spikes'));
  const at = (t) => { for (const s of stage) frame(s, t); };
  const clock = { t: 0 }, tl = gsap.timeline({ paused: true });
  tl.to(clock, { t: plan.dur, duration: plan.dur, ease: 'none', onUpdate: () => at(clock.t) }, 0);
  // only when the build asks: it is not needed to play
  if (window.__editInspect) {
    for (const s of stage) { const kind = s.sc.show?.kind; late(s, (t) => frame(s, t), { boxes: READ, ribbon: READ, amount: COUNT }[kind] ?? EMPTY, kind === 'amount' ? `Begin a new scene shortly before "${s.sc.show.to}" is said; what comes before it is a scene of its own, with its own picture or as bare text.` : undefined); }
    for (const s of stage) { const v = s.sc.show, K = KINDS[v?.kind]; inspect(s, at, { mayLeave: (d, t) => Boolean(K?.leaves?.(v, t)), also: K?.moments?.(v) ?? [] }); watch(s, (t) => frame(s, t)); }
  }
  at(0);
  window.__edit = { notes, problems, scenes: plan.scenes.map((sc) => ({ id: sc.id, start: sc.start, end: sc.end, cut: sc.cut })) };
  return { timeline: tl };      // in an object: a GSAP timeline is itself a promise, one that never ends while it is paused
}

/* Lightbox runtime. Every frame is a pure function of t (seconds); one paused GSAP timeline drives it (HyperFrames contract).
   Numbers come from the frame-by-frame study of the reference short (reference/style.md):
   line reveal 7 frames (opacity + blur + slide up), circle wipe 12 frames, cut-out word fills bottom to top in ~0.6 s,
   red label sweeps left to right in ~0.35 s, pen circle draws in ~0.45 s. */
export const root = document.getElementById('root');
export const W = 1080, H = 1920;
export const DUR = +root.dataset.duration;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, p) => a + (b - a) * p;
export const prog = (t, a, d) => clamp((t - a) / d);
export const eOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const eOut5 = (x) => 1 - Math.pow(1 - clamp(x), 5);
export const eIn = (x) => Math.pow(clamp(x), 3);
export const eIO = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const eBack = (x, s = 1.4) => { x = clamp(x); const c = s + 1; return 1 + c * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const ACC = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#f0352b';
const subs = [];                       // (t) => void, run every frame
export const each = (fn) => subs.push(fn);
export const cues = [];                // sound: {t, k: whoosh|whooshS|click|pop|tick|label|mark|pen|card|riser|hit|type|paper, g?}
export const cue = (t, k, g = 0) => cues.push({ t: +t.toFixed(3), k, g });

export function el(parent, cls = '', css = {}, html = '') {
  const d = document.createElement('div');
  if (cls) d.className = cls;
  Object.assign(d.style, css);
  if (html) d.innerHTML = html;
  (parent || root).appendChild(d);
  return d;
}
export function svg(parent, inner, css = {}, w = W, h = H) {
  const d = el(parent, 'abs', { left: 0, top: 0, width: w + 'px', height: h + 'px', pointerEvents: 'none', ...css });
  d.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="overflow:visible">${inner}</svg>`;
  return d;
}

/* ------------------------------------------------------------ motion */
// the house reveal: opacity + gaussian blur + slide up
export function rev(d, t0, o = {}) {
  const { dur = 0.24, y = 34, blur = 13, x = 0, s = 1, rot = 0, out = null, outDur = 0.18, base = '', outY = -10 } = o;
  each((t) => {
    if (t < t0 - 0.001 || (out !== null && t > out + outDur)) { d.style.visibility = 'hidden'; d.style.opacity = 0; return; }
    d.style.visibility = 'visible';
    const p = eOut(prog(t, t0, dur));
    let op = p, b = blur * (1 - p), ty = y * (1 - p), tx = x * (1 - p), sc = lerp(s, 1, p), r = rot * (1 - p);
    if (out !== null && t > out) { const q = eIn(prog(t, out, outDur)); op *= 1 - q; b += 10 * q; ty += outY * q; }
    d.style.opacity = op.toFixed(3);
    d.style.filter = b > 0.15 ? `blur(${b.toFixed(2)}px)` : 'none';
    d.style.transform = `${base} translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${sc.toFixed(4)}) rotate(${r.toFixed(3)}deg)`;
  });
  return d;
}

/* ------------------------------------------------------------ text */
// text(parent, 'html', {cls:'it|bd|pf|sm', x, y, size, t, out, align}) centred on x,y
export function text(parent, html, o) {
  const { cls = 'bd', x = W / 2, y, size = 100, t = 0, out = null, color, dur = 0.24, ls, w = null } = o;
  const d = el(parent, 'tx ' + cls, { left: x + 'px', top: y + 'px', fontSize: size + 'px' });
  if (color) d.style.color = color;
  if (ls) d.style.letterSpacing = ls;
  const inner = el(d, 'txi ' + (cls.split(' ').includes('bd') ? 'ink' : ''), {}, html);
  if (w) inner.style.width = w + 'px';
  rev(inner, t, { out, dur, ...(o.rev || {}) });
  return { d, inner };
}
// words of one line, each on its own time: [['the',t],['future',t]...]
export function words(parent, list, o) {
  const { cls = 'it', x = W / 2, y, size = 90, out = null } = o;
  const d = el(parent, 'tx ' + cls, { left: x + 'px', top: y + 'px', fontSize: size + 'px' });
  const row = el(d, 'row', { gap: (o.gap ?? 0.22) + 'em' });
  list.forEach(([w, t]) => { const s = el(row, 'txi ' + (cls.split(' ').includes('bd') ? 'ink' : ''), {}, w); rev(s, t, { out }); });
  return d;
}
// red (accent) label: the bar sweeps in from the left, the white text comes with it
export function label(parent, html, o) {
  const { x = W / 2, y, size = 92, t, dur = 0.36, out = null, color = ACC, ink = '#fff', pad = 0.2 } = o;
  const d = el(parent, 'tx', { left: x + 'px', top: y + 'px', fontSize: size + 'px' });
  const b = el(d, 'lbl', { background: color, color: ink, padding: `${0.09}em ${pad}em ${0.12}em` }, html);
  cue(t, 'label');
  each((tt) => {
    const on = tt >= t && (out === null || tt < out + 0.18);
    b.style.visibility = on ? 'visible' : 'hidden';
    if (!on) return;
    const p = eIO(prog(tt, t, dur));
    const q = out !== null ? eIn(prog(tt, out, 0.18)) : 0;
    b.style.clipPath = `inset(-30% ${(100 - p * 100).toFixed(2)}% -60% 0)`;
    b.style.opacity = (1 - q).toFixed(3);
    b.style.filter = q ? `blur(${(q * 10).toFixed(1)}px) drop-shadow(0 12px 14px rgba(120,10,5,.25))` : 'drop-shadow(0 12px 14px rgba(120,10,5,.25))';
  });
  return b;
}
// grey selection box with two I-beam handles that drags across the words; they go ghost -> ink under it
export function select(parent, html, o) {
  const { x = W / 2, y, size = 96, t, ghost = t - 0.4, dur = 0.5, out = null } = o;
  const d = el(parent, 'tx bd', { left: x + 'px', top: y + 'px', fontSize: size + 'px' });
  const wrap = el(d, 'sel');
  const g = el(wrap, 'txi', { color: '#c9c9c9' }, html); rev(g, ghost, { out });
  const box = el(wrap, 'selbox'), ink = el(wrap, 'selink'), inn = el(ink, 'txi', { color: '#0c0c0c' }, html);
  const h1 = el(wrap, 'hnd a'), h2 = el(wrap, 'hnd b');
  cue(t, 'type', -2);
  each((tt) => {
    const on = tt >= t && (out === null || tt < out);
    [box, ink, h1, h2].forEach((e) => { e.style.visibility = on ? 'visible' : 'hidden'; });
    if (!on) return;
    const p = eIO(prog(tt, t, dur)) * 100;
    box.style.clipPath = ink.style.clipPath = `inset(-20% ${(100 - p).toFixed(2)}% -20% 0)`;
    h2.style.left = `calc(${p.toFixed(2)}% - 3px)`;
  });
  return wrap;
}
// highlighter (stabilo): a see-through stroke of the accent runs over the words, line after line, and the ink stays readable.
// boxes: [{x, y, w, h}, ...] in the parent's pixels, one per line of text; win(...).mark('phrase', t) finds them for you
export function mark(parent, boxes, o) {
  const { t, dur = 0.36, gap = 0.22, out = null, color = ACC, seed = 5 } = o, R = rng(seed);
  boxes.forEach((b, i) => {
    const at = t + i * gap, px = b.h * 0.16, h = b.h * 1.2, y = b.y - b.h * 0.15, x = b.x - px, w = b.w + px * 2, j = () => (R() - 0.5) * h * 0.09;
    const top = [], bot = []; for (let k = 0; k <= 6; k++) { top.push([x + w * k / 6 + (k === 0 ? h * 0.06 : 0), y + j()]); bot.unshift([x + w * k / 6 - (k === 6 ? h * 0.06 : 0), y + h + j()]); }
    const s = svg(parent, `<path d="${smooth(top)} L${smooth(bot).slice(1)} Z" fill="${color}"/>`, { mixBlendMode: 'multiply' }, 10, 10);
    s.firstChild.style.display = 'block'; if (!i) cue(at, 'mark'); else cue(at, 'mark', -3);
    const p = s.querySelector('path');
    each((tt) => {
      const on = tt >= at && (out === null || tt < out + 0.18); s.style.visibility = on ? 'visible' : 'hidden'; if (!on) return;
      p.style.clipPath = `inset(-20% ${(100 - 100 * eIO(prog(tt, at, dur))).toFixed(2)}% -20% -5%)`; s.style.opacity = (0.46 * (out !== null ? 1 - prog(tt, out, 0.18) : 1)).toFixed(3);
    });
  });
}
// hand-drawn pen strokes: circle | underline | strike | arrow-free path 'd'
export function pen(parent, o) {
  const { t, dur = 0.45, color = ACC, width = 7, out = null, seed = 3 } = o;
  let dPath = o.d;
  const R = rng(seed);
  if (o.circle) {
    const { cx, cy, rx, ry } = o.circle; const pts = []; const n = 46;
    for (let i = 0; i <= n; i++) {
      const a = -2.35 + (i / n) * Math.PI * 2.16; const k = 1 + (i / n - 0.5) * 0.055 + (R() - 0.5) * 0.006;
      pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * (k + (i / n) * 0.03)]);
    }
    dPath = smooth(pts);
  } else if (o.line) {
    const [x1, y1, x2, y2] = o.line; const pts = [];
    for (let i = 0; i <= 8; i++) { const p = i / 8; pts.push([lerp(x1, x2, p), lerp(y1, y2, p) + Math.sin(p * 5 + seed) * (o.wob ?? 4) + (R() - 0.5) * 2]); }
    dPath = smooth(pts);
  }
  const s = svg(parent, `<path d="${dPath}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1.2"/>`);
  const p = s.querySelector('path');
  cue(t, 'pen');
  each((tt) => {
    const on = tt >= t && (out === null || tt < out + 0.18);
    s.style.visibility = on ? 'visible' : 'hidden';
    if (on) { p.style.strokeDashoffset = (1 - eIO(prog(tt, t, dur))).toFixed(4); s.style.opacity = out !== null ? (1 - prog(tt, out, 0.18)).toFixed(3) : 1; }
  });
  return s;
}
export function smooth(pts) {
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

/* ------------------------------------------------------------ grounds (layer 1) */
let grainURL = null;
function grain() {
  if (grainURL) return grainURL;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const im = g.createImageData(256, 256); const R = rng(11);
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (R() - 0.5) * 120; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); grainURL = c.toDataURL(); return grainURL;
}
function cloudURL(seed = 5) {        // soft plaster mottling
  const c = document.createElement('canvas'); c.width = 540; c.height = 960; const g = c.getContext('2d'); const R = rng(seed);
  for (let i = 0; i < 240; i++) {
    const x = R() * 540, y = R() * 960, r = 24 + R() * 110, a = 0.018 + R() * 0.03, w = R() < 0.5;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); const col = w ? '255,255,255' : '70,70,70';
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c.toDataURL();
}
// spot: light grey with a spotlight + mottling + cast shadow + grain + halftone. clean: near-white.
export function ground(parent, kind = 'spot', o = {}) {
  const g = el(parent, 'abs fill');
  const cy = o.cy ?? 50;
  if (kind === 'spot') {
    g.style.background = `radial-gradient(ellipse 62% 40% at 50% ${cy}%, #ffffff 0%, #fbfbfb 34%, #e2e2e2 62%, #b4b4b4 100%)`;
    el(g, 'abs fill', { background: 'radial-gradient(ellipse 90% 70% at 50% 46%, rgba(0,0,0,0) 45%, rgba(60,60,60,.42) 100%)' });
    el(g, 'abs fill', { backgroundImage: `url(${cloudURL(o.seed ?? 5)})`, backgroundSize: '100% 100%', mixBlendMode: 'multiply', opacity: 0.75 });
    if (o.shadow !== 'none') castShadow(g, o.shadow || 'band', o);
    el(g, 'abs fill', { backgroundImage: 'radial-gradient(rgba(0,0,0,.5) 1.5px, transparent 1.8px)', backgroundSize: '11px 11px', opacity: 0.16,
      maskImage: 'radial-gradient(ellipse 75% 55% at 12% 96%, #000 0%, transparent 70%)', webkitMaskImage: 'radial-gradient(ellipse 75% 55% at 12% 96%, #000 0%, transparent 70%)' });
  } else {
    g.style.background = `radial-gradient(ellipse 80% 55% at 50% ${cy}%, #fdfdfd 0%, #f5f5f5 55%, #e6e6e6 100%)`;
  }
  el(g, 'abs fill', { backgroundImage: `url(${grain()})`, mixBlendMode: 'overlay', opacity: kind === 'spot' ? 0.2 : 0.1 });
  return g;
}
function castShadow(g, kind, o) {
  if (kind === 'band') svg(g, `<defs><filter id="bl"><feGaussianBlur stdDeviation="9"/></filter></defs><path d="M330 -40 C420 420 380 760 640 1180 C800 1440 980 1640 1180 1800" fill="none" stroke="#000" stroke-opacity=".15" stroke-width="120" filter="url(#bl)"/>`);
  if (kind === 'window') svg(g, `<defs><filter id="bw"><feGaussianBlur stdDeviation="15"/></filter></defs><g filter="url(#bw)" fill="#000" fill-opacity=".13" transform="skewY(-14) translate(0,160)">
    <rect x="-80" y="-400" width="150" height="2900"/><rect x="380" y="-400" width="64" height="2900"/><rect x="800" y="-400" width="64" height="2900"/><rect x="-80" y="300" width="1300" height="58"/><rect x="-80" y="960" width="1300" height="58"/><rect x="-80" y="1620" width="1300" height="58"/></g>`);
  if (kind === 'blind') { let s = ''; for (let i = 0; i < 11; i++) s += `<rect x="-200" y="${-100 + i * 200}" width="1500" height="74"/>`; svg(g, `<defs><filter id="bb"><feGaussianBlur stdDeviation="20"/></filter></defs><g filter="url(#bb)" fill="#000" fill-opacity=".09" transform="rotate(-24 540 960)">${s}</g>`); }
}
// soft grid that fades out at the edges, behind the object
export function grid(parent, o) {
  const { cx = W / 2, cy = H / 2, r = 520, step = 92, t = 0 } = o; let s = '';
  for (let i = -7; i <= 7; i++) { s += `<line x1="${cx + i * step}" y1="${cy - r}" x2="${cx + i * step}" y2="${cy + r}"/><line x1="${cx - r}" y1="${cy + i * step}" x2="${cx + r}" y2="${cy + i * step}"/>`; }
  const d = svg(parent, `<g stroke="#8b8b8b" stroke-width="1.6" opacity=".55">${s}</g>`, { maskImage: `radial-gradient(circle ${r}px at ${cx}px ${cy}px,#000 25%,transparent 92%)`, webkitMaskImage: `radial-gradient(circle ${r}px at ${cx}px ${cy}px,#000 25%,transparent 92%)` });
  each((tt) => { d.style.opacity = prog(tt, t, 0.7).toFixed(3); });
  return d;
}
// thin rings that draw themselves round the object
export function rings(parent, o) {
  const { cx = W / 2, cy = H / 2, r0 = 250, step = 92, n = 4, t = 0, color = '#555' } = o; let s = '';
  for (let i = 0; i < n; i++) s += `<circle cx="${cx}" cy="${cy}" r="${r0 + i * step}" pathLength="1" stroke-dasharray="1 1" transform="rotate(${-70 + i * 35} ${cx} ${cy})"/>`;
  const d = svg(parent, `<g fill="none" stroke="${color}" stroke-width="1.5" opacity=".42">${s}</g>`);
  const cs = [...d.querySelectorAll('circle')];
  each((tt) => cs.forEach((c, i) => { c.style.strokeDashoffset = (1 - eIO(prog(tt, t + i * 0.12, 0.9))).toFixed(4); }));
  return d;
}
// blurred dark leaf shapes in a corner with a blue / amber fringe
export function leaf(parent, corner = 'br') {
  const flip = { br: '', bl: 'translate(1080 0) scale(-1 1)', tr: 'translate(0 1920) scale(1 -1)' }[corner];
  const shapes = '<ellipse cx="1000" cy="1640" rx="74" ry="205" transform="rotate(-14 1000 1640)"/><ellipse cx="760" cy="1868" rx="215" ry="62" transform="rotate(12 760 1868)"/>';
  svg(parent, `<defs><filter id="lf" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="13"/></filter></defs><g transform="${flip}"><g filter="url(#lf)"><g fill="#3a6bff" opacity=".85" transform="translate(-12 -5)">${shapes}</g><g fill="#ff9d2e" opacity=".85" transform="translate(12 5)">${shapes}</g><g fill="#141414">${shapes}</g></g></g>`);
}
// hand-drawn loops + corner brackets + tiny caps, for the clean scenes
export function loops(parent, o = {}) {
  const { t = 0, h = H, note = '', br = true } = o;
  const a = svg(parent, `<g fill="none" stroke="#1a1a1a" stroke-width="3.2" stroke-linecap="round"><path pathLength="1" stroke-dasharray="1 1" d="M-20 170 C90 150 150 110 175 66 C196 28 150 4 126 40 C100 82 170 150 262 168"/><path ${br ? '' : 'display="none"'} pathLength="1" stroke-dasharray="1 1" d="M1100 ${h - 190} C1010 ${h - 168} 960 ${h - 120} 968 ${h - 78} C978 ${h - 32} 1034 ${h - 48} 1024 ${h - 94} C1010 ${h - 150} 930 ${h - 170} 872 ${h - 224}"/></g>
    <g fill="none" stroke="#9a9a9a" stroke-width="2"><path d="M990 60 h34 v34"/><path d="M60 ${h - 94} v34 h34"/></g>${note ? `<text x="112" y="${h - 62}" font-family="Inter" font-size="17" letter-spacing="7" fill="#9a9a9a">${note}</text>` : ''}`);
  const ps = [...a.querySelectorAll('path[pathLength]')];
  each((tt) => { a.style.opacity = prog(tt, t, 0.25).toFixed(3); ps.forEach((p, i) => { p.style.strokeDashoffset = (1 - eIO(prog(tt, t + i * 0.15, 0.7))).toFixed(4); }); });
  return a;
}

/* ------------------------------------------------------------ playing tiles (sprite sheets: no video decode, always in sync) */
export const SPR = {};     // name -> {url, cols, rows, n, fps, w, h}
export function tile(parent, name, o) {
  const s = SPR[name]; const { x, y, w, h, r = 22, off = 0, cls = '', still = false } = o;
  const d = el(parent, 'abs tile ' + cls, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: r + 'px' });
  const k = Math.max(w / s.w, h / s.h);
  const bw = s.w * k, bh = s.h * k;
  d.style.backgroundImage = `url(${s.url})`;
  d.style.backgroundSize = `${(bw * s.cols).toFixed(2)}px ${(bh * s.rows).toFixed(2)}px`;
  each((t) => {
    const f = still ? 0 : Math.floor(((t + off) * s.fps) % s.n);
    d.style.backgroundPosition = `${(-(f % s.cols) * bw - (bw - w) / 2).toFixed(2)}px ${(-Math.floor(f / s.cols) * bh - (bh - h) / 2).toFixed(2)}px`;
  });
  return d;
}
// giant word / number filled with your own clips: grey first, the clips rise inside it from the bottom
export function cutout(parent, word, o) {
  const { y, size = 420, t, fill, tiles, out = null, cols = 4, rows = 2, font = "900 {s}px 'Inter'", track = -0.045 } = o;
  const c = document.createElement('canvas'); const g = c.getContext('2d'); const f = font.replace('{s}', size); g.font = f;
  if ('letterSpacing' in g) g.letterSpacing = `${track * size}px`;
  const tw = Math.ceil(g.measureText(word).width - track * size * 0.4), th = Math.ceil(size * 0.8);
  c.width = tw; c.height = th; g.font = f; if ('letterSpacing' in g) g.letterSpacing = `${track * size}px`; g.textBaseline = 'alphabetic'; g.fillText(word, 0, size * 0.755);
  const mask = `url(${c.toDataURL()})`;
  const wrap = el(parent, 'abs', { left: (W - tw) / 2 + 'px', top: y - th / 2 + 'px', width: tw + 'px', height: th + 'px', filter: 'drop-shadow(0 0 1.2px rgba(0,0,0,.55)) drop-shadow(0 22px 20px rgba(0,0,0,.24))' });
  const inn = el(wrap, 'abs fill', { maskImage: mask, webkitMaskImage: mask, maskSize: '100% 100%', webkitMaskSize: '100% 100%' });
  el(inn, 'abs fill', { background: 'linear-gradient(180deg,#8f8f8f 0%,#4c4c4c 100%)' });
  const lay = el(inn, 'abs fill');
  const cw = tw / cols, ch = th / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) tile(lay, tiles[(r * cols + k) % tiles.length], { x: k * cw - 1, y: r * ch - 1, w: cw + 2, h: ch + 2, r: 0, off: r * 0.7 + k * 0.4 });
  el(inn, 'abs fill', { background: 'linear-gradient(180deg,rgba(0,0,0,.06),rgba(0,0,0,.3))' });
  rev(wrap, t, { out, y: 26, blur: 10, dur: 0.3 });
  each((tt) => { const p = eIO(prog(tt, fill, 0.75)) * 130 - 15; lay.style.maskImage = lay.style.webkitMaskImage = `linear-gradient(0deg,#000 ${(p - 14).toFixed(1)}%,transparent ${(p + 14).toFixed(1)}%)`; });
  return wrap;
}

/* ------------------------------------------------------------ scenes */
const scenesEl = el(root, 'abs fill', { zIndex: 20 });
// full-screen scene. in: circle | cut | white | blur     out: blur | cut | none
export function scene(o) {
  const { s, e, inn = 'circle', out = 'blur', ground: gk = 'spot', gopt = {}, at = [50, 52], drift = 0.028 } = o;
  const box = el(scenesEl, 'abs fill scene');
  const cam = el(box, 'abs fill');
  ground(cam, gk, gopt);
  const IN = 0.4, OUT = 0.3;
  if (inn === 'circle') cue(s - 0.05, 'whoosh');
  if (inn === 'white' || inn === 'blur') cue(s - 0.05, 'whooshS');
  if (out === 'blur') cue(e - 0.12, 'whooshS', -2);
  each((t) => {
    const on = t >= s && t < e + (out === 'blur' ? OUT : 0);
    box.style.display = on ? 'block' : 'none';
    if (!on) return;
    let clip = 'none', op = 1, bl = 0, sc = 1 + drift * (1 - eOut(prog(t, s, Math.max(1, e - s))));
    if (inn === 'circle') { const p = prog(t, s, IN); if (p < 1) { const R = 4 + 1180 * (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2.2) / 2); clip = `circle(${R.toFixed(1)}px at ${at[0]}% ${at[1]}%)`; } }
    if (inn === 'white') { const p = eOut(prog(t, s, 0.22)); op = p; }
    if (inn === 'blur') { const p = eOut(prog(t, s, 0.3)); op = p; bl = 24 * (1 - p); }
    if (out === 'blur' && t > e - 0.1) { const q = prog(t, e - 0.1, OUT); bl += 26 * eIO(q); op *= 1 - eIn(clamp((q - 0.25) / 0.75)); }
    box.style.clipPath = clip; box.style.opacity = op.toFixed(3);
    cam.style.filter = bl > 0.2 ? `blur(${bl.toFixed(1)}px)` : 'none';
    cam.style.transform = `scale(${sc.toFixed(5)})`;
  });
  return cam;
}
/* the face layer: blur it when a blur-out scene hands back to it, move it for split screens */
const aw = document.getElementById('arollwrap');
const faceFx = []; export const face = (fn) => faceFx.push(fn);   // fn(t) -> {blur, y, s}
export function faceReturn(t0) { face((t) => { const p = prog(t, t0 - 0.05, 0.34); return p > 0 && p < 1 ? { blur: 24 * (1 - eOut(p)), s: 1 + 0.02 * (1 - eOut(p)) } : null; }); }
each((t) => {
  let b = 0, y = 0, s = 1;
  faceFx.forEach((f) => { const r = f(t); if (r) { b += r.blur || 0; y += r.y || 0; s *= r.s || 1; } });
  [aw, document.getElementById('fgwrap')].forEach((w) => { if (!w) return; w.style.filter = b > 0.2 ? `blur(${b.toFixed(1)}px)` : 'none'; w.style.transform = `translateY(${y.toFixed(1)}px) scale(${s.toFixed(5)})`; });
});
// split: the white panel's bottom edge rises and the face moves into the lower part; at e the panel leaves upwards
export function split(o) {
  const { s, e, panel = 905, faceY = 690, dur = 0.55, from = 'full' } = o;   // full: the panel was the whole screen; top: it drops in over the face
  face((t) => { if (t < s || t > e + 0.45) return null; const p = eIO(prog(t, s, dur)), q = eIO(prog(t, e, 0.42)); return { y: lerp(from === 'top' ? faceY * p : faceY + 420 * (1 - p), 0, q) }; });
  cue(s, 'whoosh', -1); cue(e, 'whoosh', -1);
  const R = { h: (t) => from === 'top' ? panel : lerp(H, panel, eIO(prog(t, s, dur))), up: (t) => (from === 'top' ? -panel * 1.05 * (1 - eIO(prog(t, s, dur))) : 0) - panel * 1.05 * eIO(prog(t, e, 0.42)), mb: (t) => (Math.sin(Math.PI * prog(t, e, 0.42)) + (from === 'top' ? Math.sin(Math.PI * prog(t, s, dur)) * 0.8 : 0)) * 14 };
  // a recording sits above the scenes: carry it along when the panel comes and goes
  R.carry = (el) => each((t) => { el.style.translate = `0 ${R.up(t).toFixed(1)}px`; });
  R.hold = (cam) => { const h = cam.parentElement; each((t) => { if (t < s - 1 || t > e + 0.5) return; h.style.clipPath = t >= s ? `inset(0 0 ${(H - R.h(t)).toFixed(1)}px 0)` : h.style.clipPath; h.style.transform = `translateY(${R.up(t).toFixed(1)}px)`; h.style.filter = R.mb(t) > 0.3 ? `blur(${R.mb(t).toFixed(1)}px)` : 'none'; }); };
  return R;
}

/* ------------------------------------------------------------ behind the head */
const behind = document.getElementById('behind'), dim = document.getElementById('dim');
const dims = [];
each((t) => { let d = 0; dims.forEach(([s, e, a]) => { if (t >= s && t < e + 0.3) d = Math.max(d, a * eOut(prog(t, s, 0.3)) * (1 - prog(t, e, 0.25))); }); dim.style.opacity = d.toFixed(3); });
// the room dims behind them so white reads on any wall (only where the cut-out covers the person)
export const dimRoom = (s, e, a = 0.55) => dims.push([s, e, a]);
const bigs = [];
export function bigWord(word, o) {
  bigs.push([word.toLowerCase(), o.s]);
  const { s, e, y = 250, size = 330, color = '#fff', font = 'Inter', track = -0.05 } = o;
  const d = el(behind, 'abs bigw', { left: 0, width: W + 'px', top: y - size * 0.6 + 'px', height: size * 1.2 + 'px', lineHeight: size * 1.2 + 'px', fontSize: size + 'px', letterSpacing: track + 'em', color, fontFamily: font });
  const row = el(d, 'row', { justifyContent: 'center', height: '100%', overflow: 'hidden' });
  [...word].forEach((ch, i) => {
    const m = el(row, '', { display: 'inline-block', whiteSpace: 'pre' }, ch);
    each((t) => {
      const on = t >= s && t < e + 0.25; m.style.visibility = on ? 'visible' : 'hidden'; if (!on) return;
      const p = eOut5(prog(t, s + i * 0.022, 0.5)), q = eIn(prog(t, e, 0.22));
      m.style.transform = `translateY(${((1 - p) * 108 - q * 105).toFixed(2)}%) rotate(${((1 - p) * 5).toFixed(2)}deg)`;
    });
  });
  cue(s, 'whooshS', 1); cue(s + 0.1, 'hit', o.hit ?? -3);
  return d;
}
// a row of the user's own clips sliding in behind the head
export function reelsRow(names, o) {
  const { s, e, y = 130, w = 300, h = 470, gap = 26, speed = 70 } = o;
  const row = el(behind, 'abs', { left: 0, top: y + 'px', width: '4000px', height: h + 'px' });
  names.forEach((n, i) => { const d = tile(row, n, { x: i * (w + gap), y: 0, w, h, r: 26, off: i * 0.5, cls: 'reel' }); each((t) => { const p = eOut(prog(t, s + i * 0.07, 0.45)); d.style.opacity = p.toFixed(3); d.style.transform = `translateX(${((1 - p) * 220).toFixed(1)}px)`; }); });
  each((t) => {
    const on = t >= s && t < e + 0.25; row.style.visibility = on ? 'visible' : 'hidden'; if (!on) return;
    const q = eIn(prog(t, e, 0.22));
    row.style.transform = `translateX(${(-150 - (t - s) * speed).toFixed(1)}px)`; row.style.opacity = (1 - q).toFixed(3); row.style.filter = q ? `blur(${(q * 14).toFixed(1)}px)` : 'none';
  });
  cue(s, 'whoosh'); names.slice(0, 4).forEach((_, i) => cue(s + 0.12 + i * 0.09, 'tick', -4));
}

/* ------------------------------------------------------------ captions: two words, under the chin */
const capsEl = document.getElementById('caps');
export function captions(list, hidden, o = {}) {
  const { y = 1222, size = 66 } = o;
  list.forEach((c0) => {
    // a word already huge behind the head is never captioned too
    const c = { ...c0, w: c0.w.split(' ').filter((w) => !bigs.some(([b, t]) => b === w.toLowerCase() && c0.s > t - 1 && c0.s < t + 0.8)).join(' ') };
    if (!c.w) return;
    if (hidden.some(([a, b]) => c.s >= a - 0.02 && c.s < b - 0.02)) return;
    const d = el(capsEl, 'tx cap', { left: W / 2 + 'px', top: (c.y ?? y) + 'px', fontSize: size + 'px' });
    const i = el(d, 'txi', {}, c.w);
    const h = hidden.find(([a]) => a > c.s && a < c.e); const end = h ? h[0] : c.e;
    rev(i, c.s, { dur: 0.2, y: 26, blur: 10, out: end - 0.07, outDur: 0.1, outY: -4 });
  });
}
// stacked hook: small italic line, big bold line under the chin
export function stack(lines, o) {
  const { out, y = 1205 } = o; let yy = y;
  lines.forEach((l) => { text(capsEl, l.html, { cls: (l.it ? 'it' : 'bdw') + ' onface', x: W / 2, y: yy, size: l.size, t: l.t, out }); yy += l.size * (l.it ? 0.62 : 0.5) + (l.gap ?? 34); });
}

/* ------------------------------------------------------------ dark glass card */
const cardsEl = document.getElementById('cards');
export function glass(o) {
  const { s, e, x = 108, y = 1180, w = 864, h = 400 } = o;
  const g = el(cardsEl, 'glass', { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  const edge = el(g, 'gedge'), inn = el(g, 'abs fill', { padding: '34px 42px' });
  rev(g, s, { dur: 0.3, y: 54, blur: 18, s: 0.97, out: e, outDur: 0.26 });
  cue(s, 'card');
  each((t) => { const a = ((t - s) * 95 + 200) % 360; edge.style.setProperty('--a', a.toFixed(1) + 'deg'); });
  return { g, inn, edge, x, y, w, h };
}

/* ------------------------------------------------------------ go */
export function start() {
  const at = (t) => { for (let i = 0; i < subs.length; i++) subs[i](t); };
  const proxy = { t: 0 };
  const tl = gsap.timeline({ paused: true });
  tl.to(proxy, { t: DUR, duration: DUR, ease: 'none', onUpdate: () => at(proxy.t) }, 0);
  window.__timelines = window.__timelines || {};
  window.__timelines['main'] = tl;
  window.__at = at;
  cues.sort((a, b) => a.t - b.t);
  const c = document.createElement('script'); c.type = 'application/json'; c.id = 'cues'; c.textContent = JSON.stringify(cues); document.body.appendChild(c);
  at(0);
}

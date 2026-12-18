// Amethyst runtime: lavender motion posters. Everything is a function of time (seek-safe), nothing is random at run time.
// Learned from the Pinterest '2-D Motion Reel' (Art_of_Elite): lavender page + dashed grid, a condensed italic serif word in a violet
// gradient that wipes in letter by letter out of a blur, small sans lines that blur in word by word, glass objects that rise,
// huge out-of-focus violet petals in the corners, and white-bloom cuts (the frame flashes to white and the next poster comes out of it).
import { PLAN } from './plan.js';
const W = 1080, H = 1920, CX = W / 2, CY = H / 2, FPS = 30;
const SEQ_EXT = 'webp';   // turntable frames: img/turn/<name>/0000.webp ...
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const E = {
  lin: (x) => x,
  outExpo: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)), inExpo: (x) => (x <= 0 ? 0 : Math.pow(2, 10 * x - 10)),
  out3: (x) => 1 - Math.pow(1 - x, 3), in3: (x) => x * x * x, io3: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  out5: (x) => 1 - Math.pow(1 - x, 5), in5: (x) => x ** 5, io5: (x) => (x < 0.5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2),
  back: (x) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2),
};
const pr = (t, a, d, e = 'lin') => E[e](clamp((t - a) / d));
const mix = (a, b, k) => a + (b - a) * k;
const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const el = (tag, cls, parent, css) => { const e = document.createElement(tag); if (cls) e.className = cls; if (css) Object.assign(e.style, css); if (parent) parent.appendChild(e); return e; };
const PRE = [];
const svgNS = 'http://www.w3.org/2000/svg';
const svg = (w, h, inner, parent) => { const s = document.createElementNS(svgNS, 'svg'); s.setAttribute('width', w); s.setAttribute('height', h); s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.style.display = 'block'; s.style.overflow = 'visible'; s.innerHTML = inner; parent.appendChild(s); return s; };
const px = (n) => n.toFixed(2) + 'px';
let UID = 0;
// keyframed number: 5  or  [[t, v, ease], [t, v, ease], ...] (ease belongs to the segment that ENDS on that key)
function kf(v, t) {
  if (typeof v === 'number') return v;
  if (t <= v[0][0]) return v[0][1];
  for (let i = 1; i < v.length; i++) if (t <= v[i][0]) return mix(v[i - 1][1], v[i][1], E[v[i][2] || 'io3']((t - v[i - 1][0]) / (v[i][0] - v[i - 1][0])));
  return v[v.length - 1][1];
}
const VIOLET = ['#5e0fac', '#7a1fc8', '#a654ea'];

// ---------------------------------------------------------------- the dashed grid with dots where the lines cross
function grid(parent, G) {
  const [y0, y1] = G.y || [360, 940], cell = G.cell || 112, h = y1 - y0, id = 'g' + (UID++), off = G.ox ?? 28;
  const d = el('div', 'grid', parent, { top: px(y0), height: px(h), opacity: G.o ?? 1,
    webkitMaskImage: `linear-gradient(180deg, transparent 0, #000 ${G.fade ?? 110}px, #000 ${h - (G.fade ?? 110)}px, transparent 100%), linear-gradient(90deg, rgba(0,0,0,.35) 0, #000 18%, #000 82%, rgba(0,0,0,.35) 100%)`,
    webkitMaskComposite: 'source-in', maskComposite: 'intersect' });
  const oy = (cell - (h % cell)) / 2;
  svg(W, h, `<defs><pattern id="${id}" x="${off}" y="${-oy}" width="${cell}" height="${cell}" patternUnits="userSpaceOnUse">
    <path d="M 0 0.5 H ${cell}" stroke="${G.color || '#a594b8'}" stroke-width="1.5" stroke-dasharray="7 6" fill="none" opacity=".95"/>
    <path d="M 0.5 0 V ${cell}" stroke="${G.color || '#a594b8'}" stroke-width="1.5" stroke-dasharray="7 6" fill="none" opacity=".95"/>
    <circle cx="0.5" cy="0.5" r="4.2" fill="${G.dot || '#9480ab'}"/></pattern></defs><rect width="${W}" height="${h}" fill="url(#${id})"/>`, d);
  return d;
}

// ---------------------------------------------------------------- silhouettes (head and shoulders), drawn, no photo needed
function silPath(w, h, v) {
  // head and shoulders, in units of the height: skull top 0, chin .33, neck .36-.41, shoulders .47, torso to the bottom; v picks the hair
  const cx = w / 2, U = h, hw = U * (0.112 + v * 0.018), long = v > 0.7, bun = v < 0.18;
  const P = (x, y) => `${(cx + x * U).toFixed(1)} ${(y * U).toFixed(1)}`, M = (x, y) => `${(cx - x * U).toFixed(1)} ${(y * U).toFixed(1)}`, k = hw / U;
  const right = long
    ? `C ${P(k * 1.02, 0.02)}, ${P(k * 1.25, 0.2)}, ${P(k * 1.2, 0.36)} C ${P(k * 1.18, 0.42)}, ${P(0.12, 0.44)}, ${P(0.16, 0.445)}`
    : `C ${P(k * 1.03, 0.25)}, ${P(k * 0.82, 0.31)}, ${P(k * 0.42, 0.335)} L ${P(0.068, 0.36)} L ${P(0.074, 0.405)} C ${P(0.13, 0.425)}, ${P(0.16, 0.44)}, ${P(0.2, 0.445)}`;
  const left = long
    ? `C ${M(0.12, 0.44)}, ${M(k * 1.18, 0.42)}, ${M(k * 1.2, 0.36)} C ${M(k * 1.25, 0.2)}, ${M(k * 1.02, 0.02)}, ${M(k, 0.16)}`
    : `C ${M(0.16, 0.44)}, ${M(0.13, 0.425)}, ${M(0.074, 0.405)} L ${M(0.068, 0.36)} L ${M(k * 0.42, 0.335)} C ${M(k * 0.82, 0.31)}, ${M(k * 1.03, 0.25)}, ${M(k, 0.16)}`;
  const sw = 0.4 + v * 0.05;
  return `M ${M(k, 0.16)} C ${M(k, -0.01)}, ${P(k, -0.01)}, ${P(k, 0.16)} ${right}
    C ${P(sw * 0.78, 0.45)}, ${P(sw, 0.47)}, ${P(sw * 1.06, 0.53)} C ${P(sw * 1.1, 0.6)}, ${P(sw * 1.12, 0.75)}, ${P(sw * 1.14, 1.0)} L ${M(sw * 1.14, 1.0)}
    C ${M(sw * 1.12, 0.75)}, ${M(sw * 1.1, 0.6)}, ${M(sw * 1.06, 0.53)} C ${M(sw, 0.47)}, ${M(sw * 0.78, 0.45)}, ${M(long ? 0.16 : 0.2, 0.445)} ${left} Z`
    + (bun ? ` M ${P(0, -0.035)} m ${-hw * 0.42} 0 a ${hw * 0.42} ${hw * 0.36} 0 1 0 ${hw * 0.84} 0 a ${hw * 0.42} ${hw * 0.36} 0 1 0 ${-hw * 0.84} 0` : '');
}

// ---------------------------------------------------------------- the parts a poster is made of
// each maker fills `c` (a box centred on the layer's x,y) and may return fn(t, scene, st) called every frame
const MAKE = {
  // a picture (glass object, photo, cut-out). enter.rise = comes up from below with motion blur
  img(L, c) {
    // L.seq = 'turn/gem' (+ n): a turntable rendered in Blender (art/turn/<name>/0000.png...), played across the poster (or sdur seconds from st)
    const box = el('div', '', c, { position: 'relative', width: px(L.w) }), F = [];
    if (L.seq) for (let i = 0; i < (L.n || 48); i++) { const q = el('img', '', box, { width: '100%', display: 'block', position: i ? 'absolute' : 'relative', left: 0, top: 0, visibility: i ? 'hidden' : 'visible' }); q.src = `assets/img/${L.seq}/${String(i).padStart(4, '0')}.${L.ext || SEQ_EXT}`; F.push(q); }
    else { const q = el('img', '', box, { width: '100%', display: 'block' }); q.src = `assets/img/${L.src}`; F.push(q); }
    if (L.flip) box.style.transform = 'scaleX(-1)';
    const f = []; if (L.shadow !== false && L.shadow !== 0) f.push(`drop-shadow(0 ${L.sy ?? 26}px ${L.sb ?? 30}px rgba(70,20,120,${L.so ?? 0.26}))`);
    if (L.glowc) f.push(`drop-shadow(0 0 ${L.glowr || 40}px ${L.glowc})`);
    const base = f.join(' '); box.style.filter = base; let last = 0;
    return (t, s, st) => {
      const b = (L.blur ? kf(L.blur, t) : 0) + (st.mb || 0); box.style.filter = `${b > 0.2 ? `blur(${b.toFixed(2)}px) ` : ''}${base}`;
      if (F.length > 1) { const t0 = L.st ?? L.enter?.t ?? s.t0, u = clamp((t - t0) / (L.sdur || Math.max(0.6, s.t1 - t0 + 0.25))); const a = L.f0 ?? 0, z = L.f1 ?? F.length - 1, i = Math.round(a + (z - a) * u);
        if (i !== last) { F[last].style.visibility = 'hidden'; F[i].style.visibility = 'visible'; last = i; } }
    };
  },
  // a four-point light glint on glass that flashes (and repeats every `every` s)
  glint(L, c) {
    const r = L.r || 70, id = 'g' + (UID++), q = r * 0.09;
    const s = svg(r * 2, r * 2, `<defs><radialGradient id="${id}"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".35" stop-color="#f3e6ff" stop-opacity=".55"/><stop offset="1" stop-color="#e0c8ff" stop-opacity="0"/></radialGradient></defs>
      <circle cx="${r}" cy="${r}" r="${r * 0.5}" fill="url(#${id})"/><path d="M ${r} 0 L ${r + q} ${r - q} L ${2 * r} ${r} L ${r + q} ${r + q} L ${r} ${2 * r} L ${r - q} ${r + q} L 0 ${r} L ${r - q} ${r - q} Z" fill="#fff"/>`, c);
    return (t, sc, st) => { let a = t - (L.t ?? sc.t0); if (L.every && a > 0) a %= L.every; a /= L.dur || 0.55; const k = a < 0 || a > 1 ? 0 : Math.sin(a * Math.PI); st.k = 0.15 + 0.85 * k; st.r = a * 70; s.style.opacity = k.toFixed(3); };
  },
  // rings that ripple out from a click
  ripple(L, c) {
    const R = L.r || 150, s = svg(R * 2, R * 2, [0, 1, 2].map(() => `<circle cx="${R}" cy="${R}" r="1" fill="none" stroke="${L.color || '#9a3ee0'}" stroke-width="${L.line || 4}"/>`).join(''), c), C = [...s.querySelectorAll('circle')];
    return (t, sc) => C.forEach((q, i) => { const a = (t - (L.t ?? sc.t0) - i * 0.13) / (L.dur || 0.75); const k = a < 0 || a > 1 ? 0 : 1; q.setAttribute('r', (Math.max(1, R * E.out3(clamp(a)))).toFixed(1)); q.style.opacity = (k * (1 - clamp(a)) * 0.9).toFixed(3); });
  },
  // a winding stream of small walking people going away into the distance (the reference's crowd); src = black cut-outs of walkers, shown grey (lighter far away)
  crowd(L, c) {
    c.style.transform = 'none'; const P = L.path || [[150, 2080], [430, 1560], [300, 1080], [640, 700], [800, 330], [900, 120]], N = L.n || 240, src = L.src;
    const cr = (p0, p1, p2, p3, u) => { const u2 = u * u, u3 = u2 * u; return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3); };
    const pts = []; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 40; j++) { const u = j / 40, a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; pts.push([cr(a[0], b[0], d[0], e[0], u), cr(a[1], b[1], d[1], e[1], u)]); }
    pts.push(P[P.length - 1]); const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const tot = acc[acc.length - 1];
    const at = (u) => { const d = clamp(u) * tot; let i = 1; while (i < acc.length - 1 && acc[i] < d) i++; const k = (d - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1]); const a = pts[i - 1], b = pts[i]; return [mix(a[0], b[0], k), mix(a[1], b[1], k), b[0] - a[0], b[1] - a[1]]; };
    const sn = L.sn || 250, sf = L.sf || 12, wn = L.wn || 560, wf = L.wf || 26, box = el('div', '', c, { position: 'absolute', left: 0, top: 0, filter: L.shadowF ?? 'drop-shadow(8px 6px 4px rgba(70,30,110,.22))' });
    const M = []; for (let i = 0; i < N; i++) { const u0 = Math.pow((i + rnd(i * 2.3)) / N, L.bias || 0.8); const q = el('img', '', box, { position: 'absolute', left: 0, top: 0, transformOrigin: '50% 100%' }); q.src = `assets/img/${src[i % src.length]}`; M.push({ q, u0, lat: (rnd(i * 7.1) - 0.5) * 2, ph: rnd(i * 3.7) * 6.28, sp: 0.8 + rnd(i * 1.9) * 0.4 }); }
    M.sort((a, b) => b.u0 - a.u0).forEach((m, i) => { m.q.style.zIndex = i; });
    return (t, sc) => { const a = t - (L.t ?? sc.t0); for (const m of M) { const u = m.u0 + (L.speed ?? 0.018) * m.sp * a, [x, y, dx, dy] = at(u), h = sn * Math.pow(sf / sn, u), w = wn * Math.pow(wf / wn, u), nx = -dy, ny = dx, nl = Math.hypot(nx, ny) || 1;
      const X = x + nx / nl * m.lat * w / 2, Y = y + ny / nl * m.lat * w / 2 * 0.35 - Math.abs(Math.sin(m.ph + a * 7 * m.sp)) * h * 0.025, rise = L.rise ? E.out5(clamp((a - u * 0.25) / 0.5)) : 1;
      m.q.style.height = px(h); m.q.style.transform = `translate(${px(X)}, ${px(Y)}) translate(-50%, -100%) scaleX(${dx < 0 ? -1 : 1})`; m.q.style.opacity = (mix(0.92, 0.3, u) * clamp((1.02 - u) / 0.12) * rise).toFixed(3); m.q.style.filter = `invert(${(L.grey ?? 0.34) + u * 0.25})${u < 0.06 ? ' blur(2px)' : ''}`; } };
  },
  // a row of real-looking people (black cut-outs from photos) rising from the bottom; the `hero` one filled with the violet gradient
  people(L, c) {
    const S = L.src, n = S.length, hero = L.hero ?? Math.floor(n / 2), base = L.h || 900, P = [];
    for (let i = 0; i < n; i++) {
      const dist = Math.abs(i - hero), k = i === hero ? 1 : (L.ks ?? 0.84) - 0.05 * dist + (rnd(i * 5.3) - 0.5) * 0.05, h = base * k, x = (i - hero) * (L.gap || 300) + (rnd(i * 3.1) - 0.5) * 30;
      const d = el('div', '', c, { position: 'absolute', left: px(x), top: px(-h), height: px(h), transform: 'translateX(-50%)', zIndex: 10 - dist, filter: dist >= 2 ? 'blur(4px)' : dist === 1 ? 'blur(1px)' : 'drop-shadow(0 20px 40px rgba(90,20,150,.35))' });
      const w = el('div', '', d, { position: 'relative', height: '100%', display: 'inline-block' }); const im = el('img', '', w, { height: '100%', display: 'block' }); im.src = `assets/img/${S[i]}`;
      if (L.flip && L.flip.includes(i)) w.style.transform = 'scaleX(-1)';
      if (i === hero) { const g = el('div', '', w, { position: 'absolute', inset: 0, background: 'linear-gradient(180deg,#6a0fb4 0%,#8a2fd6 55%,#b268f2 100%)' }); g.style.webkitMaskImage = g.style.maskImage = `url(assets/img/${S[i]})`; g.style.webkitMaskSize = g.style.maskSize = '100% 100%'; }
      else if (L.ink) im.style.filter = `brightness(${L.ink})`;
      P.push({ d, i, dist, h });
    }
    return (t, sc) => P.forEach(({ d, i, dist, h }) => { const p = pr(t, (L.t ?? sc.t0) + (i === hero ? 0.12 : 0.04 * dist), L.dur || 0.6, 'out5'); d.style.transform = `translate(-50%, ${px((1 - p) * h * 0.95)})`; });
  },
  // an exploded view: glass panes in 3D that pull apart (each holds html: the grid, the object, the word)
  stack(L, c) {
    const w = L.w || 600, h = L.h || 760, wrap = el('div', '', c, { width: px(w), height: px(h), position: 'relative', perspective: px(L.persp || 1800) });
    const rig = el('div', '', wrap, { position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateX(${L.ax ?? 58}deg) rotateZ(${L.az ?? -34}deg)` });
    const n = L.panes.length, Pn = L.panes.map((p) => { const d = el('div', 'pane', rig, { position: 'absolute', inset: 0, borderRadius: '36px', overflow: 'hidden', border: '3px solid rgba(255,255,255,.85)', background: p.bg || 'rgba(255,255,255,.16)', boxShadow: '0 40px 70px rgba(80,20,130,.28), inset 0 0 60px rgba(255,255,255,.25)' }); d.innerHTML = p.html || ''; return d; });
    return (t, sc) => Pn.forEach((d, i) => { const k = pr(t, (L.t ?? sc.t0) + i * 0.09, L.dur || 0.8, 'out5'), z = (i - (n - 1) / 2) * (L.gap || 230) * k + (1 - pr(t, (L.t ?? sc.t0) + i * 0.09, 0.5, 'out3')) * -400; d.style.transform = `translateZ(${px(z)})`; d.style.opacity = clamp(pr(t, (L.t ?? sc.t0) + i * 0.09, 0.25) * 1).toFixed(3); });
  },
  // the big out-of-focus violet petals in the corners (3-5 thick rounded arms from one point)
  petal(L, c) {
    const r = L.r || 380, n = L.arms || 4, wd = L.wd || r * 0.36, id = 'p' + (UID++), A = L.angles || Array.from({ length: n }, (_, i) => i * 360 / n + (L.a0 || 0));
    let s = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${L.c0 || '#6a10b8'}"/><stop offset=".65" stop-color="${L.c1 || '#8a2fd8'}"/><stop offset="1" stop-color="${L.c2 || '#a556ec'}"/></linearGradient></defs>`;
    A.forEach((a, i) => { const len = r * (L.lens ? L.lens[i] : 0.82 + 0.18 * rnd(i + (L.seed || 1))); s += `<rect x="${r}" y="${r - wd / 2}" width="${len}" height="${wd}" rx="${wd / 2}" fill="url(#${id})" transform="rotate(${a} ${r} ${r})"/>`; });
    s += `<circle cx="${r}" cy="${r}" r="${wd * 0.62}" fill="${L.c0 || '#6a10b8'}"/>`;
    const d = el('div', '', c, { filter: `blur(${L.blur ?? 14}px)`, opacity: L.o ?? 0.92 }); svg(r * 2, r * 2, s, d);
    return L.blurKf ? (t) => { d.style.filter = `blur(${kf(L.blurKf, t).toFixed(2)}px)`; } : null;
  },
  // extra grid anywhere
  grid(L, c) { c.style.transform = 'none'; const g = grid(c, L); g.style.left = px(-L.x); g.style.top = px((L.y0 || 0) - L.y); },
  // a soft round violet or white glow (behind a glass object, behind the head)
  glow(L, c) { el('div', '', c, { width: px(L.r * 2), height: px(L.r * 2), borderRadius: '50%', background: `radial-gradient(circle, ${L.color || 'rgba(170,90,240,.55)'} 0%, rgba(170,90,240,0) 70%)` }); },
  // thin orbit arcs that draw themselves on (one solid, one dotted)
  arcs(L, c) {
    const r = L.r || 900, R2 = r * (L.k2 || 0.82), a0 = (L.a0 ?? 200) * Math.PI / 180, a1 = (L.a1 ?? 300) * Math.PI / 180, S = r * 2 + 20;
    const arc = (R) => { const x0 = S / 2 + Math.cos(a0) * R, y0 = S / 2 + Math.sin(a0) * R, x1 = S / 2 + Math.cos(a1) * R, y1 = S / 2 + Math.sin(a1) * R; return `M ${x0} ${y0} A ${R} ${R} 0 0 1 ${x1} ${y1}`; };
    const s = svg(S, S, `<path class="a1" d="${arc(r)}" fill="none" stroke="${L.color || '#8f84a0'}" stroke-width="${L.line || 2}" stroke-linecap="round"/>
      <path class="a2" d="${arc(R2)}" fill="none" stroke="${L.color || '#8f84a0'}" stroke-width="${L.line || 2}" stroke-dasharray="3 9" stroke-linecap="round"/>`, c);
    const p1 = s.querySelector('.a1'), p2 = s.querySelector('.a2'), l1 = r * Math.abs(a1 - a0), l2 = R2 * Math.abs(a1 - a0);
    p1.setAttribute('stroke-dasharray', `${l1} ${l1}`);
    return (t, sc) => { const k = pr(t, L.t ?? sc.t0, L.dur || 0.9, 'out3'), k2 = pr(t, (L.t ?? sc.t0) + 0.12, L.dur || 0.9, 'out3'); p1.setAttribute('stroke-dashoffset', (l1 * (1 - k)).toFixed(1)); p2.style.clipPath = `inset(0 ${((1 - k2) * 100).toFixed(1)}% 0 0)`; };
  },
  // a heartbeat line that draws itself, violet with a glow, the head bright
  ecg(L, c) {
    const w = L.w || 700, h = L.h || 220, m = h / 2; let d = `M 0 ${m}`; const beats = L.beats || [0.18, 0.5, 0.86];
    let x = 0; const step = w / 60;
    for (let i = 1; i <= 60; i++) { x = i * step; const q = i / 60; const b = beats.find((v) => Math.abs(q - v) < 0.035); let y = m; if (b !== undefined) { const k = (q - b) / 0.035; y = m - Math.sin(k * Math.PI * 1.5) * h * 0.46 * (1 - Math.abs(k)); } else y = m + Math.sin(i * 1.7) * 3; d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`; }
    const s = svg(w, h, `<path d="${d}" fill="none" stroke="${L.color || '#9a3ce6'}" stroke-width="${L.line || 4}" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 8px rgba(160,70,240,.85))"/>`, c);
    const p = s.querySelector('path'), len = p.getTotalLength(); p.setAttribute('stroke-dasharray', `${len} ${len}`);
    return (t, sc) => p.setAttribute('stroke-dashoffset', (len * (1 - pr(t, L.t ?? sc.t0, L.dur || 1.4, 'lin'))).toFixed(1));
  },
  // the violet stage: a band coming down the middle that opens into a platform (the 'THEY BUILT STORIES' poster)
  stage(L, c) {
    c.style.transform = 'none'; const bw = L.bw || 380, by = L.by || 760, py = L.py || 1150, id = 'st' + (UID++);
    const s = svg(W, H, `<defs>
      <linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a0fb8"/><stop offset="1" stop-color="#8124cf"/></linearGradient>
      <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7514c4"/><stop offset="1" stop-color="#9a3ee0"/></linearGradient>
      <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8e2fd8"/><stop offset="1" stop-color="#b064f2"/></linearGradient>
      <linearGradient id="${id}d" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#efe6f8"/><stop offset="1" stop-color="#cfa6ee"/></linearGradient>
      <linearGradient id="${id}e" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#e9dcf5"/><stop offset="1" stop-color="#c596ea"/></linearGradient>
      <filter id="${id}s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="16"/></filter></defs>
      <rect x="0" y="0" width="${W / 2}" height="${H}" fill="url(#${id}d)"/><rect x="${W / 2}" y="0" width="${W / 2}" height="${H}" fill="url(#${id}e)"/>
      <g class="band"><rect x="${CX - bw / 2 + 14}" y="-10" width="${bw}" height="${by + 10}" fill="rgba(60,0,100,.35)" filter="url(#${id}s)"/><rect x="${CX - bw / 2}" y="-10" width="${bw}" height="${by + 10}" fill="url(#${id}a)"/></g>
      <g class="plat"><polygon points="${CX - bw / 2},${by} ${CX + bw / 2},${by} ${W + 40},${py} ${-40},${py}" fill="url(#${id}b)"/>
      <rect x="-40" y="${py}" width="${W + 80}" height="${H - py}" fill="url(#${id}c)"/>
      <polygon points="${CX - bw / 2},${by} ${CX + bw / 2},${by} ${CX + bw / 2 + 8},${by + 6} ${CX - bw / 2 - 8},${by + 6}" fill="rgba(255,255,255,.25)"/></g>`, c);
    const band = s.querySelector('.band'), plat = s.querySelector('.plat');
    return (t, sc) => { const a = pr(t, L.t ?? sc.t0, L.dur || 0.42, 'out5'), b = pr(t, (L.t ?? sc.t0) + 0.18, 0.4, 'out5'); band.style.transform = `scaleY(${a.toFixed(4)})`; band.style.transformOrigin = '50% 0'; plat.style.transform = `translateY(${px(380 * (1 - b))})`; plat.style.opacity = b.toFixed(3); };
  },
  // a row of head-and-shoulders silhouettes that rise from the bottom; one in the violet gradient (`hero`), the ones at the edges out of focus
  sil(L, c) {
    const n = L.n || 5, hero = L.hero ?? Math.floor(n / 2), id = 's' + (UID++), base = L.h || 760, P = [];
    const g = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a0fb4"/><stop offset=".55" stop-color="#8a2fd6"/><stop offset="1" stop-color="#b268f2"/></linearGradient>
      <linearGradient id="${id}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16101c"/><stop offset="1" stop-color="#050307"/></linearGradient></defs>`;
    for (let i = 0; i < n; i++) {
      const dist = Math.abs(i - hero), k = i === hero ? 1 : 0.8 - 0.07 * dist + (rnd(i * 5.3) - 0.5) * 0.06, w = base * k * 1.02, h = base * k, x = (i - hero) * (L.gap || 300) + (rnd(i * 3.1) - 0.5) * 40;
      const d = el('div', '', c, { position: 'absolute', left: px(x - w / 2), top: px(-h), filter: dist >= 2 ? 'blur(5px)' : dist === 1 ? 'blur(1.2px)' : 'none', zIndex: 10 - dist });
      const hv = L.hair ? L.hair[i % L.hair.length] : i === hero ? 0.4 : [0.3, 0.85, 0.5, 0.1, 0.62, 0.92, 0.25][i % 7];   // hair: <.18 bun, >.7 long
      svg(w, h, g + `<path d="${silPath(w, h, hv)}" fill="url(#${id}${i === hero ? '' : 'k'})"/>`, d);
      P.push({ d, i, dist });
    }
    c.style.transform = 'translate(-50%, 0)';
    return (t, sc) => P.forEach(({ d, i, dist }) => { const p = pr(t, (L.t ?? sc.t0) + (i === hero ? 0.1 : 0.03 * dist), L.dur || 0.6, 'out5'); d.style.transform = `translateY(${px((1 - p) * (base * 0.9))})`; });
  },
  // a phone with one of the user's videos (a still or a short clip of frames) inside
  phone(L, c) {
    const w = L.w || 300, h = L.h || w * 2.05, p = el('div', 'phone', c, { width: px(w), height: px(h), padding: px(w * 0.042), borderRadius: px(w * 0.18) }), s = el('div', 'scr', p, { borderRadius: px(w * 0.14) });
    const F = (L.frames || [L.src]).map((q) => { const i = el('img', '', s); i.src = `assets/img/${q}`; return i; }); el('div', 'gl', p, { borderRadius: px(w * 0.14) });
    if (L.blur) p.style.filter = `blur(${L.blur}px)`;
    return F.length > 1 ? (t, sc) => { const k = Math.floor((t - (L.t ?? sc.t0)) * (L.fps || 10)); F.forEach((i, n) => { i.style.visibility = n === ((k % F.length) + F.length) % F.length ? 'visible' : 'hidden'; }); } : null;
  },
  // a dotted pointer line with a dot at the end that draws itself (breakdowns, annotations)
  dotline(L, c) {
    c.style.transform = 'none'; const [x0, y0] = L.from, [x1, y1] = L.to, len = Math.hypot(x1 - x0, y1 - y0);
    const s = svg(W, H, `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="${L.color || '#6f6479'}" stroke-width="2.2" stroke-dasharray="4 8" stroke-linecap="round"/><circle cx="${x1}" cy="${y1}" r="7" fill="none" stroke="${L.color || '#6f6479'}" stroke-width="2.4"/><circle cx="${x1}" cy="${y1}" r="2.6" fill="${L.color || '#6f6479'}"/>`, c);
    s.style.position = 'absolute'; s.style.left = px(-L.x); s.style.top = px(-L.y);
    const ln = s.querySelector('line'), ci = [...s.querySelectorAll('circle')];
    return (t, sc) => { const k = pr(t, L.t ?? sc.t0, L.dur || 0.4, 'out3'); ln.setAttribute('x2', mix(x0, x1, k)); ln.setAttribute('y2', mix(y0, y1, k)); ci.forEach((q) => { q.style.opacity = k > 0.95 ? 1 : 0; }); };
  },
  // a small caps label (with an optional hairline under it)
  label(L, c) { const d = el('div', 'label', c); d.textContent = L.text; if (L.size) d.style.fontSize = px(L.size); if (L.color) d.style.color = L.color; c.style.transform = L.align === 'left' ? 'translate(0,-50%)' : L.align === 'right' ? 'translate(-100%,-50%)' : 'translate(-50%,-50%)';
    return (t, sc) => { const k = pr(t, L.t ?? sc.t0, 0.3, 'out3'); d.style.opacity = k.toFixed(3); d.style.filter = `blur(${((1 - k) * 8).toFixed(2)}px)`; }; },
  // a red strike through a word or an object (NO card)
  strike(L, c) { const d = el('div', '', c, { width: px(L.w), height: px(L.line || 12), borderRadius: '99px', background: 'linear-gradient(90deg,#e2283f,#a50d26)', boxShadow: '0 6px 14px rgba(150,10,40,.35)', transformOrigin: '0 50%' });
    return (t, sc) => { d.style.transform = `rotate(${L.rot ?? -12}deg) scaleX(${pr(t, L.t ?? sc.t0, L.dur || 0.22, 'out3').toFixed(4)})`; }; },
  // anything else
  html(L, c) { c.innerHTML = L.html; c.style.whiteSpace = 'nowrap'; return L.fn ? (t, s, st) => L.fn(c, t, s, st, { kf, pr, mix, E }) : null; },
};

// ---------------------------------------------------------------- type
// block: { x, y, align: 'center'|'left'|'right', d, z, on, off, lines: [{ k: 'serif'|'sans', size, y, x, fill, caps, weight, sq, words: [[text, t, em?]] }] }
// serif = the display word: condensed (sq), italic, violet gradient (fill 'grad' | 'red' | 'white' | 'ink'); letters wipe in out of a blur, left to right
// sans  = the small line: words blur in on their own onset; em = that word bigger and darker
function makeType(B, sc) {
  const b = el('div', 'blk', sc.el); b.style.zIndex = B.z ?? 60; const items = [];
  for (const ln of B.lines) {
    const serif = ln.k === 'serif', d = el('div', `ln ${serif ? 'serif fill-' + (ln.fill || 'grad') : 'sans' + (ln.caps ? ' caps' : '') + (ln.onViolet ? ' on-violet' : '')}`, b, { fontSize: px(ln.size || (serif ? 160 : 44)) });
    if (ln.weight) d.style.fontWeight = ln.weight; if (ln.color) d.style.color = ln.color; if (ln.ls !== undefined) d.style.letterSpacing = ln.ls + 'em';
    const inner = el('span', '', d, { display: 'inline-block', transformOrigin: B.align === 'left' ? '0 0' : B.align === 'right' ? '100% 0' : '50% 0', transform: `scaleX(${serif ? ln.sq ?? 0.84 : 1})` });
    ln.words.forEach(([tx, t, em], i) => {
      const sp = i < ln.words.length - 1 ? ' ' : '';
      if (serif) { [...(tx + sp)].forEach((ch, j) => { const s = el('span', 'ch' + (em ? ' em' : ''), inner); s.textContent = ch; items.push({ e: s, t: t + j * (ln.stagger ?? 0.03), size: ln.size || 160, serif: 1 }); }); }
      else { const s = el('span', 'w', inner); s.textContent = tx + sp; if (em) { s.style.fontSize = '1.32em'; s.style.fontWeight = 650; s.style.color = '#2a2330'; } items.push({ e: s, t, size: ln.size || 44, serif: 0 }); }
    });
    ln._d = d;
  }
  return { B, b, items };
}
function layoutType(T) {   // after fonts load: place each line by its align
  const { B } = T; for (const ln of B.lines) { const d = ln._d, w = d.getBoundingClientRect().width / (T.k || 1); const al = ln.align || B.align || 'center'; d.style.left = px((ln.x || 0) - (al === 'center' ? w / 2 : al === 'right' ? w : 0)); d.style.top = px(ln.y || 0); }
}
function drawType(T, t, cam) {
  const { B, b, items } = T; const on = t >= (B.on ?? -1) && t < (B.off ?? 1e9); b.style.display = on ? 'block' : 'none'; if (!on) return;
  const d = B.d ?? 1, k = Math.pow(cam.z, B.dz ?? d); const x = CX + (kf(B.x, t) - CX) * k + cam.x * d, y = CY + (kf(B.y, t) - CY) * k + cam.y * d;
  b.style.transform = `translate(${px(x)}, ${px(y)}) scale(${(k * kf(B.scale ?? 1, t)).toFixed(4)}) rotate(${(B.rot || 0) + cam.r * d}deg)`;
  for (const q of items) {
    const a = clamp((t - (q.t - 0.05)) / (q.serif ? 0.34 : 0.28)), o = E.out3(a);
    q.e.style.opacity = (a <= 0 ? 0 : Math.min(1, a * 1.6)).toFixed(3);
    const bl = (1 - o) * (q.serif ? 16 : 9); q.e.style.filter = bl > 0.15 ? `blur(${bl.toFixed(2)}px)` : 'none';
    q.e.style.transform = `translateX(${px(-(1 - o) * q.size * (q.serif ? 0.22 : 0.3))})`;
  }
}

// ---------------------------------------------------------------- scenes
const stage = document.getElementById('stage'), back = document.getElementById('back'), fCut = document.getElementById('faceCut'), fBase = document.getElementById('faceBase'), bloomEl = document.getElementById('bloom');
const scenes = PLAN.scenes.map((S, si) => {
  const s = { ...S, world: S.world || 'lilac' }; s.el = el('div', `scene ${s.world}`, stage);
  const home = S.face ? (s.bk = el('div', `scene ${s.world}`, back)) : s.el; el('div', 'ground', home);
  if (S.grid !== false && s.world !== 'violet') s.gridEl = grid(home, S.grid || {});
  s.L = (S.layers || []).map((L, n) => { const front = (L.z ?? 10 + n) >= 20; const l = el('div', 'l', S.face && !front ? s.bk : s.el); l.style.zIndex = L.z ?? 10 + n; if (L.blend) l.style.mixBlendMode = L.blend; if (L.o !== undefined && !['petal'].includes(L.k)) l.style.opacity = L.o; const c = el('div', 'c', l); const fn = MAKE[L.k](L, c); return { L, l, c, fn }; });
  s.T = (S.type || []).map((B) => Object.assign(makeType(B, s), { t0: S.t0 }));
  return s;
});
const DIR = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };
// the camera: an entrance (default: out of the white bloom, pulling back from 1.14x), a slow drift, an exit (default: into the white bloom)
function camera(s, t) {
  const cam = { x: 0, y: 0, z: 1, r: 0, bloom: 0, blur: 0 }; const a = t - s.t0, left = s.t1 - t; const C = s.cam || {};
  cam.x = kf(C.x ?? 0, t) + (C.vx || 0) * a; cam.y = kf(C.y ?? 0, t) + (C.vy || 0) * a; cam.z = kf(C.z ?? 1, t) * (1 + (C.vz ?? 0.012) * a); cam.r = kf(C.r ?? 0, t) + (C.vr || 0) * a;
  const I = s.in === false ? null : { k: 'bloom', ...(s.in || {}) }, O = s.out === false ? null : { k: 'bloom', ...(s.out || {}) };
  if (I) {
    const d = I.dur || 0.42, k = 1 - E[I.ease || 'outExpo'](clamp(a / d));
    cam.z *= mix(1, I.z ?? (I.dir ? 1 : 1.14), k);
    if (I.dir) { const v = DIR[I.dir], m = I.amt || (v[0] ? 520 : 760); cam.x -= v[0] * m * k; cam.y -= v[1] * m * k; }
    if (I.r) cam.r += I.r * k;
    if (I.k === 'bloom') { const w = 1 - clamp(a / (I.white || 0.2)); cam.bloom = Math.max(cam.bloom, Math.pow(w, 1.6) * (I.max ?? 0.92)); cam.blur = Math.max(cam.blur, k * (I.blur ?? 10)); }
  }
  if (O) {
    const d = O.dur || 0.16, k = E[O.ease || 'in3'](clamp(1 - left / d));
    if (O.dir) { const v = DIR[O.dir], m = O.amt || (v[0] ? 260 : 520); cam.x += v[0] * m * k; cam.y += v[1] * m * k; }
    if (O.z) cam.z *= mix(1, O.z, k);
    if (O.k === 'bloom') { cam.bloom = Math.max(cam.bloom, k * (O.max ?? 0.9)); cam.blur = Math.max(cam.blur, k * (O.blur ?? 6)); }
  }
  return cam;
}
let cur = null;
export function renderAt(tt) {
  const t = Math.min(Math.round(tt * FPS) / FPS + 1e-6, PLAN.dur);
  const s = scenes.find((q) => t >= q.t0 - 1e-4 && t < q.t1 - 1e-4) || scenes[scenes.length - 1];
  if (cur !== s) {
    scenes.forEach((q) => { q.el.style.display = q === s ? 'block' : 'none'; if (q.bk) q.bk.style.display = q === s ? 'block' : 'none'; }); cur = s;
    if (fCut) fCut.style.visibility = s.face ? 'visible' : 'hidden'; if (fBase) fBase.style.visibility = 'hidden';
    if (fCut) fCut.style.webkitMaskImage = fCut.style.maskImage = s.face ? (s.face.mask || PLAN.faceMask || 'none') : 'none';
  }
  const cam = camera(s, t);
  const blur = cam.blur > 0.2 ? `blur(${cam.blur.toFixed(2)}px)` : '';
  if (s.face && fCut) {
    const f = s.face, k = cam.z * kf(f.s ?? 1, t), d = f.d ?? 1;
    fCut.style.transform = `translate(${px(cam.x * d + kf(f.x ?? 0, t))}, ${px(cam.y * d + kf(f.y ?? 0, t))}) scale(${k.toFixed(4)})`;
    // a soft violet shadow and a thin light rim OUTSIDE the person: their own colour is never touched
    const rim = f.rim === false ? '' : `drop-shadow(0 0 1.5px rgba(255,255,255,.55)) drop-shadow(0 30px 46px rgba(80,20,130,${f.so ?? 0.3}))`;
    fCut.style.filter = `${rim} ${blur}`.trim() || 'none';
  }
  for (const { L, l, c, fn } of s.L) {
    const st = { dx: 0, dy: 0, k: 1, r: 0, mb: 0 };
    let vis = t >= (L.on ?? -1) && t < (L.off ?? 1e9); l.style.display = vis ? 'block' : 'none'; if (!vis) continue;
    let ex = 0, ey = 0, ek = 1, eo = 1, er = 0;
    if (L.enter) { const e = L.enter, p = pr(t, e.t ?? L.on ?? s.t0, e.dur || 0.55, e.ease || 'out5'); ex = (e.x || 0) * (1 - p); ey = (e.y || 0) * (1 - p); ek = mix(e.k ?? 1, 1, p); er = (e.r || 0) * (1 - p); eo = e.fade === false ? 1 : clamp(p * 2.5); if (e.blur !== 0) st.mb = (e.blur ?? 14) * Math.pow(1 - p, 1.5); }
    if (fn) fn(t, s, st);
    const a = t - s.t0, d = L.d ?? 1, k = Math.pow(cam.z, L.dz ?? d);
    const fl = L.float ? Math.sin(a * (L.float[1] || 1.6) + (L.float[2] || 0)) * L.float[0] : 0;
    const lx = kf(L.x, t) + (L.vx || 0) * a + st.dx + ex, ly = kf(L.y, t) + (L.vy || 0) * a + st.dy + ey + fl;
    const x = CX + (lx - CX) * k + cam.x * d, y = CY + (ly - CY) * k + cam.y * d;
    const r = (L.rot ? kf(L.rot, t) : 0) + (L.spin || 0) * a + st.r + cam.r * d + er;
    l.style.transform = `translate(${px(x)}, ${px(y)}) scale(${(k * ek * st.k * kf(L.scale ?? 1, t)).toFixed(4)}) rotate(${r.toFixed(3)}deg)`;
    l.style.opacity = (eo * (L.oKf ? kf(L.oKf, t) : L.o ?? 1)).toFixed(3);
  }
  for (const T of s.T) drawType(T, t, cam);
  // the white bloom: the frame washes to white and soft focus at a cut, and comes back out of it
  bloomEl.style.opacity = cam.bloom.toFixed(3);
  s.el.style.filter = blur || 'none'; if (s.bk) s.bk.style.filter = blur || 'none';
  if (PLAN.endWhite) { const w = pr(t, PLAN.endWhite, PLAN.dur - PLAN.endWhite - 0.05, 'io3'); if (w > 0) bloomEl.style.opacity = Math.max(cam.bloom, w).toFixed(3); }
}
const DUR = PLAN.dur; const proxy = { t: 0 };
window.__timelines = window.__timelines || {};
window.__amethyst = { renderAt, PLAN };
const boot = () => { const tl = gsap.timeline({ paused: true }); tl.to(proxy, { t: DUR, duration: DUR, ease: 'none', onUpdate: () => renderAt(proxy.t) }, 0); window.__timelines['main'] = tl; renderAt(0); };
await document.fonts.ready; try { await document.fonts.load("700 italic 160px BM"); await document.fonts.load('500 44px IN'); } catch (e) { /* system fallback */ }
scenes.forEach((s) => { s.el.style.display = 'block'; if (s.bk) s.bk.style.display = 'block'; s.T.forEach(layoutType); s.el.style.display = 'none'; if (s.bk) s.bk.style.display = 'none'; });
document.querySelectorAll('img').forEach((i) => PRE.push(i.decode().catch(() => {}))); await Promise.all(PRE);   // every frame of every turntable is decoded before the first render
boot();

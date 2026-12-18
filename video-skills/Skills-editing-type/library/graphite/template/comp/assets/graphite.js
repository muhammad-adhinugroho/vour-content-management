import {fitCaption} from './caption-fit.js';
import {modelIds,model3D} from './v2-models.js';
/* Graphite runtime. Every frame is a pure function of t (seconds), driven by one paused GSAP timeline.
   Look and timing: reference/style.md (measured frame by frame on a viral After Effects reels edit):
   talking shots with white sans + red glow script words, hard cuts to light-grey graph-paper cards that carry
   one greyscale 3D object, a title above the grid and a subtitle below it, built word by word on the spoken word. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeFolders } from './folders.js';
import { PLAN } from './plan.js';

const root = document.getElementById('root');
const W = +root.dataset.width, H = +root.dataset.height, DUR = +root.dataset.duration;
const VERT = H > W;
// layout: measured on the reel (720x1280) as fractions, recomposed for 16:9
const L = VERT
  ? { G: .48*W, cy:.405*H,t1:.19*H,t2:.238*H,tS:.041*H,sub:.588*H,subS:.036*H,subH:.046*H,cap:.56*H,capS:.042*H }
  : { G: 0.6 * H, cy: 0.535 * H, t1: 0.07 * H, t2: 0.152 * H, tS: 0.072 * H, sub: 0.912 * H, subS: 0.066 * H, subH: 0.105 * H, cap: 0.80 * H, capS: 0.08 * H };
const S = Math.round(L.G * 1.32);           // the 3D layer: a square over the grid

const clamp = (x) => Math.max(0, Math.min(1, x));
const eOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const eIO = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eBack = (x, s = 1.6) => { x = clamp(x); const c = s + 1; return 1 + c * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
const lerp = (a, b, p) => a + (b - a) * p;
const mixHex = (a, b, p) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return 'rgb(' + pa.map((v, i) => Math.round(lerp(v, pb[i], p))).join(',') + ')';
};

/* ------------------------------------------------------------------ cards (DOM) */
const cardsEl = document.getElementById('cards');
const capsEl = document.getElementById('caps');

function gridSVG() {
  const G = L.G, x0 = (VERT?.42:.5)*W-G/2, y0 = L.cy - G / 2, n = 20, M = 4, ext = G * 0.022;
  let s = `<svg class="grid" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  for (let i = 0; i <= n; i++) {
    const p = (i / n) * G;
    if (i % (n / M) === 0) continue;
    s += `<line x1="${x0 + p}" y1="${y0}" x2="${x0 + p}" y2="${y0 + G}" stroke="#7d7d7d" stroke-width="1" opacity="0.42"/>`;
    s += `<line x1="${x0}" y1="${y0 + p}" x2="${x0 + G}" y2="${y0 + p}" stroke="#7d7d7d" stroke-width="1" opacity="0.42"/>`;
  }
  for (let i = 0; i <= M; i++) {
    const p = (i / M) * G;
    s += `<line x1="${x0 + p}" y1="${y0 - ext}" x2="${x0 + p}" y2="${y0 + G + ext}" stroke="#3f3f3f" stroke-width="1.6" opacity="0.75"/>`;
    s += `<line x1="${x0 - ext}" y1="${y0 + p}" x2="${x0 + G + ext}" y2="${y0 + p}" stroke="#3f3f3f" stroke-width="1.6" opacity="0.75"/>`;
  }
  for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
    const cx = x0 + (i + 0.5) * G / M, cy = y0 + (j + 0.5) * G / M;
    s += `<circle cx="${cx}" cy="${cy}" r="${Math.max(1.6, G * 0.0026)}" fill="#444" opacity="0.8"/>`;
  }
  return s + '</svg>';
}

// the big grey swoosh behind the grid: from the bottom edge, curving up past the grid's top corner
function swooshSVG(v) {
  const G = L.G, gx = (W - G) / 2, gy = L.cy - G / 2;
  const P = [
    [[gx - 0.05 * G, H + 40], [gx - 0.02 * G, gy + 0.55 * G], [gx + 0.5 * G, gy + 0.05 * G], [gx + 0.92 * G, gy + 0.1 * G]],
    [[W - gx + 0.05 * G, H + 40], [W - gx + 0.02 * G, gy + 0.6 * G], [W - gx - 0.5 * G, gy + 0.05 * G], [gx + 0.1 * G, gy + 0.12 * G]],
    [[gx + 0.15 * G, H + 40], [gx + 0.05 * G, gy + 0.75 * G], [gx + 0.75 * G, gy + 0.2 * G], [W + 40, gy - 0.05 * G]],
  ][v % 3];
  const d = `M${P[0][0]},${P[0][1]} C${P[1][0]},${P[1][1]} ${P[2][0]},${P[2][1]} ${P[3][0]},${P[3][1]}`;
  return `<svg class="sw" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path d="${d}" pathLength="1" fill="none"
    stroke="#a9a9a9" stroke-opacity="0.55" stroke-width="${(VERT ? 0.13 * W : 0.09 * H).toFixed(1)}" stroke-linecap="round"
    stroke-dasharray="1 1" stroke-dashoffset="1"/></svg>`;
}

function wordsHTML(list, cls) {
  return list.map(([w]) => `<span class="${cls}">${w}</span>`).join('');
}

const CARDS = PLAN.cards.map((c, k) => {
  const el = document.createElement('div');
  el.className = 'card';
  const two = !!c.title2;
  const ty1 = two ? L.t1 : L.t2;
  let h = `<div class="cin"><div class="cbg"></div><div class="streak"></div>${swooshSVG(k)}${gridSVG()}`;
  h += `<div class="tl" style="top:${(ty1 - L.tS * 0.55).toFixed(1)}px;font-size:${L.tS.toFixed(1)}px">${wordsHTML(c.title, 'tw')}</div>`;
  if (two) h += `<div class="tl" style="top:${(L.t2 - L.tS * 0.55).toFixed(1)}px;font-size:${L.tS.toFixed(1)}px">${wordsHTML(c.title2, 'tw')}</div>`;
  if (c.sub) {
    const hand = c.subStyle === 'hand';
    const fs = c.subSize && VERT ? c.subSize : hand ? L.subH : (c.subBig ? L.subS * 1.35 : L.subS);
    h += `<div class="sub" style="top:${(L.sub - fs * 0.55).toFixed(1)}px;font-size:${fs.toFixed(1)}px">${wordsHTML(c.sub, hand ? 'hw' : 'tw')}</div>`;
  }
  h += '</div>';
  el.innerHTML = h;
  cardsEl.appendChild(el);
  const spans = el.querySelectorAll('.tw, .hw');
  const words = [...c.title, ...(c.title2 || []), ...(c.sub || [])].map((w, i) => ({ el: spans[i], t: w[1], hand: spans[i].classList.contains('hw') }));
  return { ...c, el, cin: el.querySelector('.cin'), streak: el.querySelector('.streak'), path: el.querySelector('.sw path'), words };
});

const CAPS = PLAN.caps.map((g) => {
  const el = document.createElement('div');
  el.className = 'cap';
  el.dataset.align=g.align || 'center';
  let h = '';
  g.lines.forEach((line, i) => {
    const dx = (g.dx && g.dx[i]) || 0;
    h += `<div class="cl" style="left:${dx}em">`;
    line.forEach(([w, , st]) => {
      const sty = st || 's';
      const k = { s: 1, r: 1.32, w: 1.22, R: 1.75 }[sty];
      const mt = sty === 'r' || sty === 'w' ? -0.09 : 0;
      h += `<span class="cw ${sty}" style="font-size:${(L.capS * (g.sizeScale??1) * k).toFixed(1)}px;margin-top:${mt}em">${w}</span>`;
    });
    h += '</div>';
  });
  el.innerHTML = h;
  el.style.top = (L.cap - L.capS * 0.5 * g.lines.length).toFixed(1) + 'px';
  el.style.fontSize = (L.capS*(g.sizeScale??1)).toFixed(1) + 'px';
  capsEl.appendChild(el);
  const spans = el.querySelectorAll('.cw');
  const words = g.lines.flat().map((w, i) => ({ el: spans[i], t: w[1], st: w[2] || 's' }));
  return { ...g, el, words };
});

function placeCaption(g) {
  const {el,words}=g;
  el.style.display='block';
  const xs=words.map(({el:w})=>w.parentElement.offsetLeft+w.offsetLeft);
  const left=Math.min(...xs);
  const right=Math.max(...words.map(({el:w},i)=>xs[i]+w.offsetWidth));
  const target=g.anchor ?? ({left:.41,right:.59}[g.align] ?? .5);
  const {x,y,scale}=fitCaption({
    on:g.on,off:g.off,avoid:(VERT?PLAN.avoid:PLAN.avoidH)??[],frameW:W,frameH:H,width:right-left,height:el.offsetHeight,x:target,
    y:g.centerY!=null ? H*g.centerY : VERT ? (g.cy ?? L.cap) : L.cap
  });
  el.style.transformOrigin='0 0';
  el.style.top=(y-scale*el.offsetHeight/2)+'px';
  el.style.transform='translateX('+(x-scale*(left+right)/2)+'px) scale('+scale+')';
  el.style.display='none';
  if(scale<.8) console.warn('Split long caption at',g.on);
}
function renderCaption(g, t) {
  g.words.forEach((w) => {
    const a = t - w.t;
    if (a < 0) { w.el.style.opacity = '0'; return; }
    const p = clamp(a / 0.2);
    const sc = 0.62 + 0.38 * eBack(p, 1.5);
    const ty = (1 - eOut(p)) * 0.38;
    const bl = (1 - eOut(p)) * 9;
    w.el.style.opacity = clamp(a / 0.09).toFixed(3);
    w.el.style.transform = `translateY(${ty.toFixed(3)}em) scale(${sc.toFixed(4)})`;
    let f = bl > 0.05 ? `blur(${bl.toFixed(2)}px)` : 'none';
    if ((w.st === 'r' || w.st === 'R') && a < 0.5) f = (f === 'none' ? '' : f + ' ') + `brightness(${(1 + 0.6 * (1 - clamp(a / 0.5))).toFixed(3)})`;
    w.el.style.filter = f;
  });
}

function renderCard(c, t) {
  const age = t - c.on, len = c.off - c.on;
  c.cin.style.transform = `scale(${(1 + 0.03 * clamp(age / len)).toFixed(5)})`;
  c.streak.style.transform = `translate(${(age * W * 0.018).toFixed(2)}px, ${(age * -W * 0.006).toFixed(2)}px)`;
  c.path.setAttribute('stroke-dashoffset', (1 - eOut((age - 0.08) / 0.6)).toFixed(4));
  c.words.forEach((w) => {
    const a = t - w.t;
    if (a < 0) { w.el.style.opacity = '0'; return; }
    if (w.hand) {        // handwriting: writes on left to right
      const p = eOut(a / 0.32);
      w.el.style.opacity = '1';
      w.el.style.clipPath = `inset(-20% ${((1 - p) * 100).toFixed(2)}% -20% -5%)`;
      return;
    }
    const p = clamp(a / 0.24);
    w.el.style.opacity = clamp(a / 0.07).toFixed(3);
    w.el.style.color = mixHex('#b4b4b4', '#4a4a4a', eOut(p));
    w.el.style.transform = `translateY(${((1 - eOut(p)) * 0.22).toFixed(3)}em)`;
    const bl = (1 - eOut(p)) * 5;
    w.el.style.filter = bl > 0.05 ? `blur(${bl.toFixed(2)}px)` : 'none';
  });
  return 1 + 0.03 * clamp(age / len);
}

/* ------------------------------------------------------------------ 3D objects (three.js) */
const glwrap = document.getElementById('glwrap');
const canvas = document.getElementById('gl');
glwrap.style.left = ((VERT?.42:.5)*W-S/2).toFixed(1) + 'px';
glwrap.style.top = (L.cy - S / 2).toFixed(1) + 'px';
glwrap.style.width = S + 'px';
glwrap.style.height = S + 'px';
canvas.style.width = S + 'px';
canvas.style.height = S + 'px';
canvas.style.filter = `grayscale(1) drop-shadow(${(S * 0.016).toFixed(1)}px ${(S * 0.028).toFixed(1)}px ${(S * 0.022).toFixed(1)}px rgba(0,0,0,0.34))`;

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(S, S, false);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(-3, 5, 7);
scene.add(key, new THREE.HemisphereLight(0xffffff, 0x3a3a3a, 0.45));
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
camera.position.set(0, 0, 12);
camera.lookAt(0, 0, 0);

const M = {
  chrome: new THREE.MeshPhysicalMaterial({ color: 0xe2e2e2, metalness: 1, roughness: 0.16 }),
  satin: new THREE.MeshPhysicalMaterial({ color: 0x9c9c9c, metalness: 0.9, roughness: 0.36 }),
  graphite: new THREE.MeshPhysicalMaterial({ color: 0x2c2c2c, metalness: 0.65, roughness: 0.3, clearcoat: 0.6 }),
  paper: new THREE.MeshPhysicalMaterial({ color: 0xf0f0f0, roughness: 0.6, clearcoat: 0.25 }),
  white: new THREE.MeshPhysicalMaterial({ color: 0xf4f4f4, roughness: 0.28, clearcoat: 0.8 }),
  grey: new THREE.MeshPhysicalMaterial({ color: 0x8a8a8a, roughness: 0.25, clearcoat: 1 }),
  dark: new THREE.MeshPhysicalMaterial({ color: 0x1c1c1c, roughness: 0.22, clearcoat: 1, metalness: 0.1 }),
  black: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 }),
  string: new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.8 }),
};

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, c, g };
}
function decal(w, h, px, draw, basic) {
  const ct = canvasTex(px, Math.round(px * h / w), draw);
  const mat = basic
    ? new THREE.MeshBasicMaterial({ map: ct.tex, transparent: true, toneMapped: false })
    : new THREE.MeshStandardMaterial({ map: ct.tex, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.userData.ct = ct;
  return m;
}
function rrect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
const F = (wgt, px) => `${wgt} ${px}px PJS`;

// -- price tag ("$$$", "FREE")
function makeTag(label, small) {
  const grp = new THREE.Group(), body = new THREE.Group();
  const w = 1.7, h = 2.5, cut = 0.48, hy = 0.86;
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2 - cut); s.lineTo(w / 2 - cut, h / 2);
  s.lineTo(-w / 2 + cut, h / 2); s.lineTo(-w / 2, h / 2 - cut); s.closePath();
  const hole = new THREE.Path(); hole.absarc(0, hy, 0.13, 0, Math.PI * 2, true); s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 4, curveSegments: 32 });
  geo.translate(0, 0, -0.025);
  body.add(new THREE.Mesh(geo, M.paper));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.032, 16, 48), M.chrome);
  ring.position.set(0, hy, 0.05); body.add(ring);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.016, 8, 64), M.string);
  loop.rotation.y = Math.PI / 2; loop.position.set(0, hy + 0.3, 0); body.add(loop);
  const d = decal(w * 0.92, h * 0.66, 600, (g, cw, ch) => {
    g.strokeStyle = '#2b2b2b'; g.lineWidth = 6; g.setLineDash([18, 12]);
    rrect(g, 14, 14, cw - 28, ch - 28, 22); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#6a6a6a'; g.font = F(700, 52); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(small, cw / 2, ch * 0.2);
    g.fillStyle = '#151515'; g.font = F(800, label.length > 3 ? 190 : 230);
    g.fillText(label, cw / 2, ch * 0.58);
  });
  d.position.set(0, -0.32, 0.06); body.add(d);
  body.position.y = -hy;                 // pivot on the hole so it swings
  grp.add(body);
  grp.userData.anim = (a) => {
    const e = eBack(a / 0.45, 1.3);
    grp.position.y = lerp(1.3, 0.8, e);              // drops a little, inside the 3D layer (never clipped by its edge)
    grp.scale.setScalar(lerp(0.82, 1, eOut(a / 0.3)));
    grp.rotation.z = 0.42 * Math.exp(-a * 1.6) * Math.sin(a * 5.2) + 0.03 * Math.sin(a * 1.1);
    grp.rotation.y = -0.32 + 0.2 * Math.sin(a * 1.3);
    grp.rotation.x = 0.06;
  };
  return grp;
}

// -- flip calendar ("spending months")
function makeCalendar() {
  const grp = new THREE.Group();
  const board = new THREE.Mesh(new RoundedBoxGeometry(2.6, 2.8, 0.16, 4, 0.07), M.graphite);
  board.position.set(0, -0.05, -0.14); grp.add(board);
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const pages = [];
  const N = months.length;
  for (let k = 0; k < N; k++) {
    const ct = canvasTex(512, 512, (g, cw, ch) => {
      g.fillStyle = '#f3f3f3'; g.fillRect(0, 0, cw, ch);
      g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, cw, 92);
      g.fillStyle = '#d0d0d0'; g.font = F(700, 36); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('MONTH ' + (k + 1), cw / 2, 50);
      g.fillStyle = '#141414'; g.font = F(800, 150); g.fillText(months[k], cw / 2, 228);
      g.fillStyle = '#9a9a9a';
      for (let i = 0; i < 28; i++) { const x = 70 + (i % 7) * 62, y = 345 + Math.floor(i / 7) * 40; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
    });
    const geo = new THREE.PlaneGeometry(2.3, 2.3); geo.translate(0, -1.15, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: ct.tex, roughness: 0.7, side: THREE.DoubleSide, transparent: true }));
    m.position.set(0, 1.15, 0.01 + (N - k) * 0.006);
    grp.add(m); pages.push(m);
  }
  for (let i = 0; i < 7; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.026, 12, 32), M.chrome);
    r.rotation.y = Math.PI / 2; r.position.set(-0.96 + i * 0.32, 1.16, 0.06); grp.add(r);
  }
  const flipAt = (k) => 0.22 + 1.5 * Math.pow((k + 1) / N, 0.75);   // faster and faster, like months going by
  grp.userData.anim = (a) => {
    const e = eBack(a / 0.42, 1.3);
    grp.position.y = lerp(-0.7, 0.05, e);
    grp.scale.setScalar(lerp(0.85, 1, e));
    grp.rotation.x = -0.14; grp.rotation.y = 0.26 - 0.08 * Math.sin(a * 1.1);
    pages.forEach((p, k) => {
      if (k === N - 1) { p.rotation.x = 0; p.visible = true; return; }
      const f = flipAt(k), q = clamp((a - f) / 0.24), qq = q * q;
      p.position.y = 1.15 - 1.6 * qq;
      p.position.z = 0.01 + (N - k) * 0.006 + 0.9 * q;
      p.rotation.x = 0.55 * q;
      p.rotation.z = (k % 2 ? 1 : -1) * 0.5 * qq;
      p.material.opacity = 1 - clamp((q - 0.45) / 0.55);
      p.visible = q < 0.999;
    });
  };
  grp.userData.flips = Array.from({ length: N - 1 }, (_, k) => flipAt(k));
  return grp;
}

// -- phone with a view counter ("millions of views")
function makePhone() {
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(new RoundedBoxGeometry(1.42, 2.86, 0.13, 6, 0.2), M.graphite));
  const scr = decal(1.3, 2.74, 420, () => {}, true);
  scr.position.z = 0.068; grp.add(scr);
  const { g, c, tex } = scr.userData.ct;
  const draw = (n) => {
    const cw = c.width, ch = c.height;
    g.clearRect(0, 0, cw, ch);
    g.save(); rrect(g, 0, 0, cw, ch, 46); g.clip();
    g.fillStyle = '#0c0c0c'; g.fillRect(0, 0, cw, ch);
    const gr = g.createLinearGradient(0, 70, 0, 470); gr.addColorStop(0, '#5a5a5a'); gr.addColorStop(1, '#1d1d1d');
    g.fillStyle = gr; rrect(g, 24, 70, cw - 48, 400, 26); g.fill();
    g.fillStyle = '#0f0f0f';                     // pines on the thumbnail
    for (let i = 0; i < 7; i++) { const x = 40 + i * 58, hh = 120 + (i * 37) % 90; g.beginPath(); g.moveTo(x, 470); g.lineTo(x + 30, 470 - hh); g.lineTo(x + 60, 470); g.fill(); }
    g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 18;
    g.beginPath(); g.ellipse(cw * 0.42, 220, 9, 6, 0, 0, 7); g.ellipse(cw * 0.52, 220, 9, 6, 0, 0, 7); g.fill(); g.shadowBlur = 0;
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.arc(cw / 2, 330, 46, 0, 7); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.moveTo(cw / 2 - 14, 306); g.lineTo(cw / 2 + 24, 330); g.lineTo(cw / 2 - 14, 354); g.fill();
    g.fillStyle = '#fff'; g.font = F(800, 64); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(Math.round(n).toLocaleString('en-US'), cw / 2, 560);
    g.fillStyle = '#9a9a9a'; g.font = F(700, 34); g.fillText('views', cw / 2, 616);
    g.fillStyle = '#3a3a3a'; rrect(g, 40, 680, cw - 80, 10, 5); g.fill();
    g.fillStyle = '#e5e5e5'; rrect(g, 40, 680, (cw - 80) * Math.min(1, n / 4.8e6), 10, 5); g.fill();
    g.fillStyle = '#2a2a2a';
    for (let i = 0; i < 3; i++) { rrect(g, 40 + i * 118, 730, 104, 130, 14); g.fill(); }
    g.restore();
    tex.needsUpdate = true;
  };
  grp.userData.anim = (a) => {
    const e = eBack(a / 0.45, 1.2);
    grp.position.y = lerp(-1.0, 0.0, e);
    grp.scale.setScalar(lerp(0.85, 1, e));
    grp.rotation.y = lerp(-0.75, -0.22, eOut(a / 0.8)) + 0.05 * Math.sin(a * 1.4);
    grp.rotation.x = 0.1; grp.rotation.z = 0.06;
    draw(4.8e6 * eOut(clamp((a - 0.12) / 1.45)));
  };
  return grp;
}

// -- three app tiles ("tell Claude")
function makeTiles() {
  const grp = new THREE.Group();
  const mk = (mat, sz, dep, rad, drawFn, x, z, ry) => {
    const t = new THREE.Group();
    t.add(new THREE.Mesh(new RoundedBoxGeometry(sz, sz, dep, 6, rad), mat));
    const d = decal(sz * 0.98, sz * 0.98, 400, drawFn); d.position.z = dep / 2 + 0.004; t.add(d);
    t.position.set(x, 0, z); t.rotation.y = ry; t.userData.base = { x, z, ry };
    grp.add(t); return t;
  };
  const spark = (g, cw) => {           // a soft 12-ray spark
    g.translate(cw / 2, cw / 2); g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.lineWidth = i % 2 ? 22 : 30; g.beginPath(); g.moveTo(0, 22); g.lineTo(0, i % 2 ? 118 : 150); g.stroke(); }
  };
  const threeD = (g, cw) => {
    g.strokeStyle = '#111'; g.lineWidth = 22; rrect(g, 40, 40, cw - 80, cw - 80, 26); g.stroke();
    g.fillStyle = '#111'; g.font = F(800, 170); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('3D', cw / 2, cw / 2 + 8);
  };
  const play = (g, cw) => {
    g.fillStyle = '#efefef'; g.beginPath(); g.moveTo(cw * 0.37, cw * 0.27); g.lineTo(cw * 0.74, cw * 0.5); g.lineTo(cw * 0.37, cw * 0.73); g.closePath();
    g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = '#efefef'; g.stroke(); g.fill();
  };
  const A = mk(M.grey, 1.25, 0.4, 0.3, spark, -1.18, 0.0, 0.22);
  const B = mk(M.white, 1.3, 0.7, 0.08, threeD, 0.0, 0.45, 0.0);
  const C = mk(M.dark, 1.25, 0.4, 0.3, play, 1.18, 0.0, -0.22);
  B.position.y = 0.32;
  const tiles = [A, B, C];
  grp.userData.anim = (a) => {
    tiles.forEach((t, i) => {
      const q = a - i * 0.09, e = eBack(q / 0.36, 2.0);
      t.visible = q > 0;
      t.scale.setScalar(Math.max(0.001, lerp(0.4, 1, e)));
      t.position.y = (i === 1 ? 0.32 : 0) + 0.05 * Math.sin(a * 2 + i);
      t.rotation.y = t.userData.base.ry + 0.06 * Math.sin(a * 1.2 + i);
      t.rotation.x = -0.12;
    });
    grp.rotation.y = 0.05 * Math.sin(a * 0.8);
  };
  return grp;
}

// -- chrome alarm clock ("go to sleep, wake up")
function makeClock(ringAge) {
  const grp = new THREE.Group(), body = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.62, 96), M.chrome);
  cyl.rotation.x = Math.PI / 2; body.add(cyl);
  const bez = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.075, 20, 96), M.chrome);
  bez.position.z = 0.31; body.add(bez);
  const dial = decal(1.96, 1.96, 900, (g, cw) => {
    const c = cw / 2;
    const gr = g.createRadialGradient(c, c, 0, c, c, c); gr.addColorStop(0, '#fbfbfb'); gr.addColorStop(0.85, '#ececec'); gr.addColorStop(1, '#cfcfcf');
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
    g.fillStyle = '#1a1a1a';
    for (let i = 0; i < 60; i++) { const an = i / 60 * Math.PI * 2; const r1 = c * 0.9, r2 = i % 5 ? c * 0.86 : c * 0.8;
      g.save(); g.translate(c, c); g.rotate(an); g.fillRect(-(i % 5 ? 2 : 5), -r1, i % 5 ? 4 : 10, r1 - r2); g.restore(); }
    g.font = F(700, 96); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const an = i / 12 * Math.PI * 2; g.fillText(String(i), c + Math.sin(an) * c * 0.64, c - Math.cos(an) * c * 0.64 + 4); }
    g.fillStyle = '#777'; for (let i = 0; i < 60; i++) { const an = i / 60 * Math.PI * 2; g.beginPath(); g.arc(c + Math.sin(an) * c * 0.42, c - Math.cos(an) * c * 0.42, 3, 0, 7); g.fill(); }
  });
  dial.material.transparent = false; dial.material.alphaTest = 0.5;
  dial.position.z = 0.312; body.add(dial);
  const hand = (w, l, back, mat, z) => { const g2 = new THREE.BoxGeometry(w, l, 0.025); g2.translate(0, l / 2 - back, 0); const m = new THREE.Mesh(g2, mat); m.position.z = z; body.add(m); return m; };
  const hH = hand(0.085, 0.58, 0.08, M.black, 0.34), hM = hand(0.06, 0.84, 0.1, M.black, 0.355), hS = hand(0.02, 0.9, 0.18, M.satin, 0.37);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 24), M.chrome); cap.rotation.x = Math.PI / 2; cap.position.z = 0.38; body.add(cap);
  const bellGeo = new THREE.SphereGeometry(0.46, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  [-1, 1].forEach((sd) => {
    const b = new THREE.Mesh(bellGeo, M.chrome); b.position.set(sd * 0.62, 0.98, -0.06); b.rotation.z = -sd * 0.6; body.add(b);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), M.chrome); knob.position.set(sd * 0.9, 1.36, -0.06); body.add(knob);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.5, 16), M.chrome); leg.position.set(sd * 0.62, -1.06, -0.05); leg.rotation.z = sd * 0.55; body.add(leg);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), M.chrome); foot.position.set(sd * 0.76, -1.28, -0.05); body.add(foot);
  });
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 14, 48, Math.PI), M.chrome); handle.position.set(0, 1.08, -0.22); body.add(handle);
  const hammer = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 12), M.satin); hammer.position.set(0, 1.25, 0.0); body.add(hammer);
  grp.add(body);
  grp.userData.anim = (a) => {
    const e = eBack(a / 0.45, 1.2);
    grp.position.y = lerp(-0.9, -0.05, e);
    grp.scale.setScalar(lerp(0.86, 1, e));
    grp.rotation.y = -0.32 + 0.05 * Math.sin(a * 1.1); grp.rotation.x = 0.08;
    const spin = eIO((a - 0.25) / (ringAge - 0.35));         // the night goes by: 11:00 pm to 7:00 am
    const hours = 11 + 8 * spin;
    hM.rotation.z = -Math.PI * 2 * (hours % 1);
    hH.rotation.z = -Math.PI * 2 * ((hours % 12) / 12);
    hS.rotation.z = -Math.PI * 2 * (a * 0.9 + 60 * 8 * spin);
    const r = a - ringAge;                                   // then it rings
    const env = r > 0 ? Math.exp(-r * 1.7) * clamp(r / 0.05) : 0;
    body.rotation.z = 0.075 * env * Math.sin(r * 2 * Math.PI * 22);
    body.position.x = 0.03 * env * Math.sin(r * 2 * Math.PI * 31);
    hammer.rotation.z = 0.6 * env * Math.sin(r * 2 * Math.PI * 22);
  };
  return grp;
}

// -- metal card ("your subscription")
function makeCard() {
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(new RoundedBoxGeometry(3.1, 1.95, 0.05, 4, 0.14), M.satin));
  const d = decal(3.04, 1.9, 900, (g, cw, ch) => {
    const gr = g.createLinearGradient(0, 0, cw, ch); gr.addColorStop(0, 'rgba(40,40,40,0.85)'); gr.addColorStop(1, 'rgba(15,15,15,0.95)');
    g.fillStyle = gr; rrect(g, 0, 0, cw, ch, 44); g.fill();
    const cg = g.createLinearGradient(80, 200, 220, 320); cg.addColorStop(0, '#e9e9e9'); cg.addColorStop(1, '#9d9d9d');
    g.fillStyle = cg; rrect(g, 80, 200, 150, 116, 18); g.fill();
    g.strokeStyle = '#6d6d6d'; g.lineWidth = 3; [235, 258, 281].forEach((y) => { g.beginPath(); g.moveTo(80, y); g.lineTo(230, y); g.stroke(); });
    g.beginPath(); g.moveTo(155, 200); g.lineTo(155, 316); g.stroke();
    g.strokeStyle = '#d8d8d8'; g.lineWidth = 7; g.lineCap = 'round';
    [26, 46, 66].forEach((r) => { g.beginPath(); g.arc(270, 258, r, -0.7, 0.7); g.stroke(); });
    g.fillStyle = '#ededed'; g.font = F(700, 64); g.textBaseline = 'middle';
    g.fillText('••••  ••••  4092', 80, 410);
    g.fillStyle = '#a8a8a8'; g.font = F(700, 34); g.fillText('MONTHLY PLAN', 80, 500);
    g.globalAlpha = 0.85; g.fillStyle = '#bdbdbd'; g.beginPath(); g.arc(cw - 175, ch - 90, 48, 0, 7); g.fill();
    g.fillStyle = '#6f6f6f'; g.beginPath(); g.arc(cw - 115, ch - 90, 48, 0, 7); g.fill(); g.globalAlpha = 1;
  });
  d.position.z = 0.03; grp.add(d);
  grp.userData.anim = (a) => {
    const e = eOut(a / 0.55);
    grp.rotation.y = lerp(1.25, -0.28, e) + 0.05 * Math.sin(a * 1.2);
    grp.rotation.x = lerp(0.55, 0.22, e);
    grp.rotation.z = lerp(-0.25, 0.08, e);
    grp.position.y = lerp(-0.8, 0.0, eBack(a / 0.5, 1.2));
    grp.scale.setScalar(lerp(0.8, 1, e));
  };
  return grp;
}

// -- the Eyeshine tile: a black glossy icon with two eyes in the pines
function makeEyes() {
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(new RoundedBoxGeometry(2.25, 2.25, 0.55, 6, 0.46), M.dark));
  const d = decal(2.12, 2.12, 640, () => {}, true);
  d.position.z = 0.278; grp.add(d);
  const { g, c, tex } = d.userData.ct;
  const draw = (open) => {
    const cw = c.width;
    g.clearRect(0, 0, cw, cw);
    g.save(); rrect(g, 0, 0, cw, cw, 150); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, cw); gr.addColorStop(0, '#242424'); gr.addColorStop(1, '#060606');
    g.fillStyle = gr; g.fillRect(0, 0, cw, cw);
    g.fillStyle = '#2c2c2c';
    for (let i = -1; i < 9; i++) { const x = i * 78, hh = 170 + ((i * 53) % 4 + 4) % 4 * 45; g.beginPath(); g.moveTo(x, cw); g.lineTo(x + 45, cw - hh); g.lineTo(x + 90, cw); g.fill(); }
    g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 34;
    const ey = cw * 0.44, oy = Math.max(0.06, open);
    [cw * 0.38, cw * 0.62].forEach((x) => { g.beginPath(); g.ellipse(x, ey, 50, 38 * oy, 0, 0, 7); g.fill(); });
    g.shadowBlur = 0; g.restore();
    tex.needsUpdate = true;
  };
  let last = -1;
  grp.userData.anim = (a) => {
    const e = eBack(a / 0.4, 1.8);
    grp.scale.setScalar(Math.max(0.001, lerp(0.5, 1, e)));
    grp.position.y = 0.05 * Math.sin(a * 2);
    grp.rotation.y = -0.26 + 0.1 * Math.sin(a * 1.1); grp.rotation.x = -0.08;
    const b = a - 0.95, open = b > 0 && b < 0.2 ? Math.abs(1 - b / 0.1) : 1;   // one blink
    const glow = clamp((a - 0.15) / 0.3);
    const key2 = Math.round(open * 50) + Math.round(glow * 20) * 100;
    if (key2 !== last) { draw(open * glow); last = key2; }
  };
  return grp;
}

/* ------------------------------------------------------------------ build, then register the timeline */
const OBJ = {};
let ready = false;
async function build() {
  await Promise.all([document.fonts.load(F(800, 50)), document.fonts.load(F(700, 50)), document.fonts.load('50px Kaushan'), document.fonts.load('50px Brush')]);
  CAPS.forEach(placeCaption);
  if(VERT)for(const card of CARDS){
    card.el.style.display='block';
    for(const row of card.el.querySelectorAll('.tl,.sub')){
      row.style.width='max-content';
      const scale=Math.min(1,590/row.offsetWidth);
      Object.assign(row.style,{left:'42%',right:'auto',transform:'translateX(-50%) scale('+scale+')'});
    }
    card.el.style.display='none';
  }
  const wrap = (inner, k) => { const o = new THREE.Group(); o.add(inner); o.scale.setScalar(k); o.userData.anim = inner.userData.anim; o.userData.inner = inner; return o; };
  const LB = PLAN.labels || {};
  for(const id of new Set(PLAN.cards.map(c=>c.obj))) {
    if(modelIds.includes(id)) OBJ[id]=wrap(model3D(id,M),({circle:1.03,globe:1.15,habits:1.04})[id]??1);
  }
  OBJ.tag = wrap(makeTag(...(LB.tag || ['$$$', 'PRICE'])), 1.3);
  OBJ.calendar = wrap(makeCalendar(), 1.02);
  OBJ.phone = wrap(makePhone(), 1.42);
  if (PLAN.cards.some(c=>c.obj==='folders')) OBJ.folders = wrap(makeFolders(), 1.12);
  OBJ.tiles = wrap(makeTiles(), 1.18);
  OBJ.clock = wrap(makeClock(PLAN.clockRing), 1.14);
  OBJ.card = wrap(makeCard(), 1.15);
  OBJ.eyes = wrap(makeEyes(), 1.1);
  OBJ.free = wrap(makeTag(...(LB.free || ['FREE', 'NEW SKILL'])), 1.3);
  Object.values(OBJ).forEach((o) => { o.visible = false; scene.add(o); });
  renderer.compile(scene, camera);
  ready = true;
}

function renderAt(t) {
  let active = null;
  CARDS.forEach((c) => {
    const on = t >= c.on && t < c.off;
    c.el.style.display = on ? 'block' : 'none';
    if (on) { active = c; c.push = renderCard(c, t); }
  });
  CAPS.forEach((g) => {
    const on = !active && t >= g.on && t < g.off;
    g.el.style.display = on ? 'block' : 'none';
    if (on) renderCaption(g, t);
  });
  if (!ready) return;
  Object.values(OBJ).forEach((o) => { o.visible = false; });
  if (active && active.obj && OBJ[active.obj]) {
    glwrap.style.display = 'block';
    glwrap.style.transform = `scale(${active.push.toFixed(5)})`;
    const o = OBJ[active.obj];
    o.visible = true;
    o.userData.anim(t - active.on, active.off - active.on, active.beat==null?undefined:active.beat-active.on);
    renderer.render(scene, camera);
  } else {
    glwrap.style.display = 'none';
  }
}

const proxy = { current:0, set time(value){ this.current=value; renderAt(value); }, get time(){return this.current;} };
window.__graphite = { renderAt, PLAN };
build().then(() => {
  const tl = gsap.timeline({ paused: true });
  tl.to(proxy, { time: DUR, duration: DUR, ease: 'none' }, 0);
  window.__timelines ??= {};
  window.__timelines['main'] = tl;
  renderAt(0);
});
renderAt(0);

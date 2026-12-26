// Models of the desk, of paper and of money. How a model is written: see models.js.
import { C, F, M, PI, TAU, THREE, back, ball, box, capsule, clamp, decal, disc, drawn, ease, group, grown, lathe, mesh, mix, out, print, rand, rect, ring, rod, screw, sheet, slab, soft, sparks, star, tick, torus, tube, wheel } from './shapes.js';

const card = () => { const m = M.wood('#c99a63', '#a87741'); m.clearcoat = 0; m.roughness = 0.9; return m; };
const LINES = (y0, n, step = 0.085, colour = '#a5adbd') => Array.from({ length: n }, (_, i) => [0.1, y0 + i * step, i % 4 === 3 ? 0.45 : 0.72 + 0.08 * ((i * 7) % 2), 0.026, colour]);
const GOLD = ['#f5b93f', 0.24];
/** A coin lying flat: a milled edge, a raised rim and a star. */
function coin(g, at, turn, R = 0.62) { const c = group(g, at, turn), gold = M.brass(...GOLD); slab(c, gold, wheel(72, R, R * 0.972, 0, 0.5), 0.1, 0); lathe(c, gold, [[0, -0.065], [R * 0.965, -0.065], [R * 0.965, 0.065], [0, 0.065]], [0, 0, 0], [PI / 2, 0, 0], 0.02, 90); for (const s of [1, -1]) { torus(c, gold, R * 0.87, 0.022, [0, 0, s * 0.062]); slab(c, M.brass('#ffc654', 0.42), star(5, R * 0.52, R * 0.25, 0.04), 0.05, 0.012, [0, 0, s * 0.068]); } return c; }
const NOTE = (c, w, h) => { c.fillStyle = '#1f9a62'; c.fillRect(0, 0, w, h); c.strokeStyle = '#bfe9cf'; c.lineWidth = 5; c.strokeRect(18, 18, w - 36, h - 36); c.lineWidth = 1.4; c.globalAlpha = 0.6; for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.2 + i * 3, h * 0.12 + i * 4.4, 0, 0, TAU); c.stroke(); } c.globalAlpha = 1; c.fillStyle = '#e6f7ec'; c.beginPath(); c.arc(w / 2, h / 2, h * 0.24, 0, TAU); c.fill(); c.fillStyle = '#1f9a62'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + (i / 10) * TAU, r = h * (i % 2 ? 0.08 : 0.18); c.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } c.fill(); for (const [x, y] of [[0.09, 0.2], [0.91, 0.8], [0.91, 0.2], [0.09, 0.8]]) { c.fillStyle = '#d9f2e2'; c.beginPath(); c.arc(x * w, y * h, h * 0.07, 0, TAU); c.fill(); } };
const note = (g, at, turn) => { const n = group(g, at, turn); box(n, M.paper('#1f9a62'), [1.9, 0.92, 0.055], 0.012); decal(n, 1.88, 0.9, 760, NOTE, [0, 0, 0.0285]); return n; };

export const DESK = {
  gift(g) {
    const wrap = M.lacquer(C.red, 0.5), satin = M.cloth('#ffb81c', 16), body = group(g, [0, -0.35, 0]); satin.roughness = 0.45; satin.sheen = 1;
    box(body, wrap, [1.5, 1.2, 1.5], 0.05); box(body, satin, [0.3, 1.21, 1.525], 0.012); box(body, satin, [1.525, 1.21, 0.3], 0.012);
    const lid = group(g, [0, 0.36, 0]); box(lid, M.lacquer('#e8382d', 0.45), [1.66, 0.34, 1.66], 0.05); box(lid, satin, [0.32, 0.35, 1.685], 0.012); box(lid, satin, [1.685, 0.35, 0.32], 0.012);
    for (const s of [-1, 1]) { const loop = tube(lid, satin, [[0, 0.2, 0], [s * 0.28, 0.42, 0.05], [s * 0.62, 0.6, 0.02], [s * 0.74, 0.4, -0.02], [s * 0.42, 0.22, 0], [0, 0.2, 0]], 0.09, { closed: true, n: 80 }); loop.scale.set(1, 1, 1.9); const tail = tube(lid, satin, [[0, 0.2, 0.06], [s * 0.25, 0.22, 0.4], [s * 0.36, 0.17, 0.7]], 0.05, { n: 30 }); tail.scale.set(1, 0.6, 1); }
    ball(lid, satin, 0.17, [0, 0.25, 0], [1.1, 0.85, 1]); const fly = sparks(g, [0, 0.35, 0], 14, 1.0, 4);
    return { room: 0.36, rest: [0.34, -0.55, 0], move(t, a) { const up = a > 0 ? Math.sin(PI * clamp(a / 0.75)) : 0; lid.position.set(0.1 * up, 0.36 + 0.42 * up + 0.03 * ring(a - 0.75, 30, 9), 0); lid.rotation.set(-0.2 * up, 0, -0.28 * up); fly(a - 0.06); } };
  },

  hourglass(g) {
    const wood = M.wood('#a5612c', '#4a220b'), brass = M.brass(), all = group(g), sand = M.paper('#f2b035'); sand.side = THREE.FrontSide;
    for (const s of [-1, 1]) { lathe(all, wood, [[0, s * 1.02], [0.66, s * 1.02], [0.74, s * 1.08], [0.74, s * 1.2], [0.64, s * 1.27], [0, s * 1.27]], [0, 0, 0], undefined, 0.05); torus(all, brass, 0.47, 0.035, [0, s * 1.0, 0], [PI / 2, 0, 0]); }
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; lathe(all, brass, [[0, -1.03], [0.05, -1.03], [0.05, -0.75], [0.085, -0.68], [0.05, -0.6], [0.045, 0], [0.05, 0.6], [0.085, 0.68], [0.05, 0.75], [0.05, 1.03], [0, 1.03]], [Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], undefined, 0.04, 28); }
    const side = [[0.05, 0], [0.1, 0.12], [0.34, 0.36], [0.46, 0.66], [0.43, 1.0]], glass = lathe(all, M.glass('#e4f3ff', 0.14), [...side.map(([r, y]) => [r, -y]).reverse(), ...side.slice(1)], [0, 0, 0], undefined, 0.16, 90); glass.castShadow = false;
    // in the bulb that is up the sand is a funnel over the neck, in the lower one a heap on the floor
    const funnel = lathe(all, sand, [[0, 0.02], [0.06, 0.1], [0.3, 0.36], [0.42, 0.62], [0.36, 0.66], [0, 0.6]], [0, 0, 0], undefined, 0.05), heap = lathe(all, sand, [[0, -0.99], [0.4, -0.99], [0.43, -0.9], [0.2, -0.66], [0, -0.55]], [0, 0, 0], undefined, 0.08), fall = rod(all, sand, 0.017, 0.017, 0.9, [0, -0.45, 0], undefined, 10);
    return { room: 0.42, rest: [0.12, -0.3, 0], move(t, a) { const turned = a > 0 ? ease(a, 0.7) : 0, since = a > 0.35 ? a - 0.35 : t + 1, p = clamp(since / 9) * 0.85; all.rotation.z = turned >= 0.5 ? (turned - 1) * PI : turned * PI; const k = Math.sqrt(Math.max(0.02, 1 - p)); funnel.scale.set(k, k, k); const q = Math.sqrt(0.12 + 0.88 * p); heap.scale.set(Math.min(1, 0.55 + 0.45 * q), q, Math.min(1, 0.55 + 0.45 * q)); heap.position.y = -0.99 * (1 - q); fall.visible = p < 0.84 && (turned === 0 || turned === 1); } };
  },

  folder(g) {
    const back_ = M.plastic('#e08a12', 0.55), front_ = M.plastic('#ffb52a', 0.5); slab(g, back_, soft([[-1.05, -0.75], [1.05, -0.75], [1.05, 0.62], [-0.12, 0.62, 0.05], [-0.3, 0.85, 0.07], [-1.05, 0.85]], 0.1), 0.09, 0.03, [0, 0, -0.16]);
    const papers = [0, 1, 2].map((i) => { const p = group(g, [[-0.1, 0.08, 0.16][i], -0.05, -0.09 + i * 0.055], [0, 0, [0.05, -0.035, 0.02][i]]); slab(p, M.paper(['#ffffff', '#eef3ff', '#ffffff'][i]), rect(1.7, 1.3, 0.04), 0.02, 0.006); decal(p, 1.6, 1.2, 420, print(null, LINES(0.08, 9))(1), [0, 0, 0.0125]); return p; });
    const lid = group(g, [0, -0.75, 0.1]); slab(lid, front_, soft([[-1.05, 0], [1.05, 0], [1.05, 1.22], [-1.05, 1.22]], 0.1), 0.09, 0.035); slab(lid, M.paper('#fff8ea'), rect(0.72, 0.26, 0.04), 0.02, 0.006, [-0.52, 0.94, 0.05]); decal(lid, 0.6, 0.18, 240, print(null, [[0.05, 0.2, 0.8, 0.22, '#c98a2a'], [0.05, 0.6, 0.5, 0.2, '#d8b684']])(1), [-0.52, 0.94, 0.064]);
    return { rest: [0.16, -0.42, 0], move(t, a) { const open = 0.2 + (a > 0 ? 0.34 * back(a, 0.4) * (1 - 0.35 * ease(a - 0.8, 0.5)) : 0); lid.rotation.x = open; papers.forEach((p, i) => { p.position.y = -0.05 + 0.1 * i * 0.6 + (a > 0 ? 0.2 * back(a - i * 0.09, 0.45) : 0) + 0.012 * Math.sin(t * 2 + i); }); } };
  },

  key(g) {
    const all = group(g), brass = M.brass('#efb347', 0.22); for (const [x, y] of [[0, 1.02], [-0.34, 0.62], [0.34, 0.62]]) torus(all, brass, 0.27, 0.105, [x, y, 0]); ball(all, brass, 0.17, [0, 0.74, 0], [1, 1, 0.9]);
    lathe(all, brass, [[0, 0.42], [0.14, 0.42], [0.2, 0.36], [0.14, 0.29], [0.18, 0.23], [0.105, 0.16], [0.1, -1.18], [0.06, -1.24], [0, -1.24]], [0, 0, 0], undefined, 0.03, 48); torus(all, brass, 0.105, 0.035, [0, -0.55, 0], [PI / 2, 0, 0]);
    slab(all, brass, soft([[0.05, -1.12], [0.52, -1.12], [0.52, -0.96], [0.36, -0.96], [0.36, -0.86], [0.52, -0.86], [0.52, -0.68], [0.05, -0.68]], 0.025), 0.13, 0.025);
    return { rest: [0.1, -0.3, -0.72], sway: 0.3, move(t, a) { all.rotation.y = 0.3 * Math.sin(t * 0.9) + (a > 0 ? PI * back(a, 0.55, 1.1) : 0); } };
  },

  coins(g) {
    const pile = Array.from({ length: 5 }, (_, i) => coin(g, [[-0.4, -0.36, -0.43, -0.37, -0.4][i], -0.72 + i * 0.138, [0, 0.04, -0.03, 0.03, 0][i]], [PI / 2, 0, i * 0.8])), last = coin(g, [-0.4, -0.03, 0], [PI / 2, 0, 0.4]), lean = coin(g, [0.62, -0.28, 0.35], [0, -0.35, 0]);
    // one more drops onto the pile; the one in front turns on its edge
    return { room: 0.62, rest: [0.42, -0.25, 0], sway: 0.14, move(t, a) { const p = a < 0 ? 0 : clamp(a / 0.32), y = -0.03 + 0.85 * (1 - p * p); last.visible = a > 0; last.position.y = y + (a > 0.32 ? 0.09 * Math.abs(Math.sin((a - 0.32) * 13)) * Math.exp(-(a - 0.32) * 7) : 0); last.rotation.x = PI / 2 + 0.5 * (1 - p); pile.forEach((c, i) => { c.position.y = -0.72 + i * 0.138 - 0.012 * i * ring(a - 0.32, 40, 12); }); lean.rotation.y = -0.35 + t * 1.5; } };
  },

  card(g) {
    const face = slab(g, M.anodised('#5b34e0', 0.3), rect(2.1, 1.32, 0.13), 0.05, 0.018); face.receiveShadow = true;
    decal(g, 2.06, 1.28, 1000, (c, w, h) => { const k = c.createLinearGradient(0, 0, w, h); k.addColorStop(0, 'rgba(255,255,255,.28)'); k.addColorStop(0.5, 'rgba(255,255,255,0)'); k.addColorStop(1, 'rgba(255,120,220,.4)'); c.beginPath(); c.roundRect(0, 0, w, h, 58); c.clip(); c.fillStyle = k; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 3; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(w * 0.96, h * 0.98, 90 + i * 74, 0, TAU); c.stroke(); } c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineWidth = 11; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(w * 0.27, h * 0.375, 22 + i * 24, -0.75, 0.75); c.stroke(); } }, [0, 0, 0.026], undefined, { roughness: 0.35, metalness: 0.4 });
    const chip = group(g, [-0.68, 0.16, 0.034]); slab(chip, M.brass('#f3c566', 0.25), rect(0.36, 0.28, 0.05), 0.02, 0.006); for (const [x, y, w, h] of [[0, 0.05, 0.36, 0.008], [0, -0.05, 0.36, 0.008], [-0.07, 0, 0.008, 0.28], [0.07, 0, 0.008, 0.28]]) box(chip, M.brass('#8a5a14', 0.4), [w, h, 0.004], 0.002, [x, y, 0.011]);
    const silver = M.steel('#eef0f6', 0.2); for (let i = 0; i < 16; i++) ball(g, silver, 0.036, [-0.84 + i * 0.094 + Math.floor(i / 4) * 0.07, -0.2, 0.024], [1, 1.35, 0.5]); for (const [x, w] of [[-0.58, 0.56], [0.4, 0.28]]) box(g, silver, [w, 0.055, 0.02], 0.01, [x, -0.44, 0.024]);
    slab(g, M.brass('#ffd98a', 0.46), star(4, 0.19, 0.075, 0.02), 0.02, 0.006, [0.76, 0.4, 0.03]);
    box(g, M.black(), [2.08, 0.28, 0.006], 0.002, [0, 0.32, -0.025]);
    return { rest: [0.16, -0.4, 0.13], sway: 0.3, move(t, a) { g.rotation.y = a > 0 ? TAU * ease(a, 0.85) : 0; } };
  },

  banknotes(g) {
    const pile = Array.from({ length: 6 }, (_, i) => note(g, [[0, 0.03, -0.02, 0.02, -0.03, 0][i], [0, -0.02, 0.02, 0, 0.015, 0][i], -0.18 + i * 0.062], [0, 0, [0.03, -0.02, 0.015, -0.03, 0.02, 0][i]])), band = box(g, M.paper('#f6f3ea'), [0.36, 0.97, 0.45], 0.02, [0, 0, -0.02]), free = sheet(g, new THREE.MeshStandardMaterial({ map: drawn(760, 368, NOTE), side: THREE.DoubleSide, roughness: 0.85 }), 24, 2, (u, v) => [u, v, 0]); free.userData.loose = true;
    return { room: 0.5, rest: [-0.42, -0.42, 0.12], move(t, a) { const p = clamp(a / 1.0), on = a > 0 && p < 1; free.visible = on; if (on) free.userData.bend((u, v) => [(u - 0.5) * 1.85 * (1 - 0.15 * p), (v - 0.5) * 0.9 + 1.1 * p * p + 0.16 * Math.sin(u * 5 + a * 16) * p, 0.26 + 0.55 * Math.sin(PI * p) + 0.22 * Math.cos(u * 6 + a * 13) * p]); pile.forEach((n, i) => { n.position.z = -0.18 + i * 0.062 + 0.02 * i * Math.max(0, ring(a, 18, 5)); }); band.scale.z = 1 + 0.25 * Math.max(0, ring(a, 18, 5)); } };
  },

  receipt(g) {
    const rows = [[0.3, 0.04, 0.4, 0.035, C.ink], [0.36, 0.09, 0.28, 0.018], ...Array.from({ length: 7 }, (_, i) => [[0.1, 0.16 + i * 0.065, 0.36 + 0.12 * ((i * 5) % 3) / 2, 0.022], [0.74, 0.16 + i * 0.065, 0.16, 0.022, '#6d7689']]).flat(), [0.1, 0.63, 0.8, 0.006, '#c3c9d6'], [0.1, 0.665, 0.3, 0.036, C.ink], [0.62, 0.665, 0.28, 0.036, C.red], ...Array.from({ length: 26 }, (_, i) => [0.16 + i * 0.026, 0.78, [0.006, 0.014, 0.009][(i * 7) % 3], 0.1, C.ink])];
    const map = drawn(420, 840, print('#fdfcf8', rows)(1)), paper = new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide }), w = 1.05, h = 2.0;
    const shape = (p, t) => (u, v) => { const s = 1 - v, curl = clamp((0.16 - s) / 0.16), foot = clamp((s - 0.8) / 0.2), y = 0.95 - s * h * p; return [(u - 0.5) * w, y + (curl ? 0.13 * Math.sin(curl * 3.3) - curl * 0.12 : 0) + (v < 0.01 ? 0.035 * (Math.round(u * 24) % 2) : 0), 0.12 * Math.sin(s * 2.6 + 0.4 + 0.25 * Math.sin(t * 1.6)) + (curl ? -0.34 * (1 - Math.cos(curl * 3)) / 2 : 0) + 0.24 * foot * foot]; };
    const s = sheet(g, paper, 24, 90, shape(1, 0));
    return { rest: [0.06, -0.5, 0.1], move(t, a) { s.userData.bend(shape(a < 0 ? 0.62 : mix(0.62, 1, back(a, 0.6, 1.1)), t)); } };
  },

  newspaper(g) {
    const draw = (c, w, h) => { c.fillStyle = '#f7f4ea'; c.fillRect(0, 0, w, h); c.fillStyle = C.ink; c.fillRect(w * 0.07, h * 0.06, w * 0.86, h * 0.012); c.fillStyle = C.red; c.fillRect(w * 0.07, h * 0.09, w * 0.86, h * 0.13); c.fillStyle = '#fff'; c.fillRect(w * 0.12, h * 0.125, w * 0.5, h * 0.055); c.fillStyle = C.ink; c.fillRect(w * 0.07, h * 0.26, w * 0.86, h * 0.045); c.fillRect(w * 0.07, h * 0.32, w * 0.6, h * 0.045); const k = c.createLinearGradient(0, h * 0.42, 0, h * 0.7); k.addColorStop(0, '#6fb7f2'); k.addColorStop(1, '#d9eefc'); c.fillStyle = k; c.fillRect(w * 0.07, h * 0.41, w * 0.43, h * 0.28); c.fillStyle = '#ffc93d'; c.beginPath(); c.arc(w * 0.4, h * 0.48, w * 0.045, 0, TAU); c.fill(); c.fillStyle = '#2c8a57'; c.beginPath(); c.moveTo(w * 0.07, h * 0.69); c.lineTo(w * 0.2, h * 0.53); c.lineTo(w * 0.31, h * 0.63); c.lineTo(w * 0.39, h * 0.57); c.lineTo(w * 0.5, h * 0.69); c.fill(); c.fillStyle = '#8b92a0'; for (let i = 0; i < 9; i++) c.fillRect(w * 0.55, h * (0.42 + i * 0.031), w * (i === 8 ? 0.2 : 0.38), h * 0.011); for (let k2 = 0; k2 < 3; k2++) for (let i = 0; i < 7; i++) c.fillRect(w * (0.07 + k2 * 0.295), h * (0.74 + i * 0.03), w * (i === 6 ? 0.14 : 0.27), h * 0.011); };
    const map = drawn(760, 960, draw), blank = M.paper('#ece8db'), leaf = (d) => { const p = group(g, [0, 0, -d * 0.045]); return p; };
    const back2 = [1, 2, 3].map((i) => { const p = leaf(i); const s = sheet(p, blank, 20, 4, (u, v) => [(u - 0.5) * 1.62 + i * 0.022, (v - 0.5) * 2.02 - i * 0.012, 0.07 * Math.sin(u * PI) - i * 0.02]); return s; });
    const shape = (p) => (u, v) => { const x = (u - 0.5) * 1.62, lift = p * Math.max(0, u * 0.7 + v * 0.5 - 0.35); return [x - lift * 0.5, (v - 0.5) * 2.02 - lift * 0.22, 0.07 * Math.sin(u * PI) + lift * 0.85]; }; const top = sheet(g, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.92 }), 30, 30, shape(0)), second = sheet(g, new THREE.MeshStandardMaterial({ map: drawn(500, 630, print('#f7f4ea', [[0.07, 0.06, 0.86, 0.05, C.ink], ...LINES(0.16, 9)])(1)), side: THREE.DoubleSide, roughness: 0.92 }), 20, 4, (u, v) => [(u - 0.5) * 1.62 + 0.01, (v - 0.5) * 2.02 - 0.006, 0.07 * Math.sin(u * PI) - 0.02]);
    return { rest: [0.1, -0.5, 0.1], move(t, a) { top.userData.bend(shape(0.05 + 0.035 * Math.sin(t * 1.7) + (a > 0 ? 0.5 * Math.sin(PI * clamp(a / 0.8)) : 0))); }, parts: [back2, second] };
  },

  trash(g) {
    const tin = M.lacquer(C.blue, 0.3), dark = M.lacquer('#0f4fae', 0.32), bin = lathe(g, tin, [[0, -1.0], [0.6, -1.0], [0.63, -0.94], [0.76, 0.5], [0.8, 0.52], [0.8, 0.6], [0.74, 0.6], [0.7, 0.5], [0.57, -0.93], [0, -0.93]], [0, 0, 0], undefined, 0.025, 90); bin.receiveShadow = true;
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; capsule(g, dark, 0.028, 0.98, [Math.cos(a) * 0.69, -0.22, Math.sin(a) * 0.69], [0.0, 0, 0]).rotation.set(Math.sin(a) * 0.09, 0, -Math.cos(a) * 0.09); } torus(g, M.steel(), 0.795, 0.03, [0, 0.56, 0], [PI / 2, 0, 0]);
    const lid = group(g, [-0.78, 0.63, 0]); lathe(lid, tin, [[0, 0.24], [0.5, 0.2], [0.78, 0.08], [0.83, 0.02], [0.8, -0.03], [0, -0.03]], [0.78, 0, 0], undefined, 0.06, 90); tube(lid, M.steel('#cfd4db', 0.18), [[0.56, 0.2, 0], [0.58, 0.36, 0], [0.78, 0.42, 0], [0.98, 0.36, 0], [1.0, 0.2, 0]], 0.045, { n: 50 });
    const crumple = (x, y, z) => { const n = Math.hypot(x, y, z) || 1, u = [x / n, y / n, z / n]; return n - 0.23 - 0.035 * Math.abs(Math.sin(u[0] * 7 + u[1] * 5)) - 0.03 * Math.abs(Math.sin(u[1] * 9 - u[2] * 6)); }, waste = grown(g, M.paper(), crumple, [-0.34, -0.34, -0.34], [0.34, 0.34, 0.34], 30); waste.userData.loose = true;
    // the lid opens, a ball of paper falls in, the lid falls shut
    return { room: 0.42, rest: [0.22, -0.3, 0], move(t, a) { const open = a < 0 ? 0.04 : ease(a, 0.2) * (1 - ease(a - 0.62, 0.16)); lid.rotation.z = 1.0 * open - 0.03 * ring(a - 0.78, 40, 10); const p = clamp((a - 0.1) / 0.5); waste.visible = a > 0.1 && p < 1; waste.position.set(0.5 * (1 - p), 1.15 + 0.35 * Math.sin(PI * p * 0.8) - 1.6 * p * p, 0.1); waste.rotation.set(a * 8, a * 5, 0); } };
  },

  box(g) {
    const board = card(), inside = M.wood('#a9763f', '#8a5a2b'); inside.clearcoat = 0; inside.roughness = 0.95; const s = 1.5, h = 1.1, w = 0.05;
    box(g, board, [s, h, w], 0.012, [0, 0, s / 2]); box(g, board, [s, h, w], 0.012, [0, 0, -s / 2]); box(g, board, [w, h, s], 0.012, [s / 2, 0, 0]); box(g, board, [w, h, s], 0.012, [-s / 2, 0, 0]); box(g, inside, [s, w, s], 0.012, [0, -h / 2 + w / 2, 0]); box(g, M.plastic('#e9c98f', 0.3), [0.26, 0.42, 0.012], 0.004, [0, 0.34, s / 2 + 0.028]);
    decal(g, 0.42, 0.42, 200, (c, W) => { c.strokeStyle = '#7a4a1d'; c.fillStyle = '#7a4a1d'; c.lineWidth = 12; c.lineCap = 'round'; for (const x of [0.32, 0.68]) { c.beginPath(); c.moveTo(W * x, W * 0.8); c.lineTo(W * x, W * 0.3); c.stroke(); c.beginPath(); c.moveTo(W * (x - 0.11), W * 0.38); c.lineTo(W * x, W * 0.24); c.lineTo(W * (x + 0.11), W * 0.38); c.stroke(); } }, [0.46, -0.24, s / 2 + 0.027]);
    const flaps = [[0, s / 2, 0], [PI / 2, s / 2, 1], [PI, s / 2, 0], [-PI / 2, s / 2, 1]].map(([ry, d]) => { const p = group(g, [0, 0, 0], [0, ry, 0]), f = group(p, [0, h / 2, d]); box(f, board, [s - 0.03, 0.72, 0.045], 0.012, [0, 0.36, 0]); return f; }), fly = sparks(g, [0, 0.5, 0], 12, 0.8, 8);
    return { rest: [0.5, -0.62, 0], sway: 0.14, move(t, a, e) { const o = back(a > 0 ? a : -1, 0.5, 1.2); flaps.forEach((f, i) => { f.rotation.x = mix(-PI / 2 + 0.03 * (i % 2), 0.72, a < 0 ? 0 : clamp(back(a - (i % 2) * 0.08, 0.5, 1.2), 0, 1.2)) + 0.03 * Math.sin(t * 2 + i); }); fly(a - 0.1); } };
  },

  book(g) {
    const cloth = M.cloth(C.violet, 10), w = 1.25, h = 1.75, page = M.paper('#fdfaf1'), all = group(g); box(all, cloth, [w, h, 0.06], 0.02, [w / 2, 0, -0.2]); box(all, page, [w - 0.08, h - 0.12, 0.26], 0.012, [w / 2 - 0.02, 0, -0.03]); for (let i = 0; i < 9; i++) box(all, M.paper('#d8d2c2'), [0.004, h - 0.12, 0.004], 0.001, [w - 0.058, 0, -0.14 + i * 0.027]);
    const back_ = rod(all, cloth, 0.16, 0.16, h, [0.0, 0, -0.05]); back_.scale.set(0.35, 1, 1); decal(all, w - 0.2, h - 0.24, 420, print(null, [[0.08, 0.05, 0.5, 0.035, C.ink], ...LINES(0.14, 9, 0.088)])(1), [w / 2, 0, 0.104]); slab(all, M.cloth(C.yellow, 20), soft([[0, 0], [0.12, 0], [0.12, -0.42], [0.06, -0.34], [0, -0.42]], 0.01), 0.012, 0.002, [w * 0.62, -h / 2 + 0.02, 0.02]);
    const lid = group(all, [0, 0, 0.12]); box(lid, cloth, [w, h, 0.06], 0.02, [w / 2, 0, 0]); slab(lid, M.brass(), rect(0.72, 0.09, 0.03), 0.02, 0.006, [w / 2, 0.42, 0.03]); slab(lid, M.brass(), rect(0.46, 0.05, 0.02), 0.02, 0.006, [w / 2, 0.26, 0.03]); slab(lid, M.brass(), star(4, 0.24, 0.09, 0.03), 0.02, 0.006, [w / 2, -0.25, 0.03]); box(lid, page, [w - 0.12, h - 0.14, 0.006], 0.002, [w / 2, 0, -0.032]);
    const leaves = [0, 1, 2].map((i) => sheet(all, page, 16, 1, (u, v) => [u, v, 0], [0, 0, 0.105 + i * 0.002]));
    // the cover opens on the word, then its pages turn
    return { rest: [0.12, -0.36, 0.06], sway: 0.12, spin: -0.8, move(t, a) { const o = ease(a, 0.5); lid.rotation.y = -2.75 * o; all.position.x = mix(-w / 2, 0, o); leaves.forEach((s, i) => { const p = ease(a - 0.4 - i * 0.22, 0.55), an = PI * 0.93 * p; s.visible = a > 0.15; s.userData.bend((u, v) => { const r = u * (w - 0.1), b = an + Math.sin(PI * p) * 0.7 * (1 - u); return [Math.cos(b) * r, (v - 0.5) * (h - 0.13), Math.sin(b) * r * 0.9 + 0.004 * (3 - i)]; }); }); } };
  },

  target(g) {
    const rings = [['#f7f7f5', 1.02, 0.14], [C.red, 0.84, 0.17], ['#f7f7f5', 0.63, 0.2], [C.red, 0.42, 0.23], [C.yellow, 0.19, 0.26]]; rings.forEach(([c, r, d]) => lathe(g, M.lacquer(c, 0.35), [[0, -d / 2], [r, -d / 2], [r, d / 2], [0, d / 2]], [0, 0, 0], [PI / 2, 0, 0], 0.03, 120)); torus(g, M.lacquer(C.red), 1.04, 0.06, [0, 0, 0]);
    const dart = group(g, [0, 0, 0.1], [0.42, 0.62, 0]), shaft = group(dart); rod(shaft, M.steel('#e6e9ee', 0.15), 0.035, 0.012, 0.3, [0, 0, 0.13], [-PI / 2, 0, 0]); lathe(shaft, M.brass(), [[0, 0.26], [0.05, 0.27], [0.075, 0.36], [0.075, 0.6], [0.045, 0.7], [0, 0.7]], [0, 0, 0], [PI / 2, 0, 0], 0.03, 32); rod(shaft, M.anodised(C.blue), 0.03, 0.03, 0.36, [0, 0, 0.86], [PI / 2, 0, 0]);
    for (let i = 0; i < 4; i++) { const f = group(shaft, [0, 0, 0.86], [0, 0, (i / 4) * TAU]); slab(f, M.lacquer(C.blue, 0.3), soft([[0.02, -0.1], [0.2, 0.04], [0.2, 0.3], [0.02, 0.2]], 0.03), 0.02, 0.006, [0, 0, 0], [PI / 2, 0, 0]); }
    return { room: 0.3, rest: [0.06, 0.36, 0], sway: 0.14, move(t, a) { const p = clamp(a / 0.16); dart.visible = a > 0.03; shaft.position.z = 1.1 * (1 - p); const q = a > 0.16 ? ring(a - 0.16, 62, 7) : 0; dart.rotation.set(0.42 + 0.1 * q, 0.62, 0); g.position.z = a > 0.16 ? -0.09 * ring(a - 0.16, 24, 7) : 0; } };
  },

  envelope(g) {
    const w = 2.0, h = 1.34, paper = M.paper('#f7efdc'), red = M.paper(C.red), all = group(g); box(all, paper, [w, h, 0.05], 0.02, [0, 0, -0.06]);
    const tri = (pts, m, z, d = 0.022) => slab(all, m, soft(pts, 0.05), d, 0.007, [0, 0, z]); tri([[-w / 2, -h / 2], [-w / 2, h / 2], [0.06, 0]], paper, 0.0); tri([[w / 2, -h / 2], [w / 2, h / 2], [-0.06, 0]], paper, 0.004); tri([[-w / 2, -h / 2], [w / 2, -h / 2], [0.08, 0.12], [-0.08, 0.12]], M.paper('#fdf6e6'), 0.02);
    const letter = group(all, [0, 0, -0.022]); slab(letter, M.paper('#ffffff'), rect(1.82, 1.2, 0.03), 0.014, 0.003); decal(letter, 1.7, 1.1, 460, print(null, [[0.08, 0.08, 0.4, 0.06, C.blue], ...LINES(0.22, 7, 0.1)])(1), [0, 0, 0.0075]);
    const flap = group(all, [0, h / 2 - 0.01, 0.04]); slab(flap, red, soft([[-w / 2, 0], [w / 2, 0], [0.12, -0.82], [-0.12, -0.82]], 0.07), 0.024, 0.008); const seal = group(flap, [0, -0.66, 0.03]); lathe(seal, M.lacquer('#a8130e', 0.3), [[0, -0.02], [0.17, -0.02], [0.18, 0.02], [0.14, 0.035], [0, 0.03]], [0, 0, 0], [PI / 2, 0, 0], 0.015, 40); slab(seal, M.lacquer('#c71f18', 0.3), star(5, 0.09, 0.042, 0.012), 0.02, 0.006, [0, 0, 0.035]);
    return { rest: [0.1, -0.38, 0.05], move(t, a) { const o = a > 0 ? ease(a, 0.28) * (1 - ease(a - 1.15, 0.35)) : 0; flap.rotation.x = -1.12 * o - 0.03 * (1 + Math.sin(t * 2)); letter.position.y = 0.27 * back(a > 0 ? o : 0, 1, 1.2) * (o > 0 ? 1 : 0); } };
  },

  document(g) {
    const w = 1.5, h = 1.95, f = 0.4, out_ = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2 - f, 0.02], [w / 2 - f, h / 2, 0.02], [-w / 2, h / 2]], rows = [[0.1, 0.09, 0.42, 0.05, C.ink], [0.1, 0.24, 0.8, 0.055, C.blue], ...LINES(0.36, 6, 0.085, '#8d97aa')];
    for (const [i, c] of [[2, '#dfe5ef'], [1, '#eef1f7'], [0, '#ffffff']]) slab(g, M.paper(c), soft(out_, 0.07), 0.05, 0.012, [i * 0.05, -i * 0.05, -i * 0.075]); slab(g, M.paper('#b9d6fb'), soft([[w / 2 - f, h / 2 - f], [w / 2, h / 2 - f], [w / 2 - f, h / 2]], 0.04), 0.03, 0.008, [0, 0, 0.034], [0, 0, 0]);
    const text = decal(g, w - 0.08, h - 0.08, 560, print(null, rows)(1), [0, 0, 0.027]);
    return { rest: [0.08, -0.5, 0.05], move(t, a) { text.userData.draw(print(null, rows)(a > 0 ? 0.35 + 0.65 * clamp(a / 1.1) : 0.35)); } };
  },

  wallet(g) {
    const hide = M.leather('#8a4a22'), dark = M.leather('#6e3716'), thread = M.cloth('#e8c08a', 2), notes = [0, 1].map((i) => note(g, [0.02 + i * 0.12, 0.3, -0.09 + i * 0.06], [0, 0, 0.06 - i * 0.14])); notes.forEach((n) => n.scale.setScalar(0.88));
    slab(g, dark, rect(2.05, 1.46, 0.16), 0.13, 0.045, [0.03, 0.02, -0.17]); slab(g, hide, rect(2.05, 1.34, 0.16), 0.17, 0.06, [0, -0.07, 0.1]); for (let i = 0; i < 15; i++) for (const y of [-0.66, 0.52]) capsule(g, thread, 0.011, 0.06, [-0.88 + i * 0.126, y, 0.178], [0, 0, PI / 2]);
    const strap = group(g, [1.04, -0.05, 0]); slab(strap, dark, soft([[-0.62, -0.17], [0.02, -0.17], [0.02, 0.17], [-0.62, 0.17]], 0.14), 0.08, 0.03, [0, 0, 0.23]); lathe(strap, M.brass(), [[0, 0], [0.1, 0], [0.11, 0.03], [0.07, 0.06], [0, 0.065]], [-0.43, 0, 0.265], [PI / 2, 0, 0], 0.015, 40);
    return { rest: [0.2, -0.42, 0.04], move(t, a) { notes.forEach((n, i) => { n.position.y = 0.3 + (a > 0 ? 0.24 * back(a - i * 0.12, 0.45) : 0) + 0.01 * Math.sin(t * 2 + i); }); strap.rotation.y = a > 0 ? -0.5 * Math.sin(PI * clamp(a / 0.7)) : 0; } };
  },

  pencil(g) {
    const p = group(g), hex = (r0, r1, h, m, y) => rod(p, m, r0, r1, h, [0, y, 0], [0, PI / 6, 0], 6); hex(0.2, 0.2, 1.75, M.lacquer('#ffb614', 0.28), 0.08); lathe(p, M.wood('#e8bd86', '#c08a4d'), [[0.205, -0.78], [0.2, -0.82], [0.07, -1.2], [0, -1.2]], [0, 0, 0], undefined, 0.01, 40); lathe(p, M.steel('#3b414d', 0.35), [[0.075, -1.19], [0.012, -1.36], [0, -1.365]], [0, 0, 0], undefined, 0.01, 24);
    const tin = M.steel('#d5dae1', 0.18); rod(p, tin, 0.205, 0.205, 0.3, [0, 1.08, 0]); for (const y of [0.98, 1.05, 1.12, 1.19]) torus(p, tin, 0.2, 0.018, [0, y, 0], [PI / 2, 0, 0]); lathe(p, M.rubber('#ef7f86'), [[0.18, 1.22], [0.19, 1.45], [0.14, 1.54], [0, 1.56]], [0, 0, 0], undefined, 0.07, 40);
    return { rest: [0.1, -0.3, -0.72], sway: 0.3, move(t, a) { const w = a > 0 ? Math.exp(-a * 0.9) : 0.12; p.position.set(0.1 * w * Math.sin(t * 17), 0.07 * w * Math.sin(t * 23 + 1), 0); p.rotation.z = 0.06 * w * Math.sin(t * 17 + 0.6); } };
  },

  briefcase(g) {
    const hide = M.leather('#7c421d'), dark = M.leather('#5c2d11'), brass = M.brass(); box(g, hide, [2.0, 1.36, 0.56], 0.13, [0, -0.2, 0]); slab(g, dark, soft([[-1.01, 0.5], [-1.01, -0.18, 0.1], [0, -0.34, 0.3], [1.01, -0.18, 0.1], [1.01, 0.5]], 0.1), 0.09, 0.035, [0, 0, 0.28]); box(g, dark, [2.03, 0.12, 0.62], 0.05, [0, 0.46, 0.01]);
    tube(g, dark, [[-0.36, 0.5, 0], [-0.36, 0.72, 0], [-0.24, 0.85, 0], [0.24, 0.85, 0], [0.36, 0.72, 0], [0.36, 0.5, 0]], 0.065, { n: 70, tension: 0.35 }); for (const x of [-0.36, 0.36]) { torus(g, brass, 0.085, 0.026, [x, 0.55, 0], [0, PI / 2, 0]); box(g, brass, [0.2, 0.05, 0.2], 0.02, [x, 0.52, 0]); }
    const lock = group(g, [0, -0.28, 0.34]); slab(lock, brass, rect(0.34, 0.4, 0.06), 0.07, 0.022); const latch = slab(lock, M.brass('#ffd47a', 0.18), rect(0.2, 0.16, 0.04), 0.06, 0.02, [0, 0.04, 0.045]); for (const [x, y] of [[-0.88, -0.76], [0.88, -0.76]]) slab(g, brass, rect(0.22, 0.2, 0.05), 0.02, 0.006, [x, y, 0.285]); for (let i = 0; i < 17; i++) capsule(g, M.cloth('#d9a566', 2), 0.01, 0.055, [-0.9 + i * 0.1125, 0.42, 0.328], [0, 0, PI / 2]);
    return { rest: [0.2, -0.45, 0], move(t, a) { latch.position.y = 0.04 + 0.05 * Math.max(0, ring(a, 26, 8)); g.position.y = a > 0 ? 0.16 * Math.abs(Math.sin(a * 8)) * Math.exp(-a * 3.4) : 0; } };
  },

  bookmark(g) {
    const silk = M.cloth('#d92b23', 14); silk.roughness = 0.5; silk.side = THREE.DoubleSide; const w = 1.1, h = 2.1, shape = (t, a) => (u, v) => { const s = 1 - v, wave = 0.05 * Math.sin(s * 5 - t * 2.6) * s + (a > 0 ? 0.5 * Math.exp(-a * 3.2) * Math.sin(s * 6 - a * 15) * s : 0), notch = 0.32 * clamp((s - 0.8) / 0.2) * (1 - Math.abs(u - 0.5) * 2); return [(u - 0.5) * w, h / 2 - s * h + notch, wave]; };
    const layers = [0, 1, 2].map((i) => sheet(g, silk, 40, 60, shape(0, -1), [0, 0, -i * 0.022])), bar = group(g, [0, h / 2, -0.02]); lathe(bar, M.brass(), [[0, -0.62], [0.05, -0.62], [0.075, -0.56], [0.055, -0.5], [0.055, 0.5], [0.075, 0.56], [0.05, 0.62], [0, 0.62]], [0, 0, 0], [0, 0, PI / 2], 0.02, 28); slab(g, M.brass('#ffcf6b', 0.46), star(5, 0.26, 0.12, 0.04), 0.05, 0.02, [0, 0.35, 0.05]);
    return { rest: [0.05, -0.42, 0], sway: 0.26, move(t, a) { layers.forEach((s) => s.userData.bend(shape(t, a))); } };
  },

  spreadsheet(g) {
    slab(g, M.anodised('#e8ecf2', 0.4), rect(2.1, 1.9, 0.16), 0.16, 0.05); slab(g, M.paper('#ffffff'), rect(1.94, 1.74, 0.08), 0.02, 0.006, [0, 0, 0.082]); const green = M.lacquer(C.green, 0.35);
    for (let i = 0; i < 4; i++) slab(g, i ? green : M.lacquer('#0b7a49', 0.35), rect(0.45, 0.28, 0.04), 0.06, 0.02, [-0.71 + i * 0.475, 0.69, 0.1]); const pale = M.plastic('#eef2f8', 0.6), hues = ['#19b36f', '#f5a21b', '#1f78ea'], cells = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const hot = c > 0 && (r * 5 + c * 3) % 4 === 0, m = slab(g, hot ? M.lacquer(hues[c - 1], 0.35) : pale, rect(0.45, 0.3, 0.04), 0.05, 0.016, [-0.71 + c * 0.475, 0.33 - r * 0.335, 0.095]); cells.push({ m, hot, k: r + c, r, c }); if (!hot) decal(m, 0.3, 0.07, 90, (d, w, h) => { d.fillStyle = '#aab3c5'; d.beginPath(); d.roundRect(0, h * 0.2, w * (c ? 0.7 : 0.95), h * 0.6, h * 0.3); d.fill(); }, [0, 0, 0.027]); }
    // what counts rises out of the sheet
    return { rest: [0.16, -0.56, 0.06], move(t, a) { for (const { m, hot, k } of cells) { const p = hot && a > 0 ? back(a - k * 0.07, 0.5) : 0; m.scale.z = 1 + (hot ? 5.5 * p : 0) ; m.position.z = 0.095 + (hot ? 0.13 * p : 0) + (hot ? 0.012 * Math.sin(t * 2.2 + k) : 0); } } };
  },

  checklist(g) {
    slab(g, M.wood('#d08a45', '#7a4114'), rect(1.7, 2.2, 0.16), 0.12, 0.04); slab(g, M.paper('#ffffff'), rect(1.46, 1.86, 0.05), 0.03, 0.008, [0, -0.08, 0.075]); const steel = M.steel('#d9dde4', 0.18); slab(g, steel, soft([[-0.4, -0.13], [0.4, -0.13], [0.33, 0.13], [-0.33, 0.13]], 0.08), 0.1, 0.03, [0, 0.98, 0.12]); torus(g, steel, 0.12, 0.035, [0, 1.12, 0.12]); rod(g, M.steel('#9aa2af'), 0.045, 0.045, 0.7, [0, 0.93, 0.19], [0, 0, PI / 2]);
    decal(g, 1.36, 1.7, 420, print(null, [0, 1, 2, 3].flatMap((i) => [[0.32, 0.17 + i * 0.215, 0.6, 0.04, '#5d6679'], [0.32, 0.235 + i * 0.215, 0.38, 0.03, '#b4bccb']]))(1), [0, -0.1, 0.092]);
    const ticks = [0, 1, 2, 3].map((i) => { const y = 0.42 - i * 0.366; slab(g, M.plastic('#eef1f7'), rect(0.23, 0.23, 0.05), 0.035, 0.012, [-0.5, y, 0.1]); return tick(g, M.lacquer(C.green, 0.4), 0.3, [-0.49, y + 0.03, 0.15], { w: 0.27, d: 0.2 }); });
    return { rest: [0.06, -0.45, 0.04], move(t, a) { ticks.forEach((m, i) => { const p = i === 0 && a < 0 ? 1 : clamp((a - (i - 1) * 0.24) / 0.2); m.userData.draw(p); }); } };
  },

  safe(g) {
    const steel = M.anodised('#39445c', 0.38), light = M.brushed('#aeb7c6', 0.4), brass = M.brass(); const w = 1.9, h = 1.8, d = 1.1; for (const [s, at] of [[[w, 0.14, d], [0, h / 2 - 0.07, 0]], [[w, 0.14, d], [0, -h / 2 + 0.07, 0]], [[0.14, h, d], [-w / 2 + 0.07, 0, 0]], [[0.14, h, d], [w / 2 - 0.07, 0, 0]], [[w, h, 0.1], [0, 0, -d / 2 + 0.05]]]) box(g, steel, s, 0.05, at); for (const x of [-0.7, 0.7]) rod(g, M.rubber(), 0.13, 0.15, 0.14, [x, -h / 2 - 0.05, 0.2]);
    const hoard = group(g, [0, -h / 2 + 0.2, 0]); for (const [x, y, z] of [[-0.42, 0, 0.1], [0.05, 0, 0.1], [0.5, 0, 0.1], [-0.2, 0.17, 0.1], [0.27, 0.17, 0.1], [0.03, 0.34, 0.1]]) { const b = slab(hoard, brass, soft([[-0.2, -0.08], [0.2, -0.08], [0.15, 0.08], [-0.15, 0.08]], 0.03), 0.6, 0.02, [x, y, z]); b.castShadow = true; }
    const door = group(g, [-w / 2 + 0.14, 0, d / 2 - 0.02]), dw = w - 0.3; box(door, light, [dw, h - 0.3, 0.16], 0.05, [dw / 2, 0, 0]); slab(door, steel, rect(dw - 0.2, h - 0.52, 0.08), 0.04, 0.012, [dw / 2, 0, 0.09]); for (const y of [-0.5, 0.5]) rod(g, light, 0.07, 0.07, 0.34, [-w / 2 + 0.1, y, d / 2 + 0.05]);
    const dial = group(door, [dw / 2 - 0.1, 0.1, 0.14]); rod(dial, brass, 0.3, 0.32, 0.08, [0, 0, 0], [PI / 2, 0, 0]); for (let i = 0; i < 24; i++) box(dial, M.black(), [0.012, i % 6 ? 0.04 : 0.08, 0.01], 0.003, [Math.sin((i / 24) * TAU) * 0.25, Math.cos((i / 24) * TAU) * 0.25, 0.042], [0, 0, (-i / 24) * TAU]); slab(dial, M.brass('#ffd47a'), wheel(14, 0.15, 0.135, 0), 0.1, 0.006, [0, 0, 0.07]);
    const grip = group(door, [dw - 0.3, -0.3, 0.16]); for (let i = 0; i < 3; i++) { const q = group(grip, [0, 0, 0], [0, 0, (i / 3) * TAU]); capsule(q, M.steel(), 0.035, 0.36, [0, 0, 0.05]); ball(q, M.rubber(), 0.06, [0, 0.22, 0.05]); } rod(grip, brass, 0.08, 0.08, 0.14, [0, 0, 0.03], [PI / 2, 0, 0]);
    return { room: 0.3, rest: [0.16, -0.5, 0], sway: 0.1, move(t, a) { dial.rotation.z = -0.4 * Math.sin(t * 0.8) - (a > 0 ? 5 * ease(a, 0.45) - 2.2 * ease(a - 0.4, 0.3) : 0); grip.rotation.z = -1.4 * ease(a - 0.45, 0.25); door.rotation.y = -1.15 * back(a > 0.65 ? a - 0.65 : -1, 0.6, 0.8) * (a > 0.65 ? 1 : 0); } };
  },

  cart(g) {
    const wire = M.steel('#cfd5dd', 0.2), red = M.lacquer(C.red, 0.3), at = (u, v, s) => [mix(mix(-0.78, 0.86, u), mix(-0.6, 0.66, u), 1 - v), mix(-0.25, 0.62, v), s * mix(0.4, 0.56, v) * mix(1, 0.8, u)];
    for (const s of [-1, 1]) { for (let i = 0; i <= 8; i++) tube(g, wire, [at(i / 8, 0, s), at(i / 8, 1, s)], 0.014, { n: 4 }); for (const v of [0, 0.33, 0.66, 1]) tube(g, v === 1 ? red : wire, [at(0, v, s), at(1, v, s)], v === 1 ? 0.034 : 0.016, { n: 6 }); }
    for (const u of [0, 1]) { for (let i = 0; i <= 5; i++) { const k = -1 + (i / 5) * 2, a = at(u, 0, 1), b = at(u, 1, 1); tube(g, wire, [[a[0], a[1], a[2] * k], [b[0], b[1], b[2] * k]], 0.014, { n: 4 }); } for (const v of [0, 0.33, 0.66, 1]) { const a = at(u, v, 1); tube(g, v === 1 ? red : wire, [[a[0], a[1], -a[2]], [a[0], a[1], a[2]]], v === 1 ? 0.034 : 0.016, { n: 4 }); } } for (let i = 0; i <= 6; i++) { const a = at(i / 6, 0, 1); tube(g, wire, [[a[0], a[1], -a[2]], [a[0], a[1], a[2]]], 0.014, { n: 4 }); }
    const wheels = []; for (const s of [-1, 1]) { tube(g, wire, [[-0.78, 0.6, s * 0.5], [-0.95, 0.74, s * 0.48], [-1.1, 0.82, s * 0.46]], 0.032, { n: 20 }); tube(g, wire, [[-0.6, -0.25, s * 0.38], [-0.62, -0.52, s * 0.4], [-0.45, -0.68, s * 0.4], [0.62, -0.68, s * 0.34]], 0.032, { n: 40, tension: 0.25 }); for (const x of [-0.46, 0.58]) { const w = group(g, [x, -0.86, s * 0.38]); rod(w, M.rubber(), 0.14, 0.14, 0.08, [0, 0, 0], [PI / 2, 0, 0]); rod(w, M.anodised(C.blue), 0.075, 0.075, 0.09, [0, 0, 0], [PI / 2, 0, 0]); for (let i = 0; i < 3; i++) box(w, wire, [0.018, 0.13, 0.095], 0.006, [0, 0, 0], [0, 0, (i / 3) * PI]); wheels.push(w); } } tube(g, red, [[-1.1, 0.82, -0.46], [-1.1, 0.82, 0.46]], 0.055, { n: 4 });
    const goods = [[M.lacquer(C.blue), [0.44, 0.5, 0.4], [-0.3, 0.06, 0.02]], [M.lacquer(C.yellow), [0.4, 0.36, 0.44], [0.2, 0, -0.02]], [M.lacquer(C.green), [0.3, 0.42, 0.3], [0.5, 0.1, 0.08]]].map(([m, s, p]) => box(g, m, s, 0.04, p));
    return { rest: [0.2, -0.5, 0], sway: 0.12, move(t, a) { const roll = a > 0 ? 0.3 * Math.sin(PI * clamp(a / 1.0)) : 0; g.position.x = roll; wheels.forEach((w) => { w.rotation.z = -roll * 7 - t * 0.6; }); goods.forEach((b, i) => { const p = a > 0 ? clamp((a - i * 0.12) / 0.3) : 1; b.position.y = [0.06, 0, 0.1][i] + (a > 0 ? 0.9 * (1 - p) * (1 - p) : 0); }); } };
  },

  scale(g) {
    const brass = M.brass('#f0b548', 0.24); lathe(g, M.wood('#7b3f18', '#3a1a08'), [[0, -1.12], [0.66, -1.12], [0.68, -1.02], [0.52, -0.94], [0, -0.94]], [0, 0, 0], undefined, 0.05); lathe(g, brass, [[0, -0.96], [0.26, -0.96], [0.2, -0.88], [0.09, -0.8], [0.06, -0.62], [0.1, -0.52], [0.055, -0.42], [0.05, 0.6], [0.11, 0.7], [0.06, 0.78], [0, 0.86]], [0, 0, 0], undefined, 0.05, 48); ball(g, brass, 0.1, [0, 0.96, 0]);
    const beam = group(g, [0, 0.72, 0.05]); tube(beam, brass, [[-1.0, 0.02, 0], [-0.6, 0.1, 0], [-0.2, 0.02, 0], [0, 0.05, 0], [0.2, 0.02, 0], [0.6, 0.1, 0], [1.0, 0.02, 0]], 0.045, { n: 90 }); rod(beam, M.steel(), 0.07, 0.07, 0.16, [0, 0.04, 0], [PI / 2, 0, 0]); slab(beam, M.lacquer(C.red), soft([[-0.03, 0], [0.03, 0], [0, -0.42]], 0.008), 0.02, 0.006, [0, 0, 0.09]);
    const pans = [-1, 1].map((s) => { const p = group(g, [s * 1.0, 0.72, 0.05]); torus(p, brass, 0.05, 0.016, [0, 0, 0]); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; tube(p, M.steel('#b98a3a', 0.3), [[0, -0.04, 0], [Math.cos(a) * 0.4, -0.86, Math.sin(a) * 0.4]], 0.011, { n: 3 }); } lathe(p, brass, [[0, -1.06], [0.2, -1.03], [0.36, -0.94], [0.43, -0.85], [0.41, -0.84], [0.33, -0.92], [0, -1.02]], [0, 0, 0], undefined, 0.03, 60); return p; }); const load = ball(pans[1], M.lacquer(C.blue, 0.25), 0.2, [0, -0.82, 0]), feather = ball(pans[0], M.lacquer(C.orange, 0.25), 0.13, [0, -0.9, 0]);
    return { rest: [0.1, -0.3, 0], sway: 0.12, move(t, a) { const lean = 0.05 * Math.sin(t * 1.4) - (a > 0 ? 0.24 * (1 - Math.exp(-3.2 * a) * Math.cos(7.5 * a)) : 0); beam.rotation.z = lean; pans.forEach((p, i) => { const s = i ? 1 : -1; p.position.set(s * Math.cos(lean) * 1.0, 0.72 + s * Math.sin(lean) * 1.0 + 0.02, 0.05); p.rotation.z = 0.05 * Math.sin(t * 2 + i); }); load.scale.setScalar(a < 0 ? 0.7 : 0.7 + 0.35 * back(a, 0.3)); }, parts: feather };
  },
};

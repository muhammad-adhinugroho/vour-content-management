// 3D objects for coding, AI and tech talk. Each one acts out its word. This file is shape and motion only: the style
// passes its own materials and font, so the same key is chrome on Lightbox's spotlight and grey on Graphite's paper.
//
//   const g = prop('key', { M, F, ...options });   scene.add(g);   g.userData.anim(age);   // seconds since it arrived
//   M: {metal, soft, body, dark, light, accent}    F(weight, px): a canvas font string
// Every object fits a box about 3.6 units wide and high, centred on the origin. `at`, `times` and `fixed` are seconds of age
// here; an edit writes them as seconds of the video (tech.js propAt).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { logoCanvas, logoTile, pictureMaterial } from './logo3d.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, p) => a + (b - a) * p;
const eOut = (x) => 1 - (1 - clamp(x)) ** 3;
const eIO = (x) => { x = clamp(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; };
const eBack = (x, s = 1.5) => { x = clamp(x); return 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2; };
const pulse = (x) => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x));
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

const mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
const box = (p, w, h, d, r, mat, x, y, z) => mesh(p, new RoundedBoxGeometry(w, h, d, 5, Math.min(r, w / 2, h / 2, d / 2) * 0.999), mat, x, y, z);
const rod = (p, r, h, mat, x, y, z) => mesh(p, new THREE.CylinderGeometry(r, r, h, 40), mat, x, y, z);
const ball = (p, r, mat, x, y, z) => mesh(p, new THREE.SphereGeometry(r, 40, 28), mat, x, y, z);
const tube = (p, pts, r, mat) => mesh(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.4), 64, r, 16), mat);
const plate = (p, shape, depth, mat, bevel = 0.04) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 32 });
  g.translate(0, 0, -depth / 2);
  return mesh(p, g, mat);
};
const poly = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };

/** A flat drawing on the object. draw(g, w, h) paints it; call .redraw() after changing what it shows. */
function decal(parent, w, h, px, draw, x = 0, y = 0, z = 0) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const g = c.getContext('2d');
  const m = mesh(parent, new THREE.PlaneGeometry(w, h), pictureMaterial(c, { transparent: true }), x, y, z);
  m.userData.redraw = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height); m.material.map.needsUpdate = true; };
  m.userData.redraw();
  return m;
}
const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
/** The largest font size (up to px) at which `text` is no wider than max. */
const fitFont = (g, F, weight, text, px, max) => { g.font = F(weight, px); const w = g.measureText(text).width; const s = w > max ? px * max / w : px; g.font = F(weight, s); return s; };

/** Things that arrive one by one at `times`: each new one makes the row slide so it stays centred. */
export function rowX(i, age, times, gap) {
  let x = 0;
  for (let n = 1; n <= times.length; n++) {
    const target = (Math.max(i, 0) - (n - 1) / 2) * gap;
    x = n <= i + 1 ? target : lerp(x, target, eOut((age - times[n - 1]) / 0.34));
  }
  return x;
}
/** The shared arrival: up a little, grows past its size and settles, then keeps drifting. */
function arrive(g, a, { ry = -0.24, rx = 0.06, drift = 0.1, from = -0.6, y = 0 } = {}) {
  const e = eBack(a / 0.44, 1.3);
  g.scale.setScalar(Math.max(0.001, lerp(0.8, 1, e)));
  g.position.y = lerp(from, y, e);
  g.rotation.set(rx, ry + drift * Math.sin(a * 1.2), 0);
}

const BUILD = {
  /** An AI agent: looks left and right, blinks, its antenna lights up. */
  robot({ M }) {
    const g = new THREE.Group(), head = new THREE.Group(); g.add(head); head.position.y = 0.42;
    box(head, 2.5, 1.9, 1.5, 0.5, M.light);
    box(head, 2.06, 1.28, 0.2, 0.09, M.dark, 0, -0.02, 0.72);
    const eyes = [-0.48, 0.48].map((x) => mesh(head, new THREE.CapsuleGeometry(0.15, 0.2, 10, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), x, 0.02, 0.86));
    [-1, 1].forEach((s) => { const e = rod(head, 0.36, 0.26, M.metal, s * 1.34, 0, 0); e.rotation.z = Math.PI / 2; });
    rod(head, 0.05, 0.42, M.metal, 0, 1.14, 0);
    const tip = ball(head, 0.17, M.accent, 0, 1.44, 0);
    box(g, 1.6, 0.86, 1.1, 0.34, M.light, 0, -1.22, 0); rod(g, 0.24, 0.4, M.metal, 0, -0.68, 0);
    box(g, 0.62, 0.2, 0.1, 0.05, M.dark, 0, -1.2, 0.55);
    g.userData.anim = (a) => {
      arrive(g, a, { ry: -0.18 });
      const look = 0.42 * (eIO((a - 0.5) / 0.3) - 2 * eIO((a - 1.15) / 0.36) + eIO((a - 1.9) / 0.34));
      head.rotation.y = look; head.position.y = 0.42 + 0.04 * Math.sin(a * 2.4);
      const blink = 1 - 0.92 * (pulse((a - 0.95) / 0.16) + pulse((a - 2.3) / 0.16));
      eyes.forEach((e, i) => { e.scale.y = blink; e.position.x = (i ? 0.48 : -0.48) + look * 0.3; });
      tip.scale.setScalar(1 + 0.35 * pulse((a - 0.34) / 0.3) + 0.08 * Math.sin(a * 6));
    };
    return g;
  },
  /** A processor. label: "AI", "GPU", "NPU"... */
  chip({ M, F, label = 'AI' }) {
    const g = new THREE.Group();
    box(g, 2.5, 2.5, 0.34, 0.1, M.body);
    for (let s = 0; s < 4; s++) { const side = new THREE.Group(); side.rotation.z = s * Math.PI / 2; g.add(side); for (let i = 0; i < 7; i++) box(side, 0.16, 0.42, 0.1, 0.04, M.metal, -0.96 + i * 0.32, 1.4, 0); }
    box(g, 1.62, 1.62, 0.2, 0.08, M.metal, 0, 0, 0.2);
    const die = decal(g, 1.46, 1.46, 512, (c, w, h) => { c.fillStyle = '#121212'; rrect(c, 0, 0, w, h, 54); c.fill(); c.fillStyle = '#f4f4f4'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitFont(c, F, 800, label, 260, w * 0.78); c.fillText(label, w / 2, h * 0.53); }, 0, 0, 0.306);
    const lights = Array.from({ length: 12 }, (_, i) => ball(g, 0.055, M.accent, Math.cos(i / 12 * Math.PI * 2) * 1.04, Math.sin(i / 12 * Math.PI * 2) * 1.04, 0.2));
    g.userData.anim = (a) => {
      arrive(g, a, { ry: -0.34, rx: -0.28 });
      lights.forEach((l, i) => l.scale.setScalar(0.7 + 1.1 * Math.max(0, Math.cos((a * 1.4 - i / 12) * Math.PI * 2)) ** 6));
      die.scale.setScalar(1 + 0.05 * pulse((a - 0.4) / 0.3));
    };
    return g;
  },
  /** An API key or a login: turns in its lock at `at`. */
  key({ M, at = 0.7 }) {
    const g = new THREE.Group(), k = new THREE.Group(); g.add(k);
    mesh(k, new THREE.TorusGeometry(0.62, 0.2, 28, 90), M.metal, -1.05, 0, 0);
    const bar = rod(k, 0.15, 2.2, M.metal, 0.62, 0, 0); bar.rotation.z = Math.PI / 2;
    [[1.06, 0.44], [1.38, 0.3], [1.62, 0.5]].forEach(([x, h]) => box(k, 0.19, h, 0.2, 0.05, M.metal, x, -0.1 - h / 2, 0));
    rod(k, 0.23, 0.16, M.soft, -0.36, 0, 0).rotation.z = Math.PI / 2;
    g.userData.anim = (a) => { arrive(g, a, { ry: -0.42, drift: 0.14 }); k.rotation.x = -Math.PI * eIO((a - at) / 0.5) + 0.12 * Math.sin(a * 1.6); k.rotation.z = 0.34; };
    return g;
  },
  /** A folder that opens and lets its files rise. label: the folder's name. */
  folder({ M, F, label = '', at = 0.45 }) {
    const g = new THREE.Group();
    const back = poly([[-1.6, -1.1], [1.6, -1.1], [1.6, 0.96], [-0.1, 0.96], [-0.42, 1.3], [-1.6, 1.3]]);
    plate(g, back, 0.1, M.soft, 0.05).position.z = -0.24;
    const files = [0, 1, 2].map((i) => { const f = new THREE.Group(); g.add(f); box(f, 2.3, 1.9, 0.05, 0.02, M.light); decal(f, 2.1, 1.7, 420, (c, w, h) => { c.fillStyle = '#b9b9b9'; [0.16, 0.3, 0.44, 0.58].forEach((y, k) => { rrect(c, w * 0.08, h * y, w * [0.62, 0.78, 0.5, 0.7][(k + i) % 4], h * 0.055, 9); c.fill(); }); }, 0, 0, 0.03); f.position.z = -0.1 + i * 0.08; return f; });
    const front = new THREE.Group(); front.position.set(0, -1.1, 0.2); g.add(front);
    box(front, 3.24, 1.9, 0.12, 0.06, M.body, 0, 0.95, 0);
    if (label) decal(front, 2.8, 0.62, 700, (c, w, h) => { c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; fitFont(c, F, 700, label, h * 0.62, w * 0.96); c.fillText(label, 0, h / 2); }, 0, 0.42, 0.066);
    g.userData.anim = (a) => {
      arrive(g, a, { ry: 0.3, rx: 0.1 });
      const p = eOut((a - at) / 0.5);
      front.rotation.x = 0.44 * p;
      files.forEach((f, i) => { const q = eBack((a - at - i * 0.09) / 0.5, 1.2); f.position.y = lerp(-0.12, 0.34 + (2 - i) * 0.27, q); f.rotation.z = (i - 1) * -0.05 * q; });
    };
    return g;
  },
  /** A package or a release: the lid flaps open at `at`. label: the package's name. */
  package({ M, F, label = '', at = 0.6 }) {
    const g = new THREE.Group(), s = 2.2;
    box(g, s, s * 0.86, s, 0.06, M.light, 0, -0.3, 0);
    box(g, 0.42, s * 0.87, s * 1.006, 0.02, M.soft, 0, -0.3, 0);
    if (label) decal(g, s * 0.9, 0.5, 700, (c, w, h) => { c.fillStyle = '#141414'; c.textAlign = 'center'; c.textBaseline = 'middle'; const f = fitFont(c, F, 800, label, h * 0.62, w * 0.86); const tw = c.measureText(label).width; c.fillStyle = '#fff'; rrect(c, (w - tw) / 2 - f * 0.4, 0, tw + f * 0.8, h, 20); c.fill(); c.fillStyle = '#141414'; c.fillText(label, w / 2, h * 0.53); }, 0, -0.55, s / 2 + 0.02);
    const flaps = [-1, 1].map((d) => { const f = new THREE.Group(); f.position.set(d * s / 2, -0.3 + s * 0.43, 0); g.add(f); box(f, s / 2, 0.06, s, 0.02, M.light, -d * s / 4, 0.03, 0); return f; });
    const star = new THREE.Group(); g.add(star);
    const sp = new THREE.Shape(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 0.2 : 0.62, t = i * Math.PI / 4; if (i) sp.lineTo(Math.sin(t) * r, Math.cos(t) * r); else sp.moveTo(0, r); } sp.closePath();
    plate(star, sp, 0.12, M.metal, 0.05);
    g.userData.anim = (a) => {
      arrive(g, a, { ry: -0.55, rx: 0.42, y: -0.25 });
      const p = eBack((a - at) / 0.42, 1.1), q = eBack((a - at - 0.12) / 0.5, 1.4);
      flaps.forEach((f, i) => { f.rotation.z = (i ? -1 : 1) * 2.1 * p; });
      star.visible = a > at + 0.12; star.scale.setScalar(Math.max(0.001, q)); star.position.y = lerp(0.2, 1.62, q); star.rotation.y = 0.55 + a * 1.3;
    };
    return g;
  },
  /** A git branch: commits land one by one, a branch leaves the line and comes back. */
  branch({ M, at = 0.2 }) {
    const g = new THREE.Group(), main = [-1.55, -0.5, 0.55, 1.6], side = [[-0.02, 0.92], [0.62, 0.92]];
    const lineA = rod(g, 0.075, 3.15, M.soft, 0.02, -0.72, 0); lineA.rotation.z = Math.PI / 2;
    const curve = tube(g, [V(-0.5, -0.72), V(-0.32, 0.2), V(-0.02, 0.92), V(0.62, 0.92), V(1.2, 0.2), V(1.6, -0.72)], 0.075, M.accent);
    const total = curve.geometry.index.count;
    const dots = [...main.slice(0, 2).map((x) => [x, -0.72, M.metal]), ...side.map(([x, y]) => [x, y, M.accent]), ...main.slice(2).map((x) => [x, -0.72, M.metal])]
      .map(([x, y, m], i) => { const d = ball(g, i === 5 ? 0.36 : 0.28, m, x, y, 0.04); return d; });
    g.userData.anim = (a) => {
      arrive(g, a, { ry: -0.2 });
      const p = eIO((a - at - 0.2) / 0.9);
      curve.geometry.setDrawRange(0, Math.floor(total * p / 96) * 96);
      dots.forEach((d, i) => { const q = a - at - i * 0.2; d.visible = q > 0; d.scale.setScalar(Math.max(0.001, eBack(q / 0.32, 2.4))); });
    };
    return g;
  },
  /** A bug: it scuttles. fixed: the age at which it is caught and flips over. */
  bug({ M, fixed = null }) {
    const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
    const shell = ball(b, 1, M.body, 0, -0.15, 0); shell.scale.set(0.95, 1.2, 0.55);
    box(b, 0.05, 2.1, 0.1, 0.02, M.metal, 0, -0.18, 0.52);
    [[-0.42, 0.2], [0.42, 0.2], [-0.36, -0.55], [0.36, -0.55]].forEach(([x, y]) => { const s = ball(b, 0.17, M.metal, x, y, 0.44); s.scale.z = 0.5; });
    const head = ball(b, 0.52, M.dark, 0, 1.12, 0.02); head.scale.z = 0.7;
    [-1, 1].forEach((s) => { ball(b, 0.1, M.light, s * 0.22, 1.34, 0.3); tube(b, [V(s * 0.2, 1.5, 0), V(s * 0.36, 1.78, 0.05), V(s * 0.66, 1.86, 0.1)], 0.04, M.dark); });
    const legs = [];
    [-1, 1].forEach((s) => [0.5, -0.12, -0.74].forEach((y, i) => { const l = new THREE.Group(); l.position.set(s * 0.74, y, 0); b.add(l); tube(l, [V(0, 0), V(s * 0.46, 0.22, 0.12), V(s * 0.86, -0.12, -0.1)], 0.065, M.dark); l.userData = { s, i }; legs.push(l); }));
    g.userData.anim = (a) => {
      arrive(g, a, { ry: 0.16, rx: -0.34 });
      const live = fixed === null ? 1 : 1 - eOut((a - fixed) / 0.25);
      legs.forEach((l) => { l.rotation.z = 0.3 * live * Math.sin(a * 17 + l.userData.i * 2.1 + (l.userData.s > 0 ? Math.PI : 0)); });
      b.position.x = 0.12 * live * Math.sin(a * 4.4); b.rotation.z = 0.1 * live * Math.sin(a * 4.4 + 1);
      if (fixed !== null) b.rotation.y = Math.PI * eIO((a - fixed) / 0.4);
    };
    return g;
  },
  /** A prompt box: the speaker's words type themselves, then the send button is pressed. */
  prompt({ M, F, text = '', at = 0.2, cps = 26 }) {
    const g = new THREE.Group();
    box(g, 3.6, 1.7, 0.32, 0.15, M.light);
    const done = at + text.length / cps;
    let shown = -1;
    const page = decal(g, 3.3, 1.4, 1100, (c, w, h) => {
      const size = 122, line = 142; c.font = F(600, size); c.textBaseline = 'top'; c.fillStyle = '#1a1a1a';
      const rows = ['']; text.split(' ').forEach((word) => { const next = (rows.at(-1) + ' ' + word).trim(); if (c.measureText(next).width > w - 40 && rows.at(-1)) rows.push(word); else rows[rows.length - 1] = next; });
      let left = Math.max(0, shown);
      for (const [i, r] of rows.entries()) { const part = r.slice(0, left); c.fillText(part, 10, 10 + i * line); if (left <= r.length) { c.fillRect(16 + c.measureText(part).width, 14 + i * line, 7, size); break; } left -= r.length + 1; }
    }, 0, 0, 0.166);
    const send = new THREE.Group(); send.position.set(1.36, -0.46, 0.17); g.add(send);
    rod(send, 0.27, 0.14, M.dark).rotation.x = Math.PI / 2;
    plate(send, poly([[0, 0.15], [0.14, 0], [0.05, 0], [0.05, -0.14], [-0.05, -0.14], [-0.05, 0], [-0.14, 0]]), 0.03, M.light, 0.01).position.z = 0.09;
    g.userData.anim = (a) => {
      arrive(g, a, { ry: -0.2 });
      const n = Math.floor(clamp((a - at) * cps, 0, text.length)); if (n !== shown) { shown = n; page.userData.redraw(); }
      send.scale.setScalar(1 - 0.2 * pulse((a - done - 0.08) / 0.22));
    };
    return g;
  },
  /** A usage limit as batteries. times: when each one arrives (two "limits" = two times). from/to: its level, 0 to 1. */
  battery({ M, times = [0], from = 0, to = 1, fill = 0.5 }) {
    const g = new THREE.Group(), cells = times.map(() => { const b = battery(M); g.add(b); return b; });
    g.userData.anim = (a) => {
      g.rotation.set(0.05, 0, 0);
      cells.forEach((b, i) => {
        const q = a - times[i]; b.visible = q > 0;
        b.scale.setScalar(Math.max(0.001, lerp(0.5, 1, eBack(q / 0.36, 1.8))) * (times.length > 2 ? 0.76 : 1.16));
        b.position.set(rowX(i, a, times, times.length > 2 ? 1.25 : 1.8), -0.06 + 0.05 * Math.sin(a * 2 + i * 1.4), 0);
        b.rotation.y = -0.24 + 0.1 * Math.sin(a * 1.3 + i);
        b.userData.level(lerp(from, to, eIO((q - 0.08) / fill)));
      });
    };
    return g;
  },
  /** A reset: an arrow turns once round the battery and it is full again. */
  reset({ M }) {
    const g = new THREE.Group(), ring = new THREE.Group(), R = 1.52, arc = Math.PI * 1.62; g.add(ring);
    mesh(ring, new THREE.TorusGeometry(R, 0.15, 24, 120, arc), M.metal);
    ball(ring, 0.15, M.metal, R * Math.cos(arc), R * Math.sin(arc), 0);
    mesh(ring, new THREE.ConeGeometry(0.36, 0.62, 48), M.metal, R, -0.24, 0).rotation.z = Math.PI;
    const b = battery(M); b.scale.setScalar(0.84); g.add(b);
    g.userData.anim = (a) => { arrive(g, a, { ry: -0.3, drift: 0.16 }); ring.rotation.z = 0.9 - Math.PI * 2 * eIO((a - 0.06) / 0.9) - 0.25 * a; b.userData.level(0.12 + 0.88 * eIO((a - 0.2) / 0.75)); };
    return g;
  },
  /** A tear-off calendar that stops on the day the speaker says. month and year are shown as given. */
  calendar({ M, F, month, day, year = '', from = Math.max(1, day - 10), at = 0.25, over = 0.7 }) {
    const g = new THREE.Group(), n = day - from + 1, pages = [];
    box(g, 2.75, 2.95, 0.16, 0.07, M.body, 0, -0.05, -0.14);
    for (let k = 0; k < n; k++) {
      const hinge = new THREE.Group(); hinge.position.set(0, 1.2, 0.01 + (n - k) * 0.006); g.add(hinge);
      pages.push(decal(hinge, 2.42, 2.42, 560, (c, w, h) => {
        c.fillStyle = '#f5f5f5'; c.fillRect(0, 0, w, h); c.fillStyle = '#262626'; c.fillRect(0, 0, w, 118);
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f0f0f0'; fitFont(c, F, 800, String(month).toUpperCase(), 58, w * 0.86); c.fillText(String(month).toUpperCase(), w / 2, 64);
        c.fillStyle = '#141414'; c.font = F(800, 310); c.fillText(String(from + k), w / 2, year ? 326 : 350); if (year) { c.font = F(800, 58); c.fillText(String(year), w / 2, 508); }
      }, 0, -1.21, 0));
    }
    for (let i = 0; i < 7; i++) mesh(g, new THREE.TorusGeometry(0.115, 0.027, 12, 32), M.metal, -0.99 + i * 0.33, 1.2, 0.07).rotation.y = Math.PI / 2;
    const flip = (k) => at + over * ((k + 1) / Math.max(1, n - 1)) ** 0.75, land = n > 1 ? flip(n - 2) + 0.1 : at;
    g.userData.anim = (a) => {
      arrive(g, a, { ry: 0.24, rx: -0.12 });
      if (a > land) g.scale.multiplyScalar(1 + 0.07 * Math.exp(-(a - land) * 6) * Math.sin(Math.min(1, (a - land) / 0.12) * Math.PI / 2));
      pages.forEach((p, k) => {
        if (k === n - 1) return;
        const q = clamp((a - flip(k)) / 0.24), h = p.parent;
        h.position.y = 1.2 - 1.6 * q * q; h.position.z = 0.01 + (n - k) * 0.006 + 0.9 * q; h.rotation.x = 0.55 * q; h.rotation.z = (k % 2 ? 1 : -1) * 0.5 * q * q;
        p.material.opacity = 1 - clamp((q - 0.45) / 0.55); h.visible = q < 0.999;
      });
    };
    g.userData.flips = Array.from({ length: n - 1 }, (_, k) => flip(k));
    return g;
  },
  /** A magnifier that comes over a logo, or over a page of text when no logo is given. */
  magnifier({ M, logo = null, at = 0.08 }) {
    const g = new THREE.Group(), sheet = new THREE.Group(), lens = new THREE.Group(); g.add(sheet, lens);
    const lines = (c, w, h) => { c.fillStyle = '#fbfbfb'; c.fillRect(0, 0, w, h); c.fillStyle = '#a9a9a9'; for (let i = 0; i < 8; i++) { rrect(c, w * 0.12, h * (0.13 + i * 0.1), w * [0.7, 0.54, 0.76, 0.4, 0.66, 0.74, 0.5, 0.6][i], h * 0.036, 10); c.fill(); } };
    if (logo) sheet.add(logoTile(logo, { size: 2.4, depth: 0.5 })); else { box(sheet, 2.3, 2.7, 0.16, 0.07, M.light); decal(sheet, 2.2, 2.6, 600, lines, 0, 0, 0.085); }
    sheet.position.set(-0.3, 0.25, -0.35);
    mesh(lens, new THREE.TorusGeometry(0.86, 0.1, 24, 96), M.metal);
    const near = document.createElement('canvas'); near.width = near.height = 512;
    const nc = near.getContext('2d'); nc.beginPath(); nc.arc(256, 256, 254, 0, 7); nc.clip();
    if (logo) nc.drawImage(logoCanvas(logo, 512, 1.3), 0, 0); else { nc.scale(1.7, 1.7); nc.translate(-60, -90); lines(nc, 512, 600); }
    const glass = mesh(lens, new THREE.CircleGeometry(0.8, 64), pictureMaterial(near, { transparent: true }), 0, 0, -0.02);
    const neck = rod(lens, 0.08, 0.3, M.metal, 0.71, -0.71, 0), grip = rod(lens, 0.15, 1.15, M.dark, 1.18, -1.18, 0); neck.rotation.z = grip.rotation.z = Math.PI / 4;
    g.userData.anim = (a) => {
      const e = eBack(a / 0.4, 1.5), m = eOut((a - at) / 0.5);
      sheet.scale.setScalar(Math.max(0.001, lerp(0.6, 1, e))); g.rotation.set(-0.06, -0.2 + 0.1 * Math.sin(a * 1.3), 0);
      lens.position.set(lerp(1.3, -0.3, m) + 0.1 * Math.sin(a * 3), lerp(-1, 0.25, m) + 0.08 * Math.cos(a * 3), 0.75);
      lens.scale.setScalar(lerp(0.7, 1, eOut(a / 0.3))); glass.material.opacity = clamp((m - 0.85) / 0.12);
    };
    return g;
  },
};

function battery(M) {
  const b = new THREE.Group();
  box(b, 1.2, 2.05, 0.5, 0.2, M.body); box(b, 0.5, 0.2, 0.3, 0.07, M.metal, 0, 1.12, 0);
  let level = 0, drawn = -1;
  const face = decal(b, 0.96, 1.8, 320, (c, w, h) => {
    const n = 5, pad = 24, gap = 16, k = (h - pad * 2 - gap * (n - 1)) / n;
    c.fillStyle = '#0d0d0d'; rrect(c, 0, 0, w, h, 44); c.fill();
    for (let i = 0; i < n; i++) { const y = h - pad - k - i * (k + gap); c.globalAlpha = 1; c.fillStyle = '#2b2b2b'; rrect(c, pad, y, w - pad * 2, k, 20); c.fill(); c.globalAlpha = clamp(level * n - i); c.fillStyle = '#f4f4f4'; c.fill(); }
    c.globalAlpha = 1;
  }, 0, 0, 0.256);
  b.userData.level = (v) => { const r = Math.round(v * 200); if (r === drawn) return; drawn = r; level = v; face.userData.redraw(); };
  b.userData.level(0);
  return b;
}

export const propIds = Object.keys(BUILD);
export function prop(id, options) {
  if (!BUILD[id]) throw new Error(`no prop "${id}" (there are: ${propIds.join(', ')})`);
  return BUILD[id](options);
}

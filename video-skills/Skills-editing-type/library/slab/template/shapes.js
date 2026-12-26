// What the models of models.js are made of: shapes with soft edges and surfaces of real materials. Nothing here is downloaded; every texture is drawn once.
import * as THREE from '../assets/vendor/three/three.module.min.js';

export { THREE };
export const PI = Math.PI, TAU = PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, p) => a + (b - a) * p;
/** 0 to 1 within `long` seconds after a, soft at the end; with a swing past the mark; soft at both ends. */
export const out = (a, long = 0.5) => 1 - (1 - clamp(a / long)) ** 3;
export const back = (a, long = 0.5, s = 1.6) => { const x = clamp(a / long) - 1; return 1 + (s + 1) * x ** 3 + s * x ** 2; };
export const ease = (a, long = 0.6) => { const x = clamp(a / long); return x * x * (3 - 2 * x); };
export const ring = (a, stiff = 16, loose = 4) => (a < 0 ? 0 : Math.exp(-loose * a) * Math.sin(stiff * a));
export const rand = (seed) => { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* ------------------------------------------------------------ surfaces */

const cache = new Map(), once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
/** A drawing as a texture. draw(g, w, h) */
export function drawn(w, h, draw, colour = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.userData = { redraw: (d) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); d(g, w, h); t.needsUpdate = true; } };
  return t;
}
const tiled = (key, rx, ry, draw, colour = false) => once(`${key}${rx},${ry}`, () => { const t = drawn(256, 256, draw, colour); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; });
const specks = (lo, hi) => (g, w, h) => { const R = rand(7), d = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { const v = lo + (hi - lo) * R(); d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0); };
const strokes = (g, w, h) => { const R = rand(3); g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const v = 90 + 130 * R(); g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(w * R() - 60, h * R(), 60 + w * R(), 1); } };
const hide = (g, w, h) => { const R = rand(5); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { const x = w * R(), y = h * R(), r = 3 + 5 * R(), k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, 'rgba(255,255,255,.9)'); k.addColorStop(0.75, 'rgba(190,190,190,.5)'); k.addColorStop(1, 'rgba(60,60,60,.35)'); g.fillStyle = k; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } };
const weave = (g, w, h) => { for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { const v = ((x + y) / 8) % 2 ? 235 : 150; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 8, 8); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y, ((x + y) / 8) % 2 ? 8 : 1, ((x + y) / 8) % 2 ? 1 : 8); } };
const grain = (light, dark) => (g, w, h) => { const R = rand(11); g.fillStyle = light; g.fillRect(0, 0, w, h); for (let i = 0; i < 130; i++) { const x = w * R(), bend = 9 * (R() - 0.5); g.strokeStyle = dark; g.globalAlpha = 0.08 + 0.2 * R(); g.lineWidth = 0.6 + 2.4 * R(); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + bend, h * 0.3, x - bend, h * 0.7, x, h); g.stroke(); } g.globalAlpha = 1; };

const std = (o) => new THREE.MeshStandardMaterial(o), phys = (o) => new THREE.MeshPhysicalMaterial(o);
/** Materials by what they are. The colour is that of the thing itself. */
export const M = {
  steel: (c = '#d3d7dd', r = 0.24) => std({ color: c, metalness: 1, roughness: r }),
  brushed: (c = '#c9ced6', r = 0.5) => std({ color: c, metalness: 1, roughness: r, roughnessMap: tiled('brush', 1, 1, strokes), bumpMap: tiled('brush', 1, 1, strokes), bumpScale: 0.35 }),
  brass: (c = '#f0b548', r = 0.27) => std({ color: c, metalness: 1, roughness: r }),
  /** Coloured aluminium: colour that is still metal. */
  anodised: (c, r = 0.33) => std({ color: c, metalness: 0.78, roughness: r }),
  /** Paint under lacquer, as on a car. */
  lacquer: (c, r = 0.42) => phys({ color: c, metalness: 0.08, roughness: r, clearcoat: 1, clearcoatRoughness: 0.09 }),
  plastic: (c, r = 0.46) => phys({ color: c, roughness: r, clearcoat: 0.25, clearcoatRoughness: 0.4, bumpMap: tiled('speck', 3, 3, specks(120, 255)), bumpScale: 0.08 }),
  rubber: (c = '#23262d') => std({ color: c, roughness: 0.82, bumpMap: tiled('speck', 4, 4, specks(120, 255)), bumpScale: 0.3 }),
  paper: (c = '#fbfaf6') => std({ color: c, roughness: 0.93, bumpMap: tiled('speck', 2, 2, specks(140, 255)), bumpScale: 0.22, side: THREE.DoubleSide }),
  leather: (c) => phys({ color: c, roughness: 0.58, bumpMap: tiled('hide', 2, 2, hide), bumpScale: 1.6, clearcoat: 0.18, clearcoatRoughness: 0.5 }),
  cloth: (c, n = 7) => phys({ color: c, roughness: 0.92, bumpMap: tiled('weave', n, n, weave), bumpScale: 0.8, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#fff'), 0.4) }),
  wood: (light = '#c98a4b', dark = '#5b2f12') => phys({ map: tiled(`wood${light}${dark}`, 1, 1, grain(light, dark), true), roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
  ceramic: (c = '#f6f5f1') => phys({ color: c, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05 }),
  skin: (c) => phys({ color: c, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#ff9d86') }),
  glass: (c = '#dff0ff', o = 0.12) => phys({ color: c, transparent: true, opacity: o, roughness: 0.02, metalness: 0, specularIntensity: 1, envMapIntensity: 1.7, clearcoat: 1, clearcoatRoughness: 0, depthWrite: false, side: THREE.DoubleSide }),
  /** Black glass, as over a screen. */
  black: (c = '#0a0c11') => phys({ color: c, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 }),
  glow: (c, k = 1.6) => std({ color: '#000', emissive: c, emissiveIntensity: k, roughness: 0.6 }),
  picture: (map, more = {}) => new THREE.MeshBasicMaterial({ map, toneMapped: false, ...more }),
};

/* ------------------------------------------------------------ shapes */

const place = (parent, geo, mat, at = [0, 0, 0], turn) => { const m = new THREE.Mesh(geo, mat); m.position.set(...at); if (turn) m.rotation.set(...turn); parent.add(m); return m; };
export const mesh = place;
export const group = (parent, at = [0, 0, 0], turn) => { const g = new THREE.Group(); g.position.set(...at); if (turn) g.rotation.set(...turn); parent.add(g); return g; };
/** A box whose edges and corners are round. */
export function roundBox(w, h, d, r, s = 5) {
  const n = 2 * s + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, q = g.attributes.normal, half = 0.5 / n, v = new THREE.Vector3(); r = Math.min(r, w / 2, h / 2, d / 2) * 0.999;
  for (let i = 0; i < p.count; i++) {
    const s3 = [p.getX(i), p.getY(i), p.getZ(i)], sg = s3.map(Math.sign); v.set(...s3.map((x, k) => x - sg[k] * half)).normalize();
    p.setXYZ(i, sg[0] * (w / 2 - r) + v.x * r, sg[1] * (h / 2 - r) + v.y * r, sg[2] * (d / 2 - r) + v.z * r); q.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
export const box = (g, mat, [w, h, d], r, at, turn) => place(g, roundBox(w, h, d, r), mat, at, turn);
export const rod = (g, mat, r0, r1, h, at, turn, n = 56) => place(g, new THREE.CylinderGeometry(r0, r1, h, n), mat, at, turn);
export const ball = (g, mat, r, at, [sx, sy, sz] = [1, 1, 1]) => { const m = place(g, new THREE.SphereGeometry(r, 48, 32), mat, at); m.scale.set(sx, sy, sz); return m; };
export const torus = (g, mat, R, r, at, turn, arc = TAU) => place(g, new THREE.TorusGeometry(R, r, 24, 90, arc), mat, at, turn);
export const capsule = (g, mat, r, h, at, turn) => place(g, new THREE.CapsuleGeometry(r, h, 12, 28), mat, at, turn);
const V = (p) => new THREE.Vector3(...p);
export const tube = (g, mat, pts, r, { closed = false, tension = 0.5, n = 90, at, turn } = {}) => place(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V), closed, 'catmullrom', tension), n, r, 20, closed), mat, at, turn);
/** Turned on a lathe: [[radius, height], ...], corners rounded by r. */
export function lathe(g, mat, pts, at, turn, r = 0.03, n = 80) {
  const out_ = [];
  pts.forEach((p, i) => {
    const a = pts[i - 1], b = pts[i + 1]; if (!a || !b || p[2] === 0) { out_.push(new THREE.Vector2(p[0], p[1])); return; }
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(p[2] ?? r, la * 0.48, lb * 0.48), s = [p[0] + ((a[0] - p[0]) / la) * k, p[1] + ((a[1] - p[1]) / la) * k], e = [p[0] + ((b[0] - p[0]) / lb) * k, p[1] + ((b[1] - p[1]) / lb) * k];
    for (let j = 0; j <= 5; j++) { const u = j / 5; out_.push(new THREE.Vector2((1 - u) ** 2 * s[0] + 2 * u * (1 - u) * p[0] + u * u * e[0], (1 - u) ** 2 * s[1] + 2 * u * (1 - u) * p[1] + u * u * e[1])); }
  });
  return place(g, new THREE.LatheGeometry(out_, n), mat, at, turn);
}
export const outline = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
/** An outline whose corners are rounded by r (or by the third number of a point). */
export function soft(pts, r = 0.1, Kind = THREE.Shape) {
  const s = new Kind(), n = pts.length;
  pts.forEach((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(p[2] ?? r, la * 0.48, lb * 0.48);
    const s0 = [p[0] + ((a[0] - p[0]) / la) * k, p[1] + ((a[1] - p[1]) / la) * k], e = [p[0] + ((b[0] - p[0]) / lb) * k, p[1] + ((b[1] - p[1]) / lb) * k];
    if (i) s.lineTo(...s0); else s.moveTo(...s0); s.quadraticCurveTo(p[0], p[1], ...e);
  });
  s.closePath(); return s;
}
export const rect = (w, h, r = 0.1, Kind) => soft([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r, Kind);
export const disc = (r, x = 0, y = 0, Kind = THREE.Path) => { const s = new Kind(); s.absarc(x, y, r, 0, TAU, false); return s; };
/** A flat shape with a thickness d and bevelled edges, its middle at z = 0. */
export const slab = (g, mat, shape, d, bevel = 0.03, at, turn, holes = []) => { shape.holes.push(...holes); const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, d - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 5, curveSegments: 28 }); geo.translate(0, 0, -Math.max(0.001, d - 2 * bevel) / 2); return place(g, geo, mat, at, turn); };
/** A bar with round ends lying along x from 0 to long: bar.userData.long(l) makes it shorter without squeezing its ends. */
export function bar(g, mat, long, w, d, bevel, at, turn) {
  const s = new THREE.Shape(); s.absarc(1, 0, w / 2, -PI / 2, PI / 2, false); s.absarc(0, 0, w / 2, PI / 2, PI * 1.5, false); s.closePath();
  const m = slab(g, mat, s, d, bevel, at, turn), p = m.geometry.attributes.position, x = Float32Array.from({ length: p.count }, (_, i) => p.getX(i));
  m.userData.long = (l) => { for (let i = 0; i < p.count; i++) p.setX(i, x[i] > 0.5 ? x[i] - 1 + Math.max(l, 0.001) : x[i]); p.needsUpdate = true; m.geometry.computeBoundingSphere(); }; m.userData.long(long); return m;
}
/** The one tick of this style: a stroke as thick at its short arm as at its long one, which is twice as long, at a right angle, with round ends. k: how large,
 *  1 is about 1.1 wide; its middle stands at `at`. The group's userData.draw(p) writes it, 0 to 1, as a pen does: down, then up. Never cut a tick out of points by hand. */
export function tick(g, mat, k, at, { w = 0.23, d = 0.17, bevel = 0.05 } = {}) {
  const box_ = group(g, at), A = 0.42 * k, B = 0.84 * k, x = -0.15 * k, y = -0.297 * k, down = -PI / 4, up = PI / 4 + 0.06;
  const one = bar(box_, mat, A, w * k, d * k, bevel * k, [x - A * Math.cos(down), y - A * Math.sin(down), 0], [0, 0, down]), two = bar(box_, mat, B, w * k, d * k, bevel * k, [x, y, 0], [0, 0, up]);
  box_.userData.draw = (p) => { const a = clamp(p / 0.36), b = clamp((p - 0.36) / 0.64); one.visible = p > 0; two.visible = b > 0; one.userData.long(A * a); two.userData.long(B * b); }; return box_;
}
/** A drawing on a surface, w x h, in front of it. */
export const decal = (g, w, h, px, draw, at, turn, more = {}) => { const t = drawn(px, Math.round((px * h) / w), draw), m = place(g, new THREE.PlaneGeometry(w, h), std({ map: t, transparent: true, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, ...more }), at, turn); m.userData.light = false; m.castShadow = false; m.userData.draw = t.userData.redraw; return m; };
/** A screen that shines: what is drawn on it is not lit by the room. */
export const screen = (g, w, h, px, draw, at, turn) => { const t = drawn(px, Math.round((px * h) / w), draw), m = place(g, new THREE.PlaneGeometry(w, h), M.picture(t, { polygonOffset: true, polygonOffsetFactor: -2 }), at, turn); m.userData.light = true; m.userData.draw = t.userData.redraw; return m; };
/** A soft shine round something that glows; it does not count as part of the object. */
export const halo = (g, colour, d, at) => { const t = once(`halo${colour}`, () => drawn(128, 128, (c) => { const k = c.createRadialGradient(64, 64, 0, 64, 64, 64), rgb = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)).join(','); k.addColorStop(0, `rgba(${rgb},.85)`); k.addColorStop(0.35, `rgba(${rgb},.32)`); k.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = k; c.fillRect(0, 0, 128, 128); })), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); s.scale.set(d, d, 1); s.position.set(...at); g.add(s); return s; };

/* ------------------------------------------------------------ grown shapes */

const sq = (x) => x * x;
export const F = {
  ball: (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r,
  egg: (x, y, z, [cx, cy, cz], [a, b, c]) => { const px = (x - cx) / a, py = (y - cy) / b, pz = (z - cz) / c, k = Math.hypot(px, py, pz); return (k - 1) * Math.min(a, b, c); },
  bone: (x, y, z, a, b, r0, r1 = r0) => { const ax = x - a[0], ay = y - a[1], az = z - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], u = clamp((ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(ax - bx * u, ay - by * u, az - bz * u) - mix(r0, r1, u); },
  brick: (x, y, z, [cx, cy, cz], [a, b, c], r) => { const qx = Math.abs(x - cx) - a + r, qy = Math.abs(y - cy) - b + r, qz = Math.abs(z - cz) - c + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; },
  join: (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; },
  cut: (a, b, k) => { const h = Math.max(k - Math.abs(-a - b), 0) / k; return Math.max(a, -b) + h * h * k * 0.25; },
};
/** The skin of a body given by its distance f(x, y, z), found on a grid of n steps along its longest side (surface nets). */
export function skin(f, lo, hi, n = 64) {
  const step = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / n, N = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / step) + 1), at = (i, j, k) => i + N[0] * (j + N[1] * k), val = new Float32Array(N[0] * N[1] * N[2]);
  for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) val[at(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  const pos = [], idx = [], id = new Int32Array(val.length).fill(-1), C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < N[2] - 1; k++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) {
    const v = C.map(([a, b, c]) => val[at(i + a, j + b, k + c)]); let m = 0, x = 0, y = 0, z = 0;
    for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const u = v[a] / (v[a] - v[b]); x += mix(C[a][0], C[b][0], u); y += mix(C[a][1], C[b][1], u); z += mix(C[a][2], C[b][2], u); m++; }
    if (m) { id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / m) * step, lo[1] + (j + y / m) * step, lo[2] + (k + z / m) * step); }
  }
  for (let k = 1; k < N[2] - 1; k++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) {
    const v0 = val[at(i, j, k)] < 0;
    [[[1, 0, 0], [0, -1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, -1], [-1, 0, 0]], [[0, 0, 1], [-1, 0, 0], [0, -1, 0]]].forEach(([d, a, b]) => {
      const v1 = val[at(i + d[0], j + d[1], k + d[2])] < 0; if (v0 === v1) return;
      const q = [at(i, j, k), at(i + a[0], j + a[1], k + a[2]), at(i + a[0] + b[0], j + a[1] + b[1], k + a[2] + b[2]), at(i + b[0], j + b[1], k + b[2])].map((x) => id[x]);
      if (v0) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    });
  }
  const nor = new Float32Array(pos.length), e = step * 0.35;
  for (let i = 0; i < pos.length; i += 3) { const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; nor[i] = a / l; nor[i + 1] = b / l; nor[i + 2] = c / l; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
  const uv = new Float32Array((pos.length / 3) * 2); for (let i = 0; i < uv.length / 2; i++) { uv[2 * i] = pos[3 * i]; uv[2 * i + 1] = pos[3 * i + 1]; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
export const grown = (g, mat, f, lo, hi, n, at, turn) => place(g, skin(f, lo, hi, n), mat, at, turn);
/** Colours every point of a mesh: paint(x, y, z) gives a colour. */
export function coloured(m, paint) { const p = m.geometry.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color(); for (let i = 0; i < p.count; i++) { col.set(paint(p.getX(i), p.getY(i), p.getZ(i))); c.set([col.r, col.g, col.b], i * 3); } m.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); m.material.vertexColors = true; m.material.color.set('#fff'); return m; }
/** Paper, cloth, ribbon: a sheet w x h that bends. bend(f): f(u, v) gives [x, y, z] of the point u across and v up, both 0 to 1. */
export function sheet(g, mat, nx, ny, f, at, turn) {
  const geo = new THREE.PlaneGeometry(1, 1, nx, ny), m = place(g, geo, mat, at, turn), p = geo.attributes.position, uv = geo.attributes.uv;
  m.userData.bend = (q) => { for (let i = 0; i < p.count; i++) p.setXYZ(i, ...q(uv.getX(i), uv.getY(i))); p.needsUpdate = true; geo.computeVertexNormals(); }; m.userData.bend(f); return m;
}

/* ------------------------------------------------------------ parts several models share */

export const C = { red: '#d92b23', blue: '#1769e0', green: '#0f9a5d', yellow: '#ffb81c', orange: '#f26a16', violet: '#6a45e8', ink: '#20242f', night: '#151823', cream: '#f4ecdc', sky: '#8fd0ff' };
export const flick = (t, k = 1) => 0.5 + 0.28 * Math.sin(t * 23 * k) + 0.22 * Math.sin(t * 37 * k + 1.3);
/** A tooth-wheel as an outline: n teeth between the radii r and R. */
export const wheel = (n, R, r, hole, w = 0.5) => { const pts = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, s = TAU / n; for (const [k, q] of [[-0.5 + (1 - w) / 2 - 0.1, r], [-0.5 + (1 - w) / 2 + 0.06, R], [0.5 - (1 - w) / 2 - 0.06, R], [0.5 - (1 - w) / 2 + 0.1, r]]) pts.push([Math.cos(a + k * s) * q, Math.sin(a + k * s) * q, 0.035]); } const s = soft(pts, 0.03); if (hole) s.holes.push(disc(hole)); return s; };
export const star = (n, R, r, k = 0.06) => soft(Array.from({ length: 2 * n }, (_, i) => { const a = PI / 2 + (i / (2 * n)) * TAU, q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; }), k);
export const screw = (g, x, y, z, r = 0.045, m = M.steel()) => { const s = group(g, [x, y, z]); rod(s, m, r, r, 0.03, [0, 0, 0], [PI / 2, 0, 0], 24); box(s, M.rubber(), [r * 1.5, r * 0.28, 0.01], 0.003, [0, 0, 0.016], [0, 0, 0.6]); return s; };
/** Bits that spring out of a thing on its word: go(a) */
export function sparks(g, at, n, far, seed = 1, colours = [C.yellow, C.red, C.blue, C.green, C.violet]) {
  const R = rand(seed), bits = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + R(), m = box(g, M.lacquer(colours[i % colours.length]), [0.1, 0.1, 0.035], 0.016, at); m.userData.loose = true; return { m, x: Math.cos(a) * far * (0.5 + 0.6 * R()), y: far * (0.5 + 0.7 * R()), z: Math.sin(a) * far * 0.5, s: 4 + 7 * R() }; });
  return (a) => bits.forEach(({ m, x, y, z, s }) => { const u = clamp(a / 0.9), p = 1 - (1 - u) ** 2; m.visible = a > 0 && u < 1; m.position.set(at[0] + x * p, at[1] + y * p - 0.7 * u * u, at[2] + z * p); m.rotation.set(s * u, s * 1.3 * u, 0); m.scale.setScalar(1 - u * u); });
}
/** Lines of code on a dark screen, written one after the other: n of them are there. */
export const code = (c, w, h, n, seed = 1) => { const R = rand(seed), hue = ['#5ad1a0', '#6aa8ff', '#ffc55a', '#98a2c0', '#b69bff', '#ff8172'], row = h / 11; c.fillStyle = '#12151f'; c.fillRect(0, 0, w, h); c.fillStyle = '#1c2130'; c.fillRect(0, 0, w, row * 1.1); ['#ff5f57', '#febc2e', '#28c840'].forEach((x, i) => { c.fillStyle = x; c.beginPath(); c.arc(row * (0.6 + i * 0.62), row * 0.55, row * 0.18, 0, TAU); c.fill(); }); const scroll = Math.max(0, n - 8.4); for (let i = 0; i < Math.ceil(n); i++) { let x = row * (0.6 + [0, 1, 1, 2, 2, 1, 2, 0][i % 8] * 0.9); const y = row * (1.7 + i - scroll), p = clamp(n - i), parts = 2 + Math.floor(R() * 3); for (let k = 0; k < parts; k++) { const long = Math.min(w * (0.08 + 0.2 * R()), w - x - row), show = clamp(p * parts - k); c.fillStyle = hue[Math.floor(R() * 6)]; if (y > row * 1.2 && long > 0) { c.beginPath(); c.roundRect(x, y, long * show, row * 0.42, row * 0.2); c.fill(); } x += long + row * 0.35; } } };
/** Grey lines of print: rows of [x, y, w, h, colour] in shares of the page, p of them printed. */
export const print = (paper, rows) => (p = 1) => (c, w, h) => { if (paper) { c.fillStyle = paper; c.fillRect(0, 0, w, h); } rows.forEach(([x, y, rw, rh, col = '#9aa3b5'], i) => { const k = clamp(p * rows.length - i); if (k <= 0) return; c.fillStyle = col; c.beginPath(); c.roundRect(x * w, y * h, rw * w * k, rh * h, Math.min(rh * h, rw * w * k) * 0.3); c.fill(); }); };
export { sq };

/* Lightbox objects (three.js, real 3D, black / white / chrome + one accent). Layer 2: one main object per full-screen scene.
   obj(parent, {x, y, size, build, t, out}) -> build(ctx) returns {group, anim(t)}; rendered on its own transparent canvas. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { W, el, each, rev, cue, clamp, lerp, eOut, eIO, eBack, prog, ACC } from './lightbox.js';
import { logoTile, logoSolid, model, laptopShowing, phoneShowing, pictureInfo, propAt } from './assets/tech/tech.js';
export { THREE, RoundedBoxGeometry };

export const MAT = () => ({
  chrome: new THREE.MeshPhysicalMaterial({ color: 0xe8e8e8, metalness: 1, roughness: 0.13 }),
  steel: new THREE.MeshPhysicalMaterial({ color: 0x9a9a9a, metalness: 1, roughness: 0.3 }),
  black: new THREE.MeshPhysicalMaterial({ color: 0x121212, metalness: 0.35, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.1 }),
  matte: new THREE.MeshPhysicalMaterial({ color: 0x1a1a1a, roughness: 0.62 }),
  white: new THREE.MeshPhysicalMaterial({ color: 0xf6f6f6, roughness: 0.35, clearcoat: 0.5 }),
  acc: new THREE.MeshPhysicalMaterial({ color: new THREE.Color(ACC), roughness: 0.3, clearcoat: 0.8 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.16, envMapIntensity: 2.4, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
});
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return { tex, c, g };
}
let contexts = 0;
export function obj(parent, o) {
  if (++contexts === 13) console.warn('13 objects: a browser keeps about 16 of these alive at once. Put logos in one logosBehind() row and drop an object.');
  const { x, y, size, build, t = 0, out = null, s = 0, e = 1e9, shadow = '-34px 46px 30px rgba(0,0,0,.34)', dist = 12, fov = 28 } = o;
  const wrap = el(parent, 'abs', { left: x - size / 2 + 'px', top: y - size / 2 + 'px', width: size + 'px', height: size + 'px' });
  const c = document.createElement('canvas'); wrap.appendChild(c);
  Object.assign(c.style, { width: size + 'px', height: size + 'px', display: 'block', filter: `drop-shadow(${shadow}) drop-shadow(0 6px 8px rgba(0,0,0,.25))` });
  const r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(Math.round(size * 1.25), Math.round(size * 1.25), false); r.setClearColor(0, 0);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = o.exposure ?? 1.08; r.outputColorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(); const pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.8); key.position.set(4, 6, 7); const rim = new THREE.DirectionalLight(0xffffff, 0.8); rim.position.set(-6, 2, 3);
  sc.add(key, rim, new THREE.HemisphereLight(0xffffff, 0x555555, 0.4));
  const cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 100); cam.position.set(0, 0, dist);
  const b = build({ THREE, M: MAT() }); sc.add(b.group); r.compile(sc, cam);
  rev(wrap, t, { out, y: 60, blur: 16, s: 0.9, dur: 0.42, ...(o.rev || {}) });
  each((tt) => { if (tt < s - 0.05 || tt > e + 0.4) return; b.anim(tt); r.render(sc, cam); });
  return wrap;
}

// a stopwatch: lap(t) -> degrees of the red hand, wedge(t) -> degrees filled
export function stopwatch({ hand, wedge, press = 1e9, inAt = 0 }) {
  return ({ THREE, M }) => {
    const g = new THREE.Group(), w = new THREE.Group(); g.add(w);
    const R = 1.95;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.62, 96), M.black); body.rotation.x = Math.PI / 2; w.add(body);
    const bez = new THREE.Mesh(new THREE.TorusGeometry(R - 0.02, 0.17, 32, 128), M.chrome); bez.position.z = 0.28; w.add(bez);
    const bez2 = new THREE.Mesh(new THREE.TorusGeometry(R - 0.02, 0.12, 24, 128), M.steel); bez2.position.z = -0.28; w.add(bez2);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(R - 0.23, 0.05, 16, 128), M.matte); inner.position.z = 0.33; w.add(inner);
    const dial = canvasTex(1024, 1024, () => {});
    const draw = (deg, full) => {
      const c = dial.g; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fafafa'; c.fillRect(0, 0, 1024, 1024); c.translate(512, 512);
      const gr = c.createRadialGradient(0, 0, 60, 0, 0, 512); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#e4e4e4'); c.fillStyle = gr; c.beginPath(); c.arc(0, 0, 512, 0, 7); c.fill();
      if (full > 0) { c.fillStyle = `rgba(20,20,20,${0.1 * Math.min(1, full)})`; c.beginPath(); c.arc(0, 0, 440, 0, 7); c.fill(); }
      if (deg > 0) { c.fillStyle = ACC; c.globalAlpha = 0.9; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 404, -Math.PI / 2, -Math.PI / 2 + deg * Math.PI / 180); c.closePath(); c.fill(); c.globalAlpha = 1; }
      for (let i = 0; i < 60; i++) { c.save(); c.rotate(i * Math.PI / 30); c.fillStyle = '#111'; const L = i % 5 === 0 ? 62 : 30, W2 = i % 5 === 0 ? 11 : 5; c.fillRect(-W2 / 2, -470, W2, L); c.restore(); }
      c.fillStyle = '#111'; c.font = '800 74px InterTight, Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].forEach((n, i) => { if (i % 3) return; const a = i * Math.PI / 6 - Math.PI / 2; c.fillText(String(n), Math.cos(a) * 345, Math.sin(a) * 345); });
      c.fillStyle = '#6a6a6a'; c.font = '700 34px InterTight, Inter, sans-serif'; c.fillText('MINUTES', 0, 168);
      dial.tex.needsUpdate = true;
    };
    draw(0, 0);
    const face = new THREE.Mesh(new THREE.CircleGeometry(R - 0.2, 96), new THREE.MeshBasicMaterial({ map: dial.tex, toneMapped: false })); face.position.z = 0.32; w.add(face);
    const hg = new THREE.Group(); hg.position.z = 0.4; w.add(hg);
    const h = new THREE.Mesh(new RoundedBoxGeometry(0.085, 1.72, 0.05, 3, 0.02), new THREE.MeshBasicMaterial({ color: new THREE.Color('#b5140c'), toneMapped: false })); h.position.y = 0.56; hg.add(h);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 40), M.black); hub.rotation.x = Math.PI / 2; hub.position.z = 0.02; hg.add(hub);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(R * 2.4, 64, 32, 0, Math.PI * 2, 0, 0.395), Object.assign(M.glass, { opacity: 0.045 })); gl.rotation.x = Math.PI / 2; gl.position.z = 0.34 - R * 2.4 * Math.cos(0.395); w.add(gl);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.42, 48), M.chrome); neck.position.y = R + 0.3; w.add(neck);
    const crown = new THREE.Group(); w.add(crown);
    const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.42, 64), M.black); cr.position.y = R + 0.68; crown.add(cr);
    for (let i = 0; i < 26; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), M.matte); const a = i / 26 * Math.PI * 2; k.position.set(Math.cos(a) * 0.42, R + 0.68, Math.sin(a) * 0.42); crown.add(k); }
    [-1, 1].forEach((sd) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 40), M.chrome); b.position.set(sd * 1.62, 1.62, 0); b.rotation.z = -sd * Math.PI / 4; w.add(b); });
    w.position.y = -0.3; w.scale.setScalar(0.98);
    return { group: g, anim: (t) => {
      const p = eOut(prog(t, inAt, 1.1));
      g.rotation.set(lerp(0.5, -0.1, p), lerp(-0.9, -0.3, p) + Math.sin(t * 0.8) * 0.05, lerp(0.3, 0.06, p));
      const pr = Math.sin(Math.PI * prog(t, press, 0.22)); crown.position.y = -0.16 * pr;
      hg.rotation.z = -hand(t) * Math.PI / 180; const wd = wedge(t); draw(wd.red || 0, wd.full || 0);
    } };
  };
}
// a lightbulb that switches on at onAt
export function bulb({ onAt, inAt = 0 }) {
  return ({ THREE, M }) => {
    const g = new THREE.Group(), w = new THREE.Group(); g.add(w);
    const pts = [[0.0, 2.05], [0.45, 1.98], [0.95, 1.74], [1.32, 1.32], [1.46, 0.78], [1.38, 0.22], [1.12, -0.34], [0.82, -0.82], [0.66, -1.2], [0.62, -1.42]].map(([x, y]) => new THREE.Vector2(x, y));
    const curve = new THREE.SplineCurve(pts); const geo = new THREE.LatheGeometry(curve.getPoints(80), 96);
    const gm = M.glass.clone(); gm.opacity = 0.1; gm.color = new THREE.Color(0xffffff);
    const back = new THREE.Mesh(geo, gm.clone()); back.material.side = THREE.BackSide; back.renderOrder = 1; w.add(back);
    const front = new THREE.Mesh(geo, gm); front.material.side = THREE.FrontSide; front.renderOrder = 5; w.add(front);
    const rimM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { hot: { value: 0 } },
      vertexShader: 'varying vec3 n, v; void main(){ n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position,1.0); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 n, v; uniform float hot; void main(){ float d = abs(dot(normalize(n), normalize(v))); float f = pow(1.0 - d, 2.4); float hl = smoothstep(0.985, 0.998, dot(normalize(n), normalize(vec3(-0.55,0.5,0.67)))) + 0.55 * smoothstep(0.90, 0.99, dot(normalize(n), normalize(vec3(0.75,-0.1,0.6)))) ; vec3 c = mix(vec3(0.08), mix(vec3(0.5,0.08,0.05), vec3(1.0,0.35,0.25), 0.5), hot * 0.75); gl_FragColor = vec4(mix(c, vec3(1.0), clamp(hl, 0.0, 1.0)), clamp(f * 0.85 + hl * 0.8 + 0.05 + hot * 0.16, 0.0, 1.0)); }' });
    const rimMesh = new THREE.Mesh(geo, rimM); rimMesh.renderOrder = 6; w.add(rimMesh);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.64, 0.2, 64), M.steel); col.position.y = -1.5; w.add(col);
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.085, 20, 80), i % 2 ? M.black : M.chrome); r.rotation.x = Math.PI / 2; r.rotation.y = 0.06; r.position.y = -1.66 - i * 0.18; w.add(r); }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.3, 0.34, 64), M.black); base.position.y = -2.42; w.add(base);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 16), M.chrome); tip.position.y = -2.6; w.add(tip);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 0.9, 32), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05 })); stem.position.y = -1.0; w.add(stem);
    [-1, 1].forEach((sd) => { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(sd * 0.06, -0.6, 0), new THREE.Vector3(sd * 0.3, 0.1, 0), new THREE.Vector3(sd * 0.42, 0.62, 0)]); w.add(new THREE.Mesh(new THREE.TubeGeometry(c, 24, 0.03, 8), M.black)); });
    const fp = []; for (let i = 0; i <= 160; i++) { const p = i / 160; fp.push(new THREE.Vector3(lerp(-0.42, 0.42, p), 0.62 + Math.cos(p * Math.PI * 14) * 0.13, Math.sin(p * Math.PI * 14) * 0.13)); }
    const fm = new THREE.MeshBasicMaterial({ color: 0x3a3a3a, toneMapped: false }); const fil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fp), 400, 0.04, 8), fm); w.add(fil);
    const lt = new THREE.PointLight(0xff5a3c, 0, 8); lt.position.set(0, 0.6, 0.4); w.add(lt);
    w.position.y = 0.28; w.scale.setScalar(0.95);
    const a = new THREE.Color(0x3a3a3a), b = new THREE.Color(ACC).lerp(new THREE.Color(0xffffff), 0.12);
    return { group: g, anim: (t) => {
      const p = eOut(prog(t, inAt, 1.1)); g.rotation.set(lerp(0.4, 0.06, p), lerp(-1.4, -0.35, p) + t * 0.12 - inAt * 0.12, lerp(-0.4, -0.16, p));
      const q = t < onAt ? 0 : (t - onAt < 0.05 ? 0.7 : t - onAt < 0.1 ? 0.25 : clamp((t - onAt - 0.1) / 0.12)); fm.color.copy(a).lerp(b, q); lt.intensity = q * 16; rimM.uniforms.hot.value = q;
    } };
  };
}

/* ------------------------------------------------------------ logos, props and devices from the asset kit (work/tech.json) */
// every builder below goes into obj(..., {build}); inAt: the second it starts to act, usually the word itself
const KIT = (M) => ({ metal: M.chrome, soft: M.steel, body: M.matte, dark: M.black, light: M.white, accent: M.acc });
const F = (weight, px) => `${weight} ${px}px InterTight, Inter, sans-serif`;
const turnIn = (g, t, inAt, { from = -1.5, ry = -0.32, rx = 0.08 } = {}) => { const p = eOut(prog(t, inAt, 0.9)); g.rotation.set(lerp(0.4, rx, p), lerp(from, ry, p) + Math.sin((t - inAt) * 0.9) * 0.1, 0); };

// a product's logo, only when the speaker names it: an app tile, or {solid: true} for the mark itself. Colours stay the brand's.
export function logo(id, { inAt = 0, solid = false, size = 3 } = {}) {
  return () => { const g = new THREE.Group(); g.add(solid ? logoSolid(id, { size }) : logoTile(id, { size, depth: size * 0.2 })); return { group: g, anim: (t) => turnIn(g, t, inAt) }; };
}
// a 3D object that acts out the word, its times (at, times, fixed) in seconds of the video: robot, chip, key, folder, package, branch, bug, prompt, battery, reset, calendar, magnifier
export function thing(id, { inAt = 0, ...options } = {}) {
  return ({ M }) => { const g = propAt(id, inAt, { M: KIT(M), F, ...options }); return { group: g, anim: (t) => g.userData.anim(Math.max(0, t - inAt)) }; };
}
// a local model from assets/Models, in its own colours or painted: {paint: 'black' | 'chrome' | 'white' | ...}
export function glb(id, { inAt = 0, size = 3.6, paint = null, ry = -0.4 } = {}) {
  return ({ M }) => { const g = new THREE.Group(); g.add(model(id, { size, paint: paint && M[paint] })); return { group: g, anim: (t) => turnIn(g, t, inAt, { ry }) }; };
}
// a laptop that opens on the user's screenshot, a phone that turns to show it
export function laptop(picture, { inAt = 0, size = 3.7 } = {}) {
  return () => { const g = new THREE.Group(), l = laptopShowing(pictureInfo(picture).src, { size }); g.add(l); g.position.y = -0.2; return { group: g, anim: (t) => { l.userData.open(eIO(prog(t, inAt + 0.1, 0.8))); turnIn(g, t, inAt, { from: -0.9, ry: -0.3, rx: 0.2 }); } }; };
}
export function phone(picture, { inAt = 0, size = 4.4 } = {}) {
  return () => { const g = new THREE.Group(); g.add(phoneShowing(pictureInfo(picture).src, { size })); return { group: g, anim: (t) => turnIn(g, t, inAt, { from: 1.8, ry: -0.26, rx: 0.04 }) }; };
}
// one to four logos behind the head, each landing on its own name: [['claude', t], ['openai', t], ...]. Needs a matte.
export function logosBehind(list, { s = list[0][1] - 0.1, e, y = 262, size = 292 } = {}) {
  const spot = { 1: [[352, 0]], 2: [[-352, 0], [352, 0]], 3: [[-372, 40], [0, -92], [372, 40]], 4: [[-384, 60], [-150, -96], [150, -96], [384, 60]] }[list.length], k = 5.984 / W, sz = (list.length > 2 ? size * 0.86 : size) * k;
  if (!spot) throw new Error('logosBehind takes one to four logos');
  const bh = document.getElementById('behind');
  obj(bh, { x: W / 2, y, size: W, t: s, out: e - 0.2, s, e, shadow: '0 26px 26px rgba(0,0,0,.34)', rev: { y: 0, blur: 0, s: 1, dur: 0.01 }, build: () => {
    const g = new THREE.Group(), tiles = list.map(([id]) => { const t = logoTile(id, { size: sz, depth: sz * 0.2 }); g.add(t); return t; });
    return { group: g, anim: (t) => tiles.forEach((m, i) => { const a = t - list[i][1], q = eBack(a / 0.42, 1.7), [x, dy] = spot[i]; m.visible = a > 0; m.scale.setScalar(Math.max(0.001, lerp(0.4, 1, q))); m.position.set(x * k, (-dy * k) - 0.7 * (1 - eOut(a / 0.42)) + 0.03 * Math.sin(t * 2 + i * 1.3), 0); m.rotation.set(0.05, -Math.sign(x) * 0.26 + 0.1 * Math.sin(t * 1.1 + i), -Math.sign(x) * 0.06 + 0.5 * (1 - eOut(a / 0.5))); }) };
  } });
  list.forEach(([, t]) => cue(t, 'pop'));
}

// The studio in which the objects of this style stand: real 3D models (models.js), lit from the top left like everything else here, drawn anew on every frame.
// One WebGL renderer draws them one after the other; each copy on the page is an ordinary canvas, so it lies between text and slabs like a picture.
import * as THREE from '../assets/vendor/three/three.module.min.js';
import { MODELS, PARTS } from './models.js';
import { blocks } from './models-clawd.js';

const ALL = { ...MODELS, ...PARTS };

const FULL = 1536, FAR = 9, EDGE = 0.22;                     // the renderer's own canvas; how far away the camera stands; the room round an object that turns, of its longest side
let studio = null, asleep = false, frame = 0;
const live = new Set();
/** While the page is only measured nothing is drawn: sleep(true). */
export const sleep = (on) => { asleep = on; };
/** After every frame: what was not drawn in it gives its memory back. */
export function tidy() { for (const c of live) if (c.last !== frame) { for (const s of c.sheets) s.width = s.height = 1; live.delete(c); } frame++; }

/** A studio to be mirrored in metal and glass: a soft roof, a large window at the left, a strip at the right, dark walls between them, a light floor. */
function surroundings(renderer) {
  const s = new THREE.Scene(), lit = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
  const put = (w, h, c, k, [x, y, z]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit(c, k)); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), lit('#a9afbb', 0.8)));
  put(15, 9, '#ffffff', 5.2, [-7, 11, 7]); put(7, 13, '#fff6ea', 2.3, [-14, 2, 4]); put(2.2, 15, '#eaf2ff', 6, [13, 3, 5]); put(9, 1.3, '#ffffff', 5, [2, 6, 13]);
  put(34, 34, '#f3f1ee', 0.95, [0, -11, 0]); put(7, 12, '#dfe5ee', 1.45, [-11, 0, 11]); put(5, 12, '#dfe5ee', 1.3, [9, 1, 13]); put(1.6, 14, '#1d212b', 0.6, [-5.6, 0, 14]); put(1.8, 14, '#1d212b', 0.6, [5.2, 0, 15]); put(30, 1.8, '#1d212b', 0.6, [0, -4.6, 13]);
  const make = new THREE.PMREMGenerator(renderer), map = make.fromScene(s, 0.035).texture; make.dispose();
  return map;
}

/** Builds the studio and the models of these names. pictures: {name: image}, what is built from the blocks of a picture instead. */
export function open(ids, pictures = {}) {
  if (!studio) {
    const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1); renderer.setSize(FULL, FULL, false); renderer.setClearColor(0, 0); renderer.setScissorTest(true);
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene(); scene.environment = surroundings(renderer); scene.environmentIntensity = 0.96;
    const key = new THREE.DirectionalLight('#fff7ec', 2.1); key.position.set(-3.6, 5.2, 5.4); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.022;
    Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.7, bottom: -1.7, near: 2, far: 14 });
    const rim = new THREE.DirectionalLight('#dfeaff', 0.75); rim.position.set(5, 1.5, -4);
    const front = new THREE.DirectionalLight('#ffffff', 0.4); front.position.set(1.5, 1, 9);
    scene.add(key, rim, front);
    const camera = new THREE.PerspectiveCamera(); camera.position.set(0, 0, FAR); camera.updateMatrixWorld();
    studio = { canvas, renderer, scene, camera, models: new Map() };
  }
  for (const id of ids) if ((pictures[id] || ALL[id]) && !studio.models.has(id)) {
    const m = make(id, pictures[id]); studio.models.set(id, m);
    // drawn once, tiny: the first time takes the graphics card a moment, and a preview would stop for it
    const { renderer, scene, camera } = studio; camera.projectionMatrix.makePerspective(-0.4, 0.4, 0.4, -0.4, 3, 30); renderer.setViewport(0, 0, 4, 4); renderer.setScissor(0, 0, 4, 4); scene.add(m.stand); renderer.render(scene, camera); scene.remove(m.stand);
  }
  return studio;
}

/** One model, stood up as it rests, with what it covers seen from the camera. Its longest side is about two units. */
function make(id, picture) {
  const holder = new THREE.Group(), body = new THREE.Group(), made = picture ? blocks(body, picture) : ALL[id](body), rest = made.rest ?? [0.12, -0.34, 0];
  holder.add(body); holder.rotation.set(...rest);
  holder.traverse((m) => { if (m.isMesh) { m.castShadow = m.userData.light ? false : true; m.receiveShadow = !m.userData.light; m.frustumCulled = false; } });
  made.move?.(0, made.hold ?? 9, 9, made.state);
  holder.updateMatrixWorld(true);
  // its size, and its middle brought to the middle
  const see = new THREE.Box3(), v = new THREE.Vector3(), all = [];
  holder.traverse((m) => { if (!m.isMesh || !m.visible || m.userData.loose) return; for (let p = m.parent; p; p = p.parent) if (!p.visible || p.userData.loose) return; const at = m.geometry.attributes.position; for (let i = 0; i < at.count; i += at.count > 9000 ? 3 : 1) { v.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld); see.expandByPoint(v); all.push(v.x, v.y, v.z); } });
  const mid = see.getCenter(new THREE.Vector3()), size = see.getSize(new THREE.Vector3()), k = 2 / Math.max(size.x, size.y);
  let l = 9, r = -9, b = 9, t = -9;
  for (let i = 0; i < all.length; i += 3) { const d = FAR - (all[i + 2] - mid.z) * k, x = ((all[i] - mid.x) * k) / d, y = ((all[i + 1] - mid.y) * k) / d; l = Math.min(l, x); r = Math.max(r, x); b = Math.min(b, y); t = Math.max(t, y); }
  const stand = new THREE.Group(); holder.position.copy(mid).multiplyScalar(-k); holder.scale.setScalar(k); stand.add(holder);
  return { id, made, stand, holder, rest, l, r, b, t };
}

/** Width and height an object has on the page, the longest 720: for sizes.json. */
export const sizeOf = (id) => { const { l, r, b, t } = open([id]).models.get(id), w = r - l, h = t - b, k = 720 / Math.max(w, h); return [Math.round(w * k), Math.round(h * k)]; };

/** Its shadow on the page: its own shape moved along 45 degrees, softer and lighter with distance, like cast() in visuals.js. */
function shade(ctx, from, W, H, x, y, w, h, long, k) {
  const steps = 8, dark = 0.5; ctx.clearRect(0, 0, W, H);
  for (let i = 0, before = dark; i < steps; i++) {
    const after = dark * (1 - (i + 1) / steps) ** 2.1, off = ((i + 0.5) / steps) * long * k;
    ctx.shadowColor = `rgba(0,0,0,${(before - after).toFixed(4)})`; ctx.shadowBlur = 2 * (4 * k + 0.5 * off); ctx.shadowOffsetX = off + W * 2; ctx.shadowOffsetY = off;
    ctx.drawImage(from, x - W * 2, y, w, h); before = after;
  }
}

/** Puts a model on the page, w x h pixels. Returns
 *    paint(t, on, act, state): draws it. t: seconds the scene runs, on: seconds since it came, act: seconds since its word, state: what a part of an act is told
 *    pose(...): the same without drawing    spot([x, y, z]): where a point of the model lies on the page, in pixels from the box's upper left corner
 *    body, shade: its two canvases. seed: so that two of a kind do not move alike. */
export function mount(parent, id, w, h, { shadow = true, seed = 0 } = {}) {
  const m = studio.models.get(id); if (!m) throw new Error(`there is no 3D model "${id}"`);
  const { made } = m, room = Math.round((made.room ?? (made.fixed ? 0.08 : EDGE)) * Math.max(w, h)), W = Math.round(w + 2 * room), H = Math.round(h + 2 * room), fine = Math.min(1.5, FULL / Math.max(W, H)), pw = Math.round(W * fine), ph = Math.round(H * fine);
  const sheet = (cls, x, y, cw, ch) => { const c = document.createElement('canvas'); c.className = cls; c.width = c.height = 1; Object.assign(c.style, { position: 'absolute', left: `${x}px`, top: `${y}px`, width: `${cw}px`, height: `${ch}px` }); c.dataset.layoutAllowOverflow = c.dataset.layoutAllowOverlap = c.dataset.layoutAllowOcclusion = ''; parent.appendChild(c); return c; };
  const long = Math.max(36, Math.min(130, Math.min(w, h) * 0.36)), k = 0.2, sw = Math.round((W + long) * k), sh = Math.round((H + long) * k);
  const under = shadow ? sheet('thing-cast', -room, -room, W + long, H + long) : null, body = sheet('thing-solid', -room, -room, W, H), ctx = body.getContext('2d'), dim = under?.getContext('2d'), mine = { sheets: under ? [body, under] : [body], last: -1 };
  // the model fills w x h where it rests; the rest of the canvas is room to turn in
  const per = Math.max((m.r - m.l) / w, (m.t - m.b) / h), cx = (m.l + m.r) / 2, cy = (m.t + m.b) / 2, near = 3, at = new THREE.Vector3();
  const pose = (t, on, act, state) => {
    const [rx, ry, rz] = m.rest, e = Math.max(0, on); made.move?.(t, act, e, state ?? made.state);
    if (made.fixed) m.holder.rotation.set(rx, ry, rz);
    else {
      const come = 1 - Math.exp(-6.5 * e) * (Math.cos(9 * e) + 0.4 * Math.sin(9 * e)), hit = act > 0 ? Math.exp(-4.4 * act) * Math.sin(11 * act) : 0;
      m.holder.rotation.set(rx + 0.045 * Math.sin(t * 1.1 + seed * 2), ry + (made.sway ?? 0.2) * Math.sin(t * 0.95 + seed * 1.7) + (1 - come) * (made.spin ?? -1.25) + 0.34 * hit, rz + 0.02 * Math.sin(t * 0.8 + seed));
    }
  };
  return { body, shade: under, room, pose, spot(p) { m.stand.updateMatrixWorld(true); at.set(...p).applyMatrix4(m.holder.children[0].matrixWorld); const d = FAR - at.z; return [w / 2 + (at.x / d - cx) / per, h / 2 - (at.y / d - cy) / per]; }, paint(t, on, act, state) {
    if (asleep) return void (made.fixed && pose(t, on, act, state));
    pose(t, on, act, state); mine.last = frame; live.add(mine);
    if (body.width !== pw || body.height !== ph) { body.width = pw; body.height = ph; } if (under && (under.width !== sw || under.height !== sh)) { under.width = sw; under.height = sh; }
    const { renderer, scene, camera, canvas } = studio;
    camera.projectionMatrix.makePerspective((cx - (W / 2) * per) * near, (cx + (W / 2) * per) * near, (cy + (H / 2) * per) * near, (cy - (H / 2) * per) * near, near, 30); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    scene.add(m.stand); renderer.setViewport(0, 0, pw, ph); renderer.setScissor(0, 0, pw, ph); renderer.render(scene, camera); scene.remove(m.stand);
    ctx.clearRect(0, 0, pw, ph); ctx.drawImage(canvas, 0, FULL - ph, pw, ph, 0, 0, pw, ph);
    if (dim) shade(dim, body, sw, sh, 0, 0, W * k, H * k, long, k);
  } };
}

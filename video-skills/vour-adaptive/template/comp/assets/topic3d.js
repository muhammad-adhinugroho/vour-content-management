// Topic models for graphite and lightbox: what a speaker talks about in self-growth, AI, crypto and tech content,
// each built so a viewer reads it at a glance, each with an action that shows what it does (keys press, ticks land,
// coins spin, candles grow). Generic shapes only: no trademarked logos.
// Every builder is (M, opts) => THREE.Group with userData.anim(age, len): a pure function of the seconds since the
// beat started (age) and the beat length (len). M: the register's materials (chrome, satin, graphite, white, black, acc).
// opts.font: canvas font family for legends; opts.ink / opts.paper: legend colours for the register.
import * as T from 'three';

const clamp = (x) => Math.max(0, Math.min(1, x));
const eOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
/** Scale-in with a little overshoot, 0 → 1 over x ∈ [0, 1]. */
const pop = (x) => { const q = clamp(x) - 1; return Math.max(0.001, 1 + 2.35 * q * q * q + 1.35 * q * q); };
const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
const box = (p, w, h, d, mat, x, y, z, r = 0.06) => add(p, new T.BoxGeometry(w, h, d, 1, 1, 1), mat, x, y, z);
const cyl = (p, r, h, mat, x = 0, y = 0, z = 0, seg = 48) => add(p, new T.CylinderGeometry(r, r, h, seg), mat, x, y, z);

/** A canvas texture with text, for key legends, coin glyphs and screens. */
function textTex(draw, w = 256, h = 256) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const label = (text, { font, ink = '#f2f2f2', bg = null, size = 120, w = 256, h = 256, weight = 800 }) =>
  new T.MeshBasicMaterial({ map: textTex((g, W, H) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${weight} ${size}px ${font}`;
    g.fillText(text, W / 2, H / 2 + size * 0.04);
  }, w, h), transparent: !bg });

/** Wraps a builder's per-frame function with the shared entrance (pop in over the first 0.42 s). */
function finish(root, frame, { spinIn = 0.5 } = {}) {
  root.userData.anim = (age, len = 3) => {
    root.scale.setScalar(pop(age / 0.42));
    root.rotation.y = spinIn * Math.exp(-4 * age) + 0.12 * Math.sin(age * 0.9);
    frame(age, len);
  };
  return root;
}

// ── self-growth ────────────────────────────────────────────────────────────────────────────────────────────

/** A weekly habit tracker: seven day boxes M–S, ticks land one by one. */
function checklist(M, o) {
  const root = new T.Group();
  box(root, 3.5, 2.3, 0.18, M.white, 0, 0, 0);
  box(root, 3.5, 0.5, 0.2, M.graphite, 0, 0.9, 0.01);
  add(root, new T.PlaneGeometry(3.2, 0.42), label('MY HABITS', { font: o.font, size: 60, w: 512, h: 64, ink: '#f4f4f4' }), 0, 0.9, 0.12);
  const ticks = [];
  'MTWTFSS'.split('').forEach((d, i) => {
    const x = -1.44 + i * 0.48;
    add(root, new T.PlaneGeometry(0.4, 0.3), label(d, { font: o.font, size: 150, ink: '#2a2a2a' }), x, 0.38, 0.1);
    box(root, 0.36, 0.36, 0.08, M.satin, x, -0.18, 0.12);
    const t = new T.Group(); t.position.set(x, -0.18, 0.2); root.add(t);
    const a = add(t, new T.CapsuleGeometry(0.035, 0.12, 6, 12), M.graphite, -0.05, -0.02, 0); a.rotation.z = 0.8;
    const b = add(t, new T.CapsuleGeometry(0.035, 0.26, 6, 12), M.graphite, 0.06, 0.04, 0); b.rotation.z = -0.62;
    ticks.push(t);
  });
  box(root, 3.0, 0.12, 0.05, M.satin, 0, -0.72, 0.1);
  const fill = box(root, 3.0, 0.12, 0.06, M.graphite, 0, -0.72, 0.13);
  return finish(root, (age, len) => {
    const step = Math.max(0.12, (len * 0.7) / 7);
    ticks.forEach((t, i) => t.scale.setScalar(pop((age - 0.3 - i * step) / 0.2)));
    const p = clamp((age - 0.3) / (step * 7));
    fill.scale.x = Math.max(0.001, p); fill.position.x = -1.5 + 1.5 * p;
  });
}

/** Self-awareness: a head-and-shoulders bust with a halo ring and a light sweeping around the head. */
function aware(M) {
  const root = new T.Group();
  const prof = [[0, 0], [0.9, 0], [0.96, 0.05], [0.98, 0.3], [0.9, 0.55], [0.7, 0.75], [0.4, 0.86], [0, 0.88]];
  add(root, new T.LatheGeometry(prof.map((p) => new T.Vector2(...p)), 64), M.graphite, 0, -1.6).scale.z = 0.62;
  add(root, new T.SphereGeometry(0.62, 48, 32), M.graphite, 0, -0.15);
  const halo = add(root, new T.TorusGeometry(0.95, 0.04, 12, 96), M.chrome, 0, -0.1);
  halo.rotation.x = Math.PI / 2;
  const spark = add(root, new T.SphereGeometry(0.09, 20, 14), M.white);
  const rings = [1.25, 1.55].map((r) => { const m = add(root, new T.TorusGeometry(r, 0.015, 8, 96), M.satin, 0, -0.1); m.rotation.x = Math.PI / 2; return m; });
  return finish(root, (age) => {
    const a = age * 2.2;
    spark.position.set(0.95 * Math.cos(a), -0.1, 0.95 * Math.sin(a));
    rings.forEach((m, i) => { const p = ((age * 0.6 + i * 0.5) % 1); m.scale.setScalar(0.8 + 0.5 * p); m.visible = age > 0.4; });
    halo.rotation.z = age * 0.6;
  });
}

/** A brain seen from the side: two hemispheres with winding ridges (gyri), a stem, pulses running along it (mind, mental). */
function brain(M) {
  const root = new T.Group();
  const halves = [];
  for (const side of [-1, 1]) {
    const h = new T.Group(); h.position.set(0, 0, side * 0.42); root.add(h); halves.push(h);
    const shell = add(h, new T.SphereGeometry(1, 64, 48), M.white);
    shell.scale.set(1.55, 1.05, 0.62);
    // ridges: tubes winding over the outer surface of the hemisphere
    for (let k = 0; k < 9; k++) {
      const pts = [];
      for (let i = 0; i <= 40; i++) {
        const u = -1.25 + (2.5 * i) / 40;
        const v = -0.75 + (k / 8) * 1.5 + 0.12 * Math.sin(u * 5 + k * 1.7);
        const x = 1.55 * Math.sin(u) * Math.cos(v), y = 1.05 * Math.sin(v), z = 0.62 * Math.cos(u) * Math.cos(v);
        pts.push(new T.Vector3(x * 1.01, y * 1.01, side * z * 1.01));
      }
      add(h, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, 0.045, 6, false), M.satin);
    }
  }
  const stem = add(root, new T.CylinderGeometry(0.22, 0.12, 0.8, 24), M.satin, 0.35, -1.05, 0); stem.rotation.z = 0.35;
  const cere = add(root, new T.SphereGeometry(0.45, 32, 20), M.white, 0.85, -0.75, 0); cere.scale.set(1.1, 0.6, 1.6);
  const pulses = [];
  for (let i = 0; i < 5; i++) pulses.push(add(root, new T.SphereGeometry(0.08, 14, 10), M.graphite));
  const frame = (age) => {
    pulses.forEach((p, i) => {
      const u = ((age * 0.7 + i * 0.37) % 1) * 2.5 - 1.25, v = -0.6 + i * 0.3;
      p.position.set(1.58 * Math.sin(u) * Math.cos(v), 1.08 * Math.sin(v), 0.42 + 0.66 * Math.cos(u) * Math.cos(v));
      p.visible = age > 0.5;
    });
  };
  root.rotation.y = -0.35;
  const g = new T.Group(); g.add(root);
  return finish(g, frame, { spinIn: 0.4 });
}

/** An eye: white sclera, dark iris that looks around, then blinks (vision, see, watch, notice, aware). */
function eye(M) {
  const root = new T.Group();
  const ball = add(root, new T.SphereGeometry(1.1, 64, 40), M.white);
  const iris = new T.Group(); root.add(iris);
  add(iris, new T.CircleGeometry(0.5, 48), M.satin, 0, 0, 1.101);
  add(iris, new T.CircleGeometry(0.26, 48), M.black, 0, 0, 1.103);
  add(iris, new T.CircleGeometry(0.07, 24), M.white, 0.13, 0.13, 1.105);
  const lid = add(root, new T.SphereGeometry(1.14, 64, 40, 0, Math.PI * 2, 0, Math.PI / 2), M.graphite);
  lid.rotation.x = -Math.PI / 2;
  return finish(root, (age) => {
    iris.rotation.y = 0.35 * Math.sin(age * 1.4); iris.rotation.x = 0.18 * Math.sin(age * 0.9 + 1);
    const blink = Math.max(0, 1 - Math.abs(age - 1.6) / 0.12);
    lid.rotation.x = -Math.PI / 2 + (Math.PI / 2 - 0.15) * (0.25 + 0.75 * blink) - Math.PI / 2 * 0.25;
    lid.visible = age > 0.2;
  }, { spinIn: 0.2 });
}

// ── AI ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** A neural network: three layers of nodes, connections light layer by layer (neural, deep learning, model). */
function neural(M) {
  const root = new T.Group();
  const layers = [3, 4, 2].map((n, li) => Array.from({ length: n }, (_, i) =>
    add(root, new T.SphereGeometry(0.2, 28, 18), M.graphite, (li - 1) * 1.3, (i - (n - 1) / 2) * 0.7, 0)));
  const edges = [];
  for (let l = 0; l < 2; l++) for (const a of layers[l]) for (const b of layers[l + 1]) {
    const d = b.position.clone().sub(a.position);
    const m = add(root, new T.CylinderGeometry(0.018, 0.018, d.length(), 8), M.satin);
    m.position.copy(a.position).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
    edges.push({ m, l });
  }
  return finish(root, (age) => {
    const wave = (age * 1.2) % 3;
    edges.forEach(({ m, l }) => { m.material = Math.abs(wave - (l + 0.5)) < 0.5 ? M.white : M.satin; });
    layers.flat().forEach((n, i) => n.scale.setScalar(pop((age - 0.1 - i * 0.04) / 0.25)));
  });
}

/** A friendly robot head with antenna and two eyes that blink (agent, bot, assistant, automation). */
function robot(M) {
  const root = new T.Group();
  box(root, 1.9, 1.5, 1.3, M.white, 0, 0, 0);
  box(root, 1.5, 0.75, 0.05, M.black, 0, 0.05, 0.66);
  const eyes = [-0.38, 0.38].map((x) => add(root, new T.SphereGeometry(0.15, 24, 16), M.white, x, 0.08, 0.7));
  cyl(root, 0.04, 0.5, M.chrome, 0, 1.0, 0);
  const tip = add(root, new T.SphereGeometry(0.14, 24, 16), M.graphite, 0, 1.3, 0);
  for (const x of [-1.02, 1.02]) cyl(root, 0.22, 0.2, M.satin, x, 0, 0).rotation.z = Math.PI / 2;
  box(root, 0.6, 0.08, 0.05, M.satin, 0, -0.5, 0.66);
  return finish(root, (age) => {
    const blink = Math.abs(((age + 0.4) % 2.2) - 1.1) < 0.07 ? 0.15 : 1;
    eyes.forEach((e) => (e.scale.y = blink));
    tip.position.y = 1.3 + 0.05 * Math.sin(age * 6);
  });
}

/** Two chat bubbles: a question, then a reply that types its dots (chat, chatbot, ask, prompt, answer). */
function chat(M) {
  const root = new T.Group();
  const bubble = (w, h, mat, x, y) => {
    const g = new T.Group(); g.position.set(x, y, 0); root.add(g);
    box(g, w, h, 0.22, mat, 0, 0, 0);
    const tail = add(g, new T.ConeGeometry(0.16, 0.32, 3), mat, x < 0 ? -w / 2 + 0.25 : w / 2 - 0.25, -h / 2 - 0.1, 0);
    tail.rotation.z = Math.PI;
    return g;
  };
  const q = bubble(2.2, 0.8, M.graphite, -0.45, 0.7);
  for (let i = 0; i < 3; i++) box(q, 1.4 - i * 0.35, 0.08, 0.05, M.satin, -0.2 + i * 0.17, 0.18 - i * 0.18, 0.13);
  const a = bubble(2.4, 0.9, M.white, 0.4, -0.55);
  const dots = [-0.4, 0, 0.4].map((x) => add(a, new T.SphereGeometry(0.11, 20, 14), M.graphite, x, 0, 0.16));
  return finish(root, (age) => {
    q.scale.setScalar(pop(age / 0.3));
    a.scale.setScalar(pop((age - 0.45) / 0.3));
    dots.forEach((d, i) => (d.position.y = 0.12 * Math.max(0, Math.sin(age * 7 - i * 0.9))));
  });
}

/** A four-point sparkle star with two small ones (AI magic, generate, new, idea). */
function sparkle(M) {
  const root = new T.Group();
  const star = (s, mat, x, y) => {
    const shape = new T.Shape();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 0.22 : 1, a = (i / 8) * Math.PI * 2 + Math.PI / 2;
      const px = r * Math.cos(a), py = r * Math.sin(a);
      i ? shape.lineTo(px, py) : shape.moveTo(px, py);
    }
    const m = add(root, new T.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3 }), mat, x, y, 0);
    m.scale.setScalar(s); return m;
  };
  const big = star(1.15, M.chrome, 0, 0);
  const small = [star(0.38, M.graphite, 1.05, 0.95), star(0.28, M.satin, -1.0, -0.9)];
  return finish(root, (age) => {
    big.rotation.z = 0.25 * Math.sin(age * 1.5);
    small.forEach((s, i) => s.scale.setScalar((i ? 0.28 : 0.38) * pop((age - 0.3 - i * 0.15) / 0.25) * (1 + 0.15 * Math.sin(age * 4 + i))));
  });
}

// ── crypto ─────────────────────────────────────────────────────────────────────────────────────────────────

/** A thick coin with a ₿ glyph on its face, spinning to face the camera (bitcoin, crypto, coin, token). */
function coin(M, o) {
  const root = new T.Group();
  const c = new T.Group(); root.add(c);
  const body = cyl(c, 1.25, 0.24, M.chrome, 0, 0, 0, 96); body.rotation.x = Math.PI / 2;
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; box(c, 0.03, 0.03, 0.24, M.satin, 1.255 * Math.cos(a), 1.255 * Math.sin(a), 0); }
  const face = label('\u20bf', { font: o.font, size: 190, ink: o.ink ?? '#2a2a2a' });
  add(c, new T.CircleGeometry(1.0, 64), face, 0, 0, 0.125);
  add(c, new T.CircleGeometry(1.0, 64), face, 0, 0, -0.125).rotation.y = Math.PI;
  const ring = add(c, new T.TorusGeometry(1.05, 0.03, 10, 96), M.satin, 0, 0, 0.13);
  return finish(root, (age) => { c.rotation.y = Math.PI * 4 * (1 - eOut(age / 1.4)) + 0.2 * Math.sin(age); ring.rotation.z = age; }, { spinIn: 0 });
}

/** An octahedron crystal floating over its reflection (ethereum, token, NFT, digital asset). */
function diamond(M) {
  const root = new T.Group();
  const gem = add(root, new T.OctahedronGeometry(1.15, 0), M.chrome); gem.scale.set(0.8, 1.25, 0.8);
  const inner = add(root, new T.OctahedronGeometry(0.6, 0), M.graphite); inner.scale.set(0.8, 1.25, 0.8);
  const base = add(root, new T.TorusGeometry(0.9, 0.03, 10, 80), M.satin, 0, -1.7, 0); base.rotation.x = Math.PI / 2;
  return finish(root, (age) => { gem.rotation.y = age * 0.8; inner.rotation.y = -age * 1.2; root.position.y = 0.08 * Math.sin(age * 2); });
}

/** A wallet that opens and a coin slides into it (wallet, savings, hold, money, store value). */
function wallet(M, o) {
  const root = new T.Group();
  box(root, 2.6, 1.7, 0.4, M.graphite, 0, -0.2, 0);
  const flap = new T.Group(); flap.position.set(0, 0.65, 0.2); root.add(flap);
  box(flap, 2.6, 0.7, 0.12, M.satin, 0, -0.35, 0.02);
  cyl(root, 0.15, 0.08, M.chrome, 1.0, -0.2, 0.22).rotation.x = Math.PI / 2;
  const coinG = new T.Group(); root.add(coinG);
  cyl(coinG, 0.55, 0.1, M.chrome, 0, 0, 0, 64).rotation.x = Math.PI / 2;
  add(coinG, new T.CircleGeometry(0.45, 48), label('\u20bf', { font: o.font, size: 170, ink: o.ink ?? '#2a2a2a' }), 0, 0, 0.051);
  return finish(root, (age) => {
    flap.rotation.x = -1.1 * eOut((age - 0.3) / 0.4) + 1.1 * eOut((age - 1.5) / 0.3);
    const p = eOut((age - 0.6) / 0.7);
    coinG.position.set(0, 1.6 - 1.4 * p, 0.6 - 0.5 * p); coinG.visible = age > 0.5 && age < 1.55;
  });
}

/** Linked blocks: four cubes appear left to right, joined by short chains (blockchain, ledger, decentralised). */
function blocks(M) {
  const root = new T.Group();
  const cubes = [0, 1, 2, 3].map((i) => {
    const g = new T.Group(); g.position.set(-1.65 + i * 1.1, 0.25 * Math.sin(i * 1.7), 0); root.add(g);
    box(g, 0.72, 0.72, 0.72, i % 2 ? M.white : M.graphite, 0, 0, 0);
    for (let k = 0; k < 3; k++) box(g, 0.5, 0.05, 0.02, M.satin, 0, 0.18 - k * 0.18, 0.37);
    return g;
  });
  const links = [0, 1, 2].map((i) => {
    const m = add(root, new T.TorusGeometry(0.16, 0.04, 10, 32), M.chrome);
    m.position.set(-1.1 + i * 1.1, (cubes[i].position.y + cubes[i + 1].position.y) / 2, 0); m.rotation.y = Math.PI / 2;
    return m;
  });
  return finish(root, (age) => {
    cubes.forEach((c, i) => { c.scale.setScalar(pop((age - i * 0.28) / 0.3)); c.rotation.y = 0.3 * Math.sin(age + i); });
    links.forEach((l, i) => l.scale.setScalar(pop((age - 0.2 - i * 0.28) / 0.25)));
  });
}

/** A candlestick chart whose candles grow one by one, trending up (trading, price, market, chart, pump, gains). */
function candles(M) {
  const root = new T.Group();
  box(root, 3.6, 0.04, 0.3, M.satin, 0, -1.2, 0);
  box(root, 0.04, 2.6, 0.3, M.satin, -1.8, 0.1, 0);
  const data = [[0.2, 0.7], [0.6, 0.4], [0.5, 1.0], [0.9, 0.7], [1.0, 1.5], [1.3, 1.9]];
  const cs = data.map(([a, b], i) => {
    const g = new T.Group(); g.position.set(-1.35 + i * 0.55, -1.2, 0); root.add(g);
    const up = b > a, lo = Math.min(a, b), hi = Math.max(a, b);
    const bodyM = box(g, 0.32, hi - lo, 0.32, up ? M.white : M.graphite, 0, lo + (hi - lo) / 2, 0);
    const wick = box(g, 0.05, hi - lo + 0.5, 0.05, M.satin, 0, lo + (hi - lo) / 2, 0);
    return { g, bodyM, wick };
  });
  const arrow = add(root, new T.ConeGeometry(0.16, 0.34, 3), M.chrome, 1.65, 1.0, 0); arrow.rotation.z = -0.9;
  return finish(root, (age, len) => {
    const step = Math.max(0.12, (len * 0.6) / cs.length);
    cs.forEach(({ g }, i) => (g.scale.y = Math.max(0.001, eOut((age - 0.2 - i * step) / 0.3))));
    arrow.scale.setScalar(pop((age - 0.2 - cs.length * step) / 0.3));
  }, { spinIn: 0.3 });
}

/** A key with a round bow and teeth, turning (private key, password, access, unlock). */
function key(M) {
  const root = new T.Group();
  const k = new T.Group(); root.add(k);
  add(k, new T.TorusGeometry(0.6, 0.18, 20, 64), M.chrome, -1.0, 0, 0);
  cyl(k, 0.13, 2.0, M.chrome, 0.45, 0, 0).rotation.z = Math.PI / 2;
  for (const [x, h] of [[1.0, 0.45], [1.3, 0.3], [0.7, 0.3]]) box(k, 0.16, h, 0.18, M.chrome, x, -h / 2 - 0.08, 0);
  return finish(root, (age) => { k.rotation.x = Math.PI / 2 * eOut((age - 0.6) / 0.5); k.position.x = 0.3 * (1 - eOut(age / 0.6)); });
}

/** Two curved arrows chasing each other in a circle (exchange, swap, trade, convert, transfer). */
function exchange(M) {
  const root = new T.Group();
  const spin = new T.Group(); root.add(spin);
  for (const [r, mat] of [[0, M.chrome], [Math.PI, M.graphite]]) {
    const g = new T.Group(); g.rotation.z = r; spin.add(g);
    add(g, new T.TorusGeometry(1.1, 0.14, 16, 64, Math.PI * 0.78), mat);
    const head = add(g, new T.ConeGeometry(0.32, 0.5, 24), mat, 1.1 * Math.cos(Math.PI * 0.78), 1.1 * Math.sin(Math.PI * 0.78), 0);
    head.rotation.z = Math.PI * 0.78 + Math.PI;
  }
  return finish(root, (age) => { spin.rotation.z = -age * 1.4 - 2 * (1 - eOut(age / 0.8)); });
}

// ── tech ───────────────────────────────────────────────────────────────────────────────────────────────────

/** A keyboard with legible legends; keys press in turn as if typing (keyboard, typing, type, write, code). */
function keyboard(M, o) {
  const root = new T.Group();
  const tilt = new T.Group(); tilt.rotation.x = 0.85; root.add(tilt);
  box(tilt, 3.9, 1.55, 0.18, M.graphite, 0, 0, 0);
  const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  const ink = o.ink ?? '#202020', keyMat = M.white, hot = M.satin;
  const keys = [];
  rows.forEach((row, r) => [...row].forEach((ch, i) => {
    const g = new T.Group(); g.position.set(-1.7 + i * 0.36 + r * 0.12, 0.45 - r * 0.38, 0.16); tilt.add(g);
    const cap = box(g, 0.3, 0.3, 0.14, keyMat, 0, 0, 0);
    add(g, new T.PlaneGeometry(0.24, 0.24), label(ch, { font: o.font, size: 150, ink }), 0, 0, 0.071);
    keys.push({ g, cap, ch });
  }));
  const space = new T.Group(); space.position.set(0.1, -0.68, 0.16); tilt.add(space);
  const spaceCap = box(space, 1.7, 0.24, 0.14, keyMat, 0, 0, 0);
  // the typed word: "PROMPT" unless the beat's keyword gives letters
  const word = (o.word || 'PROMPT').toUpperCase().replace(/[^A-Z ]/g, '') || 'PROMPT';
  const seq = [...word].map((ch) => (ch === ' ' ? null : keys.find((k) => k.ch === ch))).filter((k) => k !== undefined);
  return finish(root, (age, len) => {
    keys.forEach((k) => { k.g.position.z = 0.16; k.cap.material = keyMat; });
    space.position.z = 0.16; spaceCap.material = keyMat;
    const step = Math.max(0.1, (len * 0.7) / Math.max(1, seq.length));
    const i = Math.floor((age - 0.35) / step);
    if (i >= 0 && i < seq.length && (age - 0.35) % step < step * 0.6) {
      const k = seq[i];
      if (k) { k.g.position.z = 0.09; k.cap.material = hot; } else { space.position.z = 0.09; spaceCap.material = hot; }
    }
  }, { spinIn: 0.3 });
}

/** A laptop that opens to a screen of code lines being written (laptop, computer, work, develop, build). */
function laptop(M) {
  const root = new T.Group();
  box(root, 3.0, 0.12, 2.0, M.satin, 0, -0.9, 0.4);
  box(root, 1.0, 0.02, 0.6, M.graphite, 0, -0.83, 1.0);
  const lid = new T.Group(); lid.position.set(0, -0.85, -0.6); root.add(lid);
  box(lid, 3.0, 2.0, 0.1, M.satin, 0, 1.0, 0);
  box(lid, 2.7, 1.7, 0.02, M.black, 0, 1.0, 0.06);
  const lines = Array.from({ length: 6 }, (_, i) => box(lid, 1.0 + ((i * 37) % 9) / 8, 0.09, 0.02, i % 3 ? M.satin : M.white, -0.55, 1.6 - i * 0.22, 0.08));
  return finish(root, (age, len) => {
    lid.rotation.x = -1.4 * (1 - eOut((age - 0.1) / 0.5)) - 0.12;
    const step = Math.max(0.1, (len * 0.6) / lines.length);
    lines.forEach((l, i) => { const p = clamp((age - 0.5 - i * step) / step); l.scale.x = Math.max(0.001, p); });
  }, { spinIn: 0.35 });
}

/** A puffy cloud with an arrow rising into it (cloud, upload, sync, hosting, online). */
function cloud(M) {
  const root = new T.Group();
  for (const [x, y, r] of [[-0.9, -0.1, 0.62], [0, 0.25, 0.85], [0.9, -0.05, 0.66], [0.35, -0.3, 0.6], [-0.4, -0.35, 0.55]]) {
    add(root, new T.SphereGeometry(r, 40, 28), M.white, x, y, 0);
  }
  const arrow = new T.Group(); root.add(arrow);
  cyl(arrow, 0.1, 0.7, M.graphite, 0, 0, 0);
  add(arrow, new T.ConeGeometry(0.26, 0.4, 24), M.graphite, 0, 0.5, 0);
  return finish(root, (age) => { const p = (age * 0.8) % 1; arrow.position.set(0, -1.4 + 1.3 * eOut(p), 0.9); arrow.visible = age > 0.4; });
}

/** A code window: a dark editor with coloured-weight lines and brackets appearing (code, coding, script, API, developer). */
function codewin(M, o) {
  const root = new T.Group();
  box(root, 3.3, 2.3, 0.18, M.graphite, 0, 0, 0);
  box(root, 3.3, 0.32, 0.2, M.satin, 0, 0.99, 0.01);
  [-1.45, -1.25, -1.05].forEach((x) => add(root, new T.CircleGeometry(0.06, 20), M.white, x, 0.99, 0.12));
  add(root, new T.PlaneGeometry(0.9, 0.9), label('</>', { font: o.font, size: 120, ink: '#f0f0f0' }), 1.0, -0.5, 0.1);
  const lines = Array.from({ length: 5 }, (_, i) => box(root, 0.6 + ((i * 53) % 10) / 9, 0.1, 0.02, i % 2 ? M.white : M.satin, -0.6 + (i === 2 ? 0.25 : 0), 0.5 - i * 0.3, 0.11));
  return finish(root, (age, len) => {
    const step = Math.max(0.1, (len * 0.6) / lines.length);
    lines.forEach((l, i) => (l.scale.x = Math.max(0.001, clamp((age - 0.35 - i * step) / step))));
  });
}

/** Two meshing gears turning against each other (settings, system, process, mechanism, engineering, workflow). */
function gear(M) {
  const root = new T.Group();
  const make = (r, teeth, mat, x, y) => {
    const g = new T.Group(); g.position.set(x, y, 0); root.add(g);
    cyl(g, r, 0.36, mat, 0, 0, 0, 64).rotation.x = Math.PI / 2;
    cyl(g, r * 0.35, 0.42, M.chrome, 0, 0, 0, 40).rotation.x = Math.PI / 2;
    for (let i = 0; i < teeth; i++) { const a = (i / teeth) * Math.PI * 2; const t = box(g, 0.24, 0.3, 0.36, mat, (r + 0.1) * Math.cos(a), (r + 0.1) * Math.sin(a), 0); t.rotation.z = a; }
    return g;
  };
  const a = make(0.95, 12, M.graphite, -0.55, 0.3), b = make(0.62, 8, M.satin, 0.95, -0.55);
  return finish(root, (age) => { a.rotation.z = age * 0.9; b.rotation.z = -age * 0.9 * (12 / 8) + 0.2; });
}

/** A shield with a check mark that lands (security, protection, safe, secure, defend, privacy). */
function shield(M) {
  const root = new T.Group();
  const s = new T.Shape();
  s.moveTo(0, 1.4); s.bezierCurveTo(0.7, 1.15, 1.1, 1.15, 1.2, 1.1); s.lineTo(1.2, 0.1);
  s.bezierCurveTo(1.2, -0.8, 0.5, -1.25, 0, -1.5); s.bezierCurveTo(-0.5, -1.25, -1.2, -0.8, -1.2, 0.1);
  s.lineTo(-1.2, 1.1); s.bezierCurveTo(-1.1, 1.15, -0.7, 1.15, 0, 1.4);
  add(root, new T.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 4 }), M.graphite, 0, 0, -0.15);
  const tick = new T.Group(); tick.position.z = 0.32; root.add(tick);
  const a = add(tick, new T.CapsuleGeometry(0.1, 0.4, 8, 16), M.white, -0.28, -0.1, 0); a.rotation.z = 0.8;
  const b = add(tick, new T.CapsuleGeometry(0.1, 0.85, 8, 16), M.white, 0.22, 0.15, 0); b.rotation.z = -0.62;
  return finish(root, (age) => tick.scale.setScalar(pop((age - 0.55) / 0.3)));
}

/** A rocket lifting off with an exhaust flame (launch, growth, fast, scale, boost, start). */
function rocket(M) {
  const root = new T.Group();
  const r = new T.Group(); root.add(r);
  cyl(r, 0.42, 1.6, M.white, 0, 0, 0);
  add(r, new T.ConeGeometry(0.42, 0.75, 48), M.graphite, 0, 1.17, 0);
  add(r, new T.CircleGeometry(0.17, 32), M.satin, 0, 0.3, 0.425);
  for (let i = 0; i < 3; i++) { const f = box(r, 0.06, 0.55, 0.45, M.graphite, 0.42 * Math.cos((i * 2 * Math.PI) / 3), -0.6, 0.42 * Math.sin((i * 2 * Math.PI) / 3)); f.rotation.y = -(i * 2 * Math.PI) / 3; }
  const flame = add(r, new T.ConeGeometry(0.26, 0.7, 24), M.satin, 0, -1.15, 0); flame.rotation.x = Math.PI;
  return finish(root, (age) => {
    r.position.y = -0.3 + 0.45 * eOut((age - 0.6) / 1.0) + 0.03 * Math.sin(age * 20);
    flame.scale.set(1, 0.7 + 0.3 * Math.abs(Math.sin(age * 18)), 1); flame.visible = age > 0.35;
    r.rotation.z = -0.25;
  }, { spinIn: 0.2 });
}

/** A plug sliding into a socket (API, integration, connect, plugin, power, hook up). */
function plug(M) {
  const root = new T.Group();
  box(root, 1.2, 1.2, 0.4, M.white, 1.0, 0, 0);
  for (const y of [-0.2, 0.2]) box(root, 0.08, 0.14, 0.02, M.black, 0.7, y, 0.21);
  const p = new T.Group(); root.add(p);
  box(p, 0.9, 0.7, 0.6, M.graphite, 0, 0, 0);
  for (const y of [-0.2, 0.2]) box(p, 0.45, 0.08, 0.06, M.chrome, 0.65, y, 0);
  cyl(p, 0.12, 1.6, M.graphite, -1.2, 0, 0).rotation.z = Math.PI / 2;
  return finish(root, (age) => { p.position.x = -0.9 + 0.55 * eOut((age - 0.4) / 0.5); }, { spinIn: 0.4 });
}

/** A smartphone with an app grid; a tap ripple lands on one icon (mobile, phone, app, smartphone). */
function mobile(M) {
  const root = new T.Group();
  box(root, 1.5, 2.9, 0.16, M.graphite, 0, 0, 0);
  box(root, 1.32, 2.6, 0.02, M.black, 0, 0, 0.09);
  const icons = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) icons.push(box(root, 0.3, 0.3, 0.04, (r + c) % 3 ? M.satin : M.white, -0.4 + c * 0.4, 0.85 - r * 0.45, 0.11));
  const ripple = add(root, new T.TorusGeometry(0.2, 0.025, 8, 48), M.white, 0, 0.4, 0.14);
  return finish(root, (age) => {
    icons.forEach((ic, i) => ic.scale.setScalar(pop((age - 0.2 - i * 0.04) / 0.2)));
    const p = clamp((age - 1.0) / 0.5); ripple.scale.setScalar(0.5 + 1.5 * p); ripple.visible = p > 0 && p < 1;
  });
}

/** A server rack whose status lights blink row by row (server, data center, backend, infrastructure). */
function rack(M) {
  const root = new T.Group();
  box(root, 1.9, 2.8, 1.2, M.graphite, 0, 0, 0);
  const lights = [];
  for (let i = 0; i < 5; i++) {
    box(root, 1.6, 0.42, 0.04, M.satin, 0, 1.05 - i * 0.52, 0.61);
    for (let k = 0; k < 3; k++) lights.push({ m: add(root, new T.SphereGeometry(0.05, 12, 8), M.black, 0.45 + k * 0.17, 1.05 - i * 0.52, 0.65), i, k });
  }
  return finish(root, (age) => lights.forEach(({ m, i, k }) => { m.material = Math.sin(age * 5 + i * 1.3 + k * 2.1) > 0.3 ? M.white : M.black; }));
}

/** Builders by id. */
export const TOPIC_MODELS = {
  checklist, aware, brain, eye, neural, robot, chat, sparkle,
  coin, diamond, wallet, blocks, candles, key, exchange,
  keyboard, laptop, cloud, codewin, gear, shield, rocket, plug, mobile, rack,
};
export const topicIds = Object.keys(TOPIC_MODELS);

/**
 * Builds a topic model for a beat. opts: {font, ink, word} — word: letters the keyboard types (the beat's keyword).
 * The returned group's userData.anim(age, len) drives it.
 */
export function topicModel(id, M, opts = {}) {
  if (!TOPIC_MODELS[id]) throw Error('Unknown topic model ' + id);
  const m = { ...M, satin: M.satin ?? M.steel, graphite: M.graphite ?? M.black, acc: M.acc ?? M.graphite };
  return TOPIC_MODELS[id](m, { font: 'sans-serif', ...opts });
}

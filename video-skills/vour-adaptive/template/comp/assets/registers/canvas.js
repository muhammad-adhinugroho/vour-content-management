// `canvas`: the Canvas skill's paper scene (library/canvas), ported to a register. Cool off-white paper (#eeecf0, the
// cv_treat.py `grounds` recipe: cloudy mottling, fine grain, a faint dot grid every 14 px, a light vignette), the real
// proof image from beat.asset in a rounded window with a contact shadow that drops onto the paper (Canvas `photo` /
// `Shot` drop: 6 frames, -26 px, +2 deg, scale 1.03), and Canvas's thick rounded line, drawn in the project accent
// instead of Canvas blue, that runs in from the frame edge and ends at the keyword over the first 0.6 s. Lead in ink
// (#121212, shared family), keyword in --sig-canvas (Playfair italic) and --accent-key-light (the project-wide keyword
// shade on light stages; the default accent goes from #ff5145 to #de483e); the line keeps the accent as is. The scene pushes +2.5 %/s, as Canvas object scenes do. beat.face: the first half of the beat
// is the face register as is, the proof the second half.
// No 3D. Everything drawn is a pure function of t: the DOM is built on mount and every animated style is set on render.
import { renderHeadline } from '../headline.js';
import face from './face.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const prog = (t, a, d) => clamp((t - a) / d);
const eOut = (x) => 1 - Math.pow(1 - clamp(x), 3);

const PAPER = '#eeecf0';
const INK = '#121212';
const DRAW = 0.6;          // the line reaches the keyword 0.6 s into the proof
const DROP = 6 / 30;       // Canvas DROP: 6 frames, power3.out
const PUSH = 0.025;        // object scenes push 2.5 %/s
const GAP = 26;            // px between the line's end and the keyword

/** Proof aspect (width / height) ranges the window follows; an image outside is cropped by object-fit: cover. */
export const PROOF_ASPECT = { v: [4 / 5, 16 / 10], h: [1, 16 / 10] };

/**
 * Layout in px. The proof window takes the image's aspect (natural width / height), clamped to PROOF_ASPECT, as the
 * largest such rectangle inside the base window: v 0.52 W x 4:5 in the upper middle (so always 0.52 W wide, its bottom
 * fixed above the headline), h 0.4 W x 4:3 in the left half (same centre). Without an aspect, the base window.
 */
export function canvasLayout(W, H, aspect = null) {
  const fitIn = (bw, bh, [lo, hi]) => {
    const a = Math.min(hi, Math.max(lo, aspect > 0 ? aspect : bw / bh));
    return a >= bw / bh ? [bw, Math.round(bw / a)] : [Math.round(bh * a), bh];
  };
  if (H > W) {
    const bw = Math.round(0.52 * W), bh = Math.round(bw * 1.25), top = Math.round(0.15 * H);
    const [w, h] = fitIn(bw, bh, PROOF_ASPECT.v);
    // centred on the frame; vertically inside the 9:16 platform-safe band (y 288-1248)
    return {
      vertical: true, stroke: 14,
      proof: { cx: Math.round(0.5 * W), cy: top + bh - h / 2, w, h, r: 18, rot: -1.5 },
      head: { cx: Math.round(0.5 * W), maxW: 744, leadY: 0.548, keyY: 0.598, leadSize: 0.026 * H, keySize: 0.064 * H },
    };
  }
  const bw = Math.round(0.4 * W), bh = Math.round(bw * 0.75);
  const [w, h] = fitIn(bw, bh, PROOF_ASPECT.h);
  return {
    vertical: false, stroke: 14,
    proof: { cx: Math.round(0.27 * W), cy: Math.round(0.45 * H), w, h, r: 16, rot: -1 },
    head: { cx: Math.round(0.74 * W), maxW: Math.round(0.38 * W), leadY: 0.4, keyY: 0.5, leadSize: 0.048 * H, keySize: 0.13 * H },
  };
}

/** The guide line's SVG path from the frame edge to the keyword. key = {left, right, y} of the keyword line in px. */
export function guidePath(L, W, H, key) {
  const f = (n) => n.toFixed(1);
  if (L.vertical) {
    // in from the right edge, down the margin beside the proof, into the keyword's right end
    const x = key.right + GAP, y = key.y;
    return `M ${f(W + 30)},${f(0.18 * H)} C ${f(W - 110)},${f(0.32 * H)} ${f(x + 150)},${f(y - 0.1 * H)} ${f(x)},${f(y)}`;
  }
  // down from the top edge between the proof and the headline, into the keyword's left end
  const x = key.left - GAP, y = key.y;
  const x0 = L.proof.cx + L.proof.w / 2 + 0.05 * W;
  return `M ${f(x0)},-30 C ${f(x0 - 10)},${f(0.26 * H)} ${f(x - 150)},${f(y)} ${f(x)},${f(y)}`;
}

// ------------------------------------------------------------------ paper (seeded, drawn once per page and size)
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Smooth value noise in [-1, 1]: a coarse random grid every `cell` px, interpolated with smoothstep. */
function valueNoise(W, H, cell, R) {
  const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2;
  const g = new Float32Array(gw * gh).map(() => R() * 2 - 1);
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const fy = y / cell, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
    for (let x = 0; x < W; x++) {
      const fx = x / cell, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx);
      const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
      out[y * W + x] = (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
    }
  }
  return out;
}
const PAPERS = {};
/** cv_treat.py grounds PAPER: base * (1 + mottle 1.2 % + grain 1.5 %) - dots 4.5 %, vignette (lighter than Canvas's 3.5 %). */
function paperCanvas(W, H) {
  const key = W + 'x' + H;
  if (PAPERS[key]) return PAPERS[key];
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const im = g.createImageData(W, H);
  const R = rng(3);
  const n1 = valueNoise(W, H, 150, R), n2 = valueNoise(W, H, 55, R), n3 = valueNoise(W, H, 15, R);
  const base = [0xee, 0xec, 0xf0];
  for (let y = 0, i = 0, k = 0; y < H; y++) {
    const dy = (y - H / 2) / (H / 2);
    for (let x = 0; x < W; x++, k++, i += 4) {
      const dx = (x - W / 2) / (W / 2);
      const vig = 1 - 0.015 * Math.pow(Math.min(1, Math.sqrt(dx * dx + dy * dy) / Math.SQRT2), 2.2);
      const m = (0.55 * n1[k] + 0.3 * n2[k] + 0.15 * n3[k]) * 0.012;
      const grain = (R() - 0.5) * 0.03;
      const dot = (x % 14) < 2 && (y % 14) < 2 ? 0.045 : 0;
      const f = (1 + m + grain - dot) * vig;
      im.data[i] = base[0] * f; im.data[i + 1] = base[1] * f; im.data[i + 2] = base[2] * f; im.data[i + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  return (PAPERS[key] = c);
}

// ------------------------------------------------------------------ proof images: loaded once in init, then reused, so a
// remount paints the image on the same frame (a fresh <img> may not be decoded when the snapshot is taken)
const IMAGES = new Map();
/** Natural aspect (width / height) of each loaded proof, read once in init so every seek lays it out the same. */
const ASPECTS = new Map();
function proofImage(src) {
  if (!IMAGES.has(src)) {
    const im = new Image();
    im.alt = '';
    im.decoding = 'sync';
    im.src = src;
    IMAGES.set(src, im);
  }
  return IMAGES.get(src);
}

const SVG = 'http://www.w3.org/2000/svg';

/** The scene DOM, unstyled: paper, proof window, the line's empty path. Every animated style is set by render. */
function buildScene(beat, ctx, L) {
  const { W, H } = ctx;
  const box = document.createElement('div');
  box.className = 'cv-box';
  const scene = document.createElement('div');
  scene.className = 'cv-scene';
  scene.style.transformOrigin = `${L.proof.cx}px ${L.proof.cy}px`;
  const paper = document.createElement('canvas');
  paper.className = 'cv-paper';
  paper.width = W; paper.height = H;
  paper.getContext('2d').drawImage(paperCanvas(W, H), 0, 0);
  const proof = document.createElement('div');
  proof.className = 'cv-proof';
  const P = L.proof;
  Object.assign(proof.style, { left: (P.cx - P.w / 2) + 'px', top: (P.cy - P.h / 2) + 'px', width: P.w + 'px', height: P.h + 'px', borderRadius: P.r + 'px' });
  if (beat.asset) proof.appendChild(proofImage(beat.asset));
  scene.append(paper, proof);
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'cv-line');
  svg.setAttribute('data-layout-allow-overflow', '');   // the line runs in from beyond the frame edge on purpose
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke-width', L.stroke);
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(path);
  box.append(scene, svg);
  ctx.stage.appendChild(box);
  return { box, scene, proof, svg, path, total: 0 };
}

export default {
  name: 'canvas',
  // the caption only while the speaker holds the first half of a face: true beat; the proof's headline carries the words
  showsCaption: (beat, t) => beat.face === true && t < beat.on + (beat.off - beat.on) / 2,
  formats: ['v', 'h'],

  async init(ctx) {
    paperCanvas(ctx.W, ctx.H);
    const assets = [...new Set(ctx.plan.beats.filter((b) => b.register === 'canvas' && b.asset).map((b) => b.asset))];
    // a missing file is a warning at build time; here it leaves an empty proof window. Waits for `load`, not decode():
    // decode() never settles in headless Chrome under a virtual time budget; decoding='sync' covers the first paint.
    await Promise.all(assets.map((a) => new Promise((done) => {
      const im = proofImage(a);
      if (im.complete) return done();
      im.addEventListener('load', done, { once: true });
      im.addEventListener('error', done, { once: true });
    })));
    for (const a of assets) {
      const im = proofImage(a);
      if (im.naturalWidth > 0 && im.naturalHeight > 0) ASPECTS.set(a, im.naturalWidth / im.naturalHeight);
    }
  },

  mount(beat, ctx) {
    const L = canvasLayout(ctx.W, ctx.H, ASPECTS.get(beat.asset));
    const len = beat.off - beat.on;
    // beat.face: the speaker holds the first half, the proof drops in at the midpoint
    const start = beat.face === true ? beat.on + len / 2 : beat.on;
    return { L, start, half: null, ...buildScene(beat, ctx, L) };
  },

  render(beat, state, t, ctx) {
    const { L } = state;
    const half = t < state.start ? 'face' : 'proof';
    const fresh = state.half !== half;
    if (fresh) {
      // crossing halves (a seek inside a face: true beat) starts that half from a freshly built scene and headline,
      // so the DOM never depends on which half was rendered before
      if (state.half !== null) { state.box.remove(); Object.assign(state, buildScene(beat, ctx, L)); }
      state.half = half;
      ctx.headline.__beat = null;
    }
    if (half === 'face') {
      // the face half: the face register exactly (it shows #talk; the runtime hides it again on the next seek)
      state.box.style.display = 'none';
      face.render(beat, null, t, ctx);
      return;
    }
    state.box.style.display = 'block';
    ctx.stage.style.background = PAPER;
    const age = t - state.start;

    renderHeadline(ctx.headline, beat, t, { signature: 'canvas', ink: INK, keyInk: 'var(--accent-key-light)', leadFromStart: true, leadAt: state.start, ...L.head });

    // the line ends at the keyword: measured once per (re)built headline, from layout boxes (no transforms involved)
    if (fresh) {
      const key = ctx.headline.querySelector('.hl-key');
      const kw = key ? key.offsetWidth : 0;
      const ky = (key ? L.head.keyY : L.head.leadY) * ctx.H;
      const d = guidePath(L, ctx.W, ctx.H, { left: L.head.cx - kw / 2, right: L.head.cx + kw / 2, y: ky });
      state.path.setAttribute('d', d);
      state.total = state.path.getTotalLength();
      state.path.setAttribute('stroke-dasharray', `${state.total.toFixed(2)} ${(state.total + 10).toFixed(2)}`);
    }
    const p = prog(age, 0, DRAW);
    state.svg.style.visibility = p > 0 ? 'visible' : 'hidden';
    state.path.style.strokeDashoffset = (state.total * (1 - p)).toFixed(2);

    // the push (whole scene) and the proof drop (Canvas photo: appears whole, settles 26 px and 2 deg over 6 frames)
    state.scene.style.transform = `scale(${(1 + PUSH * Math.max(0, age)).toFixed(5)})`;
    const q = eOut(prog(age, 0, DROP));
    state.proof.style.opacity = age >= 0 ? '1' : '0';
    state.proof.style.transform = `translateY(${(-26 * (1 - q)).toFixed(2)}px) rotate(${(L.proof.rot + 2 * (1 - q)).toFixed(3)}deg) scale(${(1 + 0.03 * (1 - q)).toFixed(4)})`;
  },

  unmount() {},
};

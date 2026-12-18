// The smallest faceless Amethyst plan (6.4 s, 4 posters): a turning glass gem, a row of people with one in violet, a crowd walking away, a turning $0.
// New projects start from this file; the selftest renders it. A full 28.6 s faceless video: ../faceless/plan.js (its phone clips are not in the skill).
const vo = 0.1, T = (x) => +(x + vo).toFixed(3);                     // T(voice seconds) = video seconds
const ws = (str) => str.trim().split(/\s+/).map((q) => { const em = q.startsWith('*'); if (em) q = q.slice(1); const i = q.lastIndexOf('@'); return [q.slice(0, i).replace(/_/g, ' '), T(parseFloat(q.slice(i + 1))), em]; });
const sans = (str, y, o = {}) => ({ k: 'sans', y, size: o.size || 48, caps: o.caps, x: o.x || 0, words: ws(str), onViolet: o.onViolet, weight: o.weight });
const serif = (str, y, o = {}) => ({ k: 'serif', y, size: o.size || 230, fill: o.fill, x: o.x || 0, sq: o.sq, words: ws(str) });
const blk = (lines, o = {}) => ({ x: o.x ?? 540, y: o.y ?? 0, align: o.align || 'center', z: o.z, d: o.d ?? 1, dz: o.dz, lines });
const pet = (x, y, r, o = {}) => ({ k: 'petal', x, y, r, arms: o.arms || 4, a0: o.a0 ?? 20, blur: o.blur ?? 16, spin: o.spin ?? 5, d: o.d ?? 1.3, z: o.z ?? 30, seed: o.seed || 1 });
const TURN = { zero: 48, gem: 48 };   // Blender turntables in img/turn/<name>; any other object is a still
const glass = (name, x, y, w, o = {}) => ({ k: 'img', ...(TURN[name] && !o.still ? { seq: `turn/${name}`, n: TURN[name] } : { src: `${name}.webp` }), x, y, w, z: o.z ?? 14, rot: o.rot || 0, float: [12, 1.4, x],
  enter: { t: o.t, y: 900, r: o.er ?? 0, dur: 0.7, ease: 'out5', k: 0.9, blur: 26 }, so: 0.16 });
const glow = (x, y, r) => ({ k: 'glow', x, y, r, z: 4, d: 0.9 });
const glint = (x, y, t, r = 70) => ({ k: 'glint', x, y, t, r, z: 22 });
export const PLAN = {
  dur: 6.4, vo, name: 'Faceless mini', endWhite: 5.9,
  scenes: [
    { id: 'gem', t0: 0, t1: T(1.5), in: { z: 1.2, dur: 0.7, white: 0.32 }, cam: { vy: -12 }, grid: { y: [430, 1010] },
      layers: [ glow(540, 1280, 640), glass('gem', 540, 1280, 860, { t: T(0.0), er: -12 }), glint(700, 1230, T(1.0), 90), pet(1100, 260, 360, { seed: 2 }) ],
      type: [ blk([ sans('this@0.0 looks@0.3', 0), serif('PREMIUM@0.6', 72, { size: 240 }) ], { y: 470 }) ] },
    { id: 'people', t0: T(1.5), t1: T(3.1), cam: { vz: 0.022 }, grid: { y: [300, 900] },
      layers: [ glow(540, 1500, 640), { k: 'people', src: ['people/bust2.webp', 'people/bust1.webp', 'people/bust4.webp', 'people/bust3.webp', 'people/bust5.webp'], x: 540, y: 1950, h: 1000, gap: 300, t: T(1.5), z: 12 } ],
      type: [ blk([ sans('make@1.6 it@1.8', 0), serif('YOURS@2.2', 72, { size: 250 }) ], { y: 400 }) ] },
    { id: 'crowd', t0: T(3.1), t1: T(4.7), cam: { vx: 30 }, grid: { y: [250, 760] },
      layers: [ { k: 'crowd', x: 0, y: 0, src: ['people/walk1.webp', 'people/walk2.webp', 'people/walk3.webp'], n: 220, t: T(3.1), z: 10, d: 0.85, speed: 0.03, rise: true } ],
      type: [ blk([ sans('all@3.2 the@3.4 way@3.6', 0), serif('THE@3.9 END@4.2', 72, { size: 230 }) ], { y: 330 }) ] },
    { id: 'zero', t0: T(4.7), t1: 6.4, grid: { y: [430, 1010] },
      layers: [ glow(540, 1300, 660), glass('zero', 540, 1310, 900, { t: T(4.7), er: -14 }), glint(360, 1180, T(5.5), 80) ],
      type: [ blk([ sans('for@4.8', 0), serif('ZERO@5.0 DOLLARS@5.3', 72, { size: 172, sq: 0.8 }) ], { y: 470 }) ] },
  ],
};

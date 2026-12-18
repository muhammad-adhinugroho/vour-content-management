// The smallest Amethyst plan (6.4 s, 4 scenes): a glass poster, the speaker with the grid behind the head, the violet stage, the speaker closer.
// Selftest renders it with a marble bust as the speaker. Copy the helpers; a full 28 s plan is in ../two-edits/plan.js.
const vo = 0.1, T = (x) => +(x + vo).toFixed(3);
const ws = (str) => str.trim().split(/\s+/).map((q) => { const em = q.startsWith('*'); if (em) q = q.slice(1); const i = q.lastIndexOf('@'); return [q.slice(0, i).replace(/_/g, ' '), T(parseFloat(q.slice(i + 1))), em]; });
const sans = (str, y, o = {}) => ({ k: 'sans', y, size: o.size || 46, caps: o.caps, x: o.x || 0, words: ws(str), onViolet: o.onViolet, weight: o.weight });
const serif = (str, y, o = {}) => ({ k: 'serif', y, size: o.size || 170, fill: o.fill, x: o.x || 0, sq: o.sq, words: ws(str) });
const blk = (lines, o = {}) => ({ x: o.x ?? 540, y: o.y ?? 0, align: o.align || 'center', z: o.z, d: o.d ?? 1, dz: o.dz, lines });
const pet = (x, y, r, o = {}) => ({ k: 'petal', x, y, r, arms: o.arms || 4, a0: o.a0 ?? 20, blur: o.blur ?? 16, spin: o.spin ?? 5, d: o.d ?? 1.25, z: o.z ?? 30, seed: o.seed || 1 });
const glass = (src, x, y, w, o = {}) => ({ k: 'img', src, x, y, w, z: o.z ?? 14, rot: o.rot || 0, float: [10, 1.5, x], enter: { t: o.t, y: 760, dur: 0.6, ease: 'out5', blur: 22 } });
const glow = (x, y, r) => ({ k: 'glow', x, y, r, z: 4, d: 0.9 });
export const PLAN = {
  dur: 6.4, vo, name: 'Face mini', endWhite: 5.9, faceFrame: { head: 0.38, top: 0.30 },
  scenes: [
    { id: 'gem', t0: 0, t1: T(1.5), in: { z: 1.18, dur: 0.6, white: 0.3 }, grid: { y: [380, 980] },
      layers: [ glow(540, 1230, 560), glass('gem.webp', 540, 1230, 620, { t: T(0.1) }), pet(-20, 1600, 420, { a0: 40 }) ],
      type: [ blk([ sans('one@0.0 small@0.3', 0), serif('TEST@0.6', 66, { size: 200 }) ], { y: 520 }) ] },
    { id: 'face', t0: T(1.5), t1: T(3.6), face: { base: 0 }, grid: { y: [300, 980] },
      layers: [ glow(540, 900, 600), glass('crystal.webp', 935, 820, 300, { t: T(1.8), rot: 10, z: 12 }), pet(1050, 1780, 380, { seed: 3 }) ],
      type: [ blk([ sans('the@1.5 speaker@1.8', 0), serif('BEHIND@2.4', 62, { size: 170 }) ], { y: 190 }) ] },
    { id: 'stage', t0: T(3.6), t1: T(4.8), world: 'violet', grid: false,
      layers: [ { k: 'stage', x: 0, y: 0, d: 0.6, z: 2, t: T(3.62) } ],
      type: [ blk([ sans('on@3.7 the@3.9', 0, { caps: true, size: 62, onViolet: true, weight: 600 }) ], { y: 520 }), blk([ serif('STAGE@4.2', 0, { size: 240, fill: 'white' }) ], { y: 930 }) ] },
    { id: 'close', t0: T(4.8), t1: 6.4, face: { base: 0 }, cam: { z: 1.16, y: 70, vz: 0.03 }, in: { z: 1.06, dur: 0.35, white: 0.14, max: 0.7 }, grid: { y: [200, 900] },
      layers: [ glow(540, 900, 600) ],
      type: [ blk([ sans('and@4.8', 0, { size: 50 }), serif('*CLOSER@5.1', 64, { size: 200 }) ], { y: 170, dz: 0 }) ] },
  ],
};

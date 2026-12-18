// The smallest face plan (6 s, 5 scenes): a poster, the room with things behind the head, the colour cut-out on black, a poster, the eclipse.
// Selftest renders it with a marble bust as the speaker. Copy the helpers; a 50 s plan is in ../editing-2027-face/plan.js.
const vo = 0.1, T = (x) => +(x + vo).toFixed(3);                         // T(voice seconds) = video seconds
// words as 'word@voice-second word@voice-second'
const ws = (str) => str.trim().split(/\s+/).map((q) => { const i = q.lastIndexOf('@'); return [q.slice(0, i), T(parseFloat(q.slice(i + 1)))]; });
// a two-line block: the small line, then the big line that climbs into it
const two = (x, y, small, big, o = {}) => ({ x, y, d: o.d ?? 0.95, on: o.on, off: o.off, color: o.color, shadow: o.shadow, z: o.z, colorKf: o.colorKf, lines: [
  ...(small ? [{ size: o.s || 84, x: o.sx ?? 46, y: 0, words: ws(small) }] : []),
  ...(big ? [{ size: o.b || 150, x: 0, y: small ? Math.round((o.s || 84) * 0.66) : 0, weight: o.w || 500, ls: -0.066, words: ws(big) }] : []) ] });
const micro = (text, x, y, o = {}) => ({ k: 'micro', style: o.style ?? 'caps', text, x, y, d: o.d ?? 0, z: o.z ?? 4, size: o.size || (o.style === 'head' ? 44 : 14), align: o.align });
const hair = (x, y, w, h, o = 0.6) => ({ k: 'hair', x, y, w, h, d: 0, z: 3, o });
const corner = () => [hair(890, 96, 270, 2, 0.9), hair(1024, 290, 2, 390, 0.9), hair(56, 1600, 2, 400, 0.9), hair(150, 1800, 190, 2, 0.9)];
// the face in its real colour: the room full frame, or the cut-out on a poster ground; captions under the chin
const ROOM = { base: 1 }, CUT = { base: 0 };
const cap = (small, big, o = {}) => two(o.x ?? 150, o.y ?? 1215, small, big, { shadow: true, color: '#fff', d: 1, s: o.s ?? 84, ...o });

export const PLAN = {
  dur: 6.4, vo, red: '#d30d0f', name: 'Face mini', cutSound: 6.2,
  // a lamp or a shelf that the cut-out model keeps next to the person: hide it on CUT scenes (pixels of the 1500 x 1920 face frame)
  // faceMask: 'radial-gradient(circle 250px at 1400px 1330px, transparent 66%, #000 100%)',
  cues: [[T(3.0), 'bulb', {}], [T(4.2), 'riser', { dur: 0.9, gain: 0.8 }], [T(5.1), 'boom', {}]],
  scenes: [
    { id: 'hook', t0: 0, t1: 1.3, world: 'light', cam: { y: [[0, 400], [0.8, 0, 'io5']], vz: 0.02 }, out: { dir: 'right', amt: 290, dur: 0.32 },
      layers: [ micro('one\ntake', 78, 112, { style: 'head' }), { k: 'roundel', x: 890, y: 118, mid: '1', d: 0, z: 4 }, { k: 'disc', x: 500, y: 860, r: 350, d: 0.82, z: 8 }, { k: 'dots', x: 560, y: 1080, r: 430, spin: 9, d: 0.7, z: 7 }, { k: 'img', src: 'reel.webp', x: 560, y: 1000, w: 720, spin: 20, d: 1, z: 20 } ],
      type: [ two(120, 380, 'one@0.0', 'take@0.3', { b: 170 }) ] },
    { id: 'room', t0: 1.3, t1: 2.7, world: 'light', face: ROOM, in: { dir: 'right', amt: 200, dur: 0.6 }, out: { dir: 'up', amt: 760, dur: 0.3 },
      layers: [ micro('the room, real colour', 80, 120, { z: 22 }), { k: 'disc', x: 540, y: 520, r: 400, d: 0.8, z: 8, enter: { k: 0.5, dur: 0.5, ease: 'outExpo' } }, { k: 'dots', x: 540, y: 520, r: 480, d: 0.7, z: 7, spin: 18, n: 84 } ],
      type: [ cap('things@1.3 go@1.5', 'behind@1.7', { b: 150 }) ] },
    { id: 'cut', t0: 2.7, t1: 4.0, world: 'dark', face: CUT, in: { dir: 'up', amt: 500, dur: 0.7 }, cam: { vz: 0.02 }, out: { dir: 'left', amt: 260, dur: 0.28 },
      layers: [ ...corner(), micro('idea no. 041', 80, 120, { z: 22 }), { k: 'img', src: 'bulb.webp', x: 540, y: 250, w: 380, d: 1, z: 10, shadow: false, brightKf: [[T(2.96), 0.34], [T(3.0), 0.9, 'lin'], [T(3.06), 0.4, 'lin'], [T(3.15), 1, 'lin']] }, { k: 'filament', x: 540, y: 122, r: 620, fh: 256, t: T(3.0), z: 12, blend: 'screen', d: 1 } ],
      type: [ cap('an@2.7', 'idea@3.0', { x: 300, b: 170, w: 700 }) ] },
    { id: 'poster', t0: 4.0, t1: 4.6, world: 'dark', in: { dir: 'left', amt: 640, dur: 0.6 }, cam: { vz: 0.04 }, out: { dir: 'right', amt: 290, dur: 0.22 },
      layers: [ ...corner(), { k: 'marquee', text: 'deeper', x: -160, y: 1080, size: 430, color: '#585858', weight: 700, v: -70, d: 0.55, z: 10 }, { k: 'img', src: 'helmet.webp', x: 610, y: 1330, w: 760, shadow: false, d: 1, z: 20, bright: 0.86 } ],
      type: [ two(270, 430, 'go@4.0', 'deep@4.2', { w: 700, b: 170 }) ] },
    // the eclipse: once, on the last word. glow = the red rim on the cut-out; groundKf takes the light ground to black
    { id: 'end', t0: 4.6, t1: 6.5, world: 'light', face: { base: 0, glow: [[T(4.95), 0], [T(5.2), 1, 'io3']] }, in: { dir: 'right', amt: 560, dur: 0.6 }, cam: { vz: 0.01 }, groundKf: [[T(4.95), 0], [T(5.2), 1, 'io3']],
      layers: [ micro('next', 90, 100), { k: 'disc', x: 540, y: 600, r: 430, d: 0.8, z: 8 }, { k: 'eclipse', x: 540, y: 600, r: 430, a: T(4.7), b: T(5.1), fromX: 900, fromY: -520, d: 0.8, z: 9 },
        { k: 'html', x: 540, y: 1750, d: 1, z: 22, html: '<div style="width:1900px;height:660px;background:linear-gradient(180deg,rgba(6,6,6,0) 0,#060606 170px,#060606 100%)"></div>' } ],
      type: [ cap('the@4.6', 'eclipse@5.0', { x: 190, b: 170, w: 700, z: 60 }) ] },
  ],
};

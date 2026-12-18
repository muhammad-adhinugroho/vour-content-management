// The plan of one Eclipse short. Times are seconds of the finished video; the voice starts at `vo`.
const vo = 0.25;
const T = (x) => +(x + vo).toFixed(3);          // voice time -> video time
// head-swapped bust: the body, the bulb screwed into the neck, the filament. cx, neck y, width of the body
const bulbHead = (cx, ny, w, { d = 1, lit = 1e9, on, enter, z = 30, bright, rot } = {}) => {
  const bh = w * 0.80, bw = bh * 0.498; const common = { d, on, enter, rot };
  return [
    { k: 'img', src: 'bust_body.webp', x: cx + w * 0.009, y: ny + w * 0.7305 * 0.4357, w, z, bright, ...common },
    { k: 'img', src: 'bulb.webp', x: cx, y: ny - bh * 0.462, w: bw, z: z + 1, bright, sx: -8, sy: 10, sb: 12, so: 0.3, ...common },
    { k: 'filament', x: cx, y: ny - bh * 0.628, r: bh * 0.46, fh: bh * 0.335, t: lit, z: z + 2, blend: 'screen', ...common },
  ];
};
// a television with an eye in its tube
const tv = (cx, cy, w, eye, o = {}) => [
  { k: 'img', src: 'tv.webp', x: cx, y: cy, w, shadow: false, z: o.z || 20, d: o.d || 1, rot: o.rot || 0, bright: o.bright || 0.92, vx: o.vx, vy: o.vy, scale: o.scale },
  { k: 'eye', src: eye.src, asp: eye.asp, x: cx + w * 0.004 * 1, y: cy - w * 0.078, w: w * 0.555, h: w * 0.402, seed: o.seed || 1, zoom: o.zoom || eye.zoom, ax: eye.ax, ay: eye.ay, iris: eye.iris, irisOn: o.irisOn, on2: o.on2, stare: o.stare, blink: o.blink, z: (o.z || 20) + 1, d: o.d || 1, rot: o.rot || 0, vx: o.vx, vy: o.vy, scale: o.scale },
];
const E0 = { src: 'eye0.webp', asp: 0.765, zoom: 1.35, ax: 0.3, ay: 0.62, iris: [0.405, 0.555, 0.182] };
const E1 = { src: 'eye1.webp', asp: 0.5875, zoom: 1.45, ax: 0.5, ay: 0.4, iris: [0.525, 0.43, 0.172] };

export const PLAN = {
  dur: 19.0, vo, red: '#d30d0f', name: 'Eclipse',
  cutSound: 16.6,                                   // the bed stops dead on the end card
  cues: [
    [T(1.22), 'pop', { gain: 0.8 }], [T(1.34), 'pop', { gain: 0.8 }], [T(1.56), 'bulb', {}],
    [2.62, 'horn', { dur: 0.75 }], [T(3.16), 'boom', { gain: 0.45 }],
    [4.3, 'static', { dur: 0.9, pan: -0.2, gain: 0.8 }], [5.36, 'static', { dur: 0.16, gain: 1.3 }], [5.46, 'shimmer', { gain: 0.5 }],
    [6.34, 'switch', { dur: 0.8 }], [6.45, 'ticks', { dur: 1.55, from: 0.24, to: 0.045, rate: 0.88 }],
    [9.12, 'drop', { dur: 0.5 }], [9.66, 'boom', { gain: 0.5 }], [9.64, 'under', { dur: 3.6 }], [9.7, 'bubbles', { dur: 3.2 }],
    [T(11.95), 'bulb', { gain: 0.7 }], [T(12.1), 'boom', { gain: 0.35 }],
    [13.38, 'switch', { dur: 0.8 }], [14.1, 'riser', { dur: 1.06 }], [T(14.9), 'boom', { gain: 1.0 }], [T(14.95), 'shimmer', { gain: 0.9 }],
    [16.6, 'boom', { gain: 0.5 }],
  ],
  scenes: [
    // ---------------------------------------------------------------- 1  the same brain
    { id: 'brain', t0: 0, t1: 2.5, world: 'light',
      cam: { y: [[0, 560], [0.82, 0, 'io5']], vy: -9, vz: 0.012 }, out: { dir: 'right', amt: 290, dur: 0.32, r: 1.2 },
      layers: [
        { k: 'micro', text: 'a message for\ncreators', x: 78, y: 112, d: 0, z: 4 },
        { k: 'micro', style: 'head', text: 'SAME\nTOOLS', x: 112, y: 208, d: 0, z: 4 },
        { k: 'micro', text: 'one model, eight billion copies', x: 78, y: 290, d: 0, z: 4, size: 17 },
        { k: 'roundel', x: 890, y: 118, r: 40, mid: '1', text: 'same prompt · same answer · ', d: 0, z: 4 },
        { k: 'micro', text: 'now free', x: 936, y: 296, align: 'right', d: 0, z: 4, size: 18 },
        { k: 'micro', text: 'ask it anything, it will\nsay what it told the others', x: 78, y: 640, d: 0.05, z: 6, size: 17 },
        { k: 'disc', x: 470, y: 780, r: 330, d: 0.82, z: 8 },
        { k: 'dots', x: 560, y: 1080, r: 430, d: 0.7, z: 7, spin: 9, n: 74 },
        { k: 'matrix', x: 908, y: 720, size: 84, seed: 4, d: 0.75, z: 9 },
        { k: 'barcode', x: 610, y: 1666, w: 420, h: 62, text: 'copy of a copy', d: 0.9, z: 9 },
        { k: 'disc', x: 900, y: 1560, r: 56, d: 0.95, z: 10 },
        ...bulbHead(176, 1090, 430, { d: 0.86, on: T(1.22), enter: { x: 330, dur: 0.5, k: 0.8, ease: 'outExpo' }, z: 14, lit: T(1.66), bright: 0.8 }),
        ...bulbHead(900, 1100, 430, { d: 0.86, on: T(1.34), enter: { x: -330, dur: 0.5, k: 0.8, ease: 'outExpo' }, z: 17, lit: T(1.72), bright: 0.8 }),
        ...bulbHead(540, 1076, 780, { d: 1, lit: T(1.56), z: 30 }),
      ],
      type: [ { x: 104, y: 1160, d: 1.02, shadow: true, color: '#fff', lines: [
        { size: 106, x: 60, y: 0, words: [['AI', T(0.0)], ['gave', T(0.45)], ['everyone', T(0.7)]] },
        { size: 158, x: 0, y: 72, words: [['the', T(1.14)], ['same', T(1.3)], ['brain', T(1.58)]], weight: 500, ls: -0.068 } ] } ] },

    // ---------------------------------------------------------------- 2  louder
    { id: 'louder', t0: 2.5, t1: 4.2, world: 'light',
      in: { dir: 'right', amt: 660, dur: 0.8 }, cam: { vx: 10, vz: 0.02 }, out: { dir: 'up', amt: 760, dur: 0.3 },
      layers: [
        { k: 'circle', x: 540, y: 150, r: 470, d: 0.02, z: 3, line: 1.2 }, { k: 'circle', x: 540, y: 1790, r: 470, d: 0.02, z: 3, line: 1.2 },
        { k: 'rect', x: 540, y: 960, w: 980, h: 1640, fill: 'transparent', line: 1.2, stroke: '#1b1818', round: 480, d: 0.02, z: 3 },
        { k: 'hair', x: 540, y: 1300, w: 980, h: 1.2, d: 0.04, z: 4 }, { k: 'hair', x: 540, y: 1332, w: 980, h: 1.2, d: 0.04, z: 4 },
        { k: 'micro', style: 'caps', text: 'for you        for you        for you        for you', x: 250, y: 1316, d: 0.1, z: 5, vx: -22, size: 13 },
        { k: 'rect', x: 590, y: 840, w: 480, h: 640, d: 0.8, z: 8 },
        { k: 'rect', x: 590, y: 840, w: 590, h: 760, fill: 'transparent', line: 3, d: 0.74, z: 7 },
        { k: 'pill', text: 'scroll', x: 208, y: 900, d: 0.16, z: 9 }, { k: 'pill', text: 'nov 2026', x: 226, y: 962, d: 0.16, z: 9 },
        { k: 'rings', x: 818, y: 1010, t: T(2.5), loud: T(3.16), max: 5.2, n: 7, color: 'rgba(10,9,9,.8)', line: 0.9, d: 0.95, z: 12, o: 0.8 },
        { k: 'img', src: 'gramo.webp', x: 545, y: 1120, w: 960, d: 1, z: 20, bright: 0.74, rot: [[T(2.3), -4], [T(3.1), -4, 'lin'], [T(3.16), -9, 'lin'], [T(3.6), -5, 'out5']], scale: [[T(3.1), 1], [T(3.2), 1.07, 'out5'], [T(3.7), 1.02, 'io3']] },
        { k: 'steps', size: 100, x: 590, y: 900, path: [[200, -420], [290, 300], [-260, 380], [-270, -330], [180, 60]], hold: 0.26, d: 0.9, z: 24 },
        { k: 'marquee', text: 'LOUDER', x: -300, y: 1770, size: 400, blur: 11, v: 150, from: -560, n: 4, d: 1.45, dz: 1.2, z: 70, pulse: T(3.16) },
        { k: 'micro', style: 'caps', text: 'volume is not value', x: 540, y: 1878, align: 'center', d: 0, z: 5, size: 13 },
      ],
      type: [ { x: 130, y: 1030, d: 1.03, shadow: true, color: '#fff', lines: [
        { size: 108, x: 52, y: 0, words: [['so', T(2.32)], ['the', T(2.44)], ['feed', T(2.58)]] },
        { size: 182, x: 0, y: 72, weight: 500, ls: -0.068, words: [['got', T(2.92)], ['louder', T(3.16)]] } ] } ] },

    // ---------------------------------------------------------------- 3  every screen
    { id: 'screens', t0: 4.2, t1: 5.36, world: 'dark',
      in: { dir: 'up', amt: 900, dur: 0.9 }, cam: { vy: -34, vz: 0.015 },
      layers: [
        { k: 'hair', x: 890, y: 96, w: 270, h: 2, d: 0, z: 3 }, { k: 'hair', x: 1024, y: 290, w: 2, h: 390, d: 0, z: 3 },
        { k: 'hair', x: 56, y: 1560, w: 2, h: 400, d: 0, z: 3 }, { k: 'hair', x: 150, y: 1760, w: 190, h: 2, d: 0, z: 3 },
        { k: 'html', html: '<div style="display:flex;align-items:center;gap:12px;font-weight:800;font-size:24px;letter-spacing:.06em;color:#fff"><span style="width:20px;height:20px;border-radius:50%;background:var(--red)"></span>ON AIR</div>', x: 520, y: 250, d: 0.06, z: 4 },
        { k: 'micro', style: 'caps', text: 'channel 24/7', x: 520, y: 292, align: 'center', d: 0.06, z: 4, size: 13 },
        ...tv(640, 800, 330, E1, { z: 20, seed: 3, on2: 4.5, stare: T(4.62), d: 0.9 }),
        ...tv(350, 1120, 440, E0, { z: 24, seed: 8, on2: 4.36, stare: T(4.7), d: 1, rot: -2 }),
        ...tv(806, 1150, 400, E1, { z: 23, seed: 5, on2: 4.56, stare: T(4.66), d: 0.96, rot: 3 }),
        ...tv(170, 1590, 480, E1, { z: 27, seed: 12, on2: 4.42, stare: T(4.74), d: 1.04, rot: 2 }),
        ...tv(590, 1610, 520, E0, { z: 30, seed: 1, on2: 4.3, stare: T(4.62), d: 1.1 }),
        ...tv(1000, 1600, 460, E0, { z: 28, seed: 7, on2: 4.6, stare: T(4.7), d: 1.02, rot: -3 }),
      ],
      type: [ { x: 300, y: 430, d: 0.9, lines: [
        { size: 74, x: 44, y: 0, words: [['every', T(4.08)], ['screen', T(4.34)]] },
        { size: 122, x: 0, y: 50, weight: 500, words: [['fights', T(4.62)]] } ] } ] },
    { id: 'eyes', t0: 5.36, t1: 6.26, world: 'dark', cam: { y: [[5.36, 46], [6.26, -46, 'lin']], z: [[5.36, 1], [6.26, 1.05, 'lin']] }, out: { dir: 'left', amt: 200, dur: 0.26 },
      layers: [
        { k: 'hair', x: 890, y: 96, w: 270, h: 2, d: 0, z: 3 }, { k: 'hair', x: 1024, y: 290, w: 2, h: 390, d: 0, z: 3 },
        { k: 'micro', style: 'caps', text: 'do not look away', x: 110, y: 110, d: 0.06, z: 4, size: 14 },
        ...tv(980, 1860, 900, E1, { z: 20, seed: 4, stare: 0, bright: 0.45, d: 0.8, rot: 4 }),
        ...tv(410, 1330, 1320, E0, { z: 30, seed: 1, stare: 0, irisOn: T(5.46), blink: false, zoom: 1.2, rot: -2 }),
      ],
      type: [ { x: 300, y: 452, d: 0.45, z: 25, lines: [
        { size: 80, x: 44, y: 0, words: [['for', T(4.6)], ['your', T(5.18)]] },
        { size: 220, x: 0, y: 46, weight: 600, ls: -0.07, words: [['eyes', T(5.42)]] } ] } ] },

    // ---------------------------------------------------------------- 4  nobody has time
    { id: 'time', t0: 6.26, t1: 8.04, world: 'light', lamp: { t: 6.3, dur: 1.25, side: 'left' },
      in: { dir: 'left', amt: 640, dur: 0.8 }, cam: { vx: -12, vz: 0.02 }, out: { dir: 'zoom', amt: 2.6, dur: 0.36, ease: 'in5' },
      layers: [
        { k: 'micro', style: 'caps', text: 'seen 11:58', x: 70, y: 84, d: 0, z: 4, size: 14 }, { k: 'micro', style: 'caps', text: 'november, 2026', x: 1010, y: 84, align: 'right', d: 0, z: 4, size: 14 },
        { k: 'disc', x: 190, y: 420, r: 66, d: 0.5, z: 7 }, { k: 'disc', x: 918, y: 700, r: 20, d: 0.6, z: 7 },
        { k: 'cross', x: 850, y: 300, size: 150, rot: 28, spin: 10, d: 0.5, z: 7 }, { k: 'cross', x: 130, y: 1580, size: 64, rot: 10, spin: -14, d: 0.6, z: 7 }, { k: 'cross', x: 960, y: 1500, size: 78, rot: 24, spin: 12, d: 0.6, z: 7 },
        { k: 'micro', style: 'caps', text: '# archive\nlast minute', x: 70, y: 770, d: 0.1, z: 5 },
        { k: 'micro', style: 'caps', text: 'time & attention', x: 60, y: 1790, d: 0.05, z: 5 },
        { k: 'circle', x: 540, y: 1150, r: 432, color: 'rgba(211,13,15,.9)', line: 2, d: 0.82, z: 8 },
        { k: 'pie', x: 540, y: 1150, r: 420, share: [[6.3, 1], [6.5, 1, 'lin'], [T(7.02), 0.42, 'in3'], [7.9, 0.06, 'out3']], d: 0.82, z: 9 },
        { k: 'img', src: 'watch_face.webp', x: 560, y: 1120, w: 840, rot: 0, d: 1, z: 20 },
        { k: 'hands', x: 561.2, y: 1209.4, r: 196, turns: [[6.3, 0], [6.5, 0.02, 'lin'], [T(7.02), 5.2, 'in3'], [8.04, 9.2, 'lin']], base: -18, hbase: 4, d: 1, z: 22 },
      ],
      type: [ { x: 280, y: 400, d: 0.9, lines: [
        { size: 84, x: 72, y: 0, words: [['and', T(6.14)], ['nobody', T(6.28)]] },
        { size: 150, x: 0, y: 56, weight: 500, ls: -0.068, words: [['has', T(6.56)], ['time', T(7.02)]] } ] } ] },

    // ---------------------------------------------------------------- 5  one thing
    { id: 'one', t0: 8.04, t1: 9.6, world: 'light',
      in: { dir: 'zoom', amt: 0.72, dur: 0.6 }, cam: { vz: 0.06 }, out: { dir: 'up', amt: 1000, dur: 0.34 },
      layers: [
        { k: 'hair', x: 80, y: 960, w: 1.6, h: 1760, d: 0, z: 3, o: 0.5 }, { k: 'hair', x: 820, y: 104, w: 560, h: 1.6, d: 0, z: 3, o: 0.6 }, { k: 'hair', x: 1000, y: 330, w: 1.6, h: 440, d: 0, z: 3, o: 0.5 }, { k: 'hair', x: 1000, y: 1650, w: 1.6, h: 420, d: 0, z: 3, o: 0.5 }, { k: 'hair', x: 110, y: 1812, w: 220, h: 1.6, d: 0, z: 3, o: 0.6 },
        { k: 'html', html: '<div style="display:flex;gap:8px"><i style="width:11px;height:11px;border-radius:9px;background:#0a0909"></i><i style="width:11px;height:11px;border-radius:9px;background:#0a0909"></i><i style="width:11px;height:11px;border-radius:9px;background:#0a0909"></i></div>', x: 930, y: 142, d: 0, z: 4 },
        { k: 'html', html: '<div style="width:112px;height:30px;border-radius:99px;background:#0a0909"></div>', x: 150, y: 1860, d: 0, z: 4 },
        { k: 'micro', style: 'caps', text: 'height / 10 m', x: 100, y: 1180, d: 0.05, z: 4, size: 13 }, { k: 'micro', style: 'caps', text: 'no one is\nwatching yet', x: 986, y: 1600, align: 'right', d: 0.05, z: 4, size: 11 },
        { k: 'html', z: 18, d: 1, x: 540, y: 2400, html: '<div style="position:relative;width:420px;height:2600px;filter:drop-shadow(-26px 20px 26px rgba(0,0,0,.4))"><div style="position:absolute;left:0;top:60px;width:420px;height:2540px;background:#050505"></div><div style="position:absolute;left:0;top:0;width:420px;height:62px;background:url(assets/img/stone.webp) center/cover;clip-path:polygon(7% 0,93% 0,100% 100%,0 100%)"></div><div style="position:absolute;left:30px;top:18px;width:190px;height:24px;background:rgba(0,0,0,.8);filter:blur(5px);transform:skewX(-50deg)"></div></div>' },
        { k: 'img', src: 'diver.webp', w: 112, bright: 0.16, sx: -14, sy: 6, sb: 14, so: 0.32, d: 1, z: 20,
          x: [[8.04, 540], [9.02, 540, 'lin'], [9.6, 820, 'in3']], y: [[8.04, 958], [9.02, 958, 'lin'], [9.18, 930, 'out3'], [9.6, 1180, 'in3']], rot: [[8.04, 0], [8.9, 1, 'lin'], [9.06, -4, 'io3'], [9.6, 26, 'in3']] },
      ],
      type: [ { x: 330, y: 560, d: 0.95, off: 9.5, lines: [
        { size: 66, x: 0, y: 0, weight: 500, words: [['so', T(7.92)], ['pick', T(8.14)], ['one', T(8.4)], ['thing', T(8.62)]] } ] } ] },

    // ---------------------------------------------------------------- 6  go deep
    { id: 'deep', t0: 9.6, t1: 13.3, world: 'dark',
      in: { dir: 'up', amt: 1150, dur: 0.95 }, cam: { z: [[9.6, 1], [T(10.5), 1.02, 'lin'], [T(11.0), 1.3, 'io5'], [13.3, 1.42, 'lin']], x: [[T(10.5), 0], [T(11.0), -220, 'io5'], [13.3, -236, 'lin']], y: [[T(10.5), 0], [T(11.0), 130, 'io5'], [13.3, 110, 'lin']] }, out: { dir: 'left', amt: 260, dur: 0.28 },
      layers: [
        { k: 'hair', x: 900, y: 76, w: 360, h: 2, d: 0, z: 3 }, { k: 'micro', text: 'Next  →', x: 1034, y: 46, align: 'right', d: 0, z: 3, size: 19 },
        { k: 'circle', x: 990, y: 170, r: 44, d: 0, z: 4, color: '#fff', line: 2 }, { k: 'disc', x: 990, y: 206, r: 44, color: '#e9e9e9', o: 0.85, d: 0, z: 4 },
        { k: 'micro', style: 'caps', text: '- 10 984 m', x: 80, y: 120, d: 0, z: 4, size: 14 },
        { k: 'marquee', text: 'deeper', x: -160, y: 1080, size: 430, color: '#585858', weight: 700, v: -70, n: 4, d: 0.55, z: 10 },
        { k: 'marquee', text: 'deeper', x: -420, y: 1440, size: 430, color: '#4c4c4c', weight: 700, v: -40, n: 4, d: 0.55, z: 10 },
                { k: 'img', src: 'helmet.webp', x: 610, y: 1330, w: 760, shadow: false, d: 1, z: 20, bright: 0.86, sway: [5, 8, 1.1] },
        { k: 'html', z: 21, d: 1, x: 645, y: 1170, blend: 'hard-light', sway: [5, 8, 1.1], html: '<div style="width:312px;height:312px;border-radius:50%;background:radial-gradient(circle, rgba(236,24,20,1) 0%, rgba(211,13,15,1) 62%, rgba(150,4,4,.95) 88%, rgba(120,0,0,0) 100%)"></div>', oKf: [[T(11.95), 0], [T(12.0), 0.8, 'lin'], [T(12.05), 0.15, 'lin'], [T(12.1), 0.94, 'lin'], [13.3, 0.9, 'lin']] },
        { k: 'bubbles', x: 560, y: 900, w: 1000, h: 1900, n: 20, z: 40, d: 1.2 },
      ],
      type: [
        { x: 270, y: 430, d: 0.95, off: T(10.62), lines: [ { size: 78, x: 34, y: 0, words: [['and', T(9.42)], ['go', T(9.6)]] }, { size: 170, x: 0, y: 46, weight: 700, ls: -0.065, words: [['deep', T(9.82)]] } ] },
        { x: 300, y: 250, d: 0.1, dz: 0, on: T(10.64), lines: [ { size: 84, x: 30, y: 0, words: [['deeper', T(10.74)], ['than', T(11.02)]] }, { size: 144, x: 0, y: 56, weight: 700, ls: -0.065, words: [['anyone', T(11.34)], ['else', T(11.78)]] }, { size: 84, x: 372, y: 190, words: [['dares', T(12.06)]] } ] } ] },

    // ---------------------------------------------------------------- 7  AI can't copy
    { id: 'copy', t0: 13.3, t1: 16.6, world: 'light', lamp: { t: 13.34, dur: 1.0, side: 'left' },
      in: { dir: 'left', amt: 640, dur: 0.8 }, cam: { vz: 0.018, vx: -5 }, groundKf: [[14.95, 0], [15.2, 1, 'io3']],
      layers: [
        { k: 'hair', x: 60, y: 420, w: 2, h: 700, d: 0, z: 3, o: 0.5 }, { k: 'hair', x: 1010, y: 220, w: 2, h: 330, d: 0, z: 3, o: 0.5 },
        { k: 'html', html: '<div style="display:flex;align-items:center;gap:10px;font-weight:800"><span style="display:block;width:44px;height:44px;border-radius:50%;background:currentColor"></span><span style="border:3px solid currentColor;padding:5px 14px;font-size:27px;letter-spacing:.02em">HUMAN MADE</span></div>', x: 790, y: 98, d: 0.02, z: 4 },
        { k: 'micro', style: 'caps', text: 'original / take 01', x: 90, y: 100, d: 0, z: 4, size: 14 },
        { k: 'disc', x: 520, y: 900, r: 400, d: 0.8, z: 8 },
        { k: 'eclipse', x: 520, y: 900, r: 400, a: T(14.2), b: T(14.92), fromX: 900, fromY: -520, d: 0.8, z: 9 },
        { k: 'img', src: 'me.png', x: 546, y: 1300, w: 2020, d: 1, z: 19, shadow: false, rim: 'drop-shadow(0 0 7px rgba(255,190,175,.95)) drop-shadow(0 0 26px rgba(230,30,22,.9))', oKf: [[T(14.78), 0], [T(15.05), 1, 'io3']] },
        { k: 'img', src: 'me.png', x: 546, y: 1300, w: 2020, d: 1, z: 20, sx: -22, sy: 14, sb: 24, so: 0.5, brightKf: [[T(14.5), 0.97], [T(14.95), 0.72, 'io3']] },
        { k: 'micro', style: 'caps', text: 'no prompt\nfor this', x: 990, y: 470, align: 'right', d: 0.1, z: 5, size: 13 },
      ],
      type: [
        { x: 230, y: 268, d: 0.9, colorKf: [[14.95, 0.03], [15.2, 1, 'io3']], lines: [ { size: 84, x: 74, y: 0, words: [["that's", T(13.22)], ['the', T(13.46)], ['part', T(13.58)]] }, { size: 150, x: 0, y: 56, weight: 500, ls: -0.068, words: [['AI', T(13.8)], ["can't", T(14.28)]] }, { size: 150, x: 330, y: 168, weight: 700, ls: -0.065, words: [['copy', T(14.88)]] } ] } ] },

    // ---------------------------------------------------------------- 8  end card
    { id: 'end', t0: 16.6, t1: 19.1, world: 'dark', cam: { z: [[16.6, 1.42], [17.4, 1.02, 'outExpo'], [19.1, 1, 'lin']] },
      layers: [],
      type: [ { x: 540, y: 900, d: 1, lines: [ { size: 112, x: -158, y: -6, weight: 600, ls: -0.06, words: [['eclipse', 0]] } ] } ] },
  ],
};

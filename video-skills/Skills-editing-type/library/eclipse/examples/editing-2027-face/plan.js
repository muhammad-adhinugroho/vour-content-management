// A real 50 s Eclipse short with the speaker in real colour (33 scenes: 17 posters, 13 face scenes). Times = seconds of the video.
// To read and borrow from: its own footage (live/, angc_*.jpg) is not in the skill.
const vo = 0.1, T = (x) => +(x + vo).toFixed(3);
const ws = (str) => str.trim().split(/\s+/).map((q) => { const i = q.lastIndexOf('@'); return [q.slice(0, i), T(parseFloat(q.slice(i + 1)))]; });
// a two-line block: small line, then the big line that climbs into it
const two = (x, y, small, big, o = {}) => ({ x, y, d: o.d ?? 0.95, on: o.on, off: o.off, color: o.color, shadow: o.shadow, z: o.z, colorKf: o.colorKf, dz: o.dz, lines: [
  ...(small ? [{ size: o.s || 84, x: o.sx ?? 46, y: 0, words: ws(small) }] : []),
  ...(big ? [{ size: o.b || 150, x: 0, y: small ? Math.round((o.s || 84) * 0.66) : 0, weight: o.w || 500, ls: -0.066, words: ws(big) }] : []),
  ...(o.third ? [{ size: o.t3 || o.s || 84, x: o.x3 ?? 60, y: Math.round((o.s || 84) * 0.66 + (o.b || 150) * 0.80), words: ws(o.third) }] : []) ] });
const micro = (text, x, y, o = {}) => ({ k: 'micro', style: o.style ?? 'caps', text, x, y, d: o.d ?? 0, z: o.z ?? 4, size: o.size || (o.style === 'head' ? 44 : 14), align: o.align, vx: o.vx });
const hair = (x, y, w, h, o = 0.6) => ({ k: 'hair', x, y, w, h, d: 0, z: 3, o });
const corner = () => [hair(890, 96, 270, 2, 0.9), hair(1024, 290, 2, 390, 0.9), hair(56, 1600, 2, 400, 0.9), hair(150, 1800, 190, 2, 0.9)];
const tvBox = (cx, cy, w) => ({ x: cx + w * 0.004, y: cy - w * 0.078, w: w * 0.58, h: w * 0.402 });
const E0 = { src: 'eye0.webp', asp: 0.765, ax: 0.3, ay: 0.62, iris: [0.405, 0.555, 0.182] };
const E1 = { src: 'eye1.webp', asp: 0.5875, ax: 0.5, ay: 0.4, iris: [0.525, 0.43, 0.172] };
// the face in its real colour: the room full frame (base) or the colour cut-out on a poster ground; captions under the chin
const ROOM = { base: 1 }, CUT = { base: 0 };
const cap = (small, big, o = {}) => two(o.x ?? 150, o.y ?? 1215, small, big, { shadow: true, color: '#fff', d: 1, s: o.s ?? 84, ...o });
const LIVE = { fw: 1391, fh: 1200, fps: 15 };

export const PLAN = {
  dur: 50.0, vo, red: '#d30d0f', name: 'Editing 2027', cutSound: 49.82,
  cues: [
    [T(2.36), 'boom', { gain: 0.5 }], [T(6.84), 'static', { dur: 0.25, gain: 0.6 }], [7.62, 'switch', { dur: 0.6 }], [T(7.55), 'ticks', { dur: 0.8, from: 0.14, to: 0.06, rate: 0.92 }],
    [T(9.2), 'pop', {}], [T(13.9), 'static', { dur: 0.3, gain: 0.7 }], [T(14.72), 'pop', { gain: 0.6 }], [T(15.1), 'pop', { gain: 0.6 }], [T(15.4), 'pop', { gain: 0.7 }], [T(15.7), 'boom', { gain: 0.35 }],
    [T(16.74), 'ticks', { dur: 0.42, from: 0.07, to: 0.07, rate: 1 }], [T(17.44), 'pop', {}], [T(18.06), 'shimmer', { gain: 0.35 }], [T(19.44), 'horn', { dur: 0.6, gain: 1.1 }],
    [T(21.2), 'pop', {}], [T(21.34), 'pop', {}], [T(21.48), 'pop', {}], [T(23.34), 'shimmer', { gain: 0.5 }], [T(25.9), 'bulb', {}], [T(26.7), 'ticks', { dur: 1.2, from: 0.2, to: 0.08, rate: 0.9 }],
    [T(28.94), 'boom', { gain: 0.5 }], [T(30.5), 'pop', {}], [T(32.66), 'boom', { gain: 0.4 }], [T(33.4), 'static', { dur: 0.2, gain: 0.7 }], [T(37.0), 'shimmer', { gain: 0.35 }],
    [T(39.66), 'drop', { dur: 0.4, gain: 0.7 }], [T(44.2), 'riser', { dur: 0.8, gain: 0.5 }], [T(44.96), 'boom', { gain: 0.7 }], [T(45.5), 'pop', { gain: 0.7 }], [T(47.75), 'riser', { dur: 0.85, gain: 0.8 }], [T(48.55), 'boom', { gain: 1.0 }], [T(48.6), 'shimmer', { gain: 0.9 }],
  ],
  scenes: [
    // 1a ------------------------------------------------------------------ hook, him, live
    { id: 'hook', t0: 0, t1: 1.5, world: 'light', cam: { y: [[0, 300], [0.75, 0, 'io5']], vz: 0.03 },
      layers: [ micro('editing\nreport', 78, 112, { style: '', size: 18 }), micro('20\n27', 112, 214, { style: 'head', size: 46 }), { k: 'roundel', x: 890, y: 118, r: 40, mid: '1', text: 'film once · claude edits · ', d: 0, z: 4 }, micro('take 01', 1004, 296, { align: 'right', style: '', size: 18 }),
        { k: 'disc', x: 480, y: 850, r: 370, d: 0.8, z: 8 }, { k: 'dots', x: 560, y: 1080, r: 470, d: 0.7, z: 7, spin: 9, n: 80 }, { k: 'matrix', x: 936, y: 800, size: 84, seed: 4, d: 0.75, z: 9 }, { k: 'disc', x: 948, y: 1330, r: 46, d: 0.95, z: 10 },
        { k: 'live', dir: 'hook', n: 52, t: 0.1, ...LIVE, x: 560, y: 1262, w: 1760, d: 1, z: 20 } ],
      type: [ two(110, 330, 'this@0.02 is@0.16 how@0.28 I@0.44 see@0.58', 'the@0.72 future@0.86', { s: 96, b: 168, sx: 60 }) ] },
    // 1b ------------------------------------------------------------------ jump cut, dark
    { id: 'hook2', t0: 1.5, t1: 3.52, world: 'dark', cam: { z: [[1.5, 1.02], [3.52, 1.1, 'lin']] }, out: { dir: 'right', amt: 290, dur: 0.32 },
      layers: [ ...corner(), micro('next year', 80, 120), { k: 'marquee', text: '2027', x: -60, y: 900, size: 560, color: '#4a4a4a', weight: 800, v: -90, n: 4, d: 0.5, z: 9 }, { k: 'marquee', text: '2027', x: -420, y: 1400, size: 560, color: '#3c3c3c', weight: 800, v: -55, n: 4, d: 0.5, z: 9 },
        { k: 'disc', x: 540, y: 1010, r: 400, d: 0.8, z: 10, on: T(2.3), enter: { k: 0.2, dur: 0.4, ease: 'outExpo' } },
        { k: 'live', dir: 'hook', n: 52, t: 0.1, ...LIVE, x: 504, y: 1440, w: 2200, d: 1, z: 20, shadow: false } ],
      type: [ two(250, 300, 'of@1.12 editing@1.5', 'in@2.04 2027@2.36', { s: 96, b: 190, w: 700 }) ] },
    // 2 ------------------------------------------------------------------- before
    { id: 'before', t0: 3.52, t1: 5.98, world: 'light', face: ROOM, in: { dir: 'right', amt: 200, dur: 0.6 }, out: { dir: 'up', amt: 760, dur: 0.3 },
      layers: [ { k: 'rect', x: 540, y: 560, w: 760, h: 860, d: 0.8, z: 8, enter: { y: 500, dur: 0.6, ease: 'outExpo' } }, { k: 'rect', x: 540, y: 560, w: 850, h: 960, fill: 'transparent', line: 3, d: 0.74, z: 7 }, micro('editing / the old way', 80, 120, { z: 22 }),
        { k: 'img', src: 'reel.webp', x: 540, y: 400, w: 860, d: 1, z: 12, spin: 38, sx: 0, sy: 0, so: 0, bright: 0.62, enter: { k: 0.4, dur: 0.6, ease: 'outExpo' } }, { k: 'steps', size: 96, x: 540, y: 520, path: [[330, -330], [-380, 220], [-330, -330], [380, 200]], hold: 0.34, d: 0.9, z: 14 },
        { k: 'marquee', text: 'BEFORE', x: -300, y: 1800, size: 400, blur: 11, v: 150, from: -560, n: 4, d: 1.45, dz: 1.2, z: 70, color: '#fff' } ],
      type: [ cap('before,@3.45 if@4.07 you@4.22 wanted@4.42', 'an@4.78 edit@5.02 like@5.24 this@5.48', { x: 130, b: 138 }) ] },
    // 3 ------------------------------------------------------------------- after effects
    { id: 'ae', t0: 5.98, t1: 7.54, world: 'dark', face: CUT, in: { dir: 'up', amt: 500, dur: 0.7 }, cam: { vz: 0.02 }, out: { dir: 'left', amt: 260, dur: 0.28 },
      layers: [ ...corner(), micro('operator required', 80, 120, { z: 22 }), { k: 'img', src: 'panel.webp', x: 540, y: 620, w: 1240, d: 1, z: 10, bright: 0.85, shadow: false },
        ...[[150, 330, 6.3], [880, 400, 6.5], [960, 250, 6.7], [220, 520, 6.9], [800, 180, 7.05], [330, 210, 7.15]].map(([x, y, on]) => ({ k: 'disc', x, y, r: 20, on, d: 1, z: 12, enter: { k: 0.1, dur: 0.2 } })) ],
      type: [ cap('you@5.92 needed@6.06', 'after@6.46 effects@6.84', { x: 210, b: 138 }) ] },
    // 4 ------------------------------------------------------------------- hours
    { id: 'hours', t0: 7.54, t1: 8.5, world: 'light', lamp: { t: 7.56, dur: 0.6, side: 'left' }, in: { dir: 'left', amt: 640, dur: 0.75 }, cam: { vx: -14, vz: 0.03 }, out: { dir: 'zoom', amt: 2.4, dur: 0.26 },
      layers: [ micro('10:00 pm', 70, 84), micro('still rendering', 1010, 84, { align: 'right' }), { k: 'disc', x: 540, y: 1150, r: 410, d: 0.82, z: 8 }, { k: 'cross', x: 870, y: 330, size: 140, rot: 28, spin: 14, d: 0.5, z: 7 }, { k: 'cross', x: 120, y: 1640, size: 64, spin: -14, d: 0.6, z: 7 }, { k: 'disc', x: 170, y: 430, r: 54, d: 0.5, z: 7 },
        { k: 'img', src: 'hourglass.webp', x: 540, y: 1150, w: 960, d: 1, z: 20, rot: [[7.54, -5], [8.5, 4, 'lin']] } ],
      type: [ two(330, 380, 'a@7.47 lot@7.6 of@7.78', 'hours@7.92', { b: 170 }) ] },
    // 5 ------------------------------------------------------------------- skills
    { id: 'skills', t0: 8.5, t1: 10.26, world: 'dark', face: CUT, in: { dir: 'zoom', amt: 0.6, dur: 0.6 }, cam: { vz: 0.02 }, out: { dir: 'down', amt: 700, dur: 0.3 },
      layers: [ ...corner(), micro('hands needed: 8', 80, 120, { z: 22 }), { k: 'wheel', src: 'hand.webp', n: 10, w: 560, r: 210, flip: true, rot0: 0, spin2: 26, x: 540, y: 640, z: 10, d: 1, t: 8.56, lag: 0.05 }, { k: 'disc', x: 540, y: 640, r: 300, d: 1, z: 12 } ],
      type: [ cap('and@8.3 honestly@8.58', 'a@9.2 lot@9.32 of@9.6 skills@9.82', { x: 170, b: 126 }) ] },
    // 6 ------------------------------------------------------------------- empty chair
    { id: 'empty', t0: 10.26, t1: 11.1, world: 'light', in: { dir: 'down', amt: 700, dur: 0.8 }, cam: { vz: 0.05 }, out: { dir: 'right', amt: 240, dur: 0.2 },
      layers: [ hair(80, 960, 1.6, 1760, 0.5), hair(820, 104, 560, 1.6), hair(1000, 330, 1.6, 440, 0.5), hair(1000, 1650, 1.6, 420, 0.5), hair(110, 1812, 220, 1.6), micro('seat 1 / vacant', 100, 1180, { size: 13 }), { k: 'html', html: '<div style="width:112px;height:30px;border-radius:99px;background:#0a0909"></div>', x: 150, y: 1860, d: 0, z: 4 },
        { k: 'html', z: 18, d: 1, x: 540, y: 2400, html: '<div style="position:relative;width:420px;height:2600px;filter:drop-shadow(-26px 20px 26px rgba(0,0,0,.4))"><div style="position:absolute;left:0;top:60px;width:420px;height:2540px;background:#050505"></div><div style="position:absolute;left:0;top:0;width:420px;height:62px;background:url(assets/img/stone.webp) center/cover;clip-path:polygon(7% 0,93% 0,100% 100%,0 100%)"></div><div style="position:absolute;left:60px;top:20px;width:190px;height:22px;background:rgba(0,0,0,.8);filter:blur(5px);transform:skewX(-50deg)"></div></div>' },
        { k: 'img', src: 'chair.webp', x: 540, y: 985, w: 190, bright: 0.55, sx: -14, sy: 6, sb: 14, so: 0.32, d: 1, z: 20 } ],
      type: [ { x: 300, y: 590, d: 0.95, lines: [ { size: 64, x: 0, y: 0, weight: 500, words: ws('so@10.2 most@10.36 people@10.64') } ] } ] },
    { id: 'empty2', t0: 11.1, t1: 12.3, world: 'light', face: ROOM, in: { dir: 'right', amt: 200, dur: 0.5 }, out: { dir: 'right', amt: 200, dur: 0.26 },
      layers: [ micro('seat 1 / vacant', 80, 120, { z: 22 }), ...[45, -45].map((r, i) => ({ k: 'rect', x: 540, y: 520, w: 1240, h: 150, rot: r, d: 0.8, z: 8 + i, on: 11.16 + i * 0.12, enter: { k: 0.1, dur: 0.35, ease: 'outExpo' } })), { k: 'disc', x: 120, y: 260, r: 44, d: 0.6, z: 9 } ],
      type: [ cap("didn't@11.04", 'do@11.5 it@11.74', { x: 330, b: 168 }) ] },
    // 7 ------------------------------------------------------------------- give Claude your video
    { id: 'give', t0: 12.3, t1: 14.36, world: 'dark', in: { dir: 'right', amt: 660, dur: 0.8 }, cam: { vx: 8, vz: 0.02 }, out: { dir: 'up', amt: 760, dur: 0.3 },
      layers: [ ...corner(), micro('raw take / 00:07:20', 80, 120), { k: 'html', html: '<div style="display:flex;align-items:center;gap:12px;font-weight:800;font-size:24px;letter-spacing:.06em;color:#fff"><span style="width:20px;height:20px;border-radius:50%;background:var(--red)"></span>RAW</div>', x: 830, y: 170, d: 0.04, z: 4 },
        { k: 'img', src: 'hand.webp', x: 470, y: 1560, w: 1180, d: 1, z: 18, bright: 0.8, shadow: false, flip: true, rot: 4 },
        { k: 'img', src: 'tv.webp', x: 560, y: 1090, w: 700, d: 1, z: 24, shadow: false, bright: 0.95, sway: [0, 9, 2.2] }, { k: 'live', dir: 'tvc', n: 38, t: 12.43, fw: 723, fh: 520, fps: 15, tube: true, th: 700 * 0.402, on2: 12.5, ...(() => { const b = tvBox(560, 1090, 700); return { x: b.x, y: b.y, w: b.w }; })(), d: 1, z: 25, sway: [0, 9, 2.2] } ],
      type: [ two(96, 360, 'now@12.28 you@12.6 just@12.82 give@13.04', 'Claude@13.36 your@13.68 video@13.92', { b: 118, w: 700 }) ] },
    // 8 ------------------------------------------------------------------- builds
    { id: 'builds', t0: 14.36, t1: 16.74, world: 'light', in: { dir: 'up', amt: 900, dur: 0.85 }, cam: { vy: -8, vz: 0.02 }, out: { dir: 'left', amt: 260, dur: 0.26 },
      layers: [ micro('a message for\neditors', 78, 112, { style: '', size: 18 }), micro('NO\nHANDS', 112, 214, { style: 'head' }), { k: 'roundel', x: 890, y: 118, r: 40, mid: '8', text: 'built in code · ', d: 0, z: 4 }, { k: 'disc', x: 560, y: 900, r: 360, d: 0.8, z: 8 }, { k: 'dots', x: 560, y: 1080, r: 460, d: 0.7, z: 7, spin: -9, n: 78 },
        { k: 'slabs', src: 'bust.webp', asp: 1500 / 1065, w: 780, n: 8, x: 560, y: 1230, t: 14.24, lag: 0.13, d: 1, z: 20, bright: 1.15 }, { k: 'barcode', x: 610, y: 1830, w: 420, h: 46, text: 'assembly', d: 0.9, z: 9 } ],
      type: [ two(110, 1250, 'and@14.28 it@14.5 builds@14.72', 'the@15.1 whole@15.36 edit@15.72', { s: 96, b: 150, shadow: true, color: '#fff', d: 1.03, third: 'for@16.08 you@16.36', x3: 270 }) ] },
    // 9 ------------------------------------------------------------------- four fast posters
    { id: 'captions', t0: 16.74, t1: 17.34, world: 'dark', in: { dir: 'left', amt: 560, dur: 0.5 }, cam: { vx: -20, vz: 0.04 }, out: { dir: 'up', amt: 520, dur: 0.18 },
      layers: [ ...corner(), micro('1 of 4', 80, 120), { k: 'img', src: 'typew.webp', x: 540, y: 1200, w: 980, d: 1, z: 20, shadow: false, bright: 0.95, sway: [0, 5, 30] }, { k: 'disc', x: 900, y: 820, r: 34, d: 0.8, z: 8 } ],
      type: [ two(250, 430, 'the@16.66', 'captions@16.78', { b: 170, w: 700 }) ] },
    { id: 'cards', t0: 17.34, t1: 17.98, world: 'light', in: { dir: 'up', amt: 600, dur: 0.5 }, cam: { vy: -20, vz: 0.04 }, out: { dir: 'right', amt: 240, dur: 0.18 },
      layers: [ micro('2 of 4', 80, 120), { k: 'circle', x: 540, y: 1180, r: 430, d: 0.6, z: 5, color: 'rgba(211,13,15,.9)', line: 2 },
        ...[0, 1, 2, 3, 4].map((i) => ({ k: 'html', x: 540, y: 1560, d: 1, z: 20 + i, rot: [[17.34, 0], [17.4, 0, 'lin'], [17.75, (i - 2) * 15, 'back']], html: `<div style="width:340px;height:500px;margin-top:-640px;border-radius:26px;background:${i % 2 ? 'linear-gradient(160deg,#1d1b1b,#050505)' : 'linear-gradient(160deg,#fff,#d8d4d4)'};box-shadow:-16px 16px 30px rgba(0,0,0,.35);position:relative;overflow:hidden"><div style="position:absolute;left:50%;top:50%;width:190px;height:190px;border-radius:50%;transform:translate(-50%,-50%);background:var(--red)"></div><div style="position:absolute;left:22px;top:16px;font:800 44px IT;color:${i % 2 ? '#fff' : '#0a0909'}">${i + 1}</div></div>` })) ],
      type: [ two(330, 400, 'the@17.26', 'cards@17.44', { b: 180, w: 700 }) ] },
    { id: '3d', t0: 17.98, t1: 19.06, world: 'dark', in: { dir: 'right', amt: 600, dur: 0.6 }, cam: { vx: 16, vz: 0.05 }, out: { dir: 'down', amt: 560, dur: 0.22 },
      layers: [ ...corner(), micro('3 of 4', 80, 120), { k: 'solid', shape: 'ico', r: 360, x: 540, y: 1180, d: 1, z: 20, speed: 1.7 }, { k: 'solid', shape: 'cube', r: 170, x: 210, y: 1560, d: 1.2, z: 24, speed: -2 }, { k: 'solid', shape: 'octa', r: 140, x: 890, y: 840, d: 0.8, z: 12, speed: 2.2 }, { k: 'disc', x: 860, y: 1580, r: 56, d: 1.1, z: 22 } ],
      type: [ two(250, 330, 'the@17.94 3D@18.08', 'objects@18.36', { b: 170, w: 700 }) ] },
    { id: 'sounds', t0: 19.06, t1: 20.24, world: 'light', in: { dir: 'down', amt: 640, dur: 0.6 }, cam: { vx: 8, vz: 0.03 }, out: { dir: 'zoom', amt: 2.6, dur: 0.28 },
      layers: [ micro('4 of 4', 80, 120), { k: 'disc', x: 640, y: 960, r: 330, d: 0.8, z: 8 }, { k: 'rings', x: 818, y: 1010, t: T(19.06), loud: T(19.44), max: 5.4, n: 7, color: 'rgba(10,9,9,.8)', line: 0.9, d: 0.95, z: 12, o: 0.8 },
        { k: 'img', src: 'gramo.webp', x: 545, y: 1120, w: 960, d: 1, z: 20, bright: 0.74, rot: [[T(19.1), -4], [T(19.4), -4, 'lin'], [T(19.48), -9, 'lin'], [T(19.9), -5, 'out5']], scale: [[T(19.4), 1], [T(19.5), 1.07, 'out5'], [T(19.9), 1.02, 'io3']] }, { k: 'marquee', text: 'SOUND', x: -300, y: 1770, size: 400, blur: 11, v: 190, from: -500, n: 4, d: 1.45, dz: 1.2, z: 70, pulse: T(19.44) } ],
      type: [ two(180, 1050, 'even@19.04', 'the@19.24 sounds@19.44', { s: 100, b: 160, shadow: true, color: '#fff', d: 1.03 }) ] },
    // 10 ------------------------------------------------------------------ three things
    { id: 'three', t0: 20.24, t1: 21.88, world: 'light', face: ROOM, in: { dir: 'zoom', amt: 0.9, dur: 0.5 }, out: { dir: 'left', amt: 200, dur: 0.28 },
      layers: [ micro('remember these', 80, 120, { z: 22 }), { k: 'dots', x: 540, y: 560, r: 480, d: 0.7, z: 7, spin: 12, n: 84 },
        ...[0, 1, 2].map((i) => ({ k: 'html', html: `<div style="width:280px;height:280px;border-radius:50%;background:var(--red);color:#fff;font:800 170px IT;letter-spacing:-.05em;display:flex;align-items:center;justify-content:center">${i + 1}</div>`, x: [170, 540, 910][i], y: [440, 170, 440][i], on: T([21.2, 21.34, 21.48][i]), enter: { k: 0.1, dur: 0.42, ease: 'back' }, d: 1, z: 12 })) ],
      type: [ cap('and@20.2 that@20.34 changes@20.6', 'three@21.18 things@21.48', { x: 170, b: 150, w: 700 }) ] },
    // 11 ------------------------------------------------------------------ imagination
    { id: 'one', t0: 21.88, t1: 22.88, world: 'light', face: ROOM, in: { dir: 'left', amt: 200, dur: 0.5 }, out: { dir: 'left', amt: 200, dur: 0.22 },
      layers: [ micro('one', 78, 130, { style: 'head', size: 46, z: 22 }), { k: 'disc', x: 540, y: 520, r: 400, d: 0.8, z: 8, enter: { k: 0.5, dur: 0.5, ease: 'outExpo' } }, { k: 'dots', x: 540, y: 520, r: 480, d: 0.7, z: 7, spin: 18, n: 84 } ],
      type: [ cap('one,@21.9', 'you@22.44 can@22.54 start@22.72', { x: 170, b: 132 }) ] },
    { id: 'imagine', t0: 22.88, t1: 25.04, world: 'light', in: { dir: 'left', amt: 640, dur: 0.6 }, cam: { vx: -6, vz: 0.018 }, out: { dir: 'up', amt: 760, dur: 0.3 },
      layers: [ micro('one', 78, 112, { style: 'head', size: 46 }), { k: 'roundel', x: 890, y: 118, r: 40, mid: '1', text: 'think bigger · think bigger · ', d: 0, z: 4 }, micro('orbit 1.4 bn km', 1004, 296, { align: 'right', style: '', size: 18 }), { k: 'disc', x: 540, y: 900, r: 350, d: 0.8, z: 8 }, { k: 'dots', x: 560, y: 1080, r: 470, d: 0.7, z: 7, spin: 10, n: 80 }, { k: 'disc', x: 930, y: 1510, r: 44, d: 0.95, z: 10 }, { k: 'cross', x: 140, y: 620, size: 80, spin: 14, d: 0.5, z: 7 },
        { k: 'img', src: 'bust_body.webp', x: 547, y: 1440, w: 760, d: 1, z: 22 }, { k: 'img', src: 'saturn.webp', x: 540, y: 1010, w: 1060, d: 1.02, z: 24, rot: [[22.88, -16], [25.04, -8, 'lin']], sway: [0, 14, 1.8], sx: -10, sy: 20, sb: 20 } ],
      type: [ two(110, 330, 'using@22.86 your@23.12', 'imagination@23.34', { s: 92, b: 178, w: 600, on: T(22.8), third: 'way@24.16 more@24.46', x3: 420, t3: 108 }) ] },
    // 12 ------------------------------------------------------------------ idea
    { id: 'idea', t0: 25.04, t1: 26.34, world: 'dark', face: CUT, in: { dir: 'up', amt: 500, dur: 0.7 }, 
      layers: [ ...corner(), micro('idea no. 041', 80, 120, { z: 22 }), { k: 'img', src: 'bulb.webp', x: 540, y: 250, w: 380, d: 1, z: 10, shadow: false, brightKf: [[T(25.86), 0.34], [T(25.9), 0.9, 'lin'], [T(25.96), 0.4, 'lin'], [T(26.05), 1, 'lin']] }, { k: 'filament', x: 540, y: 122, r: 620, fh: 256, t: T(25.9), z: 12, blend: 'screen', d: 1 } ],
      type: [ cap('because@25.0 when@25.34', 'an@25.58 idea@25.88', { x: 270, b: 170, w: 700 }) ] },
    { id: 'minutes', t0: 26.34, t1: 28.42, world: 'light', cam: { z: [[26.34, 1], [28.42, 1.06, 'lin']], vx: 0 }, out: { dir: 'right', amt: 290, dur: 0.3 },
      layers: [ micro('timer', 78, 112, { style: 'head', size: 46 }), micro('02:00', 1004, 130, { align: 'right', style: 'head', size: 46 }), { k: 'circle', x: 540, y: 1180, r: 452, color: 'rgba(211,13,15,.9)', line: 2, d: 0.82, z: 8 }, { k: 'dots', x: 540, y: 1180, r: 500, d: 0.82, z: 7, n: 60, color: '#1b1818', dot: 3 }, { k: 'pie', x: 540, y: 1180, r: 440, share: [[26.34, 1], [T(26.7), 1, 'lin'], [T(27.9), 0.02, 'io3'], [28.42, 0, 'lin']], d: 0.82, z: 9 },
        { k: 'img', src: 'bulb.webp', x: 540, y: 1190, w: 400, d: 1, z: 20 }, { k: 'filament', x: 540, y: 1054, r: 330, fh: 270, t: 26.2, z: 22, blend: 'screen', d: 1 } ],
      type: [ two(150, 330, 'takes@26.3', 'two@26.68 minutes@27.08', { s: 92, b: 168, w: 600, third: 'to@27.72 try@27.88', x3: 480, t3: 100 }) ] },
    // 13 ------------------------------------------------------------------ two hours
    { id: 'twohours', t0: 28.42, t1: 29.64, world: 'dark', face: CUT, in: { dir: 'right', amt: 560, dur: 0.7 }, cam: { vz: 0.02 }, out: { dir: 'zoom', amt: 2.0, dur: 0.28 },
      layers: [ ...corner(), micro('02:00:00', 80, 120, { z: 22 }), { k: 'img', src: 'watch_face.webp', x: 540, y: 420, w: 1560, d: 1, z: 10, shadow: false, bright: 0.9 }, { k: 'hands', x: 542, y: 586, r: 365, turns: [[28.42, 0], [29.64, 2, 'lin']], base: -18, hbase: 4, d: 1, z: 12 } ],
      type: [ cap('instead@28.42 of@28.72', 'two@28.92 hours@29.06', { x: 190, b: 160, w: 700 }) ] },
    // 14 ------------------------------------------------------------------ give it a try
    { id: 'try', t0: 29.64, t1: 30.88, world: 'light', in: { dir: 'zoom', amt: 0.6, dur: 0.6 }, cam: { vz: 0.04 }, out: { dir: 'left', amt: 260, dur: 0.28 },
      layers: [ micro('anyone\ncan', 78, 112, { style: '', size: 18 }), micro('FIRST\nDRAFT', 112, 214, { style: 'head' }), { k: 'disc', x: 620, y: 1020, r: 330, d: 0.82, z: 8 }, { k: 'dots', x: 540, y: 1180, r: 450, d: 0.7, z: 7, spin: 12, n: 76 }, { k: 'html', x: 540, y: 2300, d: 1, z: 19, html: '<div style="width:1500px;height:1200px;background:#050505"></div>' }, { k: 'img', src: 'chimp.webp', x: 540, y: 1300, w: 1140, d: 1, z: 20, sway: [0, 4, 22] } ],
      type: [ two(150, 470, 'you@29.6 actually@29.76', 'give@30.06 it@30.26 a@30.4 try@30.5', { s: 92, b: 136, w: 500 }) ] },
    // 15 ------------------------------------------------------------------ engaging
    { id: 'two', t0: 30.88, t1: 31.84, world: 'light', face: ROOM, in: { dir: 'left', amt: 200, dur: 0.5 }, out: { dir: 'left', amt: 200, dur: 0.22 },
      layers: [ micro('two', 84, 130, { style: 'head', size: 46, z: 22 }), { k: 'marquee', text: 'VIDEOS', x: 0, y: 300, size: 420, color: '#fff', weight: 800, v: -330, from: -120, n: 4, d: 0.6, z: 8 }, { k: 'disc', x: 540, y: 560, r: 330, d: 0.8, z: 10, on: 31.3, enter: { k: 0.2, dur: 0.4, ease: 'outExpo' } } ],
      type: [ cap('two,@30.82', 'your@31.2 videos@31.4', { x: 220, b: 150, w: 600 }) ] },
    { id: 'engaging', t0: 31.84, t1: 33.46, world: 'dark', in: { dir: 'left', amt: 640, dur: 0.6 }, cam: { vx: -5, vz: 0.015 }, out: { dir: 'up', amt: 760, dur: 0.3 },
      layers: [ ...corner(), micro('two', 84, 130, { style: 'head', size: 46 }), { k: 'img', src: 'magnet.webp', x: 540, y: 900, w: 620, d: 1, z: 30, shadow: false, rot: [[31.84, 84], [33.46, 96, 'lin']] },
        ...Array.from({ length: 11 }, (_, i) => { const a = -0.15 + i * 0.335, x0 = 540 + Math.cos(a) * 760, y0 = 1900 + (i % 3) * 120; const tx = 300 + (i % 5) * 120 + (i % 2) * 20, ty = 1290 + Math.floor(i / 5) * 150 + (i % 2) * 34, t = 31.86 + i * 0.07; return { k: 'eye', ...(i % 2 ? E0 : E1), w: 190, h: 138, zoom: 1.35, seed: i * 3 + 2, stare: T(32.6), z: 20 + i, d: 1, x: [[t, x0], [t + 0.7, tx, 'out5'], [33.46, tx, 'lin']], y: [[t, y0], [t + 0.7, ty, 'out5'], [T(32.6), ty, 'lin'], [T(32.72), ty - 46, 'out5'], [33.46, ty - 46, 'lin']] }; }) ],
      type: [ two(230, 300, 'get@31.8 way@32.04 more@32.3', 'engaging@32.66', { b: 168, w: 700, on: T(31.76) }) ] },
    // 16 ------------------------------------------------------------------ something new
    { id: 'new', t0: 33.46, t1: 34.84, world: 'light', in: { dir: 'up', amt: 900, dur: 0.85 }, cam: { vy: -6, vz: 0.02 }, out: { dir: 'right', amt: 290, dur: 0.22 },
      layers: [ { k: 'circle', x: 540, y: 150, r: 470, d: 0.02, z: 3, line: 1.2 }, { k: 'circle', x: 540, y: 1790, r: 470, d: 0.02, z: 3, line: 1.2 }, hair(540, 1640, 980, 1.2, 0.7), hair(540, 1672, 980, 1.2, 0.7), micro('something new        something new        something new', 220, 1656, { size: 13, d: 0.1, vx: -26 }),
        { k: 'rect', x: 600, y: 960, w: 560, h: 720, d: 0.8, z: 8 }, { k: 'rect', x: 600, y: 960, w: 680, h: 850, fill: 'transparent', line: 3, d: 0.74, z: 7 }, { k: 'pill', text: 'channel +', x: 200, y: 720, d: 0.16, z: 9 },
        { k: 'img', src: 'tv.webp', x: 540, y: 1180, w: 880, d: 1, z: 20 }, { k: 'swap', tube: true, t: 33.5, hold: 0.36, ground: '#dedada', srcs: [{ src: 'helmet.webp', w: 52, y: 14, bg: '#111' }, { src: 'bust.webp', w: 46, y: 12, disc: true }, { src: 'watch_face.webp', w: 48, bg: '#0a0a0a' }, { src: 'diver.webp', w: 13, disc: true }, { src: 'bulb.webp', w: 30, bg: '#0a0a0a' }, { src: 'gramo.webp', w: 84, disc: true }, { src: 'saturn.webp', w: 96, bg: '#050505' }, { src: 'eye1.webp', w: 108 }], ...(() => { const b = tvBox(540, 1180, 880); return { x: b.x, y: b.y, w: b.w * 0.97, h: b.h }; })(), d: 1, z: 21 },
        { k: 'steps', size: 88, x: 600, y: 960, path: [[270, -330], [300, 300], [-270, -330], [-300, 260]], hold: 0.36, d: 0.9, z: 24 } ],
      type: [ two(170, 290, "there's@33.42 something@33.64", 'new@33.88', { b: 170, w: 600, third: 'on@34.22 the@34.38 screen@34.52', x3: 250 }) ] },
    { id: 'new2', t0: 34.84, t1: 36.28, world: 'light', face: ROOM, in: { dir: 'right', amt: 200, dur: 0.5 }, out: { dir: 'right', amt: 200, dur: 0.26 },
      layers: [ micro('something new', 80, 120, { z: 22 }), { k: 'rect', x: 540, y: 480, w: 900, h: 720, d: 0.8, z: 8 }, { k: 'rect', x: 540, y: 480, w: 1000, h: 820, fill: 'transparent', line: 3, d: 0.74, z: 7 },
        { k: 'swap', t: 34.84, hold: 0.24, ground: '#0a0a0a', srcs: [{ src: 'helmet.webp', w: 52, bg: '#111' }, { src: 'watch_face.webp', w: 60, bg: '#eee' }, { src: 'saturn.webp', w: 92, bg: '#050505' }, { src: 'bust.webp', w: 46, bg: '#d30d0f' }, { src: 'bulb.webp', w: 30, bg: '#0a0a0a' }, { src: 'gramo.webp', w: 74, bg: '#eee' }], x: 540, y: 400, w: 780, h: 540, d: 0.9, z: 12 },
        { k: 'steps', size: 88, x: 540, y: 460, path: [[430, -310], [-430, 250], [-430, -310], [430, 250]], hold: 0.24, d: 0.9, z: 14 } ],
      type: [ cap('every@34.78 couple@35.12', 'of@35.38 seconds@35.6', { x: 160, b: 156, w: 600 }) ] },
    // 17 ------------------------------------------------------------------ keep watching
    { id: 'watching', t0: 36.28, t1: 37.86, world: 'dark', in: { dir: 'right', amt: 660, dur: 0.8 }, cam: { vx: 10, vz: 0.05 }, out: { dir: 'down', amt: 700, dur: 0.3 },
      layers: [ ...corner(), micro('row a, seat 1', 80, 120), { k: 'img', src: 'bino.webp', x: 37, y: 1096, w: 2000, d: 1, z: 20, shadow: false, bright: 0.9 }, ...[[243, 1], [837, 5]].map(([x, seed]) => ({ k: 'eye', ...E0, x, y: 1232, w: 290, h: 262, zoom: 1.5, seed: 3, stare: T(37.0), irisOn: T(36.95), z: 22, d: 1, blend: 'screen' })) ],
      type: [ two(140, 380, 'so@36.18 people@36.34', 'keep@36.66 watching@37.0', { b: 130, w: 700 }) ] },
    // 18 ------------------------------------------------------------------ never done before
    { id: 'and3', t0: 37.86, t1: 38.68, world: 'light', face: ROOM, in: { dir: 'zoom', amt: 0.92, dur: 0.4 }, out: { dir: 'zoom', amt: 1.5, dur: 0.18 },
      layers: [ micro('three', 78, 130, { style: 'head', size: 46, z: 22 }), { k: 'disc', x: 540, y: 520, r: 400, d: 0.8, z: 8, enter: { k: 0.5, dur: 0.5, ease: 'outExpo' } }, { k: 'dots', x: 540, y: 520, r: 480, d: 0.7, z: 7, spin: -18, n: 84 } ],
      type: [ cap('and@37.8 three,@37.95', 'you@38.22 can@38.32 make@38.44', { x: 150, b: 130 }) ] },
    { id: 'never', t0: 38.68, t1: 40.96, world: 'light', lamp: { t: 38.7, dur: 0.7, side: 'right' }, in: { dir: 'zoom', amt: 0.6, dur: 0.6 }, cam: { vy: 6, vz: 0.02 }, out: { dir: 'left', amt: 260, dur: 0.28 },
      layers: [ micro('three', 78, 112, { style: 'head', size: 46 }), micro('20 july', 1004, 130, { align: 'right', style: '', size: 18 }), micro('one small\nstep', 78, 640, { style: '', size: 18, d: 0.05 }), { k: 'disc', x: 560, y: 900, r: 380, d: 0.8, z: 8 }, { k: 'dots', x: 540, y: 1120, r: 480, d: 0.7, z: 7, spin: 8, n: 82 }, { k: 'disc', x: 130, y: 1500, r: 40, d: 0.95, z: 10 },
        { k: 'img', src: 'buzz.webp', x: 560, y: 1330, w: 800, d: 1, z: 20, rot: [[38.68, -2], [40.96, 2, 'lin']], sway: [0, 12, 1.5] } ],
      type: [ two(150, 310, 'things@38.64 that@39.08 were@39.36', 'never@39.64 done@40.06', { b: 160, w: 600, on: T(38.6), third: 'before@40.4', x3: 520, t3: 100 }) ] },
    // 19 ------------------------------------------------------------------ a camera angle you never filmed
    { id: 'angle', t0: 40.96, t1: 43.04, world: 'dark', in: { dir: 'left', amt: 640, dur: 0.8 }, cam: { vx: -6, vz: 0.03 }, out: { dir: 'up', amt: 760, dur: 0.3 },
      layers: [ ...corner(), micro('cam b / does not exist', 80, 120), { k: 'swap', x: 620, y: 960, w: 720, h: 470, d: 0.85, z: 12, ground: '#000', srcs: ['angc_front.jpg', 'angc_side.jpg', 'angc_high.jpg', 'angc_roof.jpg', 'angc_spot.jpg', 'angc_blue.jpg'], at: [40.9, 41.5, 41.8, 42.1, 42.4, 42.7] }, { k: 'rect', x: 620, y: 960, w: 752, h: 502, fill: 'transparent', line: 3, d: 0.85, z: 13 },
        { k: 'img', src: 'cine.webp', x: 400, y: 1480, w: 760, d: 1.05, z: 24, shadow: false, rot: -4, sway: [0, 5, 2] }, { k: 'dots', x: 400, y: 1480, r: 430, d: 0.9, z: 8, spin: 24, n: 70 } ],
      type: [ two(150, 330, 'like@40.86 a@41.1 camera@41.28 angle@41.56', 'you@41.86 never@42.04 filmed@42.34', { b: 120, w: 700, s: 80 }) ] },
    // 20 ------------------------------------------------------------------ speed
    { id: 'speed', t0: 43.04, t1: 45.46, world: 'light', face: ROOM, in: { dir: 'zoom', amt: 0.9, dur: 0.5 }, out: { dir: 'left', amt: 200, dur: 0.24 },
      layers: [ micro('mach', 78, 130, { style: 'head', size: 46, z: 22 }), micro('3.2', 1004, 130, { align: 'right', style: 'head', size: 46, z: 22 }), { k: 'disc', x: 540, y: 520, r: 400, d: 0.8, z: 8, enter: { k: 0.4, dur: 0.6, ease: 'outExpo' } }, { k: 'circle', x: 540, y: 520, r: 470, d: 0.6, z: 6, color: '#fff' }, { k: 'circle', x: 540, y: 520, r: 560, d: 0.5, z: 6, color: '#fff' },
        ...Array.from({ length: 12 }, (_, i) => ({ k: 'hair', x: [[T(44.86) + i * 0.02, 1700], [T(45.12) + i * 0.02, -900, 'lin']], y: 120 + i * 64 + (i % 3) * 14, w: 700 - (i % 4) * 120, h: 4, o: 0.9, d: 1.2, z: 16, on: T(44.86) })),
        { k: 'img', src: 'sr71.webp', x: [[43.04, 760], [T(44.8), 660, 'lin'], [T(45.0), 520, 'out3'], [45.46, -700, 'in3']], y: [[43.04, 330], [T(44.8), 300, 'lin'], [45.46, 180, 'in3']], w: 1180, d: 1, z: 18, rot: [[43.04, 5], [45.46, 9, 'lin']] } ],
      type: [ cap('and@43.0 for@43.14 me@43.34', 'the@43.6 biggest@43.84 one@44.26', { x: 140, b: 124, w: 500, off: T(44.6) }), cap('is@44.64', 'speed@44.94', { x: 190, s: 96, b: 230, w: 700, on: T(44.56) }) ] },
    // 21 ------------------------------------------------------------------ you film once
    { id: 'once', t0: 45.46, t1: 46.64, world: 'dark', face: ROOM, in: { dir: 'left', amt: 200, dur: 0.5 }, out: { dir: 'zoom', amt: 1.8, dur: 0.22 },
      layers: [ ...[hair(90, 300, 3, 120, 1), hair(149, 241, 120, 3, 1), hair(990, 300, 3, 120, 1), hair(931, 241, 120, 3, 1), hair(90, 1500, 3, 120, 1), hair(149, 1560, 120, 3, 1), hair(990, 1500, 3, 120, 1), hair(931, 1560, 120, 3, 1)].map((h) => ({ ...h, z: 24 })),
        { k: 'html', html: '<div style="display:flex;align-items:center;gap:14px;font-weight:800;font-size:30px;letter-spacing:.06em;color:#fff"><span style="width:26px;height:26px;border-radius:50%;background:var(--red)"></span>REC 00:01</div>', x: 250, y: 300, d: 0.03, z: 24 } ],
      type: [ cap('you@45.4 film@45.54', 'once@45.74', { x: 300, b: 190, w: 700 }) ] },
    // 22 ------------------------------------------------------------------ Claude edits it
    { id: 'edits', t0: 46.64, t1: 47.36, world: 'light', in: { dir: 'zoom', amt: 0.6, dur: 0.5 }, cam: { vz: 0.05 }, out: { dir: 'right', amt: 300, dur: 0.2 },
      layers: [ micro('timeline', 78, 112, { style: 'head', size: 46 }), { k: 'html', x: 540, y: 1130, d: 1, z: 20, html: '<div class="tl2" style="position:relative;width:1240px;height:620px"></div>', fn: (c, t, s, st, u) => { const b = c.firstChild; if (!b.dataset.ok) { b.dataset.ok = 1; const R = [[0, [0, 190, 330, 560, 700, 980], ['img', '#111', 'img', '#d30d0f', 'img', '#111']], [1, [60, 250, 520, 640, 900], ['#111', '#777', '#111', '#111', '#777']], [2, [0, 300, 420, 760], ['#d30d0f', '#111', '#111', '#777']], [3, [120, 360, 600, 820, 1010], ['#777', '#111', '#111', '#d30d0f', '#111']]]; let n = 0; for (const [r, xs, cs] of R) xs.forEach((x, i) => { const w = (xs[i + 1] ?? 1240) - x - 10, d = document.createElement('div'); const img = cs[i] === 'img'; d.style.cssText = `position:absolute;left:${x}px;top:${r * 158}px;width:${w}px;height:140px;border-radius:10px;box-shadow:-10px 10px 18px rgba(0,0,0,.28);background:${img ? 'url(assets/img/angc_front.jpg) center 22%/cover' : cs[i]}`; d.dataset.n = n++; b.appendChild(d); }); } for (const d of b.children) { const p = u.pr(t, 46.62 + d.dataset.n * 0.018, 0.3, 'out5'); d.style.transform = `translateX(${((1 - p) * (d.dataset.n % 2 ? 700 : -700)).toFixed(1)}px)`; } } },
        { k: 'hair', x: [[46.64, 60], [47.36, 1000, 'lin']], y: 1130, w: 8, h: 760, o: 1, d: 1, z: 30 }, { k: 'disc', x: [[46.64, 60], [47.36, 1000, 'lin']], y: 740, r: 34, d: 1, z: 31 } ],
      type: [ two(250, 400, 'Claude@46.58', 'edits@46.72 it@46.94', { b: 180, w: 600 }) ] },
    // 23 ------------------------------------------------------------------ eclipse
    { id: 'next', t0: 47.36, t1: 50.1, world: 'light', face: { base: 0, glow: [[T(48.42), 0], [T(48.68), 1, 'io3']] }, in: { dir: 'right', amt: 560, dur: 0.7 }, cam: { vz: 0.01 }, groundKf: [[48.5, 0], [48.72, 1, 'io3']],
      layers: [ hair(60, 420, 2, 700, 0.5), hair(1010, 220, 2, 330, 0.5), { k: 'html', html: '<div style="display:flex;align-items:center;gap:10px;font-weight:800"><span style="display:block;width:44px;height:44px;border-radius:50%;background:currentColor"></span><span style="border:3px solid currentColor;padding:5px 14px;font-size:27px;letter-spacing:.02em">2027</span></div>', x: 870, y: 98, d: 0.02, z: 4 }, micro('next / take 02', 90, 100),
        { k: 'disc', x: 540, y: 600, r: 430, d: 0.8, z: 8 }, { k: 'eclipse', x: 540, y: 600, r: 430, a: T(47.85), b: T(48.55), fromX: 900, fromY: -520, d: 0.8, z: 9 },
        { k: 'html', x: 540, y: 1750, d: 1, z: 22, html: '<div style="width:1900px;height:660px;background:linear-gradient(180deg,rgba(6,6,6,0) 0,#060606 170px,#060606 100%)"></div>' } ],
      type: [ cap('and@47.2 you@47.44 move@47.6 on@47.82', 'to@48.0 the@48.12 next@48.26', { x: 140, y: 1200, b: 140, w: 500, third: 'video@48.5', x3: 480, t3: 150, z: 60 }) ] },
  ],
};

// A real 28.6 s faceless Amethyst short (19 posters) on a creator's own voice. Times = T(seconds of the voice).
// To read and borrow from: its phone clips (img/ph/*.jpg, frames of the creator's own videos) are not in the skill.
// Every poster: one big glass object (turning, rendered in Blender) under one big word, like the reference's queen under STRATEGY.
const vo = 0.15, T = (x) => +(x + vo).toFixed(3);                     // T(voice seconds) = video seconds
const ws = (str) => str.trim().split(/\s+/).map((q) => { const em = q.startsWith('*'); if (em) q = q.slice(1); const i = q.lastIndexOf('@'); return [q.slice(0, i).replace(/_/g, ' '), T(parseFloat(q.slice(i + 1))), em]; });
const sans = (str, y, o = {}) => ({ k: 'sans', y, size: o.size || 48, caps: o.caps, x: o.x || 0, align: o.align, words: ws(str), onViolet: o.onViolet, weight: o.weight, color: o.color });
const serif = (str, y, o = {}) => ({ k: 'serif', y, size: o.size || 210, fill: o.fill, x: o.x || 0, align: o.align, sq: o.sq, words: ws(str) });
const blk = (lines, o = {}) => ({ x: o.x ?? 540, y: o.y ?? 0, align: o.align || 'center', z: o.z, d: o.d ?? 1, dz: o.dz, lines });
const pet = (x, y, r, o = {}) => ({ k: 'petal', x, y, r, arms: o.arms || 4, a0: o.a0 ?? 20, blur: o.blur ?? 16, spin: o.spin ?? 5, d: o.d ?? 1.3, z: o.z ?? 30, seed: o.seed || 1, o: o.o, wd: o.wd });
// glass objects: a turntable (art/turn/<name>, 48 frames) when it exists, else the still
const TURN = { zero: 48, gem: 48 };   // turntables rendered in Blender (frames in img/turn/<name>); every other object is a still that drifts and turns in 2D
const glass = (name, x, y, w, o = {}) => ({ k: 'img', ...(TURN[name] && o.still !== true ? { seq: `turn/${name}`, n: TURN[name], f0: o.f0, f1: o.f1, sdur: o.sdur, st: o.st } : { src: `${name}.webp` }),
  x, y, w, z: o.z ?? 14, d: o.d ?? 1, rot: o.rot || 0, float: o.float ?? [12, 1.4, x], blur: o.blur, on: o.on, flip: o.flip, scale: o.scale, vx: o.vx, vy: o.vy, spin: o.spin,
  enter: o.enter === false ? undefined : { t: o.t, y: o.ey ?? 900, x: o.ex ?? 0, r: o.er ?? 0, dur: o.dur || 0.7, ease: 'out5', k: o.ek ?? 0.9, blur: o.mb ?? 26 }, so: o.so ?? 0.16, glowc: o.glowc, glowr: o.glowr });
const glow = (x, y, r, o = {}) => ({ k: 'glow', x, y, r, z: o.z ?? 4, d: o.d ?? 0.9, color: o.color, o: o.o });
const glint = (x, y, t, o = {}) => ({ k: 'glint', x, y, t, r: o.r || 70, every: o.every, dur: o.dur, z: o.z ?? 22, d: o.d ?? 1 });
const phone = (pre, x, y, w, t, o = {}) => ({ k: 'phone', frames: Array.from({ length: 20 }, (_, i) => `ph/${pre}_${String(i + 1).padStart(2, '0')}.jpg`), t, x, y, w, rot: o.rot || 0, z: o.z ?? 12, d: o.d ?? 1, blur: o.blur,
  enter: o.enter === false ? undefined : { t, y: 950, r: (o.rot || 0) * 2, dur: 0.7, blur: 24, k: 0.9 }, float: o.float ?? [10, 1.3, x] });
const PEOPLE = ['people/bust2.webp', 'people/bust1.webp', 'people/bust4.webp', 'people/bust3.webp', 'people/bust5.webp'];   // CC0 photos cut out as silhouettes; the middle one goes violet
const WALK = ['people/walk1.webp', 'people/walk2.webp', 'people/walk3.webp'];
const gridPane = `<div style="position:absolute;inset:0;background:radial-gradient(ellipse 70% 50% at 30% 20%,rgba(255,255,255,.7),rgba(255,255,255,0) 70%),linear-gradient(180deg,#efe3f8,#d9b8f2)"></div>
  <div style="position:absolute;inset:0;background-image:repeating-linear-gradient(0deg,rgba(140,120,170,.55) 0 2px,transparent 2px 76px),repeating-linear-gradient(90deg,rgba(140,120,170,.55) 0 2px,transparent 2px 76px)"></div>`;
const gemPane = `<img src="assets/img/gem.webp" style="position:absolute;left:50%;top:50%;width:86%;transform:translate(-50%,-50%) rotate(34deg)">`;
const wordPane = `<div class="fill-grad" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(34deg) scaleX(.84)"><span class="ch" style="font-family:BM;font-style:italic;font-weight:700;font-size:150px;line-height:1;white-space:nowrap">PREMIUM</span></div>`;

export const PLAN = {
  dur: 28.6, vo, name: 'Amethyst faceless', endWhite: 27.95,
  cues: [[T(11.5), 'boom', {}], [T(15.69), 'shimmer', {}], [T(26.0), 'boom', { gain: 0.8 }]],
  scenes: [
    // 1 hook: out of white, pulling back; two glass play tiles rise and turn under TWO EDITS
    { id: 'hook', t0: 0, t1: T(2.20), in: { z: 1.22, dur: 0.75, white: 0.34 }, cam: { vx: -10, vy: -14 }, grid: { y: [430, 1010] },
      layers: [ glow(540, 1300, 640), glass('play', 360, 1200, 560, { t: T(0.05), rot: -12, er: -30, z: 12, d: 0.9 }), glass('play', 690, 1370, 640, { t: T(0.46), rot: 9, er: 30, float: [12, 1.2, 2] }),
        glint(250, 1080, T(1.25)), glint(800, 1250, T(1.7), { r: 70 }),
        pet(-40, 170, 400, { a0: 35, blur: 18 }), pet(1100, 1820, 440, { a0: 10, blur: 20, seed: 3 }) ],
      type: [ blk([ sans('I@0.06 found@0.22', 0), serif('TWO@0.46 EDITS@0.62', 66, { size: 188 }), sans('online@0.94', 292), sans('I@1.42 really@1.58 *liked@1.82', 352) ], { y: 470 }) ] },
    // 2 the links: a big glass chain link turning, orbit lines drawing on, a soft link in front
    { id: 'links', t0: T(2.20), t1: T(3.68), cam: { vx: 14, vy: -10 }, grid: { y: [430, 1010] },
      layers: [ { k: 'arcs', x: 1250, y: 200, r: 820, a0: 100, a1: 200, d: 0.6, z: 3 }, glow(540, 1300, 600), glass('link', 545, 1300, 920, { t: T(2.3), rot: -6, er: 16 }),
        glint(700, 1080, T(3.1)), pet(-30, 1640, 460, { a0: 60, blur: 14, z: 8, d: 0.8, seed: 2 }),
        glass('link', 1010, 190, 460, { still: true, t: T(2.4), rot: 34, z: 26, d: 1.4, blur: 12, ey: -600, mb: 0, float: [0, 1] }) ],
      type: [ blk([ sans('I@2.26 sent@2.38 *Claude@2.78 the@3.09', 0), serif('LINKS@3.43', 72, { size: 240 }) ], { y: 500 }) ] },
    // 3 his own videos: three phones fan up out of the bottom, each playing one of his faceless edits
    { id: 'videos', t0: T(3.68), t1: T(5.62), cam: { vy: -16 }, grid: { y: [330, 900] },
      layers: [ glow(540, 1320, 650), phone('ecl', 235, 1330, 300, T(3.62), { rot: -13 }), phone('gra', 845, 1330, 300, T(3.85), { rot: 13, float: [10, 1.5, 2] }), phone('ame', 540, 1250, 340, T(4.36), { z: 13 }),
        pet(1090, 160, 380, { a0: 50, blur: 18, seed: 4 }), pet(-20, 1860, 380, { a0: 10, blur: 20, seed: 5 }) ],
      type: [ blk([ sans('now@3.90 it@4.30 edits@4.36 my@4.97 own@5.03', 0), serif('VIDEOS@5.26', 70, { size: 220 }) ], { y: 380 }) ] },
    // 4 the same poster, closer (the reference's second shot): STYLES huge, the side phones big and soft in front
    { id: 'styles', t0: T(5.62), t1: T(6.60), cam: { z: 1.06, vz: 0.04 }, in: { z: 1.12, dur: 0.4, white: 0.16, max: 0.75 }, grid: { y: [380, 1000] },
      layers: [ glow(540, 1350, 650), phone('ame', 540, 1390, 380, T(4.36), { enter: false, z: 13 }),
        phone('ecl', 40, 1420, 470, T(3.62), { enter: false, rot: -13, z: 26, d: 1.2, blur: 9 }), phone('gra', 1040, 1400, 470, T(3.85), { enter: false, rot: 13, z: 26, d: 1.2, blur: 9 }) ],
      type: [ blk([ sans('in@5.71 those@5.82', 0, { size: 54 }), serif('STYLES@6.18', 74, { size: 310, sq: 0.8 }) ], { y: 470, dz: 0 }) ] },
    // 5 tilt down onto the next poster: red DIDN'T, TOUCH THE TIMELINE; the glass cursor hovers and never lands
    { id: 'timeline', t0: T(6.60), t1: T(8.12), in: { dir: 'up', amt: 760, dur: 0.55, white: 0.14, max: 0.7 }, cam: { vy: -10 }, grid: { y: [380, 1020] },
      layers: [ glow(540, 1330, 600), glass('timeline', 540, 1350, 1010, { t: T(6.72), rot: -4 }), glass('cursor', 860, 1060, 230, { t: T(7.0), ey: -300, er: -20, rot: -10, z: 18, float: [18, 2.2, 0] }),
        glint(320, 1250, T(7.7), { r: 60 }), pet(30, 1820, 420, { a0: 25, blur: 18, seed: 6 }) ],
      type: [ blk([ serif("DIDN'T@6.78", 0, { size: 210, fill: 'red' }), sans('touch@6.98 the@7.54', 238, { caps: true, size: 46 }), serif('TIMELINE@7.60', 300, { size: 176 }) ], { y: 360 }) ] },
    // 6 not a single CREDIT: the glass card rises and turns
    { id: 'credit', t0: T(8.12), t1: T(9.84), cam: { vx: -12, vy: -12 }, grid: { y: [430, 1010] },
      layers: [ glow(540, 1300, 620), glass('card', 545, 1310, 880, { t: T(8.1), rot: -10, er: -24 }), glint(330, 1140, T(9.2)), glint(760, 1400, T(9.55), { r: 55 }),
        pet(-30, 160, 380, { a0: 70, blur: 20, seed: 7 }), pet(1100, 1780, 400, { a0: 5, blur: 18, seed: 8 }) ],
      type: [ blk([ sans("didn't@8.30 pay@8.56 for@8.78 a@8.94 single@9.10", 0), serif('CREDIT@9.46', 72, { size: 240 }) ], { y: 480 }) ] },
    // 7 the violet stage (the reference's THEY BUILT STORIES): IT WAS ALL DONE INSIDE / CLAUDE
    { id: 'stage', t0: T(9.84), t1: T(12.0), world: 'violet', grid: false, cam: { vz: 0.022 },
      layers: [ { k: 'stage', x: 0, y: 0, d: 0.6, z: 2, bw: 420, by: 860, py: 1230, t: T(9.86) }, glint(760, 1010, T(11.75), { r: 80, z: 70 }) ],
      type: [ blk([ sans('It@9.89 was@10.16', 0, { caps: true, size: 64, onViolet: true, weight: 600 }), sans('all@10.22 done@10.46', 86, { caps: true, size: 64, onViolet: true, weight: 600 }), sans('inside@10.84', 172, { caps: true, size: 64, onViolet: true, weight: 600 }) ], { y: 470 }),
        blk([ serif('CLAUDE@11.50', 0, { size: 260, fill: 'white', sq: 0.86 }) ], { y: 930, d: 1.15 }) ] },
    // 8 SHOW YOU: the glass cursor glides in and clicks on SHOW, rings ripple out
    { id: 'show', t0: T(12.0), t1: T(13.30), cam: { vx: 12, vy: -12 }, grid: { y: [430, 1010] },
      layers: [ { k: 'arcs', x: -160, y: 1300, r: 940, a0: 282, a1: 342, d: 0.7, z: 3, t: T(12.1) }, glow(540, 1260, 560),
        { k: 'ripple', x: 470, y: 950, r: 240, t: T(12.93), z: 10 },
        { ...glass('cursor', 570, 1300, 500, { t: T(12.05), ey: 700, ex: 300, er: 25, rot: -14, float: [8, 2, 0] }), scale: [[T(12.86), 1], [T(12.94), 0.88, 'out3'], [T(13.08), 1, 'out3']] },
        pet(1090, 1800, 400, { a0: 15, blur: 18, seed: 9 }) ],
      type: [ blk([ sans("I'm@12.08 also@12.27 going@12.51 to@12.75", 0), serif('SHOW@12.91 YOU@13.15', 72, { size: 230 }) ], { y: 470 }) ] },
    // 9 closer: what ACTUALLY, the cursor huge and soft at the side
    { id: 'actually', t0: T(13.30), t1: T(14.15), cam: { z: 1.04, vz: 0.05 }, in: { z: 1.1, dur: 0.35, white: 0.14, max: 0.7 }, grid: { y: [380, 1000] },
      layers: [ glow(540, 1200, 600), glass('cursor', 900, 1400, 760, { enter: false, rot: -14, z: 26, d: 1.25, blur: 11, f0: 30, f1: 47 }), { k: 'arcs', x: -160, y: 1300, r: 940, a0: 282, a1: 342, d: 0.7, z: 3, t: T(12.1) } ],
      type: [ blk([ sans('what@13.35', 0, { size: 54 }), serif('ACTUALLY@13.75', 74, { size: 270, sq: 0.8 }) ], { y: 520, dz: 0 }) ] },
    // 10 PREMIUM: the amethyst gem rises and turns, light glints off it, a soft crystal in front
    { id: 'premium', t0: T(14.15), t1: T(16.28), cam: { vz: 0.03, vy: -10 }, grid: { y: [430, 1010] },
      layers: [ glow(540, 1280, 660, { color: 'rgba(180,100,250,.6)' }), glass('gem', 540, 1280, 880, { t: T(14.25), er: -12, glowc: 'rgba(190,120,255,.4)', glowr: 50 }),
        glint(400, 1160, T(15.0)), glint(700, 1230, T(15.7), { r: 90 }), glint(520, 1380, T(16.0), { r: 55 }),
        glass('crystal', 150, 1650, 420, { still: true, t: T(14.6), z: 26, d: 1.35, blur: 9, rot: -8, ey: 600 }), pet(1100, 260, 360, { a0: 5, blur: 20, seed: 10 }) ],
      type: [ blk([ sans('makes@14.20 these@14.34 edits@14.60 look@15.23', 0), serif('PREMIUM@15.69', 72, { size: 240 }) ], { y: 470 }) ] },
    // 11 EXACTLY how I made them: the poster comes apart into its layers (word, glass, page), labelled
    { id: 'exactly', t0: T(16.28), t1: T(17.92), cam: { vz: 0.03 }, grid: { y: [300, 820] },
      layers: [ glow(540, 1250, 640), { k: 'stack', x: 540, y: 1290, w: 470, h: 600, t: T(16.4), gap: 250, z: 12, panes: [ { html: gridPane, bg: 'transparent' }, { html: gemPane }, { html: wordPane } ] },
        { k: 'dotline', x: 0, y: 0, from: [250, 925], to: [420, 1030], t: T(16.85), z: 40, d: 0 }, { k: 'label', text: 'the word', x: 235, y: 900, align: 'right', t: T(16.82), z: 40, d: 0 },
        { k: 'dotline', x: 0, y: 0, from: [850, 1170], to: [650, 1265], t: T(17.33), z: 40, d: 0 }, { k: 'label', text: 'glass 3D', x: 865, y: 1145, align: 'left', t: T(17.31), z: 40, d: 0 },
        { k: 'dotline', x: 0, y: 0, from: [270, 1640], to: [430, 1560], t: T(17.62), z: 40, d: 0 }, { k: 'label', text: 'grid + light', x: 255, y: 1665, align: 'right', t: T(17.6), z: 40, d: 0 },
        pet(-20, 1840, 380, { a0: 30, blur: 18, seed: 11 }) ],
      type: [ blk([ serif('EXACTLY@16.59', 0, { size: 230 }), sans('how@16.80 I@17.31 made@17.60 them@17.71', 236) ], { y: 330 }) ] },
    // 12 any style YOURS: a row of people rises, the one in the middle in violet
    { id: 'yours', t0: T(17.92), t1: T(20.10), cam: { vz: 0.022, vy: -8 }, grid: { y: [300, 900] },
      layers: [ glow(540, 1500, 640, { color: 'rgba(170,90,240,.5)' }), { k: 'people', src: PEOPLE, x: 540, y: 1950, h: 1000, gap: 300, t: T(17.98), z: 12 },
        { k: 'dotline', x: 0, y: 0, from: [60, 720], to: [430, 1000], t: T(18.4), z: 9, d: 0.8 }, pet(1090, 140, 360, { a0: 50, blur: 18, seed: 12 }) ],
      type: [ blk([ sans('you@18.33 can@18.39 make@18.68 any@18.82 *style@19.13', 0), serif('YOURS@19.59', 72, { size: 250 }) ], { y: 400 }) ] },
    // 13 all the way to THE END: a long stream of people walking away into the distance
    { id: 'end', t0: T(20.10), t1: T(21.15), cam: { vx: 30, vz: 0.02 }, grid: { y: [250, 760] },
      layers: [ { k: 'crowd', x: 0, y: 0, src: WALK, n: 260, t: T(20.1), z: 10, d: 0.85, speed: 0.03, rise: true }, pet(1100, 1850, 420, { a0: 40, blur: 20, seed: 13 }) ],
      type: [ blk([ sans('all@20.35 the@20.48 way@20.59 to@20.70', 0), serif('THE@20.78 END@20.99', 72, { size: 230 }) ], { y: 330, x: 560 }) ] },
    // 14 FOR FREE: the crystal cluster rises and turns, glints
    { id: 'free', t0: T(21.15), t1: T(22.92), cam: { vx: -10, vy: -12 }, grid: { y: [430, 1010] },
      layers: [ glow(540, 1300, 620), glass('crystal', 540, 1290, 740, { t: T(21.12), er: 10 }), glint(470, 1050, T(22.45), { r: 80 }), glint(660, 1260, T(22.7), { r: 55 }),
        pet(-30, 1780, 420, { a0: 40, blur: 18, seed: 14 }), pet(1090, 220, 320, { a0: 0, blur: 20, seed: 15 }) ],
      type: [ blk([ sans('how@21.82 to@21.89 do@22.03 this@22.19', 0), serif('FOR@22.42 FREE@22.59', 72, { size: 240 }) ], { y: 470 }) ] },
    // 15 ANTIGRAVITY: the glass objects float up, turning, nothing falls
    { id: 'antigravity', t0: T(22.92), t1: T(24.18), grid: { y: [380, 980] },
      layers: [ glow(540, 1300, 620),
        { ...glass('gem', 300, 1360, 380, { still: true, enter: false, rot: -14, float: [0, 1] }), vy: -95, spin: 7 }, { ...glass('card', 790, 1230, 420, { enter: false, rot: 16, float: [0, 1] }), vy: -120, spin: -5 },
        { ...glass('play', 560, 1620, 360, { enter: false, rot: 8, float: [0, 1] }), vy: -140, spin: 4 }, { ...glass('zero', 830, 1700, 330, { still: true, enter: false, rot: -8, float: [0, 1] }), vy: -110, spin: -4 },
        { ...glass('crown', 840, 1820, 360, { enter: false, rot: -10, z: 26, d: 1.35, blur: 7, float: [0, 1] }), vy: -170, spin: 7 },
        { ...glass('crystal', 160, 1820, 360, { enter: false, rot: 12, z: 26, d: 1.35, blur: 9, float: [0, 1] }), vy: -150, spin: -6 } ],
      type: [ blk([ sans('with@22.98', 0, { size: 54 }), serif('ANTIGRAVITY@23.21', 74, { size: 172, sq: 0.8 }) ], { y: 520 }) ] },
    // 16 + 17 one fast poster each: NO CARD, NO SUBSCRIPTION
    { id: 'nocard', t0: T(24.18), t1: T(24.62), grid: { y: [380, 980] }, in: { z: 1.12, dur: 0.3, white: 0.12, max: 0.7 },
      layers: [ glow(540, 1260, 560), glass('card', 540, 1260, 680, { t: T(24.2), rot: -10, dur: 0.35, ey: 500, f0: 20, f1: 30 }), { k: 'strike', x: 540, y: 1260, w: 760, rot: -18, t: T(24.42), z: 20 } ],
      type: [ blk([ serif('*NO@24.28 CARD@24.35', 0, { size: 240 }) ], { y: 560 }) ] },
    { id: 'nosub', t0: T(24.62), t1: T(25.48), grid: { y: [380, 980] }, in: { z: 1.12, dur: 0.3, white: 0.12, max: 0.7 }, cam: { vz: 0.05 },
      layers: [ glow(540, 1050, 560), pet(-10, 1650, 480, { a0: 35, blur: 14, seed: 16 }), pet(1090, 250, 340, { a0: 0, blur: 20, seed: 17 }),
        glass('link', 560, 1420, 600, { t: T(24.66), rot: -6, dur: 0.4, f0: 10, f1: 30 }), { k: 'strike', x: 560, y: 1420, w: 680, rot: -18, t: T(25.0), z: 20 } ],
      type: [ blk([ serif('NO@24.70', 0, { size: 220, fill: 'red' }), serif('SUBSCRIPTION@25.08', 232, { size: 150, sq: 0.78 }) ], { y: 440 }) ] },
    // 18 literally ZERO DOLLARS: the glass $0 rises and turns
    { id: 'zero', t0: T(25.48), t1: T(26.95), cam: { vy: -12 }, grid: { y: [430, 1010] },
      layers: [ glow(540, 1300, 660, { color: 'rgba(180,100,250,.6)' }), glass('zero', 540, 1310, 900, { t: T(25.45), er: -14, glowc: 'rgba(190,120,255,.35)', glowr: 46, sdur: 1.6 }),
        glint(360, 1180, T(26.6), { r: 80 }), pet(-30, 180, 380, { a0: 30, blur: 18, seed: 18 }), pet(1100, 1820, 420, { a0: 10, blur: 20, seed: 19 }) ],
      type: [ blk([ sans('literally@25.55', 0), serif('ZERO@26.00 DOLLARS@26.54', 72, { size: 172, sq: 0.8 }) ], { y: 470 }) ] },
    // 19 the end: the same poster closer, ZERO DOLLARS bleeding off the edges, then the page washes to white
    { id: 'zero2', t0: T(26.95), t1: 28.6, cam: { z: 1.04, vz: 0.035 }, in: { z: 1.1, dur: 0.4, white: 0.14, max: 0.7 }, grid: { y: [380, 1000] },
      layers: [ glow(540, 1350, 700, { color: 'rgba(180,100,250,.6)' }), glass('zero', 540, 1390, 1080, { still: true, enter: false, glowc: 'rgba(190,120,255,.35)', glowr: 50, rot: [[T(26.95), 0], [28.6, -4]] }),
        glint(330, 1230, T(27.25), { r: 100 }), glint(780, 1420, T(27.6), { r: 70 }) ],
      type: [ blk([ serif('ZERO@26.00 DOLLARS@26.54', 0, { size: 200, sq: 0.78 }) ], { y: 560, dz: 0 }) ] },
  ],
};

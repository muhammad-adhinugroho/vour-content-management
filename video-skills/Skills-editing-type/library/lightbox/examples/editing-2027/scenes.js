/* A real 55 s Lightbox short, to read and borrow from (its own clips are not in the skill: the tile names come from work/sprites.json). Every time is a spoken word's time from work/words.json. */
import { root, W, H, DUR, el, svg, each, rev, text, words, label, select, pen, tile, cutout, scene, split, face, faceReturn, dimRoom, bigWord,
  reelsRow, captions, stack, glass, grid, rings, leaf, loops, cue, prog, eOut, eIO, eIn, eBack, lerp, clamp, smooth, SPR, start, ACC } from './lightbox.js';
import { obj, stopwatch, bulb } from './objects.js';

export function edit(words_) {
  /* ---- 0-6: hook on the face ---- */
  stack([{ html: 'This is how I see', it: true, size: 78, t: 0.03, gap: 48 }, { html: 'the future of editing', size: 102, t: 0.86 }], { out: 3.46, y: 1196 });
  bigWord('2027', { s: 2.58, e: 3.44, y: 262, size: 400, hit: -1 });
  reelsRow(['apple', 'canvas', 'zombies', 'graphite', 'roblox', 'canvas2', 'jensen'], { s: 4.86, e: 6.3, y: 120, w: 318, h: 520, speed: 120 });

  /* ---- 6.1-10.5: what an edit used to cost (receipt) ---- */
  { const s = 6.06, e = 10.56, g = scene({ s, e, inn: 'circle', out: 'blur', ground: 'spot', gopt: { shadow: 'window', cy: 47 } });
    text(g, 'you needed', { cls: 'it', y: 372, size: 104, t: 6.2 });
    grid(g, { cy: 800, r: 560, t: 6.25 });
    // the printer
    // the printer stands under the paper: the header comes out first and rides up, each item prints on its word
    const pr = el(g, 'abs', { left: '190px', top: '440px', width: '700px', height: '1000px' });
    rev(pr, 6.12, { y: 60, blur: 14, s: 0.94, dur: 0.4 });
    const paperClip = el(pr, 'abs', { left: '75px', top: 0, width: '550px', height: '922px', overflow: 'hidden' });
    const paper = el(paperClip, 'abs rcpt', { left: 0, top: 0, width: '550px', height: '980px' });
    paper.innerHTML = `<div class="rh">ONE EDIT</div><div class="rs">before AI</div><div class="rl"></div>
      <div class="ri"><b>After Effects</b><i>1&times;</i></div><div class="ri"><b>Hours</b><i>a lot</i></div><div class="ri"><b>Skills</b><i>a lot</i></div>
      <div class="rl"></div><div class="rt"><b>TOTAL</b><i>too much</i></div><div class="bar"></div>`;
    el(pr, 'abs prn', { left: 0, top: '876px', width: '700px', height: '136px' }, '<div class="slot"></div><div class="led"></div>');
    const stops = [[6.22, 236], [6.79, 350], [7.98, 458], [9.81, 566], [10.14, 740]];
    each((t) => { let v = 40; stops.forEach(([at, h], i) => { const prev = i ? stops[i - 1][1] : 40; if (t >= at) v = lerp(prev, h, eOut(prog(t, at, 0.26))); }); paper.style.transform = `translateY(${(922 - v).toFixed(1)}px)`; });
    stops.forEach(([at], i) => cue(at, 'paper', i ? 0 : -3));
    label(g, 'a lot of skills', { y: 1590, size: 108, t: 9.72 });
  }
  faceReturn(10.56);

  /* ---- 12.8-16: what most people do (dark glass) ---- */
  { const c = glass({ s: 12.66, e: 15.98, y: 1180, h: 424 });
    c.inn.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><span class="ghead">What most people do</span><span class="pill">3 steps</span></div>`;
    const rows = [['Cut their mistakes', 12.84, 118], ['Add some captions', 14.08, 212], ['Post it', 15.5, 306]];
    rows.forEach(([h, t, y], i) => {
      const r = el(c.inn, 'grow', { top: y + 'px' }, `<span class="gnum">0${i + 1}</span><span class="gtx">${h}</span>`);
      rev(r, t, { y: 24, blur: 9 }); cue(t, 'click');
      const nx = rows[i + 1] ? rows[i + 1][1] : 99; const n = r.querySelector('.gnum'), x = r.querySelector('.gtx');
      each((tt) => { const on = tt < nx; n.style.color = on ? ACC : '#6d7172'; x.style.color = on ? '#fff' : '#7f8384'; });
    });
    const btn = el(c.inn, 'abs', { right: '42px', top: '300px', font: "700 30px 'InterTight'", color: '#fff', padding: '12px 30px', borderRadius: '14px', background: 'rgba(255,255,255,.14)' }, 'Post');
    rev(btn, 15.5, { y: 20 }); cue(15.66, 'click', 3);
    each((t) => { const p = Math.sin(Math.PI * prog(t, 15.62, 0.2)); btn.style.scale = (1 - 0.12 * p).toFixed(3); btn.style.background = t > 15.7 ? ACC : 'rgba(255,255,255,.14)'; });
  }

  /* ---- 16-18.5: on the face, the raw clip flies behind the head into Claude ---- */
  {
    const burst = `<svg width="{s}" height="{s}" viewBox="-50 -50 100 100"><g stroke="{c}" stroke-width="8.6" stroke-linecap="round">${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a, i) => { const r = (i % 2 ? 37 : 42); return `<line x1="0" y1="0" x2="${(Math.cos(a * Math.PI / 180) * r).toFixed(1)}" y2="${(Math.sin(a * Math.PI / 180) * r).toFixed(1)}"/>`; }).join('')}</g></svg>`;
    const B = (z, c) => burst.replaceAll('{s}', z).replace('{c}', c), bh = document.getElementById('behind');
    const ic = el(bh, 'abs', { left: '736px', top: '150px', width: '310px', height: '310px', borderRadius: '76px', background: 'linear-gradient(150deg,#e58b6c,#d06a48)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 34px 60px rgba(60,20,10,.4), inset 0 2px 0 rgba(255,255,255,.35)' }, B(196, '#fff'));
    rev(ic, 16.98, { s: 0.6, y: 120, out: 18.5, dur: 0.4 }); cue(17.0, 'pop');
    each((t) => { ic.style.scale = (1 + 0.12 * Math.sin(Math.PI * prog(t, 18.1, 0.26))).toFixed(3); ic.style.rotate = (6 * Math.sin(Math.PI * prog(t, 18.1, 0.3))).toFixed(2) + 'deg'; });
    const cv = tile(bh, 'canvas', { x: 34, y: 120, w: 262, h: 466, r: 28, cls: 'reel' });
    SPR.raw && (cv.style.backgroundImage = `url(${SPR.raw.url})`);
    each((t) => { const a = eBack(prog(t, 17.4, 0.4)), b = eIn(prog(t, 17.8, 0.36)); const on = t >= 17.4 && b < 1; cv.style.visibility = on ? 'visible' : 'hidden'; cv.style.transform = `translate(${(lerp(-380, 0, a) + lerp(0, 720, b)).toFixed(1)}px,${lerp(0, -50, b).toFixed(1)}px) rotate(${(-6 + 6 * b).toFixed(2)}deg) scale(${lerp(1, 0.2, b).toFixed(3)})`; });
    cue(17.4, 'whooshS'); cue(17.85, 'whooshS', -2); cue(18.12, 'pop', 1);
  }
  /* ---- 18.5-20.9: it builds the whole EDIT ---- */
  { const s = 18.44, e = 21.2, g = scene({ s, e, inn: 'circle', out: 'none', ground: 'clean', gopt: { cy: 46 } });
    leaf(g, 'br');
    text(g, 'it builds the whole', { cls: 'it', y: 640, size: 104, t: 18.56 });
    cutout(g, 'EDIT', { y: 880, size: 452, t: 18.66, fill: 19.42, tiles: ['canvas', 'teal', 'apple', 'zombies', 'apple', 'roof', 'side', 'canvas'], cols: 4, rows: 2 });
    cue(19.44, 'hit', 0); cue(18.62, 'riser', -3);
    text(g, 'for you', { cls: 'bd', y: 1156, size: 128, t: 20.06 });
    pen(g, { line: [385, 1234, 700, 1228], t: 20.24, dur: 0.35, width: 8 });
  }

  /* ---- 20.9-24.4: the timeline fills up, split with the face ---- */
  { const s = 20.9, e = 24.75, sp = split({ s: 20.95, e: 24.28, panel: 960, faceY: 735, dur: 0.5 }), g = scene({ s, e, inn: 'white', out: 'none', ground: 'clean', gopt: { cy: 26 }, drift: 0 }); sp.hold(g);
    loops(g, { t: 21.0, h: 960, br: false }).style.transform = 'translate(-52px,-40px)';
    const heads = [['the', 'captions', 20.95, 21.58], ['the', 'cards', 21.66, 22.26], ['the', '3D objects', 22.36, 23.4], ['even the', 'sounds', 23.48, null]];
    heads.forEach(([a, b, t, o]) => { text(g, a, { cls: 'it', y: 78, size: 70, t, out: o, rev: { outDur: 0.12 } }); text(g, b, { cls: 'bd', y: 172, size: 124, t: t + 0.05, out: o, rev: { outDur: 0.12 } }); });
    pen(g, { circle: { cx: 540, cy: 180, rx: 250, ry: 84 }, t: 24.0, dur: 0.3, width: 7 });
    const win = el(g, 'abs tlw', { left: '70px', top: '278px', width: '940px', height: '690px', transformOrigin: '50% 0', scale: '0.92' });
    rev(win, 20.98, { y: 70, blur: 16, s: 0.96, dur: 0.36 });
    win.innerHTML = `<div class="tlh"><i></i><i></i><i></i><span>my-video.mp4</span></div><div class="ruler">${[...Array(10)].map((_, i) => `<span style="left:${190 + i * 78}px">0:${String(i * 5).padStart(2, '0')}</span>`).join('')}</div>`;
    const tracks = [['Captions', 21.0, 170], ['Cards', 21.7, 296], ['3D objects', 22.42, 422], ['Sounds', 23.6, 548]];
    tracks.forEach(([n, t, y], k) => {
      const row = el(win, 'abs', { left: 0, top: y + 'px', width: '940px', height: '104px' }); el(row, 'abs trk', { left: '24px', top: 0, width: '892px', height: '104px' });
      const lb = el(row, 'abs trl', { left: '44px', top: '36px' }, n); const lane = el(row, 'abs', { left: '190px', top: '14px', width: '712px', height: '76px' });
      rev(lb, t, { y: 14, blur: 6 }); cue(t, 'click');
      const clip = (x, w, i, html, css = {}) => { const d = el(lane, 'abs tlc', { left: x + 'px', top: 0, width: w + 'px', height: '76px', ...css }, html); rev(d, t + 0.05 + i * 0.06, { y: 26, blur: 8, dur: 0.2 }); if (i % 2) cue(t + 0.05 + i * 0.06, 'tick', -6); return d; };
      if (k === 0) ['This is', 'how I', 'see', 'the', 'future', 'of edits', '2027'].forEach((w, i) => clip(i * 102, 96, i, `<b style="font:700 24px InterTight;color:#fff">${w}</b>`, { background: '#1b1b1b' }));
      if (k === 1) [0, 1, 2, 3].forEach((i) => clip([10, 190, 400, 560][i], [150, 180, 130, 150][i], i, '', { background: 'linear-gradient(140deg,#15181a,#596062)', border: '2px solid rgba(255,255,255,.4)' }));
      if (k === 2) ['graphite', 'apple', 'graphite2', 'jensen'].forEach((n2, i) => { const d = clip([60, 230, 420, 590][i], [130, 150, 130, 118][i], i, ''); tile(d, n2, { x: 0, y: 0, w: [130, 150, 130, 118][i], h: 76, r: 10 }); });
      if (k === 3) { const R = [...Array(89)].map((_, i) => 8 + 60 * Math.abs(Math.sin(i * 0.9) * Math.sin(i * 0.23 + 1) * (0.5 + 0.5 * Math.sin(i * 2.7))));
        const wv = el(lane, 'abs', { left: 0, top: 0, width: '712px', height: '76px' }); wv.innerHTML = `<svg width="712" height="76">${R.map((h, i) => `<rect x="${i * 8}" y="${38 - h / 2}" width="5" height="${h}" rx="2.5"/>`).join('')}</svg>`; const rs = [...wv.querySelectorAll('rect')];
        each((tt) => rs.forEach((r, i) => { const p = eOut(prog(tt, t + i * 0.007, 0.16)); r.style.transform = `scaleY(${p.toFixed(3)})`; r.style.transformOrigin = '0 38px'; r.setAttribute('fill', tt > 24.02 + i * 0.003 ? ACC : '#1b1b1b'); })); }
    });
    const ph = el(win, 'abs', { left: '190px', top: '120px', width: '4px', height: '560px', background: ACC, borderRadius: '2px', zIndex: 5 }, `<div style="position:absolute;left:-11px;top:-12px;width:26px;height:26px;border-radius:7px;background:${ACC}"></div>`);
    each((t) => { ph.style.left = lerp(190, 900, eIO(prog(t, 21.0, 3.4))).toFixed(1) + 'px'; }); rev(ph, 21.1, { y: 0 });
  }
  { bigWord('THREE', { s: 25.3, e: 26.22, y: 304, size: 318 }); }

  /* ---- 26.3-29.6: the bulb switches on over the head ---- */
  { const bh = document.getElementById('behind');
    const halo = el(bh, 'abs', { left: '130px', top: '-205px', width: '820px', height: '820px', background: 'radial-gradient(circle, rgba(255,72,46,.62) 0%, rgba(255,90,60,.26) 36%, rgba(255,120,90,0) 68%)' });
    each((t) => { const q = t < 27.94 || t > 29.75 ? 0 : t < 27.99 ? 0.7 : t < 28.04 ? 0.2 : clamp((t - 28.04) / 0.14); halo.style.opacity = q.toFixed(3); });
    obj(bh, { x: 540, y: 222, size: 545, t: 26.9, out: 29.8, s: 26.8, e: 29.8, rev: { y: 260, dur: 0.6 }, shadow: '0 24px 26px rgba(0,0,0,.3)', build: bulb({ onAt: 27.94, inAt: 26.85 }) });
    cue(26.92, 'whooshS'); cue(27.94, 'click', 4); cue(27.98, 'hit', -4);
    label(document.getElementById('caps'), 'way more', { y: 1262, size: 108, t: 28.56, out: 29.5 });
  }
  /* ---- 29.6-34.5: two minutes, not two hours (stopwatch) ---- */
  { const s = 29.62, e = 34.46, g = scene({ s, e, inn: 'circle', out: 'blur', ground: 'spot', gopt: { shadow: 'blind', cy: 50, seed: 21 } });
    text(g, 'when an idea takes', { cls: 'it', y: 300, size: 96, t: 30.08 });
    label(g, 'two minutes', { y: 430, size: 132, t: 31.72, dur: 0.4 });
    grid(g, { cy: 900, r: 600, t: 29.8 });
    const hand = (t) => 60 * eIO(prog(t, 31.75, 0.95)) + (t > 33.86 ? 3600 * eIO(prog(t, 33.86, 0.6)) : 0);
    obj(g, { x: 540, y: 945, size: 860, t: 29.78, s, e, build: stopwatch({ inAt: 29.75, press: 31.66, hand, wedge: (t) => ({ red: 60 * eIO(prog(t, 31.75, 0.95)), full: prog(t, 33.9, 0.5) * 3 }) }) });
    cue(31.68, 'click', 4); for (let i = 0; i < 8; i++) cue(31.8 + i * 0.11, 'tick', -3); for (let i = 0; i < 9; i++) cue(33.9 + i * 0.05, 'tick', -5);
    text(g, 'instead of', { cls: 'it', y: 1400, size: 92, t: 33.42 });
    text(g, 'two hours', { cls: 'bd', y: 1520, size: 146, t: 33.86 });
    pen(g, { line: [232, 1526, 852, 1512], t: 34.04, dur: 0.28, width: 12 });
  }
  faceReturn(34.46);
  reelsRow(['graphite', 'canvas', 'roblox', 'apple', 'zombies', 'jensen', 'canvas2'], { s: 36.3, e: 38.36, y: 120, w: 318, h: 520, speed: 110 });

  /* ---- 38.5-43: something new on the screen (glass, retention line) ---- */
  { const c = glass({ s: 38.5, e: 42.98, y: 1150, h: 500 });
    c.inn.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><span class="ghead">Retention</span><span class="pill">Two</span></div>`;
    const hl = (h, t, o) => { const d = el(c.inn, 'abs', { left: '42px', top: '92px', font: "750 50px 'InterTight'", letterSpacing: '-.03em', color: '#fff', whiteSpace: 'nowrap' }, h); rev(d, t, { out: o, y: 22, blur: 9, outDur: 0.12 }); return d; };
    hl('Something new on the screen', 38.86, 40.1); hl('every couple of seconds', 40.2, 41.6); hl(`people <span style="color:#ff4a3f">keep watching</span>`, 41.7, null);
    const px = (p) => 42 + p * 780, py = (p) => 420 - 92 * (0.55 + 0.45 * Math.cos(p * 2.2)) - 16 * Math.sin(p * 21) * (0.6 + 0.4 * Math.sin(p * 7)) - 60 * p * p; const pts = []; for (let i = 0; i <= 120; i++) pts.push([px(i / 120), py(i / 120)]);
    const L = svg(c.inn, `<defs><linearGradient id="rg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="rc"><rect x="0" y="0" width="0" height="500"/></clipPath></defs>
      <g stroke="#fff" stroke-opacity=".07">${[270, 340, 410].map((y) => `<line x1="42" x2="822" y1="${y}" y2="${y}"/>`).join('')}</g>
      <g clip-path="url(#rc)"><path d="${smooth(pts)} L822 470 L42 470 Z" fill="url(#rg)"/><path id="rl" d="${smooth(pts)}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>
      <circle id="rd2" r="26" fill="#ff4a3f" opacity=".25"/><circle id="rd" r="11" fill="#fff"/>`, {}, 864, 500);
    const rc = L.querySelector('#rc rect'), rd = L.querySelector('#rd'), rd2 = L.querySelector('#rd2'), rl = L.querySelector('#rl');
    const P = (t) => clamp((t - 38.9) / 3.75);
    each((t) => { const p = P(t); rc.setAttribute('width', px(p)); [rd, rd2].forEach((d) => { d.setAttribute('cx', px(p)); d.setAttribute('cy', py(p)); }); rd2.setAttribute('r', 22 + 9 * Math.sin(t * 9)); rl.setAttribute('stroke', t > 42.38 ? '#ff4a3f' : '#fff'); c.edge.style.opacity = t > 42.38 ? 1 : 0.8; });
    ['canvas', 'apple', 'graphite', 'zombies', 'roblox'].forEach((n, i) => { const p = 0.1 + i * 0.19, t0 = 38.9 + p * 3.75, X = px(p), Y = py(p); const d = el(c.inn, 'abs', { left: X - 33 + 'px', top: Y - 138 + 'px', width: '66px', height: '117px' }); tile(d, n, { x: 0, y: 0, w: 66, h: 117, r: 10, off: i, cls: 'card3' }); rev(d, t0, { y: 34, blur: 8, s: 0.6, dur: 0.26 }); cue(t0, 'pop', -2); });
    cue(42.38, 'hit', -5);
  }

  /* ---- 43-46: on the face ---- */
  bigWord('NEVER', { s: 45.1, e: 45.92, y: 304, size: 318 });
  /* ---- 46-48.3: the panel drops in: angles you never filmed ---- */
  { const s = 45.95, sp = split({ s: 45.97, e: 48.12, panel: 930, faceY: 705, from: 'top', dur: 0.46 }), e = 48.6;
    const box = scene({ s, e, inn: 'none', out: 'none', ground: 'clean', gopt: { cy: 24 }, drift: 0 }); sp.hold(box);
    loops(box, { t: 46.2, h: 930, br: false }).style.transform = 'translate(-52px,-40px)';
    text(box, 'like a', { cls: 'it', y: 108, size: 76, t: 46.32 }); text(box, 'camera angle', { cls: 'bd', y: 208, size: 128, t: 46.74 });
    const cards = [['front', 'filmed', 46.3], ['side', '', 47.06], ['teal', '', 47.3], ['roof', '', 47.54]];
    cards.forEach(([n, tag, t], i) => {
      const x = 54 + i * 248, d = el(box, 'abs', { left: x + 'px', top: '318px', width: '228px', height: '390px' });
      tile(d, n, { x: 0, y: 0, w: 228, h: 390, r: 24, off: i * 0.6, cls: 'card3' }); rev(d, t, { y: 50, blur: 12, s: 0.9, rot: i ? 4 : -4, dur: 0.3 }); cue(t, i ? 'pop' : 'click');
      if (i) { const o = el(d, 'abs fill', { borderRadius: '24px', border: `5px solid ${ACC}` }); each((tt) => { o.style.opacity = eOut(prog(tt, 47.62 + i * 0.05, 0.2)).toFixed(2); }); }
      else el(d, 'abs', { left: '14px', bottom: '14px', font: "650 24px 'InterTight'", color: '#fff', background: 'rgba(0,0,0,.66)', padding: '7px 15px', borderRadius: '10px' }, 'filmed');
    });
    label(box, 'you never filmed', { x: 540, y: 814, size: 88, t: 47.38, dur: 0.4 });
  }

  /* ---- 48.5-51.3: speed (own footage, own colour) ---- */
  bigWord('SPEED', { s: 50.5, e: 51.34, y: 304, size: 318 });
  /* ---- 51.1-54.9: film once, Claude edits, next video ---- */
  bigWord('ONCE', { s: 51.46, e: 52.16, y: 304, size: 356 });
  bigWord('CLAUDE', { s: 52.22, e: 53.98, y: 334, size: 264 });
  bigWord('NEXT', { s: 54.08, e: 56, y: 304, size: 372 });

  /* ---- captions everywhere else ---- */
  captions(words_, [[0, 3.55], [6.02, 10.62], [12.62, 16.02], [18.4, 24.52], [28.5, 29.56], [29.56, 34.5], [38.46, 43.04], [45.95, 48.5]]);
  start();
}

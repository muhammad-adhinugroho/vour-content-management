// Page-level runtime tests: the real composition in headless Chrome, driven through window.__va.renderAt.
// Slow; skipped unless VA_RENDER=1. Also holds the face-crop behaviour test (a non frame-sized take).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync, copyFileSync, createReadStream } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const va = join(HERE, '..', 'scripts', 'va.mjs');
const FFMPEG = existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const skip = process.env.VA_RENDER !== '1' && 'set VA_RENDER=1 to run the page tests';

const ok = (...args) => execFileSync('node', [va, ...args], { encoding: 'utf8' });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.png': 'image/png', '.json': 'application/json' };

function serve(dir) {
  const server = createServer((req, res) => {
    const file = join(dir, normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, ''));
    if (!existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)));
}

let chrome;
/** Load comp/index.html plus a probe module in headless Chrome; the probe sets window.__probe(result). */
async function probe(proj, body, [w, h] = [1080, 1920]) {
  const comp = join(proj, 'comp');
  const html = readFileSync(join(comp, 'index.html'), 'utf8').replace('</body>',
    `<script type="module">
const q = (s) => document.querySelector(s);
const cs = (s) => getComputedStyle(q(s));
const until = async (f) => { for (let i = 0; i < 2000 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); };
const done = (x) => { const p = document.createElement('pre'); p.id = 'va-probe'; p.textContent = JSON.stringify(x); document.body.appendChild(p); };
try {
  await until(() => window.__timelines && window.__timelines.main);
  done(await (async () => { ${body} })());
} catch (e) { done({ error: String(e && e.stack || e) }); }
</script>\n</body>`);
  writeFileSync(join(comp, 'probe.html'), html);
  const server = await serve(comp);
  try {
    const url = `http://127.0.0.1:${server.address().port}/probe.html`;
    // async: the static server lives in this process, so a sync spawn would deadlock it
    const r = await new Promise((res) => {
      const p = spawn(chrome, ['--headless', '--no-sandbox', '--hide-scrollbars', '--mute-audio', `--window-size=${w},${h}`,
        '--virtual-time-budget=30000', '--dump-dom', url]);
      let stdout = '', stderr = '';
      p.stdout.on('data', (d) => { stdout += d; });
      p.stderr.on('data', (d) => { stderr += d; });
      const kill = setTimeout(() => p.kill('SIGKILL'), 120_000);
      p.on('close', () => { clearTimeout(kill); res({ stdout, stderr }); });
    });
    const m = /<pre id="va-probe">([\s\S]*?)<\/pre>/.exec(r.stdout);
    assert.ok(m, `probe produced no result:\n${r.stderr.slice(-2000)}`);
    const out = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
    assert.equal(out.error, undefined, out.error);
    return out;
  } finally { server.close(); }
}

function gray(png, crop) {
  return execFileSync(FFMPEG, ['-v', 'error', '-i', png, '-vf', `crop=${crop},format=gray`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
    { maxBuffer: 64 * 1024 * 1024 });
}
const mean = (b) => b.reduce((s, v) => s + v, 0) / b.length;
const meanAbsDiff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };

/** Set plan.faceX and build. The 16:9 stand-in talk.mp4 fails build's size guard, so build runs on the framed clip
 *  `new` made and the stand-in goes back in afterwards (face.js alone must crop it). */
function setFaceX(proj, x) {
  const f = join(proj, 'comp', 'assets', 'plan.js');
  const talk = join(proj, 'comp', 'assets', 'media', 'talk.mp4');
  writeFileSync(f, readFileSync(f, 'utf8').replace(/"faceX": [0-9.]+/, `"faceX": ${x}`));
  copyFileSync(join(proj, 'work', 'talk-framed.mp4'), talk);
  ok('build', proj);
  copyFileSync(join(proj, 'work', 'talk-wide.mp4'), talk);
}

let root, proj, projFg, fgSnap, projFace;
const snaps = {};
const cvSnaps = {};
before(() => {
  if (skip) return;
  chrome = execFileSync('npx', ['hyperframes', 'browser', 'path'], { encoding: 'utf8' }).trim().split('\n').at(-1);
  root = mkdtempSync(join(tmpdir(), 'va-page-'));
  proj = join(root, 'p');
  const take = join(root, 'take.mp4');
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=s=1920x1080:r=30:d=20',
    '-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=20', '-t', '20', '-c:v', 'libx264', '-preset', 'ultrafast',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', take]);
  ok('new', '--example', proj, '--mode', 'talk', '--format', 'v', '--take', take);
  // a take that is NOT frame-sized: 16:9 pixels in the 9:16 page, so only face.js's cover + position can crop it
  copyFileSync(join(proj, 'comp', 'assets', 'media', 'talk.mp4'), join(proj, 'work', 'talk-framed.mp4'));
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-i', take, '-an', '-c:v', 'copy', join(proj, 'work', 'talk-wide.mp4')]);
  for (const x of [0.2, 0.8]) {
    setFaceX(proj, x);
    ok('snap', proj, '7');
    snaps[x] = join(root, `face-${x}.png`);
    copyFileSync(join(proj, 'work', 'snap', 'at-7s.png'), snaps[x]);
  }
  setFaceX(proj, 0.2);

  // a second project whose lightbox beat has a speaker cut-out and a list: a stand-in matte (VP9 + alpha, opaque blue
  // box at x 270-810, y 1100-1800, transparent elsewhere), wired in the way `va matte` does it (beat.fg + build)
  projFg = join(root, 'fg');
  ok('new', '--example', projFg, '--mode', 'talk', '--format', 'v', '--take', take);
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=black@0.0:s=1080x1920:r=30:d=4,format=rgba',
    '-f', 'lavfi', '-i', 'color=c=0x2050c0:s=540x700:r=30:d=4,format=rgba',
    '-filter_complex', '[0][1]overlay=270:1100:format=auto,format=yuva420p', '-t', '4',
    '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0', '-b:v', '0', '-crf', '40', '-deadline', 'realtime', '-cpu-used', '8',
    join(projFg, 'comp', 'assets', 'media', 'fg_0.webm')]);
  const pf = join(projFg, 'comp', 'assets', 'plan.js');
  writeFileSync(pf, readFileSync(pf, 'utf8').replace('"subject": "none",',
    '"subject": "cutout",\n      "fg": "assets/media/fg_0.webm",\n      "list": ["Baca repo", "Tulis tes", "Kirim PR"],'));
  ok('build', projFg);
  ok('snap', projFg, '11');
  fgSnap = join(root, 'fg-11.png');
  copyFileSync(join(projFg, 'work', 'snap', 'at-11s.png'), fgSnap);

  // canvas: the end of the line draw-in (beat 4 starts at 13, the line takes 0.6 s)
  ok('snap', proj, '13.65');
  cvSnaps.drawn = join(root, 'cv-13.65.png');
  copyFileSync(join(proj, 'work', 'snap', 'at-13.65s.png'), cvSnaps.drawn);
  // a third project whose canvas beat (13-17) has face: true: the speaker until 15, the proof after
  projFace = join(root, 'cvface');
  ok('new', '--example', projFace, '--mode', 'talk', '--format', 'v', '--take', take);
  const pc = join(projFace, 'comp', 'assets', 'plan.js');
  writeFileSync(pc, readFileSync(pc, 'utf8').replace('"asset": "assets/media/proof.png",', '"asset": "assets/media/proof.png",\n      "face": true,'));
  ok('build', projFace);
  ok('snap', projFace, '14,16');
  for (const t of [14, 16]) { cvSnaps['face' + t] = join(root, `cvface-${t}.png`); copyFileSync(join(projFace, 'work', 'snap', `at-${t}s.png`), cvSnaps['face' + t]); }
});
after(() => { if (root && !process.env.VA_KEEP) rmSync(root, { recursive: true, force: true }); });

test('face beat: #talk is object-fit cover at faceX*100% 50%, hidden on other registers', { skip }, async () => {
  const r = await probe(proj, `
    const { renderAt } = window.__va;
    renderAt(7); const face = [cs('#talk').objectFit, cs('#talk').objectPosition, cs('#talk').opacity];
    renderAt(3); const graphite = cs('#talk').opacity;
    return { face, graphite };`);
  assert.deepEqual(r.face, ['cover', '20% 50%', '1']);
  assert.equal(r.graphite, '0');
});

test('face beat of a 16:9 take in 9:16: faceX moves the crop, no letterbox bars', { skip }, () => {
  const L = 'iw*0.1:ih:0:0', R = 'iw*0.1:ih:iw*0.9:0';
  assert.ok(meanAbsDiff(gray(snaps[0.2], L), gray(snaps[0.8], L)) > 10, 'left column identical for faceX 0.2 and 0.8');
  assert.ok(meanAbsDiff(gray(snaps[0.2], R), gray(snaps[0.8], R)) > 10, 'right column identical for faceX 0.2 and 0.8');
  for (const png of Object.values(snaps)) {
    for (const crop of ['iw:ih*0.08:0:0', 'iw:ih*0.08:0:ih*0.92']) assert.ok(mean(gray(png, crop)) > 20, `letterbox bar at ${crop} in ${png}`);
  }
});

test('caption chunk on a face beat is visible only on [on, off), words reveal in order, k words in the accent', { skip }, async () => {
  const r = await probe(proj, `
    const { renderAt, PLAN } = window.__va;
    const c = PLAN.caps[2];
    const state = (t) => { renderAt(t); const cap = q('#caps .cap');
      return { display: cap ? getComputedStyle(cap).display : 'none', visible: cap ? getComputedStyle(cap).visibility : 'hidden',
        words: cap ? [...cap.querySelectorAll('.cw')].map((w) => [w.textContent, Number(getComputedStyle(w).opacity), getComputedStyle(w).color]) : [] }; };
    return { c, before: state(c.on - 0.05), at: state(c.on + 0.01),
      steps: c.words.map(([, wt]) => state(wt + 0.15)), last: state(c.off - 0.01), off: state(c.off), accent: PLAN.accent };`);
  const { c } = r;
  assert.equal(r.before.display, 'none');
  assert.equal(r.off.display, 'none', 'chunk still shown at off');
  assert.equal(r.last.display, 'block');
  r.steps.forEach((s, i) => {
    assert.equal(s.display, 'block');
    const shown = s.words.filter(([, o]) => o > 0.99).length;
    assert.equal(shown, i + 1, `after word ${i} expected ${i + 1} words shown`);
    s.words.forEach(([, o], j) => { if (j > i) assert.equal(o, 0, `word ${j} visible before its time`); });
  });
  const hex = r.accent.replace('#', '');
  const accentRgb = `rgb(${parseInt(hex.slice(0, 2), 16)}, ${parseInt(hex.slice(2, 4), 16)}, ${parseInt(hex.slice(4), 16)})`;
  r.last.words.forEach(([text, , color], i) => {
    if (c.words[i][2] === 'k') assert.equal(color, accentRgb, `${text} not in accent`);
    else assert.notEqual(color, accentRgb, `${text} wrongly in accent`);
  });
});

test('caption: Graphite talking-head look on face beats, none on stage beats (graphite, lightbox, canvas)', { skip }, async () => {
  const r = await probe(proj, `
    const { renderAt } = window.__va;
    const look = (t) => { renderAt(t); const cap = q('#caps .cap'); const s = cap && getComputedStyle(cap);
      if (!cap || s.display === 'none' || s.visibility === 'hidden') return null;
      const b = cap.getBoundingClientRect(); const k = cap.querySelector('.cw.k'); const ks = k && getComputedStyle(k);
      return { fontFamily: s.fontFamily, fontSize: s.fontSize, fontWeight: s.fontWeight, color: s.color, background: s.backgroundColor,
        textShadow: s.textShadow, letterSpacing: s.letterSpacing, centreY: Math.round(b.top + b.height / 2), centreX: Math.round(b.left + b.width / 2),
        lines: cap.querySelectorAll('.cap-line').length,
        k: k && { fontFamily: ks.fontFamily, color: ks.color, textShadow: ks.textShadow } }; };
    return { face0: look(0.9), face: look(6.5), graphite: look(2.5), lightbox: look(10), canvas: look(14) };`);
  for (const reg of ['graphite', 'lightbox', 'canvas']) assert.equal(r[reg], null, `caption shown on ${reg}`);
  for (const reg of ['face0', 'face']) {
    const c = r[reg];
    assert.ok(c, `no caption on ${reg}`);
    assert.equal(c.background, 'rgba(0, 0, 0, 0)', 'no pill behind the caption');
    assert.equal(c.color, 'rgb(255, 255, 255)');
    assert.equal(c.fontWeight, '800');
    assert.match(c.fontFamily, /PJS/);
    assert.match(c.textShadow, /rgba\(0, 0, 0, 0\.45\)/, 'Graphite soft shadow');
    assert.ok(Math.abs(parseFloat(c.letterSpacing) + 0.035 * parseFloat(c.fontSize)) < 0.2, `letter-spacing ${c.letterSpacing}`);
    assert.ok(Math.abs(c.centreY - 1920 * 0.6) <= 2, `${reg} caption centred at y ${c.centreY}, not 0.60 H`);
    assert.ok(Math.abs(c.centreX - 540) <= 2);
    assert.match(c.k.fontFamily, /Kaushan/, 'keyword in the signature script');
    assert.equal(c.k.color, 'rgb(255, 81, 69)', 'keyword in the accent');
    // the glow is color-mix() of the accent: Chrome serialises it as color(srgb 1 0.3176 0.2706 / a) for #ff5145
    assert.match(c.k.textShadow, /color\(srgb 1 0\.317\d* 0\.270\d* \/ 0\.95\) 0px 0px 6px/, 'glow made from the accent');
  }
  assert.equal(r.face0.fontSize, r.face.fontSize, 'one caption size across chunks');
});

test('canvas face: true shows the caption in the face half only', { skip }, async () => {
  const r = await probe(projFace, `
    const { renderAt } = window.__va;
    const on = (t) => { renderAt(t); const cap = q('#caps .cap'); return !!cap && getComputedStyle(cap).display !== 'none' && getComputedStyle(cap).visibility !== 'hidden'; };
    return { face: on(14), proof: on(15.5) };`);
  assert.equal(r.face, true);
  assert.equal(r.proof, false);
});

test('face beats draw no headline; stage headlines show the lead from the card start, the keyword on its word', { skip }, async () => {
  const r = await probe(proj, `
    const { renderAt } = window.__va;
    const hl = (t) => { renderAt(t); const op = (s) => [...document.querySelectorAll('#headline ' + s + ' .hw')].map((w) => Number(getComputedStyle(w).opacity));
      return { any: !!q('#headline .hl'), lead: op('.hl-lead'), key: op('.hl-key') }; };
    return { face0: hl(0.6), face: hl(6.2), graphite: hl(1.3 + 0.25), lightbox: hl(9 + 0.25), canvas: hl(13 + 0.25),
      graphiteKey: hl(2.1 + 0.3), graphiteStart: hl(1.3) };`);
  assert.equal(r.face0.any, false, 'face beat renders a headline');
  assert.equal(r.face.any, false, 'face beat renders a headline');
  for (const reg of ['graphite', 'lightbox', 'canvas']) {
    assert.ok(r[reg].lead.length > 0, `${reg} lead`);
    r[reg].lead.forEach((o) => assert.ok(o > 0.99, `${reg} lead word opacity ${o} at on + 0.25 s`));
    r[reg].key.forEach((o) => assert.equal(o, 0, `${reg} keyword shown before its word`));
  }
  assert.ok(r.graphiteStart.lead[0] < 0.01, 'the title fades in, it does not pop');
  r.graphiteKey.key.forEach((o) => assert.ok(o > 0.99, 'graphite keyword after its word'));
});

test('one keyword shade on every light stage (--accent-key-light), the pure accent on the caption keyword and the CTA', { skip }, async () => {
  const r = await probe(proj, `
    const { renderAt, PLAN } = window.__va;
    const key = (t) => { renderAt(t); return getComputedStyle(q('#headline .hl-key')).color; };
    const capK = (t) => { renderAt(t); const k = q('#caps .cap .cw.k'); return k && getComputedStyle(k).color; };
    const token = getComputedStyle(q('#root')).getPropertyValue('--accent-key-light').trim();
    const out = { token, graphite: key(3), lightbox: key(11), canvas: key(15), capOnFace: capK(6.5) };
    renderAt((PLAN.cta.on + PLAN.cta.off) / 2);
    const cta = q('#caps .cta'); const b = cta.getBoundingClientRect();
    out.cta = getComputedStyle(cta).backgroundColor; out.ctaDisplay = getComputedStyle(cta).display; out.ctaY = Math.round(b.top + b.height / 2);
    return out;`);
  assert.equal(r.token, '#de483e', 'accentOn(#ff5145, #dcdcdc, 3.0)');
  for (const reg of ['graphite', 'lightbox', 'canvas']) assert.equal(r[reg], 'rgb(222, 72, 62)', `${reg} keyword`);
  assert.equal(r.capOnFace, 'rgb(255, 81, 69)', 'caption keyword on the take stays the pure accent');
  assert.equal(r.cta, 'rgb(255, 81, 69)');
  assert.equal(r.ctaDisplay, 'block', 'CTA shown on its (face) beat');
  assert.ok(Math.abs(r.ctaY - 1920 * 0.8) <= 2, `CTA pill at y ${r.ctaY}, not 0.80 H`);
});

test('at an exact beat boundary exactly one register is mounted and the previous one is unmounted', { skip }, async () => {
  const r = await probe(proj, `
    const { createRuntime } = await import('./assets/runtime.js');
    const { PLAN } = window.__va;
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:0;top:0;width:1080px;height:1920px;visibility:hidden';
    host.innerHTML = '<div id="stage"></div><video id="talk"></video><div id="subject"></div><div id="glwrap"><canvas id="gl"></canvas></div><div id="headline"></div><div id="caps"></div>';
    document.body.appendChild(host);
    const log = []; const live = new Set();
    const spy = (name) => ({ name,
      mount(b) { const i = PLAN.beats.indexOf(b); live.add(i); log.push('mount ' + i); return { i }; },
      render(b, st) { log.push('render ' + st.i); },
      unmount(b, st) { live.delete(st.i); log.push('unmount ' + st.i); } });
    const regs = Object.fromEntries([...new Set(PLAN.beats.map((b) => b.register))].map((n) => [n, spy(n)]));
    const rt = createRuntime({ root: host, plan: PLAN, registers: regs });
    await rt.ready;
    const b1 = PLAN.beats[1].on;
    rt.renderAt(b1 - 0.01); log.length = 0;
    rt.renderAt(b1); const atBoundary = [...log]; const liveAt = [...live];
    log.length = 0; rt.renderAt(PLAN.beats[3].on); const jump = [...log]; const liveJump = [...live];
    return { atBoundary, liveAt, jump, liveJump };`);
  assert.deepEqual(r.atBoundary, ['unmount 0', 'mount 1', 'render 1']);
  assert.deepEqual(r.liveAt, [1]);
  assert.deepEqual(r.jump, ['unmount 1', 'mount 3', 'render 3']);
  assert.deepEqual(r.liveJump, [3]);
});

test('seeking 7 → 2 → 7 (and 6 → 12 → 6) gives identical DOM', { skip }, async () => {
  const r = await probe(proj, `
    const { renderAt } = window.__va;
    const ser = () => JSON.stringify({ stage: q('#stage').outerHTML, headline: q('#headline').innerHTML, caps: q('#caps').innerHTML,
      talk: [cs('#talk').opacity, cs('#talk').objectFit, cs('#talk').objectPosition], glwrap: cs('#glwrap').display });
    const run = (a, b) => { renderAt(a); const x = ser(); renderAt(b); const mid = ser(); renderAt(a); return [x, mid, ser()]; };
    return { s7: run(7, 2), s6: run(6, 12) };`);
  for (const [first, mid, again] of [r.s7, r.s6]) {
    assert.notEqual(mid, first, 'probe seek did not change the frame');
    assert.equal(again, first);
  }
});

test('graphite beat: seeking a → b → a gives identical DOM and identical WebGL pixels', { skip }, async () => {
  const r = await probe(proj, `
    const { renderAt } = window.__va;
    const hash = async () => { const d = new TextEncoder().encode(q('#gl').toDataURL('image/png'));
      return [...new Uint8Array(await crypto.subtle.digest('SHA-256', d))].map((x) => x.toString(16).padStart(2, '0')).join(''); };
    const ser = async () => JSON.stringify({ stage: q('#stage').outerHTML, headline: q('#headline').innerHTML,
      glwrap: q('#glwrap').getAttribute('style'), talk: cs('#talk').opacity, gl: await hash() });
    const run = async (a, b) => { renderAt(a); const x = await ser(); renderAt(b); const mid = await ser(); renderAt(a); return [x, mid, await ser()]; };
    return { inBeat: await run(2.2, 4.6), viaFace: await run(3.15, 7), viaFirst: await run(4.6, 0.5) };`);
  for (const [first, mid, again] of [r.inBeat, r.viaFace, r.viaFirst]) {
    assert.notEqual(mid, first, 'probe seek did not change the frame');
    assert.equal(again, first);
  }
});

test('graphite beat: the 3D layer draws an object, hides the take, and the browser object list matches GRAPHITE_OBJECTS', { skip }, async () => {
  const { GRAPHITE_OBJECTS } = await import('../lib/graphite-objects.mjs');
  const r = await probe(proj, `
    const { renderAt } = window.__va;
    renderAt(3.15);
    const gl = q('#gl'); const c = document.createElement('canvas'); c.width = gl.width; c.height = gl.height;
    const g = c.getContext('2d'); g.drawImage(gl, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    let filled = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 8) filled++;
    const { graphiteObjects } = await import('./assets/graphite3d.js');
    const glwrapShown = cs('#glwrap').display; const talk = cs('#talk').opacity;
    renderAt(7); const glwrapOnFace = cs('#glwrap').display;
    return { filled: filled / (px.length / 4), graphiteObjects, glwrapShown, talk, glwrapOnFace };`);
  assert.ok(r.filled > 0.05, `3D canvas only ${(r.filled * 100).toFixed(1)} % drawn`);
  assert.equal(r.glwrapShown, 'block');
  assert.equal(r.talk, '0');
  assert.equal(r.glwrapOnFace, 'none');
  assert.deepEqual(r.graphiteObjects, GRAPHITE_OBJECTS);
});

test('WebGL is created only when a register in the plan declares uses3D', { skip }, async () => {
  const r = await probe(proj, `
    const { createRuntime } = await import('./assets/runtime.js');
    const { PLAN } = window.__va;
    const host = () => { const h = document.createElement('div'); h.style.cssText = 'position:absolute;left:0;top:0;width:1080px;height:1920px;visibility:hidden';
      h.innerHTML = '<div id="stage"></div><video id="talk"></video><div id="subject"></div><div id="glwrap"><canvas id="gl"></canvas></div><div id="headline"></div><div id="caps"></div>';
      document.body.appendChild(h); return h; };
    const seen = async (uses3D) => { let three; const reg = { name: 'x', uses3D, init(ctx) { three = ctx.three; }, mount() { return null; }, render() {} };
      const regs = Object.fromEntries([...new Set(PLAN.beats.map((b) => b.register))].map((n) => [n, reg]));
      await createRuntime({ root: host(), plan: PLAN, registers: regs }).ready; return three === null ? 'none' : typeof three?.renderer; };
    return { flat: await seen(false), threeD: await seen(true) };`);
  assert.equal(r.flat, 'none');
  assert.equal(r.threeD, 'object');
});

/** Serialised visible state plus a hash of the WebGL canvas, for seek-purity checks. */
const SER = `
    const sha = async (str) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)))].map((x) => x.toString(16).padStart(2, '0')).join('');
    const ser = async () => JSON.stringify({ stage: await sha(q('#stage').outerHTML), headline: q('#headline').outerHTML,
      list: [...document.querySelectorAll('.lb-list')].map((n) => n.outerHTML),
      fg: [...document.querySelectorAll('video.fg')].map((v) => [v.id, v.style.opacity]),
      glwrap: q('#glwrap').getAttribute('style'), talk: [cs('#talk').opacity, q('#talk').style.maskImage], gl: await sha(q('#gl').toDataURL('image/png')) });
    const run = async (a, b) => { renderAt(a); const x = await ser(); renderAt(b); const mid = await ser(); renderAt(a); return [x, mid, await ser()]; };`;

test('lightbox beat: seeking a → b → a gives identical DOM and identical WebGL pixels', { skip }, async () => {
  const r = await probe(proj, `
    const { renderAt } = window.__va;
    ${SER}
    return { viaGraphite: await run(11, 2), viaFace: await run(11, 7), inBeat: await run(12.5, 9.2), wipe: await run(9.2, 12.5) };`);
  for (const [name, [first, mid, again]] of Object.entries(r)) {
    assert.notEqual(mid, first, `${name}: probe seek did not change the frame`);
    assert.deepEqual(JSON.parse(again), JSON.parse(first), name);
  }
});

test('lightbox beat: the 3D layer draws the hero, the take shows only during the circle wipe', { skip }, async () => {
  const { LIGHTBOX_OBJECTS } = await import('../lib/lightbox-objects.mjs');
  const r = await probe(proj, `
    const { renderAt } = window.__va;
    renderAt(11);
    const gl = q('#gl'); const c = document.createElement('canvas'); c.width = gl.width; c.height = gl.height;
    const g = c.getContext('2d'); g.drawImage(gl, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    let filled = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 8) filled++;
    const { lightboxObjects } = await import('./assets/lightbox3d.js');
    const at11 = { glwrap: cs('#glwrap').display, talk: cs('#talk').opacity, mask: q('#talk').style.maskImage, clip: q('#headline').style.clipPath };
    renderAt(9.2);
    const wipe = { talk: cs('#talk').opacity, mask: q('#talk').style.maskImage, clip: q('#headline').style.clipPath };
    renderAt(7);
    const face = { talk: cs('#talk').opacity, mask: q('#talk').style.maskImage, clip: q('#headline').style.clipPath, glwrap: cs('#glwrap').display };
    return { filled: filled / (px.length / 4), lightboxObjects, at11, wipe, face };`);
  assert.ok(r.filled > 0.05, `3D canvas only ${(r.filled * 100).toFixed(1)} % drawn`);
  assert.deepEqual(r.lightboxObjects, LIGHTBOX_OBJECTS);
  assert.deepEqual(r.at11, { glwrap: 'block', talk: '0', mask: '', clip: '' });
  assert.equal(r.wipe.talk, '1');
  assert.match(r.wipe.mask, /radial-gradient\(/);
  assert.match(r.wipe.clip, /circle\(/);
  assert.deepEqual(r.face, { talk: '1', mask: '', clip: '', glwrap: 'none' });
});

test('lightbox with beat.fg and beat.list: the cut-out clip and glass cards show only on the beat, seeks stay pure', { skip }, async () => {
  const r = await probe(projFg, `
    const { renderAt } = window.__va;
    const fg = () => q('#fg-3');
    const look = () => ({ fg: fg() ? [fg().className, cs('#fg-3').opacity, fg().muted, fg().dataset.start, fg().dataset.duration] : null,
      cards: [...document.querySelectorAll('.lb-list .lb-card')].map((c) => [c.querySelector('.lb-tx').textContent, getComputedStyle(c).visibility, Number(getComputedStyle(c).opacity)]),
      // the cut-out sits over the 3D layer and under the headline
      order: fg() ? [fg().previousElementSibling?.id, Number(cs('#fg-3').zIndex)] : null });
    renderAt(11); const on = look();
    renderAt(9.5); const early = look();
    renderAt(7); const off = look();
    ${SER}
    const pure = [await run(11, 7), await run(11, 2), await run(10.2, 12.7)];
    // a page without the declared clip (no build since matte): mount creates the same element
    fg().remove(); renderAt(7); renderAt(11); const made = look();
    return { on, early, off, pure, made };`);
  assert.deepEqual(r.on.fg, ['clip fg', '1', true, '9', '4']);
  assert.deepEqual(r.on.cards, [['Baca repo', 'visible', 1], ['Tulis tes', 'visible', 1], ['Kirim PR', 'visible', 1]]);
  assert.deepEqual(r.on.order, ['glwrap', 3]);
  assert.deepEqual(r.early.cards.map((c) => c[1]), ['visible', 'hidden', 'hidden']);
  assert.equal(r.off.fg[1], '0');
  assert.deepEqual(r.off.cards, []);
  for (const [first, mid, again] of r.pure) {
    assert.notEqual(mid, first, 'probe seek did not change the frame');
    assert.equal(again, first);
  }
  assert.deepEqual(r.made.fg, ['clip fg', '1', true, '9', '4']);
  assert.deepEqual(r.made.order, ['glwrap', 3]);
});

test('lightbox cut-out is composited in the HyperFrames snapshot: the matte over the stage, transparent elsewhere', { skip }, () => {
  const rgb = (crop) => {
    const b = execFileSync(FFMPEG, ['-v', 'error', '-i', fgSnap, '-vf', `crop=${crop},format=rgb24`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
      { maxBuffer: 64 * 1024 * 1024 });
    const m = [0, 0, 0];
    for (let i = 0; i < b.length; i += 3) for (let k = 0; k < 3; k++) m[k] += b[i + k];
    return m.map((v) => v / (b.length / 3));
  };
  // below the list cards, inside the matte's opaque box: the matte colour (0x2050c0)
  const [r, g, b] = rgb('400:150:340:1600');
  assert.ok(b > 150 && r < 70 && g < 110, `cut-out region is rgb(${r.toFixed(0)}, ${g.toFixed(0)}, ${b.toFixed(0)}), not the matte`);
  // outside the box the matte is transparent: the white stage shows
  const side = rgb('160:150:890:1600');
  assert.ok(Math.min(...side) > 190, `stage beside the cut-out is rgb(${side.map((v) => v.toFixed(0)).join(', ')})`);
});

test('a lightbox beat in a 16:9 plan is refused by the runtime with a clear error', { skip }, async () => {
  const r = await probe(proj, `
    const { createRuntime } = await import('./assets/runtime.js');
    const regs = {};
    for (const n of ['face', 'screen', 'graphite', 'lightbox', 'canvas']) regs[n] = (await import('./assets/registers/' + n + '.js')).default;
    const { PLAN } = window.__va;
    const host = document.createElement('div');
    host.innerHTML = '<div id="stage"></div><video id="talk"></video><div id="subject"></div><div id="glwrap"><canvas id="gl"></canvas></div><div id="headline"></div><div id="caps"></div>';
    document.body.appendChild(host);
    try { createRuntime({ root: host, plan: { ...PLAN, format: 'h' }, registers: regs }); return { threw: null }; }
    catch (e) { return { threw: String(e.message) }; }`);
  assert.match(r.threw ?? '', /beat 3: register "lightbox" has no 16:9 layout; run va build/);
});

// ------------------------------------------------------------------ canvas (beat 4 of the example plan, 13-17 s)
/** Visible canvas state: stage DOM hash, headline, talk, plus pixel hashes of the paper canvas and the rasterised line. */
const CV_SER = `
    const sha = async (str) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)))].map((x) => x.toString(16).padStart(2, '0')).join('');
    const linePixels = async () => {
      const svg = q('.cv-line'); if (!svg) return null;
      const path = svg.querySelector('path'); const pc = getComputedStyle(path);
      const c = svg.cloneNode(true); const cp = c.querySelector('path');
      cp.setAttribute('stroke', pc.stroke); cp.setAttribute('stroke-dashoffset', pc.strokeDashoffset); cp.removeAttribute('style');
      c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c));
      await img.decode();
      const cv = document.createElement('canvas'); cv.width = 540; cv.height = 960;
      const g = cv.getContext('2d'); g.drawImage(img, 0, 0, 540, 960);
      return [cs('.cv-line').visibility, await sha(cv.toDataURL('image/png'))];
    };
    const ser = async () => JSON.stringify({ stage: await sha(q('#stage').outerHTML), stageStyle: q('#stage').getAttribute('style'),
      headline: q('#headline').outerHTML, talk: [cs('#talk').opacity, cs('#talk').objectFit, cs('#talk').objectPosition],
      paper: q('.cv-paper') ? await sha(q('.cv-paper').toDataURL('image/png')) : null, line: await linePixels(),
      proof: q('.cv-proof') ? [q('.cv-proof').getAttribute('style'), q('.cv-proof img')?.complete, q('.cv-proof img')?.naturalWidth] : null });
    const run = async (a, b) => { renderAt(a); const x = await ser(); renderAt(b); const mid = await ser(); renderAt(a); return [x, mid, await ser()]; };`;

test('canvas beat: seeking a → b → a (mid-draw included) gives identical DOM, paper and line pixels', { skip }, async () => {
  const r = await probe(proj, `
    const { renderAt } = window.__va;
    ${CV_SER}
    return { viaFace: await run(15, 7), midDrawViaGraphite: await run(13.3, 2), midDrawInBeat: await run(13.3, 16.5),
      viaLightbox: await run(13.45, 11), endViaFirst: await run(16.9, 0.5) };`);
  for (const [name, [first, mid, again]] of Object.entries(r)) {
    assert.notEqual(mid, first, `${name}: probe seek did not change the frame`);
    assert.deepEqual(JSON.parse(again), JSON.parse(first), name);
  }
  const s = JSON.parse(r.midDrawInBeat[0]);
  assert.equal(s.line[0], 'visible');
  assert.equal(s.proof[1], true, 'proof image not decoded on mount');
  assert.equal(s.proof[2], 1080, 'proof image is the 1080 px wide proof.png');
});

test('canvas beat: the guide line draws over 0.6 s and ends at the keyword; the take is hidden', { skip }, async () => {
  const r = await probe(proj, `
    const { renderAt } = window.__va;
    const at = (t) => { renderAt(t); const p = q('.cv-line path'); const L = p.getTotalLength();
      return { vis: cs('.cv-line').visibility, off: parseFloat(getComputedStyle(p).strokeDashoffset), L, talk: cs('#talk').opacity,
        stroke: getComputedStyle(p).stroke, bg: cs('#stage').backgroundColor }; };
    const s0 = at(13), s1 = at(13.3), s2 = at(13.6), s3 = at(16);
    renderAt(16);
    const p = q('.cv-line path'); const end = p.getPointAtLength(p.getTotalLength());
    const key = q('.hl-key').getBoundingClientRect(); const lead = q('.hl-lead');
    return { s0, s1, s2, s3, end: [end.x, end.y], key: [key.left, key.right, key.top, key.bottom],
      keyColor: getComputedStyle(q('.hl-key')).color, keyFont: getComputedStyle(q('.hl-key')).fontFamily, keyStyle: getComputedStyle(q('.hl-key')).fontStyle,
      leadColor: getComputedStyle(lead).color, accent: getComputedStyle(q('#root')).getPropertyValue('--accent').trim() };`);
  assert.equal(r.s0.vis, 'hidden');
  assert.ok(Math.abs(r.s1.off / r.s1.L - 0.5) < 0.02, `mid-draw dashoffset ${r.s1.off} of ${r.s1.L}`);
  assert.ok(r.s2.off < 0.5 && r.s3.off < 0.5, 'line not fully drawn at 0.6 s');
  for (const s of [r.s1, r.s2, r.s3]) { assert.equal(s.talk, '0'); assert.equal(s.vis, 'visible'); assert.equal(s.bg, 'rgb(238, 236, 240)'); }
  assert.equal(r.s3.stroke, 'rgb(255, 81, 69)', 'the line is in the project accent');
  // the end point sits just right of the keyword (9:16), vertically inside it
  const [x, y] = r.end; const [kl, kr, kt, kb] = r.key;
  assert.ok(x > kr && x < kr + 70, `line ends at x ${x.toFixed(0)}, keyword right edge ${kr.toFixed(0)}`);
  assert.ok(y > kt && y < kb, `line ends at y ${y.toFixed(0)}, keyword ${kt.toFixed(0)}-${kb.toFixed(0)}`);
  assert.equal(r.accent, '#ff5145');
  assert.equal(r.keyColor, 'rgb(222, 72, 62)', 'keyword: --accent-key-light, the one light-stage keyword shade');
  assert.match(r.keyFont, /Playfair/);
  assert.equal(r.keyStyle, 'italic');
  assert.equal(r.leadColor, 'rgb(18, 18, 18)');
});

const near = (png, crop, hex, tol) => {
  const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const b = execFileSync(FFMPEG, ['-v', 'error', '-i', png, '-vf', `crop=${crop},format=rgb24`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 64 * 1024 * 1024 });
  let n = 0;
  for (let i = 0; i < b.length; i += 3) if (Math.abs(b[i] - want[0]) <= tol && Math.abs(b[i + 1] - want[1]) <= tol && Math.abs(b[i + 2] - want[2]) <= tol) n++;
  return n;
};
const rgbAt = (png, crop) => {
  const b = execFileSync(FFMPEG, ['-v', 'error', '-i', png, '-vf', `crop=${crop},format=rgb24`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 64 * 1024 * 1024 });
  const m = [0, 0, 0];
  for (let i = 0; i < b.length; i += 3) for (let k = 0; k < 3; k++) m[k] += b[i + k];
  return m.map((v) => v / (b.length / 3));
};

test('canvas snapshot at the end of the draw-in: the exact accent is in the frame (the line), the paper at (5 %, 5 %)', { skip }, () => {
  // whole frame, exact accent ±12: only the line is in the pure accent (the keyword is the darker accent shade)
  const n = near(cvSnaps.drawn, 'iw:ih:0:0', '#ff5145', 12);
  assert.ok(n > 4000, `only ${n} accent pixels in the frame at 13.65 s`);
  const kw = near(cvSnaps.drawn, '744:180:120:1060', '#ff5145', 12);
  assert.ok(kw < n / 4, `the pure accent should be the line, not the keyword (${kw} of ${n} in the keyword box)`);
  const paper = rgbAt(cvSnaps.drawn, '12:12:48:90');
  [0xee, 0xec, 0xf0].forEach((v, k) => assert.ok(Math.abs(paper[k] - v) <= 6, `paper rgb(${paper.map((c) => c.toFixed(0))})`));
});

test('canvas face: true: the take full frame in the first half, the proof in the second, seeks stay pure', { skip }, async () => {
  const r = await probe(projFace, `
    const { renderAt } = window.__va;
    const look = (t) => { renderAt(t); return { talk: [cs('#talk').opacity, cs('#talk').objectFit, cs('#talk').objectPosition],
      box: cs('.cv-box').display, bg: cs('#stage').backgroundColor, split: !!q('.hl-split'), shadow: !!q('.hl-shadow'), hl: !!q('#headline .hl'),
      line: cs('.cv-line').visibility, proof: cs('.cv-proof').opacity }; };
    const first = look(14), second = look(16), lineStart = look(15.05);
    ${CV_SER}
    return { first, second, lineStart, purity: { inBeat: await run(14, 16), back: await run(16, 14), viaFace: await run(14.2, 7), midDraw: await run(15.3, 2) } };`);
  assert.deepEqual(r.first.talk, ['1', 'cover', '50% 50%']);
  assert.equal(r.first.box, 'none');
  assert.equal(r.first.bg, 'rgb(0, 0, 0)');
  assert.equal(r.first.hl, false, 'first half is the face register: no headline, the caption carries the words');
  assert.equal(r.second.talk[0], '0');
  assert.equal(r.second.box, 'block');
  assert.equal(r.second.proof, '1');
  assert.equal(r.second.line, 'visible');
  assert.equal(r.second.split, true);
  assert.equal(r.second.shadow, false);
  assert.equal(r.second.bg, 'rgb(238, 236, 240)');
  assert.equal(r.lineStart.line, 'visible');
  for (const [name, [a, mid, again]] of Object.entries(r.purity)) {
    assert.notEqual(mid, a, `${name}: probe seek did not change the frame`);
    assert.deepEqual(JSON.parse(again), JSON.parse(a), name);
  }
  // HyperFrames snapshots: 14 s is the testsrc take (saturated colour bars, no paper), 16 s the paper scene
  const corner14 = rgbAt(cvSnaps.face14, '12:12:48:90');
  assert.ok([0xee, 0xec, 0xf0].some((v, k) => Math.abs(corner14[k] - v) > 20), `14 s corner looks like paper: ${corner14.map((c) => c.toFixed(0))}`);
  const corner16 = rgbAt(cvSnaps.face16, '12:12:48:90');
  [0xee, 0xec, 0xf0].forEach((v, k) => assert.ok(Math.abs(corner16[k] - v) <= 6, `16 s corner rgb(${corner16.map((c) => c.toFixed(0))})`));
  assert.ok(near(cvSnaps.face16, 'iw:ih:0:0', '#ff5145', 12) > 4000, 'no accent line at 16 s');
});

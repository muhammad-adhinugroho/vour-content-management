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
  '.mp4': 'video/mp4', '.png': 'image/png', '.json': 'application/json' };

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

function setFaceX(proj, x) {
  const f = join(proj, 'comp', 'assets', 'plan.js');
  writeFileSync(f, readFileSync(f, 'utf8').replace(/"faceX": [0-9.]+/, `"faceX": ${x}`));
  ok('build', proj);
}

let root, proj;
const snaps = {};
before(() => {
  if (skip) return;
  chrome = execFileSync('npx', ['hyperframes', 'browser', 'path'], { encoding: 'utf8' }).trim().split('\n').at(-1);
  root = mkdtempSync(join(tmpdir(), 'va-page-'));
  proj = join(root, 'p');
  const take = join(root, 'take.mp4');
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=s=1920x1080:r=30:d=20',
    '-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=20', '-t', '20', '-c:v', 'libx264', '-preset', 'ultrafast',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', take]);
  ok('new', proj, '--mode', 'talk', '--format', 'v', '--take', take);
  // a take that is NOT frame-sized: 16:9 pixels in the 9:16 page, so only face.js's cover + position can crop it
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-i', take, '-an', '-c:v', 'copy', join(proj, 'comp', 'assets', 'media', 'talk.mp4')]);
  for (const x of [0.2, 0.8]) {
    setFaceX(proj, x);
    ok('snap', proj, '7');
    snaps[x] = join(root, `face-${x}.png`);
    copyFileSync(join(proj, 'work', 'snap', 'at-7s.png'), snaps[x]);
  }
  setFaceX(proj, 0.2);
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

test('caption chunk is visible only on [on, off), words reveal in order, k words in the accent', { skip }, async () => {
  const r = await probe(proj, `
    const { renderAt, PLAN } = window.__va;
    const c = PLAN.caps[1];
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

test('caption position, font and size are identical on face and graphite', { skip }, async () => {
  const r = await probe(proj, `
    const { renderAt } = window.__va;
    const look = (t) => { renderAt(t); const cap = q('#caps .cap'); const s = getComputedStyle(cap); const b = cap.getBoundingClientRect();
      return { reg: t, top: s.top, fontFamily: s.fontFamily, fontSize: s.fontSize, fontWeight: s.fontWeight, lineHeight: s.lineHeight,
        background: s.backgroundColor, centreY: Math.round(b.top + b.height / 2), height: Math.round(b.height) }; };
    return { face: look(0.9), graphite: look(2.5) };`);
  const { reg: _a, ...face } = r.face;
  const { reg: _b, ...graphite } = r.graphite;
  assert.deepEqual(graphite, face);
  assert.equal(face.centreY, Math.round(1920 * 0.8));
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

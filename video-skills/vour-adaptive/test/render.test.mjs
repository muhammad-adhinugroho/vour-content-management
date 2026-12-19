// Slow render tests: build a real project and snapshot it through HyperFrames (headless Chrome).
// Skipped unless VA_RENDER=1.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const va = join(HERE, '..', 'scripts', 'va.mjs');
const FFMPEG = existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const skip = process.env.VA_RENDER !== '1' && 'set VA_RENDER=1 to run the render tests';

/** Grey pixels of a PNG region (ffmpeg crop expression), plus its width and height. */
function gray(png, crop = null) {
  const vf = (crop ? `crop=${crop},` : '') + 'format=gray';
  const buf = execFileSync(FFMPEG, ['-v', 'error', '-i', png, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
    { maxBuffer: 256 * 1024 * 1024 });
  return buf;
}
function stats(buf) {
  let sum = 0;
  for (const v of buf) sum += v;
  const mean = sum / buf.length;
  let sq = 0;
  for (const v of buf) sq += (v - mean) ** 2;
  return { mean, std: Math.sqrt(sq / buf.length) };
}

/** Share of pixels in a region whose horizontal + vertical luma step exceeds `step` (edges: lines, object detail). */
function edgeDensity(png, [x, y, w, h], step = 24) {
  const buf = gray(png, `${w}:${h}:${x}:${y}`);
  let n = 0;
  for (let j = 0; j < h - 1; j++) {
    for (let i = 0; i < w - 1; i++) {
      const k = j * w + i;
      if (Math.abs(buf[k + 1] - buf[k]) + Math.abs(buf[k + w] - buf[k]) > step) n++;
    }
  }
  return n / ((w - 1) * (h - 1));
}

let root;
let proj;
let projH;
let result;
let resultH;
before(() => {
  if (skip) return;
  root = mkdtempSync(join(tmpdir(), 'va-render-'));
  proj = join(root, 'selftest');
  result = spawnSync('node', [va, 'selftest', proj], { encoding: 'utf8', timeout: 900_000 });
  projH = join(root, 'selftest-h');
  resultH = spawnSync('node', [va, 'selftest', projH, '--format', 'h'], { encoding: 'utf8', timeout: 900_000 });
});
after(() => { if (root && !process.env.VA_KEEP) rmSync(root, { recursive: true, force: true }); });

const snapAt = (t, p = proj) => join(p, 'work', 'snap', `at-${Math.round(t * 1000) / 1000}s.png`);
const resolved = async (p = proj) => (await import(pathToFileURL(join(p, 'comp', 'assets', 'plan.resolved.js')).href)).PLAN;
const mid = (b) => Math.round(((b.on + b.off) / 2) * 1000) / 1000;

test('selftest exits 0 and writes one PNG per beat midpoint', { skip }, async () => {
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const plan = await resolved();
  for (const b of plan.beats) assert.ok(existsSync(snapAt(mid(b))), `missing snapshot at ${mid(b)} s (${b.register})`);
});

test('selftest snaps the caption inside a chunk on every register: one look on talking registers, none on stage ones', { skip }, async () => {
  const TALKING = new Set(['face', 'screen']);
  for (const [r, p] of [[result, proj], [resultH, projH]]) {
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const plan = await resolved(p);
    for (const reg of new Set(plan.beats.map((b) => b.register))) {
      if (TALKING.has(reg)) assert.match(r.stdout, new RegExp(`caption on ${reg} +caption \\S+ \\d+px at y \\d+`), `${p}: ${reg}`);
      else assert.match(r.stdout, new RegExp(`caption on ${reg} +no caption \\(stage register\\)`), `${p}: ${reg}`);
    }
    const looks = new Set([...r.stdout.matchAll(/caption on \w+ +caption (\S+ \d+px at y \d+)/g)].map((m) => m[1]));
    assert.equal(looks.size, 1, `one caption look across talking registers: ${[...looks].join(' | ')}`);
  }
});

test('the CTA midpoint is not uniform', { skip }, async () => {
  const plan = await resolved();
  const t = mid(plan.cta);
  const png = snapAt(t);
  assert.ok(existsSync(png), `missing CTA snapshot at ${t} s`);
  assert.ok(stats(gray(png)).std >= 2, 'CTA frame is uniform');
});

test('a face beat of a 16:9 take in a 9:16 project is cropped, not letterboxed', { skip }, async () => {
  const plan = await resolved();
  const face = plan.beats.find((b) => b.register === 'face' && b.on > 1);
  const png = snapAt(mid(face));
  const { mean, std } = stats(gray(png));
  assert.ok(std >= 2, 'face frame is uniform');
  // left / right 10 % columns and top / bottom 10 % rows carry picture, not black bars
  for (const crop of ['iw*0.1:ih:0:0', 'iw*0.1:ih:iw*0.9:0', 'iw:ih*0.1:0:0', 'iw:ih*0.1:0:ih*0.9']) {
    const s = stats(gray(png, crop));
    assert.ok(s.mean > 20 && s.std > 2, `region ${crop} looks black (mean ${s.mean.toFixed(1)}, std ${s.std.toFixed(1)}; frame mean ${mean.toFixed(1)})`);
  }
});

test('plan.resolved.js is what the page renders', { skip }, () => {
  const html = readFileSync(join(proj, 'comp', 'assets', 'runtime.js'), 'utf8');
  assert.match(html, /from '\.\/plan\.resolved\.js'/);
});

/** Graphite card at the example plan's graphite midpoint: grey paper, and more detail in the centre than at the edge. */
async function checkGraphiteCard(p, [W, H]) {
  const plan = await resolved(p);
  const beat = plan.beats.find((b) => b.register === 'graphite');
  assert.equal(beat.obj, 'clock');
  const png = snapAt(mid(beat), p);
  assert.ok(existsSync(png), `missing graphite snapshot at ${mid(beat)} s`);
  const { mean } = stats(gray(png));
  assert.ok(mean >= 200 && mean <= 235, `graphite frame mean luma ${mean.toFixed(1)} outside 200-235`);
  const centre = edgeDensity(png, [Math.round(W * 0.35), Math.round(H * 0.35), Math.round(W * 0.3), Math.round(H * 0.3)]);
  const bw = Math.round(W * 0.06), by = Math.round(H * 0.3), bh = Math.round(H * 0.4);
  const border = Math.max(edgeDensity(png, [0, by, bw, bh]), edgeDensity(png, [W - bw, by, bw, bh]));
  assert.ok(centre > border, `centre edge density ${centre.toFixed(4)} not above card border ${border.toFixed(4)}`);
  // the object itself: the middle of the grid (object over grid lines) has far more contrast than a corner cell (grid lines only).
  // Grid square per layout, as in registers/graphite.js: 9:16 side 0.79 W centred on the frame (0.5 W, 0.5 H), as in the
  // Graphite awareness reel; 16:9 side 0.6 H centred (0.5 W, 0.42 H).
  const [gx, gy, g] = W < H ? [0.5 * W, 0.5 * H, 0.79 * W] : [0.5 * W, 0.42 * H, 0.6 * H];
  const box = (cx, cy, s) => `${Math.round(s)}:${Math.round(s)}:${Math.round(cx - s / 2)}:${Math.round(cy - s / 2)}`;
  const middle = stats(gray(png, box(gx, gy, g * 0.3))).std;
  const corner = stats(gray(png, box(gx - g * 0.375, gy + g * 0.375, g * 0.25))).std;
  assert.ok(middle > 2 * corner && middle > 35, `grid middle luma std ${middle.toFixed(1)} vs corner cell ${corner.toFixed(1)}: no 3D object`);
  // the graph paper: the grid's left major line is a dark column (searched ±16 px, the card push scale moves it)
  const x0 = Math.round(gx - g / 2), y0 = Math.round(gy - g / 2 + g * 0.05), lh = Math.round(g * 0.15);
  const strip = gray(png, `33:${lh}:${x0 - 16}:${y0}`);
  const cols = Array.from({ length: 33 }, (_, i) => { let s = 0; for (let j = 0; j < lh; j++) s += strip[j * 33 + i]; return s / lh; });
  assert.ok(Math.min(...cols) < 180, `no grid line near x ${x0} (darkest column mean ${Math.min(...cols).toFixed(1)})`);
}

test('graphite beat (9:16): grey card, 3D object in the centre', { skip }, async () => {
  assert.equal(result.status, 0, result.stdout + result.stderr);
  await checkGraphiteCard(proj, [1080, 1920]);
});

test('graphite beat (16:9): grey card, 3D object in the centre', { skip }, async () => {
  assert.equal(resultH.status, 0, resultH.stdout + resultH.stderr);
  await checkGraphiteCard(projH, [1920, 1080]);
});

test('selftest writes the graphite comparison sheet', { skip }, () => {
  assert.match(result.stdout, /compare_graphite\.png|no Graphite reference/);
  if (/no Graphite reference/.test(result.stdout)) return;
  assert.ok(existsSync(join(proj, 'work', 'compare_graphite.png')));
});

test('lightbox beat (9:16): white soft-light stage, the 3D object carries more detail than the stage corners', { skip }, async () => {
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const plan = await resolved();
  const beat = plan.beats.find((b) => b.register === 'lightbox');
  assert.equal(beat.obj, 'terminal');
  const png = snapAt(mid(beat));
  assert.ok(existsSync(png), `missing lightbox snapshot at ${mid(beat)} s`);
  // the stage's brightness, without the headline band (0.15-0.31 H) and the bottom band (0.76-0.84 H, where the CTA pill
  // goes; stage registers show no caption). The dark terminal object takes ~15 % of what is left (224.9 measured).
  const rows = (y0, y1) => gray(png, `1080:${Math.round((y1 - y0) * 1920)}:0:${Math.round(y0 * 1920)}`);
  const { mean } = stats(Buffer.concat([rows(0, 0.15), rows(0.31, 0.76), rows(0.84, 1)]));
  assert.ok(mean > 220, `lightbox stage mean luma ${mean.toFixed(1)} not above 220`);
  // object square as in registers/lightbox.js lightboxLayout (no list, no cut-out): side 0.66 W centred (0.5 W, 0.49 H)
  const [W, H] = [1080, 1920];
  const S = Math.round(0.66 * W), cx = 0.5 * W, cy = 0.49 * H;
  const object = edgeDensity(png, [Math.round(cx - S * 0.3), Math.round(cy - S * 0.3), Math.round(S * 0.6), Math.round(S * 0.6)]);
  const c = Math.round(0.18 * W);
  const corners = [[0, 0], [W - c, 0], [0, H - c], [W - c, H - c]].map(([x, y]) => edgeDensity(png, [x, y, c, c]));
  assert.ok(object > 4 * Math.max(...corners) && object > 0.01,
    `object edge density ${object.toFixed(4)} vs stage corners ${corners.map((v) => v.toFixed(4)).join(' ')}`);
  // the stage is a light, soft gradient: every corner stays light
  for (const [x, y] of [[0, 0], [W - c, 0], [0, H - c], [W - c, H - c]]) {
    const s = stats(gray(png, `${c}:${c}:${x}:${y}`));
    assert.ok(s.mean > 200, `stage corner at ${x},${y} mean ${s.mean.toFixed(1)}`);
  }
});

/** Mean RGB of a PNG region (ffmpeg crop expression). */
function rgbMean(png, crop) {
  const b = execFileSync(FFMPEG, ['-v', 'error', '-i', png, '-vf', `crop=${crop},format=rgb24`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { maxBuffer: 256 * 1024 * 1024 });
  const m = [0, 0, 0];
  for (let i = 0; i < b.length; i += 3) for (let k = 0; k < 3; k++) m[k] += b[i + k];
  return m.map((v) => v / (b.length / 3));
}
/** Pixels of a region within `tol` per channel of a #rrggbb colour. */
function countNear(png, crop, hex, tol = 40) {
  const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const b = execFileSync(FFMPEG, ['-v', 'error', '-i', png, '-vf', `crop=${crop},format=rgb24`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { maxBuffer: 256 * 1024 * 1024 });
  let n = 0;
  for (let i = 0; i < b.length; i += 3) if (Math.abs(b[i] - want[0]) <= tol && Math.abs(b[i + 1] - want[1]) <= tol && Math.abs(b[i + 2] - want[2]) <= tol) n++;
  return n;
}
const box = (x, y, w, h) => `${Math.round(w)}:${Math.round(h)}:${Math.round(x)}:${Math.round(y)}`;

/**
 * Canvas beat at the example plan's canvas midpoint (beat 4, 15 s, line fully drawn): paper at (5 %, 5 %), the proof
 * (the grey stand-in proof.png) differs from the paper, the accent line in its lane beside the headline.
 * Layout as in registers/canvas.js canvasLayout: v proof 0.52 W x 4:5 centred on the frame (x 0.5 W) from y 0.15 H;
 * h proof 0.4 W x 4:3 centred (0.27 W, 0.45 H), headline centred 0.74 W, the line coming down at x ~0.5 W.
 */
async function checkCanvas(p, [W, H]) {
  const plan = await resolved(p);
  const beat = plan.beats[4];
  assert.equal(beat.register, 'canvas');
  const png = snapAt(mid(beat), p);
  assert.ok(existsSync(png), `missing canvas snapshot at ${mid(beat)} s`);
  const paper = rgbMean(png, box(0.05 * W - 6, 0.05 * H - 6, 12, 12));
  [0xee, 0xec, 0xf0].forEach((v, k) => assert.ok(Math.abs(paper[k] - v) <= 6, `paper at (5 %, 5 %) is rgb(${paper.map((c) => c.toFixed(0)).join(', ')}), not #eeecf0 ±6`));
  const [pcx, pcy, pw, ph] = W < H ? [0.5 * W, 0.15 * H + 0.52 * W * 0.625, 0.52 * W, 0.52 * W * 1.25] : [0.27 * W, 0.45 * H, 0.4 * W, 0.3 * W];
  const proof = rgbMean(png, box(pcx - pw * 0.3, pcy - ph * 0.3, pw * 0.6, ph * 0.6));
  const diff = Math.max(...proof.map((v, k) => Math.abs(v - paper[k])));
  assert.ok(diff > 15, `proof region rgb(${proof.map((c) => c.toFixed(0)).join(', ')}) is not distinct from the paper (max channel diff ${diff.toFixed(1)})`);
  // the accent line in its lane (v: the right margin beside the proof; h: between the proof and the headline)
  const lane = W < H ? box(0.84 * W, 0.2 * H, 0.16 * W, 0.35 * H) : box(0.47 * W, 0, 0.1 * W, 0.4 * H);
  const accentPx = countNear(png, lane, plan.accent);
  assert.ok(accentPx > 1500, `only ${accentPx} accent pixels in the guide line lane`);
  return { png, paper, proof, accentPx };
}

test('canvas beat (9:16): paper, a proof distinct from it, the accent guide line', { skip }, async () => {
  assert.equal(result.status, 0, result.stdout + result.stderr);
  await checkCanvas(proj, [1080, 1920]);
});

test('canvas beat (16:9): proof in the left half, headline in the right half, the line between', { skip }, async () => {
  assert.equal(resultH.status, 0, resultH.stdout + resultH.stderr);
  const { png, paper } = await checkCanvas(projH, [1920, 1080]);
  const [W, H] = [1920, 1080];
  // the right half below the headline is bare paper (no proof there), the left half's middle is the proof
  const right = rgbMean(png, box(0.6 * W, 0.65 * H, 0.3 * W, 0.12 * H));
  assert.ok(right.every((v, k) => Math.abs(v - paper[k]) <= 8), `right half below the headline is not paper: ${right.map((c) => c.toFixed(0))}`);
  // the keyword (accent shade) sits in the right half, around the headline centre
  const plan = await resolved(projH);
  const keyPx = countNear(png, box(0.55 * W, 0.42 * H, 0.4 * W, 0.16 * H), plan.accent, 60);
  assert.ok(keyPx > 3000, `keyword not found in the right half (${keyPx} accent-like pixels)`);
  // the swapped lightbox beat (beat 3) renders as canvas with the placeholder proof
  assert.equal(plan.beats[3].register, 'canvas');
  assert.equal(plan.beats[3].asset, 'assets/media/proof.png');
});

/**
 * A 16:9 proof (grey, a red band on its left edge, a blue band on its right) on the canvas beat: the window takes the
 * image's aspect (clamped to 16:10), so both edge bands are in the frame, in 9:16 and in 16:9. With the old fixed 4:5 /
 * 4:3 window and object-fit: cover, both bands were cropped away.
 */
test('canvas: a 16:9 proof shows its full width (both edge colours inside the window), 9:16 and 16:9', { skip }, async () => {
  const { canvasLayout } = await import('../template/comp/assets/registers/canvas.js');
  const take = join(root, 'wide-take.mp4');
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=s=640x360:r=30:d=20', '-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=20',
    '-t', '20', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', take]);
  for (const [format, W, H] of [['v', 1080, 1920], ['h', 1920, 1080]]) {
    const p = join(root, `wide-${format}`);
    execFileSync('node', [va, 'new', '--example', p, '--format', format, '--take', take]);
    execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i',
      'color=c=0x808080:s=1600x900,drawbox=x=0:y=0:w=200:h=900:color=0xff0000:t=fill,drawbox=x=1400:y=0:w=200:h=900:color=0x0000ff:t=fill',
      '-frames:v', '1', join(p, 'comp', 'assets', 'media', 'wide.png')]);
    const f = join(p, 'comp', 'assets', 'plan.js');
    writeFileSync(f, readFileSync(f, 'utf8').replace('"asset": "assets/media/proof.png"', '"asset": "assets/media/wide.png"'));
    execFileSync('node', [va, 'build', p]);
    execFileSync('node', [va, 'snap', p, '15']);
    const png = join(p, 'work', 'snap', 'at-15s.png');
    if (process.env.VA_SNAP_OUT) copyFileSync(png, join(process.env.VA_SNAP_OUT, `canvas-wide-${format}.png`));
    // at 15 s the scene is pushed 5 % about the proof centre; sample 10 x 10 px well inside each edge band
    const P = canvasLayout(W, H, 16 / 9).proof;
    const band = (200 / 1600) * P.w * 1.05, edge = (P.w / 2) * 1.05, dx = edge - band / 2;
    const left = rgbMean(png, box(P.cx - dx - 5, P.cy - 5, 10, 10));
    const right = rgbMean(png, box(P.cx + dx - 5, P.cy - 5, 10, 10));
    const centre = rgbMean(png, box(P.cx - 5, P.cy - 5, 10, 10));
    const fmt = (c) => `rgb(${c.map((v) => v.toFixed(0)).join(', ')})`;
    assert.ok(left[0] > 180 && left[1] < 90 && left[2] < 90, `${format}: left edge of the proof is ${fmt(left)}, not the red band`);
    assert.ok(right[2] > 180 && right[0] < 90 && right[1] < 90, `${format}: right edge of the proof is ${fmt(right)}, not the blue band`);
    assert.ok(centre.every((v) => Math.abs(v - 128) < 20), `${format}: proof centre is ${fmt(centre)}, not grey`);
  }
});

// ------------------------------------------------------------------ finish (full render + mix)
const FFPROBE = existsSync('/opt/homebrew/bin/ffprobe') ? '/opt/homebrew/bin/ffprobe' : 'ffprobe';
const size = (file) => {
  const s = JSON.parse(execFileSync(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
    '-of', 'json', file], { encoding: 'utf8' })).streams[0];
  return [s.width, s.height];
};
/** Integrated loudness in LUFS, measured independently of va.mjs with FFmpeg loudnorm (print_format json). */
function integratedLufs(file) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', file, '-vn', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json',
    '-f', 'null', '-'], { encoding: 'utf8' });
  const from = r.stderr.lastIndexOf('{');
  return Number(JSON.parse(r.stderr.slice(from, r.stderr.indexOf('}', from) + 1)).input_i);
}

test('finish on the selftest project: final.mp4 1080x1920, final-wa.mp4 720x1280, no render errors, -14 LUFS', { skip }, () => {
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const r = spawnSync('node', [va, 'finish', proj], { encoding: 'utf8', timeout: 3_600_000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /finish summary/);
  const final = join(proj, 'out', 'final.mp4');
  const wa = join(proj, 'out', 'final-wa.mp4');
  assert.deepEqual(size(final), [1080, 1920]);
  assert.deepEqual(size(wa), [720, 1280]);
  const ret = JSON.parse(readFileSync(join(proj, 'work', 'retention.json'), 'utf8'));
  assert.deepEqual(ret.plan.errors, []);
  assert.deepEqual(ret.render.errors, []);
  assert.ok(ret.plan.stats && typeof ret.plan.stats.firstCut === 'number');
  const lufs = integratedLufs(final);
  assert.ok(lufs >= -15 && lufs <= -13, `integrated loudness ${lufs} LUFS outside -15…-13`);
});

test('finish on the 16:9 selftest project: final.mp4 1920x1080, final-wa.mp4 1280x720, no render errors', { skip }, () => {
  assert.equal(resultH.status, 0, resultH.stdout + resultH.stderr);
  const r = spawnSync('node', [va, 'finish', projH], { encoding: 'utf8', timeout: 3_600_000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(size(join(projH, 'out', 'final.mp4')), [1920, 1080]);
  assert.deepEqual(size(join(projH, 'out', 'final-wa.mp4')), [1280, 720]);
  const ret = JSON.parse(readFileSync(join(projH, 'work', 'retention.json'), 'utf8'));
  assert.deepEqual(ret.plan.errors, []);
  assert.deepEqual(ret.render.errors, []);
  const lufs = integratedLufs(join(projH, 'out', 'final.mp4'));
  assert.ok(lufs >= -15 && lufs <= -13, `integrated loudness ${lufs} LUFS outside -15…-13`);
});

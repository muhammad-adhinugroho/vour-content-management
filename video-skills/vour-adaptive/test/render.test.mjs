// Slow render tests: build a real project and snapshot it through HyperFrames (headless Chrome).
// Skipped unless VA_RENDER=1.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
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

let root;
let proj;
let result;
before(() => {
  if (skip) return;
  root = mkdtempSync(join(tmpdir(), 'va-render-'));
  proj = join(root, 'selftest');
  result = spawnSync('node', [va, 'selftest', proj], { encoding: 'utf8', timeout: 900_000 });
});
after(() => { if (root && !process.env.VA_KEEP) rmSync(root, { recursive: true, force: true }); });

const snapAt = (t) => join(proj, 'work', 'snap', `at-${Math.round(t * 1000) / 1000}s.png`);
const resolved = async () => (await import(pathToFileURL(join(proj, 'comp', 'assets', 'plan.resolved.js')).href)).PLAN;
const mid = (b) => Math.round(((b.on + b.off) / 2) * 1000) / 1000;

test('selftest exits 0 and writes one PNG per beat midpoint', { skip }, async () => {
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const plan = await resolved();
  for (const b of plan.beats) assert.ok(existsSync(snapAt(mid(b))), `missing snapshot at ${mid(b)} s (${b.register})`);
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

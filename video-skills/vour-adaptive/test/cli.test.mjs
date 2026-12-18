import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const va = join(HERE, '..', 'scripts', 'va.mjs');
const FFMPEG = existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const FFPROBE = existsSync('/opt/homebrew/bin/ffprobe') ? '/opt/homebrew/bin/ffprobe' : 'ffprobe';

let root;
let take;
const dirs = [];

before(() => {
  root = mkdtempSync(join(tmpdir(), 'va-cli-'));
  take = join(root, 'take.mp4');
  execFileSync(FFMPEG, ['-y', '-v', 'error',
    '-f', 'lavfi', '-i', 'testsrc=s=1920x1080:r=30:d=20',
    '-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=20',
    '-t', '20', '-c:v', 'libx264', '-preset', 'ultrafast', '-b:v', '300k', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '64k', take]);
});
after(() => { rmSync(root, { recursive: true, force: true }); });

const run = (...args) => spawnSync('node', [va, ...args], { encoding: 'utf8' });
const ok = (...args) => execFileSync('node', [va, ...args], { encoding: 'utf8' });
const fresh = (name) => { const d = join(root, name); dirs.push(d); return d; };
const probe = (file) => JSON.parse(execFileSync(FFPROBE, ['-v', 'error', '-select_streams', 'v:0',
  '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'json', file], { encoding: 'utf8' })).streams[0];

test('new crops a 16:9 take to 1080x1920 @30 and writes format and mode into plan.js', () => {
  const d = fresh('a');
  ok('new', d, '--mode', 'talk', '--format', 'v', '--take', take);
  const s = probe(join(d, 'work', 'aroll.mp4'));
  assert.equal(s.width, 1080);
  assert.equal(s.height, 1920);
  assert.equal(s.r_frame_rate, '30/1');
  assert.ok(existsSync(join(d, 'work', 'voice.wav')));
  assert.ok(existsSync(join(d, 'comp', 'assets', 'media', 'talk.mp4')));
  assert.ok(existsSync(join(d, 'comp', 'assets', 'media', 'proof.png')));
  const plan = readFileSync(join(d, 'comp', 'assets', 'plan.js'), 'utf8');
  assert.match(plan, /export const PLAN =/);
  assert.match(plan, /"format": "v"/);
  assert.match(plan, /"mode": "talk"/);
  // the page renders plan.resolved.js; new writes one so a project renders before the first build
  const resolved = readFileSync(join(d, 'comp', 'assets', 'plan.resolved.js'), 'utf8');
  assert.match(resolved, /export const PLAN =/);
  assert.match(resolved, /"format": "v"/);
});

test('new then build writes dimensions, PLAN.md and cues.json', () => {
  const d = fresh('b');
  ok('new', d, '--mode', 'talk', '--format', 'v', '--take', take);
  const out = run('build', d);
  assert.equal(out.status, 0, out.stderr + out.stdout);
  const html = readFileSync(join(d, 'comp', 'index.html'), 'utf8');
  assert.match(html, /data-width="1080" data-height="1920"/);
  assert.ok(readFileSync(join(d, 'PLAN.md'), 'utf8').startsWith('| Time | Register |'));
  const cues = JSON.parse(readFileSync(join(d, 'work', 'cues.json'), 'utf8'));
  assert.ok(cues.cues.length >= 1);
});

test('build does not rewrite the plan file', () => {
  const d = fresh('b2');
  ok('new', d, '--mode', 'talk', '--format', 'h', '--take', take);
  const before = readFileSync(join(d, 'comp', 'assets', 'plan.js'), 'utf8');
  assert.equal(run('build', d).status, 0);
  assert.equal(readFileSync(join(d, 'comp', 'assets', 'plan.js'), 'utf8'), before);
});

const editPlan = (d, fn) => {
  const f = join(d, 'comp', 'assets', 'plan.js');
  const plan = JSON.parse(readFileSync(f, 'utf8').replace(/^[\s\S]*?export const PLAN =\s*/, '').replace(/;\s*$/, ''));
  fn(plan);
  writeFileSync(f, `export const PLAN = ${JSON.stringify(plan, null, 2)};\n`);
};

test('a phase 2 register fails the build and names the phase', () => {
  const d = fresh('c');
  ok('new', d, '--mode', 'talk', '--format', 'v', '--take', take);
  editPlan(d, (p) => { p.beats[2].register = 'eclipse'; });
  const r = run('build', d);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /phase 2/);
});

test('a phase 2 register in a 16:9 plan still fails before swaps hide it', () => {
  const d = fresh('c2');
  ok('new', d, '--mode', 'talk', '--format', 'h', '--take', take);
  editPlan(d, (p) => { p.beats[3].register = 'eclipse'; });
  const r = run('build', d);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /phase 2/);
});

test('16:9 build reports the lightbox to canvas swap and exits 0', () => {
  const d = fresh('d');
  ok('new', d, '--mode', 'talk', '--format', 'h', '--take', take);
  const r = run('build', d);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /swap beat 3: lightbox → canvas/);
  const resolved = readFileSync(join(d, 'comp', 'assets', 'plan.resolved.js'), 'utf8');
  assert.match(resolved, /derived by `va build`, do not edit/);
  const beats = JSON.parse(resolved.replace(/^[\s\S]*?export const PLAN =\s*/, '').replace(/;\s*$/, '')).beats;
  assert.equal(beats[3].register, 'canvas');
  assert.match(readFileSync(join(d, 'comp', 'assets', 'plan.js'), 'utf8'), /"register": "lightbox"/);
  const html = readFileSync(join(d, 'comp', 'index.html'), 'utf8');
  assert.match(html, /data-width="1920" data-height="1080"/);
  const s = probe(join(d, 'work', 'aroll.mp4'));
  assert.equal(s.width, 1920);
  assert.equal(s.height, 1080);
});

test('check validates without writing', () => {
  const d = fresh('e');
  ok('new', d, '--mode', 'talk', '--format', 'v', '--take', take);
  const r = run('check', d);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.equal(existsSync(join(d, 'PLAN.md')), false);
  assert.equal(existsSync(join(d, 'work', 'cues.json')), false);
  assert.doesNotMatch(readFileSync(join(d, 'comp', 'assets', 'plan.resolved.js'), 'utf8'), /derived by `va build`/);
});

test('build adds the screen recording element only in talk mode with media.screen', () => {
  const d = fresh('f');
  ok('new', d, '--mode', 'talk', '--format', 'v', '--take', take, '--screen', take);
  assert.equal(run('build', d).status, 0);
  const html = readFileSync(join(d, 'comp', 'index.html'), 'utf8');
  assert.match(html, /<video id="screen" class="clip" src="assets\/media\/screen\.mp4" data-start="0" data-duration="20"/);
  assert.equal(run('build', d).status, 0);
  assert.equal(readFileSync(join(d, 'comp', 'index.html'), 'utf8').match(/id="screen"/g).length, 1, 'build is idempotent');
  const g = fresh('g');
  ok('new', g, '--mode', 'screen', '--format', 'v', '--take', take);
  assert.equal(run('build', g).status, 0);
  assert.doesNotMatch(readFileSync(join(g, 'comp', 'index.html'), 'utf8'), /id="screen"/);
});

import { pathToFileURL } from 'node:url';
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
const va2 = (args, env = {}) => spawnSync('node', [va, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
const ok = (...args) => execFileSync('node', [va, ...args], { encoding: 'utf8' });
const fresh = (name) => { const d = join(root, name); dirs.push(d); return d; };
const probe = (file) => JSON.parse(execFileSync(FFPROBE, ['-v', 'error', '-select_streams', 'v:0',
  '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'json', file], { encoding: 'utf8' })).streams[0];

test('new without --example shows the take untouched: one full-length face beat, no captions, no CTA', async () => {
  const d = fresh('neutral');
  const out = ok('new', d, '--mode', 'talk', '--format', 'v', '--take', take);
  assert.match(out, /next: run `va words`/);
  for (const file of ['plan.js', 'plan.resolved.js']) {
    const { PLAN } = await import(pathToFileURL(join(d, 'comp', 'assets', file)).href + '?t=' + Date.now());
    assert.equal(PLAN.beats.length, 1, file);
    assert.deepEqual(PLAN.beats[0], { on: 0, off: PLAN.dur, register: 'face' }, file);
    assert.deepEqual(PLAN.caps, [], file);
    assert.equal(PLAN.cta, null, file);
  }
  const s = fresh('neutral-screen');
  ok('new', s, '--mode', 'screen', '--format', 'v', '--take', take);
  const { PLAN } = await import(pathToFileURL(join(s, 'comp', 'assets', 'plan.js')).href + '?t=' + Date.now());
  assert.equal(PLAN.beats[0].register, 'screen');
});

test('new crops a 16:9 take to 1080x1920 @30 and writes format and mode into plan.js', () => {
  const d = fresh('a');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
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
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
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
  ok('new', '--example', d, '--mode', 'talk', '--format', 'h', '--take', take);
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
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  editPlan(d, (p) => { p.beats[2].register = 'eclipse'; });
  const r = run('build', d);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /phase 2/);
});

test('a phase 2 register in a 16:9 plan still fails before swaps hide it', () => {
  const d = fresh('c2');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'h', '--take', take);
  editPlan(d, (p) => { p.beats[3].register = 'eclipse'; });
  const r = run('build', d);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /phase 2/);
});

test('16:9 build reports the lightbox to canvas swap and exits 0', () => {
  const d = fresh('d');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'h', '--take', take);
  const r = run('build', d);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /swap beat 3: lightbox → canvas \(placeholder proof asset\)/);
  assert.doesNotMatch(r.stdout, /not found in comp/);
  const resolved = readFileSync(join(d, 'comp', 'assets', 'plan.resolved.js'), 'utf8');
  assert.match(resolved, /derived by `va build`, do not edit/);
  const beats = JSON.parse(resolved.replace(/^[\s\S]*?export const PLAN =\s*/, '').replace(/;\s*$/, '')).beats;
  assert.equal(beats[3].register, 'canvas');
  assert.equal(beats[3].asset, 'assets/media/proof.png');
  assert.doesNotMatch(readFileSync(join(d, 'comp', 'assets', 'plan.js'), 'utf8'), /"asset": "assets\/media\/proof\.png"[\s\S]*"asset": "assets\/media\/proof\.png"/);
  assert.match(readFileSync(join(d, 'comp', 'assets', 'plan.js'), 'utf8'), /"register": "lightbox"/);
  const html = readFileSync(join(d, 'comp', 'index.html'), 'utf8');
  assert.match(html, /data-width="1920" data-height="1080"/);
  const s = probe(join(d, 'work', 'aroll.mp4'));
  assert.equal(s.width, 1920);
  assert.equal(s.height, 1080);
});

test('check validates without writing', () => {
  const d = fresh('e');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  const r = run('check', d);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.equal(existsSync(join(d, 'PLAN.md')), false);
  assert.equal(existsSync(join(d, 'work', 'cues.json')), false);
  assert.doesNotMatch(readFileSync(join(d, 'comp', 'assets', 'plan.resolved.js'), 'utf8'), /derived by `va build`/);
});

test('build adds the screen recording element only in talk mode with media.screen', () => {
  const d = fresh('f');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take, '--screen', take);
  assert.equal(run('build', d).status, 0);
  const html = readFileSync(join(d, 'comp', 'index.html'), 'utf8');
  assert.match(html, /<video id="screen" class="clip" src="assets\/media\/screen\.mp4" data-start="0" data-duration="20"/);
  assert.equal(run('build', d).status, 0);
  assert.equal(readFileSync(join(d, 'comp', 'index.html'), 'utf8').match(/id="screen"/g).length, 1, 'build is idempotent');
  const g = fresh('g');
  ok('new', '--example', g, '--mode', 'screen', '--format', 'v', '--take', take);
  assert.equal(run('build', g).status, 0);
  assert.doesNotMatch(readFileSync(join(g, 'comp', 'index.html'), 'utf8'), /id="screen"/);
});

test('new refuses an audio-only take before creating anything', () => {
  const d = fresh('audio-only');
  const audio = join(root, 'voice-only.m4a');
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=2', '-c:a', 'aac', audio]);
  const r = run('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', audio);
  assert.equal(r.status, 1, r.stdout);
  assert.equal(r.stderr.trim(), `Vour Adaptive needs a video take (no video stream found in ${audio})`);
  assert.equal(existsSync(join(d, 'comp')), false);
  assert.equal(existsSync(join(d, 'work')), false);
});

// ------------------------------------------------------------------ reframe and the talk.mp4 size guard
const setPlanText = (d, from, to) => {
  const f = join(d, 'comp', 'assets', 'plan.js');
  const src = readFileSync(f, 'utf8');
  assert.ok(src.includes(from), `plan.js has ${from}`);
  writeFileSync(f, src.replace(from, to));
  return readFileSync(f, 'utf8');
};
/** One gray frame of a clip at 1 s, scaled down, as raw bytes. */
const frameAt1 = (file) => execFileSync(FFMPEG, ['-v', 'error', '-ss', '1', '-i', file, '-frames:v', '1',
  '-vf', 'scale=108:192,format=gray', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 16 * 1024 * 1024 });

test('new keeps the original take in work/source/ for reframe', () => {
  const d = fresh('src');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  assert.deepEqual(readFileSync(join(d, 'work', 'source', 'take.mp4')), readFileSync(take));
});

test('build fails when talk.mp4 does not match plan.format, and names va reframe', () => {
  const d = fresh('guard');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  setPlanText(d, '"format": "v"', '"format": "h"');
  for (const c of ['build', 'check']) {
    const r = run(c, d);
    assert.equal(r.status, 1, `${c}: ${r.stdout}`);
    assert.ok(r.stderr.includes(`talk.mp4 is 1080x1920 but the plan format is "h" (1920×1080): run \`va reframe ${d}\``), r.stderr);
  }
  const dry = va2(['render', d], { VA_DRY: '1' });
  assert.equal(dry.status, 1, 'render refuses the stale take too');
  assert.match(dry.stderr, /run `va reframe/);
});

test('reframe v → h rebuilds aroll.mp4 and talk.mp4 at 1920x1080 and leaves plan.js byte-identical', () => {
  const d = fresh('reframe-h');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  const plan = setPlanText(d, '"format": "v"', '"format": "h"');
  const r = run('reframe', d);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  for (const f of [join(d, 'work', 'aroll.mp4'), join(d, 'comp', 'assets', 'media', 'talk.mp4')]) {
    const s = probe(f);
    assert.deepEqual([s.width, s.height], [1920, 1080], f);
  }
  assert.ok(existsSync(join(d, 'work', 'voice.wav')));
  assert.equal(readFileSync(join(d, 'comp', 'assets', 'plan.js'), 'utf8'), plan);
  const resolved = readFileSync(join(d, 'comp', 'assets', 'plan.resolved.js'), 'utf8');
  assert.match(resolved, /derived by `va build`/);
  assert.match(resolved, /"format": "h"/);
  assert.equal(run('build', d).status, 0);
});

test('reframe after a faceX change moves the 9:16 crop', () => {
  const d = fresh('reframe-x');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  const talk = join(d, 'comp', 'assets', 'media', 'talk.mp4');
  const centre = frameAt1(talk);
  const plan = setPlanText(d, '"faceX": 0.5', '"faceX": 0.1');
  const warn = run('build', d);
  assert.match(warn.stdout, /warning: talk\.mp4 was cropped at faceX 0\.5 but the plan says 0\.1: run `va reframe/);
  const r = run('reframe', d);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.doesNotMatch(r.stdout, /cropped at faceX/);
  const s = probe(talk);
  assert.deepEqual([s.width, s.height], [1080, 1920]);
  const left = frameAt1(talk);
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff += Math.abs(left[i] - centre[i]);
  assert.ok(diff / left.length > 10, `crop did not move (mean diff ${(diff / left.length).toFixed(2)})`);
  assert.equal(readFileSync(join(d, 'comp', 'assets', 'plan.js'), 'utf8'), plan);
});

test('reframe on a project without work/source/ explains what to do', () => {
  const d = fresh('reframe-old');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  rmSync(join(d, 'work', 'source'), { recursive: true, force: true });
  const r = run('reframe', d);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no original take in .*work\/source/);
  assert.match(r.stderr, /take\.<ext>/);
});

// ------------------------------------------------------------------ matte
const MATTE_PY = join(HERE, '..', '..', 'Skills-editing-type', 'library', 'lightbox', 'scripts', 'matte.py');
/** A stand-in for python: records its arguments and writes one fg_<k>.webm per range, as matte.py does. */
function fakePython() {
  const py = join(root, 'fakepy.sh');
  writeFileSync(py, '#!/bin/sh\nshift 2\nscript=$1; dir=$2; shift 2\necho "$script $*" > "$dir/work/matte-args.txt"\n'
    + 'k=0; for r in "$@"; do printf webm > "$dir/work/fg_$k.webm"; k=$((k+1)); done\n', { mode: 0o755 });
  return py;
}
const matte = (d, env) => spawnSync('node', [va, 'matte', d], { encoding: 'utf8', env: { ...process.env, ...env } });

/** The example's lightbox beat (9-13) is a clean stage; the matte tests cut the speaker out of it. */
const cutoutBeat3 = (d) => editPlan(d, (p) => { p.beats[3].subject = 'cutout'; });

test('matte with VA_DRY=1 prints one matte.py command with the lightbox beat range and touches nothing', () => {
  const d = fresh('m1');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  cutoutBeat3(d);
  const plan = readFileSync(join(d, 'comp', 'assets', 'plan.js'), 'utf8');
  const r = matte(d, { VA_DRY: '1', VOUR_EDITOR_PY: '/opt/py/bin/python' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const lines = r.stdout.trim().split('\n');
  assert.equal(lines.length, 1, r.stdout);
  assert.equal(lines[0], `/opt/py/bin/python -X utf8 ${MATTE_PY} ${d} 9-13`);
  assert.equal(readFileSync(join(d, 'comp', 'assets', 'plan.js'), 'utf8'), plan);
  assert.equal(existsSync(join(d, 'comp', 'assets', 'media', 'fg_0.webm')), false);
});

test('matte picks every cut-out lightbox beat (subject default in talk mode), skips subject none', () => {
  const d = fresh('m2');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  editPlan(d, (p) => {
    p.beats[1] = { ...p.beats[1], register: 'lightbox', obj: 'lock' };          // no subject: cutout in talk mode
    delete p.beats[3].subject;
    p.beats[4] = { ...p.beats[4], register: 'lightbox', obj: 'globe', subject: 'none' };
  });
  const r = matte(d, { VA_DRY: '1' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout.trim(), / 1\.3-5 9-13$/);
});

test('matte is skipped for a 16:9 project and in screen mode', () => {
  const h = fresh('m3');
  ok('new', '--example', h, '--mode', 'talk', '--format', 'h', '--take', take);
  const rh = matte(h, { VA_DRY: '1' });
  assert.equal(rh.status, 0, rh.stderr);
  assert.doesNotMatch(rh.stdout, /matte\.py/);
  assert.match(rh.stdout, /skipped.*16:9/);
  const s = fresh('m4');
  ok('new', '--example', s, '--mode', 'screen', '--format', 'v', '--take', take);
  const rs = matte(s, { VA_DRY: '1' });
  assert.equal(rs.status, 0, rs.stderr);
  assert.doesNotMatch(rs.stdout, /matte\.py/);
  assert.match(rs.stdout, /skipped.*screen mode/);
});

test('matte copies work/fg_<k>.webm, writes beat.fg into plan.js (only that field), rebuilds and adds the clip', () => {
  const d = fresh('m5');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  cutoutBeat3(d);
  const py = fakePython();
  const planFile = join(d, 'comp', 'assets', 'plan.js');
  const before = readFileSync(planFile, 'utf8');
  const r = matte(d, { VOUR_EDITOR_PY: py });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.equal(readFileSync(join(d, 'work', 'matte-args.txt'), 'utf8').trim(), `${MATTE_PY} 9-13`);
  assert.equal(readFileSync(join(d, 'comp', 'assets', 'media', 'fg_0.webm'), 'utf8'), 'webm');
  const after = readFileSync(planFile, 'utf8');
  // the only change: one property appended to beat 3 (and the comma that separates it)
  assert.equal(after.match(/"fg":/g).length, 1);
  assert.equal(after.replace(',\n      "fg": "assets/media/fg_0.webm"', ''), before);
  const resolved = readFileSync(join(d, 'comp', 'assets', 'plan.resolved.js'), 'utf8');
  assert.match(resolved, /derived by `va build`/);
  assert.match(resolved, /"fg": "assets\/media\/fg_0\.webm"/);
  const html = readFileSync(join(d, 'comp', 'index.html'), 'utf8');
  assert.match(html, /<video id="fg-3" class="clip fg" src="assets\/media\/fg_0\.webm" data-start="9" data-duration="4" data-track-index="13" muted playsinline><\/video>/);
  // running again replaces the field and the clip instead of adding a second one
  assert.equal(matte(d, { VOUR_EDITOR_PY: py }).status, 0);
  assert.equal(readFileSync(planFile, 'utf8'), after);
  assert.equal(readFileSync(join(d, 'comp', 'index.html'), 'utf8').match(/id="fg-3"/g).length, 1);
});

test('matte keeps a hand-written plan.js byte-stable apart from the fg field', () => {
  const d = fresh('m6');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  const planFile = join(d, 'comp', 'assets', 'plan.js');
  // the template's own JS-literal style (single quotes, one beat per line)
  const tpl = readFileSync(join(HERE, '..', 'template', 'comp', 'assets', 'plan.js'), 'utf8')
    .replace("subject: 'none'", "subject: 'cutout'");
  writeFileSync(planFile, tpl);
  const r = matte(d, { VOUR_EDITOR_PY: fakePython() });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.doesNotMatch(r.stdout, /rewritten in full/);
  assert.equal(readFileSync(planFile, 'utf8'),
    tpl.replace("keyword: [['sendiri', 9.9]] }", "keyword: [['sendiri', 9.9]], fg: 'assets/media/fg_0.webm' }"));
});

test('build HTML-escapes the media paths it writes into index.html', () => {
  const d = fresh('escape');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take, '--screen', take);
  editPlan(d, (p) => {
    p.media.screen = 'assets/media/s "1" & <2>.mp4';
    p.beats[3].subject = 'cutout';
    p.beats[3].fg = "assets/media/fg 'a' & \"b\" $1.webm";
  });
  const r = run('build', d);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const html = readFileSync(join(d, 'comp', 'index.html'), 'utf8');
  assert.ok(html.includes('<video id="screen" class="clip" src="assets/media/s &quot;1&quot; &amp; &lt;2&gt;.mp4" '), html);
  assert.ok(html.includes('<video id="fg-3" class="clip fg" src="assets/media/fg &#39;a&#39; &amp; &quot;b&quot; $1.webm" '), html);
  editPlan(d, (p) => { p.beats[3].fg = 'assets/media/x.webm" onerror="alert(1)'; p.media.screen = '../screen.mp4'; });
  const bad = run('build', d);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /media\.screen must be a path under assets\/media\//);
});

test('build warns (exit 0) when a canvas asset is missing from comp/', () => {
  const d = fresh('canvas-missing');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  editPlan(d, (p) => { p.beats[4].asset = 'assets/media/nope.png'; });
  const r = run('build', d);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /warning: canvas asset assets\/media\/nope\.png not found in comp\//);
  editPlan(d, (p) => { p.beats[4].asset = 'assets/media/proof.png'; });
  const r2 = run('build', d);
  assert.equal(r2.status, 0, r2.stderr + r2.stdout);
  assert.doesNotMatch(r2.stdout, /not found in comp/);
});

test('build rejects a canvas asset outside assets/media/', () => {
  const d = fresh('canvas-outside');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  editPlan(d, (p) => { p.beats[4].asset = '../proof.png'; });
  const r = run('build', d);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /beat 4: canvas asset must be under assets\/media\//);
});

test('16:9 build with the placeholder missing warns about the swapped beat too', () => {
  const d = fresh('canvas-h-missing');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'h', '--take', take);
  rmSync(join(d, 'comp', 'assets', 'media', 'proof.png'));
  const r = run('build', d);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /swap beat 3: lightbox → canvas \(placeholder proof asset\)/);
  assert.match(r.stdout, /warning: canvas asset assets\/media\/proof\.png not found in comp\//);
});

// ------------------------------------------------------------------ sfx, words, render, finish
const TRANSCRIBE = join(HERE, '..', '..', 'VourEditor', 'skill', 'vour-editor', 'scripts', 'transcribe.py');
const MIX = join(HERE, '..', '..', 'faceless-reel', 'scripts', 'mix_dual.py');
const PACK = join(HERE, '..', '..', 'VourEditor', 'skill', 'vour-editor', 'sfx', '71 SFX PACK');
const shq = (a) => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`);

test('SFX_DEFAULTS names a short pack file for every phase 1 register, and build cues them from the pack', async () => {
  const { SFX_DEFAULTS, SFX_DIR } = await import('../lib/sfx.mjs');
  assert.deepEqual(Object.keys(SFX_DEFAULTS).sort(), ['canvas', 'face', 'graphite', 'lightbox', 'screen']);
  assert.equal(SFX_DIR, PACK);
  for (const [reg, file] of Object.entries(SFX_DEFAULTS)) {
    const p = join(PACK, file);
    assert.ok(existsSync(p), `${reg}: ${p} missing`);
    const d = Number(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], { encoding: 'utf8' }));
    assert.ok(d <= 1.2, `${reg}: ${file} lasts ${d} s`);
  }
  const d = fresh('sfx');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  ok('build', d);
  const cues = JSON.parse(readFileSync(join(d, 'work', 'cues.json'), 'utf8'));
  assert.equal(cues.sfx_dir, PACK);
  assert.deepEqual(cues.cues.map((c) => c.file), ['graphite', 'face', 'lightbox', 'canvas', 'face'].map((r) => SFX_DEFAULTS[r]));
  assert.doesNotMatch(JSON.stringify(cues), /"tick"/);
});

test('build writes the voice and one <audio> per SFX cue into index.html, copies them into comp/, and a rebuild replaces the block', async () => {
  const d = fresh('audio');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  ok('build', d);
  const cues = JSON.parse(readFileSync(join(d, 'work', 'cues.json'), 'utf8')).cues;
  const html = readFileSync(join(d, 'comp', 'index.html'), 'utf8');
  assert.match(html, /<audio id="voice" class="clip" src="assets\/media\/voice\.wav" data-start="0" data-duration="20" data-track-index="20" data-volume="1"><\/audio>/);
  assert.ok(existsSync(join(d, 'comp', 'assets', 'media', 'voice.wav')));
  const tags = [...html.matchAll(/<audio id="sfx-(\d+)" class="clip" src="([^"]+)" data-start="([\d.]+)" data-duration="([\d.]+)" data-track-index="21" data-volume="([\d.]+)"><\/audio>/g)];
  assert.equal(tags.length, cues.length);
  tags.forEach((m, n) => {
    assert.equal(Number(m[1]), n);
    assert.equal(Number(m[3]), cues[n].at);
    assert.ok(Number(m[4]) > 0 && Number(m[4]) <= cues[n].max_dur, `sfx-${n} duration ${m[4]}`);
    assert.equal(Number(m[5]), cues[n].gain);
    assert.match(m[2], /^assets\/sfx\/[a-z0-9.-]+$/);
    assert.ok(existsSync(join(d, 'comp', m[2])), m[2]);
  });
  // the shutter lasts 0.34 s: the clip is the file's length, not max_dur
  const shutter = tags.find((m) => m[2].includes('camera-shutter'));
  assert.ok(Number(shutter[4]) < 0.5);
  // a rebuild replaces the block (no duplicate ids); a dropped cue drops its tag and its copied file
  ok('build', d);
  editPlan(d, (p) => { p.beats[3].register = 'graphite'; p.beats[3].obj = 'terminal'; p.beats[3].sfx = 'auto'; });
  ok('build', d);
  const again = readFileSync(join(d, 'comp', 'index.html'), 'utf8');
  assert.equal(again.match(/<!-- va:audio/g).length, 1);
  assert.equal(again.match(/id="voice"/g).length, 1);
  const ids = [...again.matchAll(/id="(sfx-\d+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.doesNotMatch(again, /click-sound-effect/);
  assert.equal(existsSync(join(d, 'comp', 'assets', 'sfx', 'click-sound-effect-hd-.mp3')), false);
  // HyperFrames' linter accepts the audio elements (ids, no crossorigin)
  const lint = JSON.parse(execFileSync('npx', ['hyperframes', 'lint', '--json'], { cwd: join(d, 'comp'), encoding: 'utf8' }));
  assert.equal(lint.errorCount, 0, JSON.stringify(lint.findings));
});

test('words with VA_DRY=1 prints the transcribe command (no --language unless given: auto-detect) and touches nothing', () => {
  const d = fresh('my project');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  const base = `/opt/py/bin/python ${TRANSCRIBE} ${shq(d)} --src ${shq(join(d, 'work', 'voice.wav'))}`;
  const r = va2(['words', d], { VA_DRY: '1', VOUR_EDITOR_PY: '/opt/py/bin/python', EDIT_LANG: '' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.equal(r.stdout.trim(), base);
  assert.match(r.stdout, /'[^']*my project[^']*'/);
  assert.equal(va2(['words', d], { VA_DRY: '1', VOUR_EDITOR_PY: '/opt/py/bin/python', EDIT_LANG: 'fr' }).stdout.trim(), `${base} --language fr`);
  assert.equal(va2(['words', d, '--language', 'en'], { VA_DRY: '1', VOUR_EDITOR_PY: '/opt/py/bin/python', EDIT_LANG: 'fr' }).stdout.trim(), `${base} --language en`);
  assert.equal(existsSync(join(d, 'work', 'tx')), false);
});

/** A stand-in for transcribe.py: records its arguments, writes English words.json and lang.json {"language":"en"}. */
function fakeTranscribe() {
  const py = join(root, 'faketx.sh');
  writeFileSync(py, '#!/bin/sh\nscript=$1; dir=$2; shift 2\nmkdir -p "$dir/work/tx"\necho "$*" > "$dir/work/tx-args.txt"\n'
    + 'printf %s \'[{"w":"I\\u0027m","s":1.4,"e":1.6},{"w":"constantly","s":1.7,"e":2},{"w":"aware","s":2.1,"e":2.4},{"w":"of","s":2.5,"e":2.6},{"w":"my","s":2.7,"e":2.8},{"w":"mental","s":2.9,"e":3.3}]\' > "$dir/work/tx/words.json"\n'
    + 'printf \'{"language": "en", "source": "asr"}\' > "$dir/work/tx/lang.json"\n', { mode: 0o755 });
  return py;
}

test('words prints the detected language and writes plan.lang only, byte-stable (JSON and hand-written plans)', () => {
  const d = fresh('w-json');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  const planFile = join(d, 'comp', 'assets', 'plan.js');
  const before = readFileSync(planFile, 'utf8');
  const r = va2(['words', d], { VOUR_EDITOR_PY: fakeTranscribe(), EDIT_LANG: '' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.doesNotMatch(readFileSync(join(d, 'work', 'tx-args.txt'), 'utf8'), /--language/);
  assert.match(r.stdout, /language en \(asr\)/);
  assert.match(r.stdout, /plan\.lang = "en"/);
  assert.doesNotMatch(r.stdout, /rewritten in full/);
  assert.equal(readFileSync(planFile, 'utf8'), before.replace('"faceX": 0.5,', '"faceX": 0.5,\n  "lang": "en",'));
  // a second run with the same language changes nothing; another language replaces the value in place
  va2(['words', d], { VOUR_EDITOR_PY: fakeTranscribe(), EDIT_LANG: '' });
  assert.equal(readFileSync(planFile, 'utf8'), before.replace('"faceX": 0.5,', '"faceX": 0.5,\n  "lang": "en",'));
  writeFileSync(planFile, readFileSync(planFile, 'utf8').replace('"lang": "en"', '"lang": "id"'));
  va2(['words', d], { VOUR_EDITOR_PY: fakeTranscribe(), EDIT_LANG: '' });
  assert.equal(readFileSync(planFile, 'utf8'), before.replace('"faceX": 0.5,', '"faceX": 0.5,\n  "lang": "en",'));

  const h = fresh('w-js');
  ok('new', '--example', h, '--mode', 'talk', '--format', 'v', '--take', take);
  const tpl = readFileSync(join(HERE, '..', 'template', 'comp', 'assets', 'plan.js'), 'utf8');
  writeFileSync(join(h, 'comp', 'assets', 'plan.js'), tpl);
  const rh = va2(['words', h], { VOUR_EDITOR_PY: fakeTranscribe(), EDIT_LANG: '' });
  assert.equal(rh.status, 0, rh.stderr + rh.stdout);
  assert.doesNotMatch(rh.stdout, /rewritten in full/);
  assert.equal(readFileSync(join(h, 'comp', 'assets', 'plan.js'), 'utf8'), tpl.replace('faceX: 0.5,', "faceX: 0.5,\n  lang: 'en',"));
});

test('build warns about on-screen words missing from work/tx/words.json, and skips the check without it', () => {
  const d = fresh('w-check');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  const plain = ok('build', d);
  assert.doesNotMatch(plain, /not in the transcript/);
  va2(['words', d], { VOUR_EDITOR_PY: fakeTranscribe(), EDIT_LANG: '' });
  // the example's Indonesian CTA was never said in the English transcript: it is an error, so drop it here
  editPlan(d, (p) => { p.cta = null; });
  const out = ok('build', d);
  // the example plan is Indonesian, the fake transcript English: every example word is flagged
  assert.match(out, /warning: on-screen word "Berhenti" at beat 0 is not in the transcript — on-screen text must be the speaker's own words in their language/);
  assert.match(out, /on-screen word "waktu" at caption 1 is not in the transcript/);
  editPlan(d, (p) => {
    p.beats[1].lead = [["I'M", 1.4], ['Constantly,', 1.7]];
    p.beats[1].keyword = [['mental!', 2.9]];
  });
  const out2 = ok('build', d);
  assert.doesNotMatch(out2, /"I'M" at beat 1|"Constantly," at beat 1|"mental!" at beat 1/);
});

test('build fails on a CTA the speaker never said', () => {
  const d = fresh('cta-check');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  va2(['words', d], { VOUR_EDITOR_PY: fakeTranscribe(), EDIT_LANG: '' });
  editPlan(d, (p) => { p.cta = { on: p.dur - 1.4, off: p.dur, text: 'Comment one habit you are aware of' }; });
  const r = run('build', d);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /CTA "Comment one habit you are aware of" is not what the speaker said/);
});

test('objects ranks the catalog for words, prints the full table without words, and build resolves an alias', async () => {
  const r = run('objects', 'mental');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout.split('\n')[1] ?? '', /brain/);
  assert.match(r.stdout, /lobed brain/);
  const all = run('objects');
  assert.equal(all.status, 0, all.stderr);
  const { OBJECT_CATALOG } = await import('../lib/object-catalog.mjs');
  for (const o of OBJECT_CATALOG) assert.match(all.stdout, new RegExp(`\\b${o.id}\\b`));

  const d = fresh('alias');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  editPlan(d, (p) => { p.beats[1].obj = 'people'; p.beats[1].lead = [['my', 1.4]]; p.beats[1].keyword = [['friends', 2.1]]; p.caps = []; });
  const out = ok('build', d);
  assert.doesNotMatch(out, /suggests/);
  const { PLAN } = await import(pathToFileURL(join(d, 'comp', 'assets', 'plan.resolved.js')).href + '?t=' + Date.now());
  assert.equal(PLAN.beats[1].obj, 'circle');
  assert.match(readFileSync(join(d, 'comp', 'assets', 'plan.js'), 'utf8'), /"obj": "people"/);

  editPlan(d, (p) => { p.beats[1].obj = 'lens'; });
  const wrong = run('build', d);
  assert.equal(wrong.status, 1, 'an object that matches nothing said fails the build');
  assert.match(wrong.stderr, /beat 1: object "lens" \(camera lens\) does not match what is said \("friends", "my"\); try people \(circle: three people figures\)/);
  editPlan(d, (p) => { p.beats[1].obj = 'peeple'; });
  const bad = run('build', d);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /beat 1: unknown object "peeple" for graphite; closest: circle \(three people figures\)/);
});

test('render and finish with VA_DRY=1 print their commands after checking the plan, and touch nothing', () => {
  const d = fresh('dry run');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  const renderLine = `cd ${shq(d)} && npx hyperframes render comp -q delivery -f 30 -o work/picture.mp4`;
  const mixLine = `cd ${shq(d)} && python3 ${MIX} --video work/picture.mp4 --vo work/voice.wav --cues work/cues.json --out-dir out`;
  const r = va2(['render', d], { VA_DRY: '1' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.equal(r.stdout.trim().split('\n').at(-1), renderLine);
  const f = va2(['finish', d], { VA_DRY: '1' });
  assert.equal(f.status, 0, f.stderr + f.stdout);
  const lines = f.stdout.trim().split('\n');
  assert.deepEqual(lines.slice(-2), [renderLine, mixLine]);
  for (const p of ['PLAN.md', 'work/cues.json', 'work/picture.mp4', 'work/retention.json', 'out/final.mp4']) {
    assert.equal(existsSync(join(d, p)), false, p);
  }
});

test('finish aborts before rendering when the plan has errors, and records them in work/retention.json', () => {
  const d = fresh('finish-bad');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  editPlan(d, (p) => { delete p.beats[1].sfx; });
  const r = run('finish', d);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stderr, /error: .*sfx/i);
  assert.doesNotMatch(r.stdout, /hyperframes render/);
  assert.equal(existsSync(join(d, 'work', 'picture.mp4')), false);
  assert.equal(existsSync(join(d, 'out', 'final.mp4')), false);
  const ret = JSON.parse(readFileSync(join(d, 'work', 'retention.json'), 'utf8'));
  assert.ok(ret.plan.errors.length >= 1);
  assert.equal(ret.render, null);
});

test('finish fails on a canvas asset missing from comp/ (build only warns)', () => {
  const d = fresh('finish-canvas');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  editPlan(d, (p) => { p.beats[4].asset = 'assets/media/nope.png'; });
  const r = run('finish', d);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stderr, /error: canvas asset assets\/media\/nope\.png not found in comp\//);
  assert.equal(existsSync(join(d, 'work', 'picture.mp4')), false);
  const dry = va2(['render', d], { VA_DRY: '1' });
  assert.equal(dry.status, 1, 'render refuses the missing asset too');
});

test('finish fails on an explicit sfx file missing from the pack', () => {
  const d = fresh('finish-sfx');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  editPlan(d, (p) => { p.beats[2].sfx = 'nope.wav'; });
  const r = va2(['finish', d], { VA_DRY: '1' });
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stderr, /error: sfx nope\.wav not found in /);
});

// ------------------------------------------------------------------ mix_dual.py WhatsApp copy orientation, finish size guard
function mixOnce(w, h) {
  const t = mkdtempSync(join(root, `mix-${w}x${h}-`));
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=0x336699:s=${w}x${h}:r=30:d=3`,
    '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', join(t, 'picture.mp4')]);
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=3', '-ac', '1', join(t, 'voice.wav')]);
  // every cues key is optional in mix_dual.py; "bgm": null skips the default music bed to keep this fast
  writeFileSync(join(t, 'cues.json'), JSON.stringify({ bgm: null, cues: [] }));
  execFileSync('python3', [MIX, '--video', 'picture.mp4', '--vo', 'voice.wav', '--cues', 'cues.json', '--out-dir', join(t, 'out')],
    { cwd: t, stdio: 'pipe' });
  const dims = (f) => { const s = probe(join(t, 'out', f)); return [s.width, s.height]; };
  return { final: dims('final.mp4'), wa: dims('final-wa.mp4') };
}

test('mix_dual.py makes a 1280x720 WhatsApp copy of a landscape master', () => {
  assert.deepEqual(mixOnce(1920, 1080), { final: [1920, 1080], wa: [1280, 720] });
});

test('mix_dual.py keeps the 720x1280 WhatsApp copy for a portrait master', () => {
  assert.deepEqual(mixOnce(1080, 1920), { final: [1080, 1920], wa: [720, 1280] });
});

test('finish fails when out/final.mp4 does not match the plan format, and clears a stale retention.json', () => {
  const d = fresh('finish-size');
  ok('new', '--example', d, '--mode', 'talk', '--format', 'v', '--take', take);
  // a stand-in npx whose "render" is a 16:9 picture for this 9:16 project
  const bin = mkdtempSync(join(root, 'fakebin-'));
  writeFileSync(join(bin, 'npx'), `#!/bin/sh\n"${FFMPEG}" -y -v error -f lavfi -i testsrc=s=1920x1080:r=30:d=20 -c:v libx264 -preset ultrafast -pix_fmt yuv420p work/picture.mp4\n`, { mode: 0o755 });
  writeFileSync(join(d, 'work', 'retention.json'), '{"stale":true}\n');
  const r = va2(['finish', d], { PATH: `${bin}:${process.env.PATH}` });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /finish: .*final\.mp4 is 1920x1080, expected 1080x1920 for format "v"/);
  assert.equal(existsSync(join(d, 'work', 'retention.json')), false);
});

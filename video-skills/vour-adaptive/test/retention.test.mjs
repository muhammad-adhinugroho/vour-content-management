import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PLAN } from '../template/comp/assets/plan.js';
import { checkPlan, checkRender } from '../lib/retention.mjs';
import { measureVideo } from '../lib/measure.mjs';

const clone = (o) => JSON.parse(JSON.stringify(o));
const has = (list, re) => list.some((m) => re.test(m));

test('template plan has no hard errors', () => {
  const r = checkPlan(PLAN);
  assert.deepEqual(r.errors, []);
  assert.equal(r.stats.firstCut, 1.3);
  assert.equal(r.stats.longestRun, 4);
});

test('first cut over 1.5 s is an error', () => {
  const p = clone(PLAN);
  p.beats[0].off = 2.0;
  p.beats[1].on = 2.0;
  assert.ok(has(checkPlan(p).errors, /first cut 2\.00 s > 1\.5 s/));
});

test('frame 0 needs hero or face and a hook keyword', () => {
  const p = clone(PLAN);
  delete p.beats[0].keyword;
  assert.ok(has(checkPlan(p).errors, /frame 0/));
  const q = clone(PLAN);
  q.beats[0].register = 'graphite';
  assert.ok(has(checkPlan(q).errors, /frame 0/));
  q.beats[0].obj = 'clock';
  assert.ok(!has(checkPlan(q).errors, /frame 0/));
});

test('more than 6 words per screen is an error', () => {
  const p = clone(PLAN);
  p.beats[2].lead = [['a', 1.4], ['b', 1.5], ['c', 1.6], ['d', 1.7], ['e', 1.8], ['f', 1.9]];
  p.beats[2].keyword = [['g', 2.0]];
  assert.ok(has(checkPlan(p).errors, /7 words on screen at beat 2/));
  const c = clone(PLAN);
  c.caps[2].words = Array.from({ length: 7 }, (_, i) => ['w', 1.4 + i * 0.1]);
  assert.ok(has(checkPlan(c).errors, /7 words on screen at caption 2/));
});

test('register change without sfx is an error', () => {
  const p = clone(PLAN);
  delete p.beats[1].sfx;
  assert.ok(has(checkPlan(p).errors, /no SFX on register change at 1\.30 s/));
  const q = clone(PLAN);
  q.beats[2].sfx = undefined;
  assert.ok(has(checkPlan(q).errors, /no SFX on register change at 5\.00 s/));
});

test('CTA is optional, short, and only the speaker\'s own words', () => {
  const none = clone(PLAN);
  delete none.cta;
  assert.ok(!has(checkPlan(none).errors, /CTA/), 'no CTA is fine: the speaker did not ask for anything');
  none.cta = null;
  assert.ok(!has(checkPlan(none).errors, /CTA/));
  const long = clone(PLAN);
  long.cta = { on: 18, off: 20, text: 'Komentar MCP' };
  assert.ok(has(checkPlan(long).errors, /CTA 2\.00 s > 1\.5 s/));
  // a spoken "follow for more" is the speaker's own CTA, not an error
  const spoken = clone(PLAN);
  spoken.cta = { on: 18.5, off: 20, text: 'Follow for more' };
  const said = [...'follow for more'.split(' ')].map((w) => ({ w }));
  assert.ok(!has(checkPlan(spoken, { words: said }).errors, /CTA/));
  // a CTA the speaker never said is invented: error when the transcript is known
  const invented = clone(PLAN);
  invented.cta = { on: 18.5, off: 20, text: 'Comment one habit you are aware of' };
  const words = ['so', 'be', 'aware', 'of', 'your', 'habits'].map((w) => ({ w }));
  assert.ok(has(checkPlan(invented, { words }).errors, /CTA "Comment one habit you are aware of" is not what the speaker said/));
});

test('reel length applies only to v reels', () => {
  const p = clone(PLAN);
  p.dur = 30;
  p.beats[p.beats.length - 1].off = 30;
  p.cta = { on: 28.5, off: 30, text: 'Komentar MCP' };
  assert.ok(has(checkPlan(p).errors, /reel length 30\.0 s outside 18–21 s/));
  p.target = 'long';
  assert.ok(!has(checkPlan(p).errors, /reel length/));
  const h = clone(p);
  h.target = 'reel';
  h.format = 'h';
  assert.ok(!has(checkPlan(h).errors, /reel length/));
});

test('soft rules are warnings only', () => {
  const r = checkPlan(PLAN);
  assert.ok(has(r.warnings, /light\/dark flips 0 < 3/));
  assert.ok(!has(r.errors, /flips/));
  assert.equal(r.stats.flips, 0);

  const p = clone(PLAN);
  p.beats = [
    { on: 0, off: 9, register: 'face', keyword: [['x', 0.1]] },
    { on: 9, off: 20, register: 'graphite', obj: 'clock', sfx: 'auto' },
  ];
  const w = checkPlan(p);
  assert.ok(has(w.warnings, /cuts per 10 s 0\.5 < 2\.5/));
  assert.ok(has(w.warnings, /register "face" runs 9 s > 8 s/));
  assert.ok(has(w.warnings, /register "graphite" runs 11 s > 8 s/));
  assert.ok(!has(w.warnings, /face share/));
  assert.equal(w.stats.longestRun, 11);
});

test('face share warns only in talk mode and counts cutouts', () => {
  const s = clone(PLAN);
  s.mode = 'screen';
  s.media.screen = 'assets/media/screen.mp4';
  assert.ok(!has(checkPlan(s).warnings, /face share/));
  // face beats 0-1.3, 5-9, 17-20 (8.3 s of 20) plus a cut-out lightbox 9-13 (4 s): 62 %
  const p = clone(PLAN);
  p.beats[3].subject = 'cutout';
  const r = checkPlan(p);
  assert.ok(has(r.warnings, /face share 62% outside 30–50%/));
  assert.equal(Math.round(r.stats.faceShare * 100), 62);
});

test('face share counts a lightbox beat the way va matte cuts it out: default cutout in talk mode, half a canvas face beat', () => {
  const p = clone(PLAN);
  delete p.beats[3].subject;                    // talk mode default: cutout, as va matte does
  assert.equal(Math.round(checkPlan(p).stats.faceShare * 100), 62);
  p.beats[3].subject = 'none';
  assert.equal(Math.round(checkPlan(p).stats.faceShare * 1000), 415);
  p.beats[4].face = true;                       // canvas 13-17: the speaker holds the first 2 s
  assert.equal(Math.round(checkPlan(p).stats.faceShare * 1000), 515);
  const s = clone(PLAN);
  s.mode = 'screen';
  s.media.screen = 'assets/media/screen.mp4';
  delete s.beats[3].subject;                    // screen mode default: no cutout
  assert.equal(Math.round(checkPlan(s).stats.faceShare * 1000), 415);
});

test('the example plan warns only about flips (0 until eclipse) and keeps face share in 30–50 %', () => {
  const r = checkPlan(PLAN);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.warnings, ['light/dark flips 0 < 3']);
  assert.ok(r.stats.faceShare >= 0.3 && r.stats.faceShare <= 0.5, `face share ${r.stats.faceShare}`);
});

test('captions covering under 60 % of the video warn, never fail', () => {
  const p = clone(PLAN);
  p.caps = [{ on: 0.1, off: 1.3, words: [['Berhenti', 0.1, 'k']] }];
  const r = checkPlan(p);
  assert.ok(has(r.warnings, /^captions cover 6% of the video, below 60%$/), r.warnings.join('; '));
  assert.ok(!has(r.errors, /caption/));
  for (const caps of [[], undefined]) {
    const q = clone(PLAN);
    q.caps = caps;
    const w = checkPlan(q);
    assert.ok(has(w.warnings, /^captions cover 0% of the video, below 60%$/), String(caps));
    assert.ok(!has(w.errors, /caption/));
  }
});

// ---- render check -----------------------------------------------------------------------

const FFMPEG = existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
let dir;
const gap3 = () => path.join(dir, 'gap3.mp4');
const gap2 = () => path.join(dir, 'gap2.mp4');

function makeClip(out, blackSeconds) {
  execFileSync(FFMPEG, [
    '-y', '-loglevel', 'error',
    '-f', 'lavfi', '-i', 'testsrc=d=1:s=90x160:r=30',
    '-f', 'lavfi', '-i', `color=black:s=90x160:r=30:d=${blackSeconds}`,
    '-f', 'lavfi', '-i', 'testsrc2=d=1:s=90x160:r=30',
    '-filter_complex', '[0:v][1:v][2:v]concat=n=3:v=1:a=0,format=yuv420p[v]',
    '-map', '[v]', '-r', '30', '-c:v', 'libx264', '-crf', '12', out,
  ]);
}

before(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'va-retention-'));
  makeClip(gap3(), 0.1);
  makeClip(gap2(), 2 / 30);
});
after(() => rmSync(dir, { recursive: true, force: true }));

test('measureVideo finds a 3-frame black gap and checkRender fails it', async () => {
  const m = await measureVideo(gap3());
  assert.equal(m.fps, 30);
  assert.ok(Math.abs(m.duration - (2 + 3 / 30)) < 0.1);
  assert.deepEqual(m.uniformRuns, [{ start: 1, frames: 3 }]);
  assert.ok(m.cuts.some((t) => Math.abs(t - 1) < 0.05));
  const r = checkRender(m, PLAN);
  assert.ok(has(r.errors, /uniform run of 3 frames at 1\.00 s/));
});

test('a 2-frame gap passes the render check', async () => {
  const m = await measureVideo(gap2());
  assert.deepEqual(m.uniformRuns, [{ start: 1, frames: 2 }]);
  assert.deepEqual(checkRender(m, PLAN).errors, []);
});

test('checkRender warns when the measured first cut is late', () => {
  const r = checkRender({ duration: 5, fps: 30, uniformRuns: [], cuts: [2.2, 3] }, PLAN);
  assert.deepEqual(r.errors, []);
  assert.ok(has(r.warnings, /first cut 2\.20 s > 1\.5 s/));
  assert.deepEqual(checkRender({ duration: 5, fps: 30, uniformRuns: [], cuts: [1.0] }, PLAN).warnings, []);
});

// ---- screen mode ------------------------------------------------------------------------
/** A valid screen-mode plan: screen, graphite, canvas, screen. */
function screenPlan() {
  const p = clone(PLAN);
  p.mode = 'screen';
  p.media = { take: 'assets/media/talk.mp4', screen: 'assets/media/talk.mp4' };
  p.beats = [
    { on: 0, off: 1.3, register: 'screen', keyword: [['Lihat', 0.1]] },
    { on: 1.3, off: 6, register: 'graphite', obj: 'clock', sfx: 'auto', keyword: [['waktu', 1.5]] },
    { on: 6, off: 12, register: 'canvas', asset: 'assets/media/proof.png', sfx: 'auto', keyword: [['bukti', 6.2]] },
    { on: 12, off: 20, register: 'screen', sfx: 'auto', keyword: [['selesai', 12.2]] },
  ];
  return p;
}

test('screen mode: a screen opener with a hook keyword is a frame-0 hero', () => {
  const r = checkPlan(screenPlan());
  assert.ok(!has(r.errors, /frame 0/), r.errors.join('; '));
  assert.ok(!has(r.warnings, /screen mode should/), r.warnings.join('; '));
  const p = screenPlan();
  delete p.beats[0].keyword;
  assert.ok(has(checkPlan(p).errors, /frame 0/), 'the hook keyword is still required');
});

test('screen mode warns (only) when it does not open or close on screen', () => {
  const p = screenPlan();
  p.beats[0] = { on: 0, off: 1.3, register: 'graphite', obj: 'clock', keyword: [['Lihat', 0.1]] };
  p.beats[1].sfx = 'auto';
  p.beats[3].register = 'canvas';
  p.beats[3].asset = 'assets/media/proof.png';
  const r = checkPlan(p);
  assert.ok(has(r.warnings, /screen mode should open on "screen"/));
  assert.ok(has(r.warnings, /screen mode should close on "screen"/));
  assert.ok(!has(r.errors, /screen mode/));
  // a talk plan never gets these
  const t = checkPlan(PLAN);
  assert.ok(!has(t.warnings, /screen mode should/));
});

test('transcript check: on-screen words missing from words.json are warnings, case and punctuation ignored; skipped without words', () => {
  const words = ['Berhenti', 'scroll.', 'Kamu', 'buang', 'waktu', 'tiap', 'hari,', 'Cukup', 'satu', 'prompt', 'Agen', 'jalan', 'sendiri', 'Hasilnya',
    'terbukti', 'Coba', 'sekarang', 'gratis!'].map((w, i) => ({ w, s: i, e: i + 0.5 }));
  assert.deepEqual(checkPlan(PLAN, { words }).warnings.filter((w) => /transcript/.test(w)), []);
  assert.ok(!has(checkPlan(PLAN).warnings, /transcript/), 'no words.json: no check');
  const p = clone(PLAN);
  p.beats[1].keyword = [['time', 2.1]];
  p.caps[2].words[0] = ['Enough', 5.1];
  const w = checkPlan(p, { words }).warnings;
  assert.ok(has(w, /^on-screen word "time" at beat 1 is not in the transcript — on-screen text must be the speaker's own words in their language$/), w.join('\n'));
  assert.ok(has(w, /on-screen word "Enough" at caption 2 is not in the transcript/));
  // a hyphenated on-screen word matches the ASR's split words, and the other way round
  const split = [{ w: 'self', s: 0, e: 0.2 }, { w: 'realization.', s: 0.2, e: 0.6 }];
  const q = clone(PLAN); q.beats[0].keyword = [['self-realization', 0.1]]; q.beats[0].lead = [['selfrealization', 0]];
  assert.ok(!has(checkPlan(q, { words: split }).warnings, /at beat 0 is not/));
});

test('object meaning: an error when the object matches nothing said, a warning when another fits clearly better', () => {
  const p = clone(PLAN);
  p.beats[1].obj = 'habits';  // a dial with dots
  p.beats[1].lead = [["I'm", 1.4], ['constantly', 1.7]];
  p.beats[1].keyword = [['aware', 2.1]];
  p.caps = [];
  assert.ok(has(checkPlan(p).errors, /^beat 1: object "habits" \(round dial with dots\) does not match what is said \("aware", "I'm", "constantly"\); try awareness \(aware: bust with a halo ring\)/));
  p.beats[1].objReason = 'the dial is the speaker\'s product';
  assert.ok(!has(checkPlan(p).errors, /does not match/), 'objReason downgrades it');
  assert.ok(has(checkPlan(p).warnings, /kept: objReason/));
  delete p.beats[1].objReason;
  p.beats[1].obj = 'aware';
  assert.ok(!has(checkPlan(p).errors, /does not match/));
  // caption words spoken during the beat count too
  const q = clone(PLAN);
  q.beats[1].obj = 'checklist';
  q.beats[1].lead = [['I', 1.4]];
  q.beats[1].keyword = [['constantly', 2.1]];
  q.caps = [{ on: 1.4, off: 4, words: [['my', 2.5], ['habits', 3.0]] }];
  assert.ok(!has(checkPlan(q).errors, /does not match/));
  // a text card (no obj) is always fine
  const r = clone(PLAN);
  delete r.beats[1].obj;
  assert.ok(!has(checkPlan(r).errors, /does not match|obj/));
  // better fit: warning
  const w = clone(PLAN);
  w.beats[1].obj = 'circle';
  w.beats[1].lead = [['my', 1.4], ['people', 1.6]];
  w.beats[1].keyword = [['mental', 2.1]];
  w.caps = [];
  assert.ok(!has(checkPlan(w).errors, /does not match/));
  assert.ok(!has(checkPlan(PLAN).errors, /does not match/), 'the template plan picks fitting objects');
});

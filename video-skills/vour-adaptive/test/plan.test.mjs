import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAN } from '../template/comp/assets/plan.js';
import { REGISTERS, AVAILABLE, H_LAYOUTS, SWAP_H, PHASE, DARK } from '../lib/registers.mjs';
import { validatePlan, normalizeForFormat, planToMarkdown, cuesFromPlan } from '../lib/plan.mjs';
import { GRAPHITE_OBJECTS } from '../lib/graphite-objects.mjs';
import { LIGHTBOX_OBJECTS } from '../lib/lightbox-objects.mjs';

const clone = (o) => JSON.parse(JSON.stringify(o));
const mini = (beats, extra = {}) => ({
  format: 'v', mode: 'talk', target: 'reel', accent: '#ff5145', dur: beats.at(-1).off,
  faceX: 0.5, media: { take: 'assets/media/talk.mp4', screen: null },
  beats, caps: [], cta: { on: 0, off: 1, text: 'Komentar MCP' }, ...extra,
});

test('registers catalogue', () => {
  assert.deepEqual(REGISTERS, ['face', 'screen', 'graphite', 'lightbox', 'canvas', 'storyboard', 'eclipse', 'cortex', 'amethyst']);
  assert.deepEqual([...AVAILABLE].sort(), ['canvas', 'face', 'graphite', 'lightbox', 'screen']);
  assert.deepEqual([...H_LAYOUTS].sort(), ['canvas', 'face', 'graphite', 'screen']);
  assert.deepEqual(SWAP_H, { lightbox: 'canvas', cortex: 'graphite', amethyst: 'graphite', storyboard: 'canvas', eclipse: 'canvas' });
  assert.equal(PHASE.eclipse, 2);
  for (const r of ['cortex', 'amethyst', 'storyboard']) assert.equal(PHASE[r], 3);
  for (const r of ['face', 'screen', 'graphite', 'lightbox', 'canvas']) assert.equal(PHASE[r], 1);
  assert.deepEqual([...DARK], ['eclipse']);
});

test('validatePlan accepts the template example plan', () => {
  assert.deepEqual(validatePlan(PLAN).errors, []);
});

test('unavailable register names the phase and a replacement', () => {
  const p = clone(PLAN); p.beats[2].register = 'eclipse';
  const { errors } = validatePlan(p);
  assert.ok(errors.some((e) => /eclipse.*phase 2.*(canvas|graphite)/.test(e)), errors.join('\n'));
  assert.ok(errors.some((e) => e.startsWith('beat 2:')));
});

test('unknown register is an error', () => {
  const p = clone(PLAN); p.beats[1].register = 'hologram';
  assert.ok(validatePlan(p).errors.some((e) => /beat 1: unknown register "hologram"/.test(e)));
});

test('screen beat in talk mode needs media.screen', () => {
  const p = mini([{ on: 0, off: 2, register: 'screen', keyword: [['x', 0]] }]);
  assert.match(validatePlan(p).errors.join('\n'), /screen beat needs media\.screen/);
  p.media.screen = 'assets/media/screen.mp4';
  assert.doesNotMatch(validatePlan(p).errors.join('\n'), /screen beat needs media\.screen/);
});

test('overlapping beats are reported', () => {
  const p = mini([{ on: 0, off: 2, register: 'face' }, { on: 1.5, off: 3, register: 'canvas' }]);
  assert.match(validatePlan(p).errors.join('\n'), /beats overlap at 1\.5/);
});

test('gaps and coverage are reported', () => {
  const p = mini([{ on: 0, off: 2, register: 'face' }, { on: 2.5, off: 3, register: 'canvas' }]);
  assert.match(validatePlan(p).errors.join('\n'), /gap at 2/);
  const q = mini([{ on: 0, off: 2, register: 'face' }], { dur: 5 });
  assert.match(validatePlan(q).errors.join('\n'), /beats end at 2 but dur is 5/);
});

test('shape errors', () => {
  const p = clone(PLAN); p.format = 'sq'; delete p.accent; p.beats = [];
  const e = validatePlan(p).errors.join('\n');
  assert.match(e, /format must be "v" or "h"/);
  assert.match(e, /accent must be #rrggbb/);
  assert.match(e, /beats must be a non-empty array/);
  assert.ok(validatePlan(null).errors.length > 0);
});

test('h format only allows 16:9 layouts', () => {
  const p = mini([{ on: 0, off: 2, register: 'lightbox' }], { format: 'h' });
  assert.match(validatePlan(p).errors.join('\n'), /lightbox has no 16:9 layout/);
  assert.deepEqual(validatePlan(normalizeForFormat(p).plan).errors.filter((e) => /16:9/.test(e)), []);
});

test('normalizeForFormat swaps for h, reports swaps, leaves input unchanged', () => {
  const p = mini([{ on: 0, off: 2, register: 'lightbox' }, { on: 2, off: 4, register: 'graphite' }], { format: 'h' });
  const before = clone(p);
  const { plan, swaps } = normalizeForFormat(p);
  assert.deepEqual(plan.beats.map((b) => b.register), ['canvas', 'graphite']);
  assert.deepEqual(swaps, [{ index: 0, from: 'lightbox', to: 'canvas', placeholder: true }]);
  assert.deepEqual(p, before);
  assert.notEqual(plan.beats, p.beats);
});

test('normalizeForFormat on v is a deep copy with no swaps', () => {
  const { plan, swaps } = normalizeForFormat(PLAN);
  assert.deepEqual(swaps, []);
  assert.deepEqual(plan, PLAN);
  assert.notEqual(plan.beats[0], PLAN.beats[0]);
});

test('planToMarkdown renders one row per beat', () => {
  const p = mini([{ on: 0, off: 1.4, register: 'graphite', obj: 'tag', keyword: [['Murah', 0.2]], sfx: 'auto' }]);
  const md = planToMarkdown(p);
  assert.match(md, /^\| Time \| Register \| Headline \| Object \/ asset \| SFX \|/m);
  assert.match(md, /^\| 0\.00–1\.40 \| graphite \|/m);
  assert.match(md, /Murah/);
  assert.match(md, /tag/);
  const full = planToMarkdown(PLAN);
  assert.equal(full.split('\n').filter((l) => /^\| \d/.test(l)).length, PLAN.beats.length);
});

test('cuesFromPlan emits one cue per register change', () => {
  const p = mini([
    { on: 0, off: 1.4, register: 'face' },
    { on: 1.4, off: 4, register: 'graphite' },
    { on: 4, off: 6, register: 'graphite' },
    { on: 6, off: 8, register: 'canvas' },
  ]);
  const defaults = { graphite: 'g.wav', canvas: 'c.wav', face: 'f.wav' };
  const c = cuesFromPlan(p, defaults);
  assert.equal(c.bgm_gain, 0.11);
  assert.equal(c.duck_gain, 0.45);
  assert.deepEqual(c.vo_ranges, [[0.1, 7.9]]);
  assert.deepEqual(c.cues, [
    { file: 'g.wav', at: 1.4, gain: 0.42, max_dur: 0.8 },
    { file: 'c.wav', at: 6, gain: 0.42, max_dur: 0.8 },
  ]);
});

test('cuesFromPlan honours explicit sfx, first beat and auto', () => {
  const p = mini([
    { on: 0, off: 1.4, register: 'face', sfx: 'boom.wav' },
    { on: 1.4, off: 4, register: 'face', sfx: 'hit.wav' },
    { on: 4, off: 6, register: 'canvas', sfx: 'auto' },
  ]);
  const c = cuesFromPlan(p, { canvas: 'c.wav' });
  assert.deepEqual(c.cues.map((x) => [x.file, x.at]), [['boom.wav', 0], ['hit.wav', 1.4], ['c.wav', 4]]);
});

test('graphite beat with an unknown object is an error', () => {
  const p = clone(PLAN); p.beats[1].obj = 'nope';
  assert.match(validatePlan(p).errors.join('\n'), /beat 1: unknown object "nope"/);
});

test('graphite beat without obj is an error', () => {
  const p = clone(PLAN); delete p.beats[1].obj;
  assert.match(validatePlan(p).errors.join('\n'), /beat 1: graphite beat needs obj/);
});

test('every known graphite object validates', () => {
  for (const obj of GRAPHITE_OBJECTS) {
    const p = clone(PLAN); p.beats[1].obj = obj;
    assert.deepEqual(validatePlan(p).errors, [], obj);
  }
});

// ------------------------------------------------------------------ lightbox beats (beat 3 of the example plan)
test('the example plan lightbox beat is valid', () => {
  assert.equal(PLAN.beats[3].register, 'lightbox');
  assert.ok(LIGHTBOX_OBJECTS.includes(PLAN.beats[3].obj));
  // a clean stage: the cut-out would push the example's face share over 50 % (va matte cuts out by default in talk mode)
  assert.equal(PLAN.beats[3].subject, 'none');
});

test('lightbox beat with an unknown object is an error', () => {
  const p = clone(PLAN); p.beats[3].obj = 'clock';
  assert.match(validatePlan(p).errors.join('\n'), /beat 3: unknown object "clock" for lightbox; closest: /);
});

test('an object alias validates and normalizeForFormat writes the real id; an alias of a graphite-only object fails on lightbox', () => {
  const p = clone(PLAN); p.beats[1].obj = 'people'; p.beats[3].obj = 'camera';
  assert.deepEqual(validatePlan(p).errors, []);
  const { plan } = normalizeForFormat(p);
  assert.equal(plan.beats[1].obj, 'circle');
  assert.equal(plan.beats[3].obj, 'lens');
  assert.equal(p.beats[1].obj, 'people', 'the input plan is not changed');
  p.beats[3].obj = 'price';
  assert.match(validatePlan(p).errors.join('\n'), /beat 3: unknown object "price" for lightbox; closest: .*\(.+\)/);
});

test('an unknown object lists the closest ids with what they look like', () => {
  const p = clone(PLAN); p.beats[1].obj = 'peeple';
  assert.match(validatePlan(p).errors.join('\n'), /beat 1: unknown object "peeple" for graphite; closest: circle \(three people figures\)/);
});

test('plan.lang is optional and must be a language code', () => {
  const p = clone(PLAN); p.lang = 'en';
  assert.deepEqual(validatePlan(p).errors, []);
  p.lang = 'English';
  assert.match(validatePlan(p).errors.join('\n'), /lang must be a language code/);
});

test('lightbox beat without obj is an error', () => {
  const p = clone(PLAN); delete p.beats[3].obj;
  assert.match(validatePlan(p).errors.join('\n'), /beat 3: lightbox beat needs obj/);
});

test('every known lightbox object validates', () => {
  for (const obj of LIGHTBOX_OBJECTS) {
    const p = clone(PLAN); p.beats[3].obj = obj;
    assert.deepEqual(validatePlan(p).errors, [], obj);
  }
});

test('lightbox list: up to 3 strings', () => {
  const p = clone(PLAN); p.beats[3].list = ['satu', 'dua', 'tiga'];
  assert.deepEqual(validatePlan(p).errors, []);
  p.beats[3].list = ['satu', 'dua', 'tiga', 'empat'];
  assert.match(validatePlan(p).errors.join('\n'), /beat 3: list has more than 3 items/);
  p.beats[3].list = 'satu';
  assert.match(validatePlan(p).errors.join('\n'), /beat 3: list must be an array of strings/);
  p.beats[3].list = ['satu', 2];
  assert.match(validatePlan(p).errors.join('\n'), /beat 3: list must be an array of strings/);
});

test('lightbox subject is "cutout" or "none"', () => {
  const p = clone(PLAN);
  for (const s of ['cutout', 'none']) { p.beats[3].subject = s; assert.deepEqual(validatePlan(p).errors, [], s); }
  delete p.beats[3].subject;
  assert.deepEqual(validatePlan(p).errors, []);
  p.beats[3].subject = 'face';
  assert.match(validatePlan(p).errors.join('\n'), /beat 3: subject must be "cutout" or "none"/);
});

test('lightbox fg must be a path string', () => {
  const p = clone(PLAN); p.beats[3].fg = 'assets/media/fg_0.webm';
  assert.deepEqual(validatePlan(p).errors, []);
  p.beats[3].fg = 3;
  assert.match(validatePlan(p).errors.join('\n'), /beat 3: fg must be a path under assets\/media\//);
});

test('a lightbox beat in a 16:9 plan is rejected until normalised', () => {
  const p = clone(PLAN); p.format = 'h';
  assert.match(validatePlan(p).errors.join('\n'), /beat 3: lightbox has no 16:9 layout/);
  assert.deepEqual(validatePlan(normalizeForFormat(p).plan).errors, []);
});

// ------------------------------------------------------------------ canvas beats (beat 4 of the example plan)
test('the example plan canvas beat is valid', () => {
  assert.equal(PLAN.beats[4].register, 'canvas');
  assert.equal(PLAN.beats[4].asset, 'assets/media/proof.png');
  assert.deepEqual(validatePlan(PLAN).errors, []);
});

test('canvas beat without an asset is an error', () => {
  const p = clone(PLAN); delete p.beats[4].asset;
  assert.match(validatePlan(p).errors.join('\n'), /beat 4: canvas beat needs an asset/);
  p.beats[4].asset = '';
  assert.match(validatePlan(p).errors.join('\n'), /beat 4: canvas beat needs an asset/);
});

test('canvas asset must be a path under assets/media/', () => {
  for (const bad of ['media/proof.png', '/tmp/proof.png', 'assets/proof.png', 'assets/media/', 'assets/media/../../x.png', 'https://x.com/a.png', 3, ['assets/media/a.png']]) {
    const p = clone(PLAN); p.beats[4].asset = bad;
    assert.match(validatePlan(p).errors.join('\n'), /beat 4: canvas asset must be under assets\/media\//, String(bad));
  }
  for (const good of ['assets/media/proof.png', 'assets/media/shots/app 1.jpg']) {
    const p = clone(PLAN); p.beats[4].asset = good;
    assert.deepEqual(validatePlan(p).errors, [], good);
  }
});

test('a lightbox beat swapped to canvas gets the placeholder proof asset and still validates', () => {
  const p = clone(PLAN); p.format = 'h';
  assert.equal(p.beats[3].asset, undefined);
  const { plan, swaps } = normalizeForFormat(p);
  assert.equal(plan.beats[3].register, 'canvas');
  assert.equal(plan.beats[3].asset, 'assets/media/proof.png');
  assert.deepEqual(swaps, [{ index: 3, from: 'lightbox', to: 'canvas', placeholder: true }]);
  assert.deepEqual(validatePlan(plan).errors, []);
  assert.equal(p.beats[3].asset, undefined, 'input unchanged');
});

test('a swapped beat that already names an asset keeps it, no placeholder', () => {
  const p = mini([{ on: 0, off: 2, register: 'lightbox', obj: 'lens', asset: 'assets/media/shot.jpg' }], { format: 'h' });
  const { plan, swaps } = normalizeForFormat(p);
  assert.equal(plan.beats[0].asset, 'assets/media/shot.jpg');
  assert.deepEqual(swaps, [{ index: 0, from: 'lightbox', to: 'canvas' }]);
  assert.deepEqual(validatePlan(plan).errors, []);
});

test('a swap to graphite never adds an asset', () => {
  const p = mini([{ on: 0, off: 2, register: 'cortex' }], { format: 'h' });
  const { plan, swaps } = normalizeForFormat(p);
  assert.equal(plan.beats[0].asset, undefined);
  assert.deepEqual(swaps, [{ index: 0, from: 'cortex', to: 'graphite' }]);
});

test('canvas face is true or false', () => {
  const p = clone(PLAN);
  for (const f of [true, false]) { p.beats[4].face = f; assert.deepEqual(validatePlan(p).errors, [], String(f)); }
  p.beats[4].face = 'yes';
  assert.match(validatePlan(p).errors.join('\n'), /beat 4: face must be true or false/);
});

test('media.take, media.screen and beat.fg must be paths under assets/media/ (they are written into index.html)', () => {
  const BAD = ['media/take.mp4', '/tmp/a.mp4', 'assets/media/', 'assets/media/../../x.mp4', 'https://x.com/a.mp4', 'javascript:alert(1)', '"><script>', 3];
  for (const bad of BAD) {
    const t = clone(PLAN); t.media.take = bad;
    assert.match(validatePlan(t).errors.join('\n'), /media\.take must be a path under assets\/media\//, String(bad));
    const s = clone(PLAN); s.media.screen = bad;
    assert.match(validatePlan(s).errors.join('\n'), /media\.screen must be a path under assets\/media\//, String(bad));
    const f = clone(PLAN); f.beats[3].fg = bad;
    assert.match(validatePlan(f).errors.join('\n'), /beat 3: fg must be a path under assets\/media\//, String(bad));
  }
  // exactly what `va new` and `va matte` write
  const ok = clone(PLAN);
  ok.media = { take: 'assets/media/talk.mp4', screen: 'assets/media/screen.mp4' };
  ok.beats[3].fg = 'assets/media/fg_0.webm';
  assert.deepEqual(validatePlan(ok).errors, []);
  ok.media.screen = null;
  assert.deepEqual(validatePlan(ok).errors, []);
});

test('a plan without a CTA is valid; a malformed one is not', () => {
  const p = mini([{ on: 0, off: 20, register: 'face' }]);
  delete p.cta;
  assert.deepEqual(validatePlan(p).errors.filter((e) => /cta/i.test(e)), []);
  p.cta = null;
  assert.deepEqual(validatePlan(p).errors.filter((e) => /cta/i.test(e)), []);
  p.cta = { on: 1, text: 'x' };
  assert.ok(validatePlan(p).errors.some((e) => /cta must be \{on, off, text\}/.test(e)));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeIndex, activeAt, reveal, inkFor, formatError, contrast, accentOn } from '../template/comp/assets/time.js';

const beats = [{ on: 0, off: 1.3 }, { on: 1.3, off: 5 }, { on: 5, off: 9 }];

test('activeIndex picks the beat on [on, off) and clamps outside the plan', () => {
  assert.equal(activeIndex(beats, 0), 0);
  assert.equal(activeIndex(beats, 1.29), 0);
  assert.equal(activeIndex(beats, 1.3), 1);
  assert.equal(activeIndex(beats, 8.99), 2);
  assert.equal(activeIndex(beats, 9), 2);
  assert.equal(activeIndex(beats, 40), 2);
  assert.equal(activeIndex(beats, -1), 0);
  assert.equal(activeIndex([], 1), -1);
});

test('activeAt returns the caption chunk on [on, off) or null', () => {
  const caps = [{ on: 0.1, off: 1.3 }, { on: 1.4, off: 3 }];
  assert.equal(activeAt(caps, 0.05), null);
  assert.equal(activeAt(caps, 1.3), null);
  assert.equal(activeAt(caps, 1.4), caps[1]);
  assert.equal(activeAt(undefined, 1), null);
});

test('reveal is 0 before the word, 1 after its pop, monotonic between', () => {
  assert.equal(reveal(0.99, 1), 0);
  assert.equal(reveal(1, 1), 0);
  assert.equal(reveal(1.5, 1), 1);
  const a = reveal(1.03, 1), b = reveal(1.08, 1);
  assert.ok(a > 0 && a < b && b < 1);
});

test('inkFor picks white on the default accent and black on a pale one', () => {
  assert.equal(inkFor('#ff5145'), '#ffffff');
  assert.equal(inkFor('#ffe14d'), '#111111');
  assert.equal(inkFor('nope'), '#ffffff');
});

test('formatError refuses a register without a layout for the plan format', () => {
  const regs = { face: { formats: ['v', 'h'] }, lightbox: { formats: ['v'] }, legacy: {} };
  const plan = (format, register) => ({ format, beats: [{ register: 'face' }, { register }] });
  assert.equal(formatError(plan('v', 'lightbox'), regs), null);
  assert.equal(formatError(plan('h', 'face'), regs), null);
  assert.equal(formatError(plan('h', 'legacy'), regs), null);
  assert.match(formatError(plan('h', 'lightbox'), regs), /beat 1: register "lightbox" has no 16:9 layout.*va build/);
});

test('contrast is the WCAG ratio', () => {
  assert.equal(contrast('#000000', '#ffffff').toFixed(2), '21.00');
  assert.equal(contrast('#777777', '#777777').toFixed(2), '1.00');
});

test('accentOn keeps an accent that already reads on the ground, else darkens it toward ink just enough', () => {
  assert.equal(accentOn('#2148e0', '#eeecf0'), '#2148e0');
  const k = accentOn('#ff5145', '#eeecf0');
  assert.notEqual(k, '#ff5145');
  assert.ok(contrast(k, '#eeecf0') >= 3, k);
  // a near-identical shade: every channel within 8 % of the accent
  const ch = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  ch(k).forEach((v, i) => assert.ok(Math.abs(v - ch('#ff5145')[i]) <= 20, k));
  assert.ok(contrast(accentOn('#ffe066', '#eeecf0', 4.5), '#eeecf0') >= 4.5);
});

test('canvasLayout sizes the proof window from the image aspect, clamped, inside the old window', async () => {
  const { canvasLayout } = await import('../template/comp/assets/registers/canvas.js');
  const size = (W, H, a) => { const P = canvasLayout(W, H, a).proof; return [P.w, P.h]; };
  // 9:16: width 0.52 W as before, height from the aspect clamped to [4:5 .. 16:10]
  assert.deepEqual(size(1080, 1920, 4 / 5), [562, 703]);
  assert.deepEqual(size(1080, 1920), [562, 703], 'no aspect: the 4:5 window');
  assert.deepEqual(size(1080, 1920, 16 / 9), [562, 351], '16:9 clamps to 16:10');
  assert.deepEqual(size(1080, 1920, 1.5), [562, 375]);
  assert.deepEqual(size(1080, 1920, 1 / 2), [562, 703], 'a tall 1:2 proof clamps to 4:5');
  // the bottom edge stays where the 4:5 window ends, so the proof keeps sitting on the headline
  const bottom = (a) => { const P = canvasLayout(1080, 1920, a).proof; return P.cy + P.h / 2; };
  assert.equal(bottom(16 / 9), bottom(4 / 5));
  // 16:9: the largest window of the clamped aspect [1:1 .. 16:10] inside the old 0.4 W x 4:3 one, same centre
  assert.deepEqual(size(1920, 1080, 4 / 3), [768, 576]);
  assert.deepEqual(size(1920, 1080), [768, 576]);
  assert.deepEqual(size(1920, 1080, 16 / 9), [768, 480]);
  assert.deepEqual(size(1920, 1080, 4 / 5), [576, 576], 'a portrait proof clamps to 1:1');
  const h = canvasLayout(1920, 1080, 16 / 9).proof;
  assert.deepEqual([h.cx, h.cy], [Math.round(0.27 * 1920), Math.round(0.45 * 1080)]);
});

test('the caption shows only on talking registers (module.showsCaption); canvas only in the face half of face: true', async () => {
  const { showsCaption } = await import('../template/comp/assets/time.js');
  const reg = async (name) => (await import(`../template/comp/assets/registers/${name}.js`)).default;
  const beat = { on: 13, off: 17 };
  for (const name of ['face', 'screen']) assert.equal(showsCaption(await reg(name), beat, 14), true, name);
  for (const name of ['graphite', 'lightbox', 'canvas']) assert.equal(showsCaption(await reg(name), beat, 14), false, name);
  const canvas = await reg('canvas');
  assert.equal(showsCaption(canvas, { ...beat, face: true }, 14.9), true, 'face half');
  assert.equal(showsCaption(canvas, { ...beat, face: true }, 15), false, 'proof half');
  assert.equal(showsCaption(undefined, beat, 14), false);
});

test('balancedBreak keeps a chunk that fits on one line and splits a long one where the wider line is narrowest', async () => {
  const { balancedBreak } = await import('../template/comp/assets/caption.js');
  assert.equal(balancedBreak([200, 150], 20, 700), 0, 'fits: one line');
  assert.equal(balancedBreak([900], 20, 700), 0, 'one word never splits');
  assert.equal(balancedBreak([200, 200, 200, 200], 20, 700), 2);
  assert.equal(balancedBreak([500, 100, 100, 100], 20, 700), 1);
  assert.equal(balancedBreak([100, 100, 100, 500], 20, 700), 3);
});

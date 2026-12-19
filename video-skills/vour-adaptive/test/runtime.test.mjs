import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeIndex, activeAt, reveal, inkFor, formatError } from '../template/comp/assets/time.js';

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

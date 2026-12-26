// node --test test/*.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PlanError, keepCaptionEdits, moments, plain, readSay, setWords, withWord } from '../words.js';
import { measured, numbersIn } from '../numbers.mjs';

const KIT = dirname(dirname(fileURLToPath(import.meta.url)));
const round = (x) => Math.round(x * 1000) / 1000;
/** A transcript in which every word lasts 0.3 s and starts 0.4 s after the one before. */
const voice = (text) => text.split(/\s+/).map((w, i) => ({ w, s: round(0.3 + i * 0.4), e: round(0.6 + i * 0.4) }));
const shown = (blocks) => blocks.map((b) => b.units.flatMap((u) => u.words).filter((w) => !w.hidden).map((w) => w.text).join(' '));

test('say: the picture divides a page, --- starts the next one, and spoken words can be written another way', () => {
  const pages = readSay('gaji {lima juta|5 juta}\n===\n**habis** (ya)\n---\n[[lagi]] dan lagi');
  assert.deepEqual(pages.map((p) => [shown(p.above), shown(p.below)]), [[['gaji 5 juta'], ['habis']], [[], ['lagi dan lagi']]]);
  assert.equal(pages[0].above[0].units.at(-1).spoken, 'lima juta');
  assert.ok(pages[0].below[0].units[0].words[0].bold && pages[1].below[0].units[0].words[0].label);
});

test('every word of the voice has its scene, and what was left out is named', () => {
  const words = voice('gaji baru masuk sudah habis lagi');
  const { list, dur, caps } = setWords([{ id: 'a', say: 'gaji baru masuk' }, { id: 'b', say: 'sudah **habis** lagi' }], { words });
  assert.deepEqual(list.map((s) => s.start), [0, 1.3]);
  assert.equal(list[0].end, list[1].start); assert.equal(list[1].end, dur);
  assert.deepEqual(caps.map((c) => c.w), ['gaji baru masuk', 'sudah habis lagi']);
  assert.throws(() => setWords([{ id: 'a', say: 'gaji masuk' }, { id: 'b', say: 'sudah habis lagi' }], { words }), (e) => e instanceof PlanError && /Left out: "baru"/.test(e.message));
  assert.throws(() => setWords([{ id: 'a', say: 'gaji baru masuk' }], { words }), /no scene has these words: "sudah habis lagi"/);
});

test('a page of text is gone when the words of the next one come', () => {
  const { list: [sc] } = setWords([{ id: 'a', say: 'satu dua\n---\ntiga empat' }], { words: voice('satu dua tiga empat') });
  assert.ok(sc.pages[0].end <= sc.pages[1].start + 1 / 30 + 1e-9);
  assert.ok(sc.pages[1].below[0].units[0].words[0].t >= sc.pages[1].start);
});

test('a word is found with an ending grown on to it, the plain one first', () => {
  const { list: [sc] } = setWords([{ id: 'a', say: 'gajinya habis begadangmu parah' }], { words: voice('gajinya habis begadangmu parah') }), { at, guess } = moments(sc);
  assert.equal(at('gaji'), at('gajinya')); assert.ok(guess(['begadang']) > at('habis'));
  assert.equal(guess(['kopi']), null);
  assert.throws(() => at('kopi'), /"kopi" is not said here. It says: gajinya habis begadangmu parah/);
});

test('what was changed in the timeline moves on to the new captions', () => {
  const was = [{ i: 0, s: 0, e: 1, w: 'satu' }, { i: 1, s: 1, e: 2, w: 'dua' }], now = [{ i: 0, s: 0, e: 1, w: 'SATU' }];
  assert.deepEqual(keepCaptionEdits(was, was, now), { caps: [{ i: 0, s: 0, e: 1, last: 1, w: 'SATU' }], kept: 2, lost: [] });
});

test('an example carries a word that can be copied', () => {
  assert.match(withWord("give it one: {when: 'kata'}", ['gaji', 'habis!']), /when: 'habis'\} This scene says: gaji habis!/);
});

test('numbers and what they measure, in digits and in words', () => {
  assert.ok(numbersIn('dua puluh lima persen').has(25) && numbersIn('Rp 1.200.000').has(1200000));
  assert.deepEqual(measured('tidur 5 jam, bukan delapan jam').map((m) => m.key), ['5 h', '8 h']);
  assert.equal(plain('Gaji-nya!'), 'gajinya');
});

test('the kit has no look: no colour, no size of text, no style by name', () => {
  for (const f of readdirSync(KIT).filter((n) => /\.(m?js|py)$/.test(n))) {
    const code = readFileSync(join(KIT, f), 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\/|"""[\s\S]*?"""/g, '');
    assert.doesNotMatch(code, /#[0-9a-f]{6}\b|font-?size|\bslab\b|\blife\b/i, f);
  }
});

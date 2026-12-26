// node --test test/*.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FPS, arrivePx, gather, inkOf, leavePx, rise, textLeft } from '../template/motion.js';
import { PlanError, makePlan } from '../template/plan.js';
import { boxes, misspelt, needs, person, points, thing } from '../template/life.js';
import { COLUMN, compose } from '../template/type.js';

const round = (x) => Math.round(x * 1000) / 1000;
/** A transcript in which every word lasts 0.3 s and starts 0.4 s after the one before. */
export const voice = (text) => text.split(/\s+/).map((w, i) => ({ w, s: round(0.3 + i * 0.4), e: round(0.6 + i * 0.4) }));
const plan = (scenes, o = {}) => makePlan(scenes, { words: voice(scenes.map((s) => s.say.replace(/[*()[\]_]|===|---/g, ' ')).join(' ').trim()), ...o });
/** Words as wide as in the real font, about: enough to break lines without a page. */
const wide = (blocks) => { for (const b of blocks) for (const w of b.units.flatMap((u) => u.words)) w.wide = w.text.length * (w.bold ? 0.56 : 0.5); return blocks; };
const rowsOf = (say) => compose(wide(plan([{ id: 'a', say }]).scenes[0].pages[0].below)).rows;

// measured on L05 and L03, workspace/references/FacelessLifeAI/data/gerak.json
const WORD = [39, 34, 30, 27, 24, 21, 18, 15, 15, 12, 9, 9, 6, 6, 6, 3, 3, 3];
const OUT = [3, 3.4, 3.8, 4.2, 4.6, 5.4, 5.8, 6.5, 7.3, 8, 9.4, 10.8, 12.5, 14.9, 19.1, 26.2], IN = [34.1, 22.2, 16.85, 14.05, 11.7, 10.2, 8.9, 7.8, 7.25, 6.35, 5.65, 4.8, 4.55, 4.05, 3.65, 3.1, 2.55, 2.4, 2.1, 2.05, 1.55, 1.3, 1.05, 0.95, 0.8, 0.45];

test('a word rises as it was measured, to within the step of the measurement', () => {
  WORD.forEach((px, f) => assert.ok(Math.abs(rise(f / FPS) - px) <= 1.6, `frame ${f}: ${rise(f / FPS)} for ${px}`));
  assert.equal(rise(20 / FPS), 0); assert.ok(Math.abs(inkOf(0) - 0.18) < 1e-9); assert.equal(inkOf(20 / FPS), 1);
});

test('a scene leaves and arrives at the measured speed', () => {
  OUT.forEach((v, i) => { const a = leavePx((17 - i) / FPS), b = leavePx((16 - i) / FPS);      // the last frame of a scene is one frame before its cut
    assert.ok(Math.abs(b - a - v) <= 1, `leaving, ${16 - i} before the cut: ${b - a} for ${v}`); });
  IN.slice(1).forEach((v, i) => { const d = arrivePx(i / FPS) - arrivePx((i + 1) / FPS); assert.ok(Math.abs(d - v) <= 1, `arriving, frame ${i + 2}: ${d} for ${v}`); });
  assert.equal(arrivePx(1), 0); assert.equal(leavePx(2), 0);
});

test('the letters of a heavy word start small in their own places and have closed up after 14 frames', () => {
  assert.ok(gather(0) > 0.7 && gather(0) < 0.82); assert.ok(gather(7 / FPS) > gather(2 / FPS)); assert.equal(gather(14 / FPS), 1);
});

test('a heavy run stands alone and large between two small lines, like stairs', () => {
  const [a, b, c] = rowsOf('capek tapi **susah tidur** juga');
  assert.deepEqual([a, b, c].map((r) => r.words.map((w) => w.text).join(' ')), ['capek tapi', 'susah tidur', 'juga']);
  assert.ok(b.big && b.size >= 115 && b.size <= 190, `${b.size}`);
  for (const r of [a, c]) assert.ok(!r.big && r.size >= 60 && r.size <= 72);
  assert.ok(a.x >= b.x && c.x + c.w <= b.x + b.w + 1 && c.x > a.x, 'the first starts at the left of the heavy one, the last ends at its right');
});

test('several heavy words in a sentence stay inside it', () => {
  const rows = rowsOf('orang **tidak butuh** ponsel baru tapi **tetap beli** tiap tahun');
  assert.ok(rows.length <= 3 && rows.every((r) => !r.big && r.size >= 60 && r.size <= 72 && r.w <= COLUMN + 1));
});

test('points are as large as a phone needs, and only smaller when a word would not fit', () => {
  const point = (say, o) => compose(wide(plan([{ id: 'a', say, show: points('orang') }]).scenes[0].pages[0].below), o).rows, beside = { column: 500, left: 500, point: [62, 58, 54, 48], beside: true };
  assert.deepEqual([...new Set(point('* harga jual dinaikkan\n* rekrutmen diperlambat', beside).map((r) => r.size))], [62]);
  const long = point('* mempertanggungjawabkannya sekarang', beside); assert.ok(long[0].size < 62); assert.ok(long.every((r) => r.x + r.w <= 1000 || r.size === 48));
});

test('a text of more than three lines says how many are too many', () => {
  const { over } = compose(wide(plan([{ id: 'a', say: 'satu kalimat yang panjangnya sudah kelewatan sekali untuk dibaca di satu layar ponsel karena isinya terlalu banyak kata' }]).scenes[0].pages[0].below));
  assert.ok(over >= 1);
});

test('the thing is there from the cut and moves on its word', () => {
  const { scenes: [, sc] } = plan([{ id: 'a', say: 'halo semua' }, { id: 'b', say: 'coba cek **HP** kamu', show: thing('hp', { when: 'HP' }) }]);
  assert.ok(sc.show.t <= sc.start); assert.ok(sc.show.act.t > sc.start + 0.7);
  assert.throws(() => plan([{ id: 'b', say: 'coba cek dompet', show: thing('hp', { when: 'HP' }) }]), (e) => e instanceof PlanError && /"HP" is not said here/.test(e.message));
});

test('without a word of its own a figure moves on the heavy word', () => {
  const { scenes: [sc] } = plan([{ id: 'a', say: 'capek tapi **susah** tidur', show: person('susah-tidur') }]);
  assert.ok(Math.abs(sc.show.act.t - sc.pages[0].below[0].units[2].words[0].t) < 1e-6);
});

test('a box is only there on its word, and one nobody says has no place', () => {
  const { scenes: [sc] } = plan([{ id: 'a', say: 'taruh di luar kamar lalu matikan', show: boxes([['Di luar kamar', 'luar'], ['Matikan', 'matikan']]) }]), [a, b] = sc.show.list;
  assert.ok(a.t > sc.start && b.t > a.t + 0.8);
  assert.throws(() => plan([{ id: 'a', say: 'taruh di luar', show: boxes(['Di luar', 'Matikan']) }]), /"Matikan" has no word/);
});

test('two texts are never there at once', () => {
  const { scenes: [sc] } = plan([{ id: 'a', say: 'satu video lagi\n---\nsatu video lagi', show: person('menatap-hp') }]);
  assert.ok(sc.pages[0].end <= sc.pages[1].start + 1 / FPS + 1e-9);
});

test('an edit without a recording has a plan as well', () => {
  const { dur, scenes, cues } = plan([{ id: 'a', say: 'capek tapi **susah tidur**', show: person('susah-tidur') }, { id: 'b', say: 'cek HP kamu', show: thing('hp', { when: 'HP' }) }], { dur: 0 });
  assert.ok(dur > 2 && scenes.length === 2 && cues.length > 1);
});

test('what is written wrong is named with how it is written right', () => {
  const [a] = misspelt([{ id: 'a', say: 'cek HP', show: { kind: 'thing', id: 'hp', wen: 'HP' } }]);
  assert.match(a, /scene "a": thing has no "wen".*when/);
  assert.match(misspelt([{ id: 'b', say: 'x', show: boxes([]) }])[0], /boxes needs 1 to 4/);
  assert.deepEqual(misspelt([{ id: 'a', say: 'cek HP', show: thing('hp', { when: 'HP' }) }]), []);
});

test('the build is told which pictures to bring', () => {
  assert.deepEqual(needs([{ show: thing('hp') }, { show: person('susah-tidur') }, { show: boxes(['x']) }, {}]), { things: ['hp'], figures: ['susah-tidur'], media: [], clips: [] });
});

test('a clock shows the time that is said, and only that', () => {
  const { scenes: [sc] } = plan([{ id: 'a', say: 'tahu tahu jam dua pagi', show: thing('jam', { when: 'dua', clock: '02:00' }) }]);
  assert.equal(sc.show.clock, 120);
  assert.match(misspelt([{ id: 'a', say: 'jam dua', show: thing('jam', { when: 'jam' }) }])[0], /which time.*clock: '02:00'/);
  assert.match(misspelt([{ id: 'a', say: 'jam dua', show: thing('hp', { clock: '02:00' }) }])[0], /only a clock/);
  assert.match(misspelt([{ id: 'a', say: 'jam dua', show: thing('jam', { clock: '2 pagi' }) }])[0], /'02:00'/);
});

test('an old text is gone before the first word of the new one', () => {
  const { scenes: [sc] } = plan([{ id: 'a', say: 'kamu bukan malas\n---\ntargetnya yang kebesaran', show: person('orang') }]), next = sc.pages[0].end - 1 / FPS, first = sc.pages[1].below.concat(sc.pages[1].above).flatMap((b) => b.units.flatMap((u) => u.words))[0].t;
  assert.equal(round(next), round(first)); assert.equal(round(textLeft(first, next)), 0); assert.ok(textLeft(first - 2 / FPS, next) > 0); assert.equal(round(textLeft(first - 6 / FPS, next)), 1);
});

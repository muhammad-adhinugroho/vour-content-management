import assert from 'node:assert/strict';
import { test } from 'node:test';
import { amount, boxes, chain, close, map, misspelt, needs, person, photo, points, ribbon, thing } from '../template/life.js';
import { PlanError, makePlan } from '../template/plan.js';
import { counted, grouped } from '../template/visuals.js';

const round = (x) => Math.round(x * 1000) / 1000;
const voice = (text) => text.split(/\s+/).map((w, i) => ({ w, s: round(0.3 + i * 0.4), e: round(0.6 + i * 0.4) }));
const plan = (scenes) => makePlan(scenes, { words: voice(scenes.map((s) => s.say.replace(/(^|\s)(\*|===|---)(?=\s)/g, ' ').replace(/[*()[\]_]/g, ' ')).join(' ').trim()) });
const one = (say, show) => plan([{ id: 'a', say, show }]).scenes[0];

test('close: the thing is whole first, moves in on its words, and is whole again at the end', () => {
  const { show: v, start, end } = one('ini HP kamu (layarnya masih terang terus dan baterainya boros sekali ya kan sampai pagi)', close('hp', [['left', 'Layar terang', 'layarnya'], ['right', 'Baterai boros', 'baterainya']]));
  assert.ok(v.list[0].t - start >= 0.8); assert.ok(v.list[1].t > v.list[0].t); assert.ok(v.back > v.list[1].t + 0.7 && v.back < end - 0.5);
  assert.throws(() => one('layarnya (terang dan baterainya boros sekali ya kan)', close('hp', [['left', 'Layar terang', 'layarnya']])), (e) => e instanceof PlanError && /seen whole for 0\.\d s/.test(e.message));
  assert.throws(() => one('ini HP kamu (layarnya terang dan baterainya boros sekali)', close('hp', [['left', 'Layar terang', 'layarnya'], ['right', 'Baterai boros', 'baterainya'], ['left', 'Boros', 'boros']])), /not whole again/);
});

test('close: words that would stand under the moving camera belong in the labels', () => {
  assert.throws(() => one('ini HP kamu layarnya terang dan baterainya boros sekali ya kan', close('hp', [['left', 'Layar terang', 'layarnya']])), /"layarnya terang dan.*in \( \)/s);
});

test('map: what was named before is there, what is named now comes on its word, what comes later is not seen', () => {
  const list = [{ title: 'HP' }, { title: 'Kopi' }, { title: 'Kerjaan' }], { show: v, start } = one('kedua (kopi) sore', map('bantal', list, { done: 1 }));
  assert.ok(v.list[0].t < start); assert.ok(v.list[1].t > start && Number.isFinite(v.list[1].t)); assert.equal(v.list[2].t, Infinity);
  assert.throws(() => one('kedua teh sore', map('bantal', list, { done: 1 })), /none of them is named here/);
  assert.match(misspelt([{ id: 'a', say: 'x', show: map('bantal', [{ title: 'a' }, { title: 'b' }, { title: 'c' }, { title: 'd' }, { title: 'e' }, { title: 'f' }]) }])[0], /2 to 5/);
});

test('points: the thing stands beside its list, and the list is written in say', () => {
  const sc = one('coba tiga hal\n* HP\n* kopi sore\n* kerjaan', points('susah-tidur'));
  assert.equal(sc.show.act.t, sc.pages[0].below.find((b) => b.type === 'bullet').units[0].words[0].t);
  assert.throws(() => one('coba tiga hal', points('jam')), /points needs a list/);
});

test('amount: the number arrives with its word, in the way it is written', () => {
  const { show: v } = one('upahnya naik (tujuh persen) tahun ini', amount('7,1%', { when: 'tujuh' }));
  assert.ok(v.t > 0.7);
  assert.deepEqual([0, 0.5, 1].map((k) => counted('Rp 4.559.287', null, k)), ['Rp 0', 'Rp 2.279.644', 'Rp 4.559.287']);
  assert.deepEqual([0, 1].map((k) => counted('7,1%', null, k)), ['0,0%', '7,1%']);
  assert.equal(counted('8 jam', '5 jam', 0), '5 jam');
  assert.match(misspelt([{ id: 'a', say: 'x', show: amount('banyak') }])[0], /has no number/);
  assert.throws(() => one('upahnya naik', amount('7,1%')), /has no word/);
});

test('ribbon: every point waits for its word, two at least', () => {
  const { show: v } = one('dari dua juta (dua ratus) jadi tiga juta', ribbon([['2026', 2.2, 'dua'], ['2027', 3, 'tiga']], { unit: ' juta' }));
  assert.ok(v.points[0].t < v.points[1].t);
  assert.match(misspelt([{ id: 'a', say: 'x', show: ribbon([['2026', 2]]) }])[0], /2 to 5/);
  assert.match(misspelt([{ id: 'a', say: 'x', show: ribbon([['2026', 'dua'], ['2027', 3]]) }])[0], /a number/);
});

test('photo: only what the user attached as a picture or recording', () => {
  assert.deepEqual(needs([{ show: photo('pasar.jpg') }]).media, ['pasar.jpg']);
  assert.match(misspelt([{ id: 'a', say: 'x', show: photo('pasar') }])[0], /photo\('pasar\.jpg'\)/);
});

test('close and points take a person as well as a thing', () => {
  const all = { things: ['hp', 'jam'], figures: ['susah-tidur'], media: [], clips: [] };
  assert.deepEqual(needs([{ show: thing('hp') }, { show: points('susah-tidur') }, { show: points('jam') }], (id) => (id === 'susah-tidur' ? 'figures' : 'things')), all);
});

test('amount: what is said before the number stands over it, what follows under it', () => {
  const sc = one('di Bali naiknya sampai (empat puluh dua persen) tahun depan', amount('42%', { when: 'empat' })), text = (side) => sc.pages[0][side].flatMap((b) => b.units.flatMap((u) => u.words)).filter((w) => !w.hidden).map((w) => w.text).join(' ');
  assert.equal(text('above'), 'di Bali naiknya sampai'); assert.equal(text('below'), 'tahun depan');
});

test('the corners are only framed where nothing large stands in them', () => {
  const scenes = plan(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => ({ id, say: 'satu video lagi dulu', show: id === 'd' ? thing('hp') : map('hp', [{ title: 'satu' }, { title: 'dua' }]) }))).scenes;
  assert.deepEqual(scenes.filter((s) => s.framed).map((s) => s.id), ['d']);
});

test('a number never passes through a value nobody said', () => {
  assert.equal(counted('2 jam', '45 menit', 0.5), '45 menit'); assert.equal(counted('2 jam', '45 menit', 1), '2 jam'); assert.equal(counted('1,2 juta', '900 ribu', 0.3), '900 ribu'); assert.equal(counted('8%', '7,5%', 0), '7,5%');
  assert.equal(counted('7 jam', '9 jam', 0.5), '8 jam');
  assert.equal(grouped(5729876, 'id'), '5.729.876'); assert.equal(grouped(5729876, 'en'), '5,729,876'); assert.equal(grouped(2.2, 'id'), '2,2'); assert.equal(grouped(2.2, 'en'), '2.2');
});

test('map: a word may be the second of its kind, or a little later', () => {
  const list = [{ title: 'Kopi pagi', when: 'kopi' }, { title: 'Kopi sore', when: 'kopi#2' }], { show: v } = one('kopi pagi dan kopi sore', map('orang', list));
  assert.ok(v.list[1].t > v.list[0].t); assert.equal(one('kopi pagi dulu', map('orang', list)).show.list[1].t, Infinity);
});

test('chain: every picture comes on its word, the last one is seen, and each part of it is checked', () => {
  const LIST = [['lari', 'Lari pagi', 'lari'], ['menabung', 'nabung', 'nabung'], ['tidur', 'tidur cepat', 'tidur', ['zzz', 'cepat']]], { show: v, end } = one('(lari pagi nabung lalu tidur cepat)', chain(LIST));
  assert.ok(v.list[0].t < v.list[1].t && v.list[1].t < v.list[2].t); assert.ok(end - v.list[2].t > 0.7); assert.ok(v.list[2].mark.t > v.list[2].t);
  assert.deepEqual(needs([{ id: 'a', show: chain(LIST) }], () => 'figures').figures, ['lari', 'menabung', 'tidur']);
  assert.match(misspelt([{ id: 'a', say: 'x', show: chain([['lari', 'Lari']]) }])[0], /2 to 4 pictures/); assert.match(misspelt([{ id: 'a', say: 'x', show: chain([['lari', 'Lari', 'lari'], ['tidur', 'Tidur', 'tidur', 'meledak']]) }])[0], /no mark "meledak"/);
});

test('a mark comes on its word, and only the calendar has days', () => {
  const { show: v } = one('kamu bukan malas kok', person('rebahan', { mark: ['cross', 'bukan'] })); assert.equal(v.mark.how, 'cross'); assert.ok(v.mark.t < v.act.t + 0.5);
  const { show: k, end } = one('lakukan tiap hari ya', thing('kalender', { when: 'hari', days: ['check', 'all', 'tiap'] })); assert.equal(k.days.n, 35); assert.ok(end - k.days.t > 1.4, 'the days are filled in before the cut');
  assert.match(misspelt([{ id: 'a', say: 'x', show: thing('kopi', { days: ['cross', 2, 'x'] }) }])[0], /only the calendar/); assert.match(misspelt([{ id: 'a', say: 'x', show: person('lari', { mark: 'api' }) }])[0], /There are: cross, check/);
  assert.equal(misspelt([{ id: 'a', say: 'x', show: boxes([['satu', 'satu']], { id: 'lari' }) }, { id: 'b', say: 'x', show: amount('5 kilo', { id: 'lari' }) }]).length, 0);
});

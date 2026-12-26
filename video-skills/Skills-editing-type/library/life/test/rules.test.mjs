import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { amount, boxes, clip, map, misspelt, person, photo, ribbon, thing } from '../template/life.js';
import { makePlan } from '../template/plan.js';
import { draftScenes } from '../scripts/draft.mjs';
import { stock } from '../scripts/env.mjs';
import { candidates, propose, readable, says, strays } from '../scripts/meaning.mjs';
import { before, rules } from '../scripts/rules.mjs';

const SKILL = dirname(dirname(fileURLToPath(import.meta.url))), people = stock('figures'), things = stock('things');
const voice = (text) => text.split(/\s+/).map((w, i) => ({ w, s: +(0.3 + i * 0.4).toFixed(3), e: +(0.6 + i * 0.4).toFixed(3) }));
const said = (scenes) => scenes.map((s) => s.say.replace(/(^|\s)(\*|===|---)(?=\s)/g, ' ').replace(/[*()[\]_]/g, ' ')).join(' ').trim();
/** What is wrong with these scenes. o: {kind, given: attachments, texts, sources}. */
const wrong = (scenes, o = {}) => { const words = voice(said(scenes)), plan = makePlan(scenes, { words, cuts: o.cuts }); return rules(plan, { kind: 'keseharian', given: [], texts: [], people, things, words, ...o }); };
const stray = (say, show, ...more) => strays([{ id: 'a', say, show }, ...more], people, things);
const calm = [{ id: 'x1', say: 'capek sekali hari ini ya', show: person('berlutut-lelah') }, { id: 'x2', say: 'kopi pagi ini enak sekali', show: thing('kopi') }, { id: 'x3', say: 'bantal ini empuk sekali ya', show: thing('bantal') }, { id: 'x4', say: 'laptop ini lambat sekali ya', show: thing('laptop') }];

test('a word is recognised with an ending, and several words only together', () => {
  assert.equal(says('gajinya habis', ['gaji']), 'gajinya'); assert.equal(says('begadangmu parah', ['begadang']), 'begadangmu');
  assert.equal(says('kamu susah tidur lagi', ['susah-tidur']), 'susah tidur'); assert.equal(says('susah cari kerja', ['susah-tidur']), null); assert.equal(says('jaminan', ['jam']), null);
});

test('a word that means something else here brings no picture', () => {
  const first = (text) => candidates(text, people, things).map((c) => c.id);
  assert.deepEqual(first('nggak perlu berhenti ngopi'), ['kopi']); assert.ok(first('dia berhenti kerja bulan lalu').includes('membawa-kardus'));
  for (const text of ['kuncinya cuma satu', 'rumah sakit lagi penuh', 'bikin aplikasi makan waktu', 'harga beras naik lagi', 'jatuh tempo besok', 'usaha kecil di kampung', 'pakai kartu kredit', 'belinya dua buah']) assert.deepEqual(first(text), [], text);
  assert.ok(first('rumah kontrakan').includes('rumah')); assert.equal(says('rumah sakit dekat rumah', ['rumah', '!rumah-sakit']), 'rumah'); assert.equal(says('rumah sakit', ['rumah', '!rumah-sakit']), null);
});

test('an amount of money that is said becomes a number to read', () => {
  const of = (text) => readable(text);
  assert.deepEqual(of('seminggu sudah 140 ribu.'), { call: "amount('140 ribu', { when: '140' })", hide: ['140', 'ribu'] });
  assert.deepEqual(of('UMP-nya Rp5.729.876 per bulan'), { call: "amount('Rp5.729.876', { when: 'Rp5.729.876' })", hide: ['Rp5.729.876'] });
  assert.deepEqual(of('gajinya 3,5 juta rupiah'), { call: "amount('3,5 juta', { when: '3,5' })", hide: ['3,5', 'juta', 'rupiah'] });
  assert.match(of('satu buat jajan, sisanya ditabung.').call, /^boxes\(\[\['sisanya ditabung', 'sisanya'\]\]\)$/, 'never two parts of a sentence in one box');
});

test('a thing stands only for itself', () => {
  assert.deepEqual(stray('ngopi sore bikin melek', thing('kopi', { when: 'ngopi' })), []);
  const [lock] = stray('hidup lebih tenang mulai besok', thing('kunci')); assert.match(lock, /scene "a": nobody says "kunci rumah".*thing stands only for itself/s);
  assert.match(lock, /boxes\(\[\['.*'\]\]\)/, 'something that can be copied');
  assert.match(stray('kopi sore bikin melek', thing('kopi', { when: 'melek' }))[0], /on the word that names it: when: 'kopi'/);
});

test('a pose stands only for what it does', () => {
  assert.deepEqual(stray('stres mikirin kerjaan', person('pusing')), []);
  const [w] = stray('cicilan motor numpuk terus', person('senang')); assert.match(w, /"senang" does nothing that is said here/); assert.match(w, /person\('menghitung-tagihan'\) \("cicilan"\)/);
});

test('a pose that was explained may stay for the next sentence, not come back later', () => {
  const next = (id, show) => ({ id, say: 'besok lihat bedanya', show });
  assert.deepEqual(stray('scroll terus sampai pagi', person('menatap-hp'), next('b', person('menatap-hp'))), []);
  assert.equal(stray('scroll terus sampai pagi', person('menatap-hp'), { id: 'b', say: 'kopi sore juga', show: thing('kopi') }, next('c', person('menatap-hp'))).length, 1);
});

test('a proposal can be copied and builds', () => {
  assert.equal(propose('stres mikirin kerjaan', people, things), "person('pusing')"); assert.equal(propose('minum obat dulu', people, things), "person('minum-air')");
  assert.equal(propose('pajaknya naik dua belas persen', people, things), "amount('12%', { when: 'dua' })"); assert.equal(propose('pajaknya berubah mulai besok', people, things), "boxes([['berubah mulai besok', 'berubah']])");
  assert.match(propose('siapkan KTP, NPWP, dan slip', people, things), /boxes\(\[\['KTP', 'KTP'\], \['NPWP', 'NPWP'\], \['slip', 'slip'\]\]\)/);
  assert.doesNotMatch(propose('pajaknya naik dua belas persen', people, things), /[<>]/);
});

test('a topic the style has no pictures for still becomes a video, and what is missing is named', () => {
  const scenes = [{ id: 'a', say: 'pajak penghasilan (berubah tahun depan)', show: boxes([['berubah', 'berubah'], ['tahun depan', 'depan']]) }, { id: 'b', say: 'tarifnya (lima persen) per bulan', show: amount('5%', { when: 'lima' }) }, { id: 'c', say: 'turunnya (dulu enam sekarang lima)', show: ribbon([['dulu', 6, 'enam'], ['sekarang', 5, 'lima']], { unit: '%' }) }];
  assert.deepEqual([...misspelt(scenes), ...strays(scenes, people, things), ...wrong(scenes)], []);
});

test('text alone fills a fifth at the most and never opens a video', () => {
  assert.deepEqual(wrong(calm), []);
  assert.match(wrong([{ id: 'a', say: 'coba dengar ini dulu' }, ...calm]).join('\n'), /the video opens with only text/);
  assert.match(wrong([...calm, { id: 'y', say: 'ini kalimat yang panjang sekali tanpa gambar apa pun' }]).join('\n'), /only text for \d+% of the video.*"y"/s);
});

test('a number that is shown was said or attached', () => {
  const naik = (n, o) => wrong([...calm, { id: 'n', say: 'upahnya naik (tujuh koma satu persen)', show: amount(n, { when: 'tujuh' }) }], o).join('\n');
  assert.equal(naik('7,1%'), ''); assert.match(naik('7%'), /7% is neither/, 'not rounded either'); assert.match(naik('9%'), /9% is neither said nor attached/); assert.equal(naik('9%', { texts: ['naik 9% tahun ini'] }), '');
  assert.equal(wrong([...calm, { id: 'n', say: 'upahnya jadi (segitu) sekarang', show: amount('Rp 4.559.287', { when: 'segitu' }) }], { texts: ['menjadi Rp4.559.287'] }).join(''), '');
  assert.match(wrong([...calm, { id: 'n', say: 'tidur (cukup) itu penting', show: boxes([['8 jam', 'cukup']]) }]).join('\n'), /"8 jam" is neither said nor attached/);
});

test('what a picture says is not written beside it as well', () => {
  assert.match(wrong([...calm, { id: 'b', say: 'taruh di luar kamar saja', show: boxes([['di luar kamar', 'luar']]) }]).join('\n'), /"di luar kamar" stands in the box and in the text.*\( \)/s);
  assert.match(wrong([...calm, { id: 'n', say: 'naik 5 persen lagi', show: amount('5%', { when: '5' }) }]).join('\n'), /"5%" stands on the picture and in the text/);
});

test('what is read in a picture is what the voice says', () => {
  const box = (text, o) => wrong([...calm, { id: 'b', say: 'kata dia (harga jual dinaikkan lagi)', show: boxes([[text, 'harga']]) }], o).join('\n');
  assert.equal(box('Harga jual dinaikkan'), ''); assert.match(box('Harga jual naik'), /"naik" is not said.*as it is spoken/s); assert.equal(box('Harga jual naik', { texts: ['harga jual akan naik'] }), '');
  assert.match(box('Prices go up'), /"Prices", "go", "up" are not said/);
});

test('what stays on the screen still reads as a sentence when words of it move into a picture', () => {
  const box = (say, show) => wrong([...calm, { id: 'b', say, show }]).filter((w) => /read as one/.test(w)).join('\n'), jajan = boxes([['jajan', 'jajan'], ['ditabung', 'ditabung']]);
  assert.match(box('satu buat (jajan) sisanya (ditabung)', jajan), /"satu buat" and "sisanya" would be read as one.*"jajan".*---/s);
  assert.match(box('kata analis (lima puluh persen pekerja Indonesia) masih di sektor informal', person('kerja-di-meja')), /"kata analis" and "masih di sektor informal"/);
  assert.equal(box('satu buat (jajan)\n---\nsisanya (ditabung)', jajan), ''); assert.equal(box('badan capek (tapi) kamu masih kerja', person('kerja-di-meja')), ''); assert.equal(box('upahnya naik (lima persen) tahun depan', amount('5%', { when: 'lima' })), '');
  assert.equal(box('(pekerja harian dan pekerja lepas) belum termasuk', boxes([['pekerja harian', 'harian'], ['pekerja lepas', 'lepas']])), '');
});

test('a list that goes on names all of its points in the end', () => {
  const list = [{ title: 'HP' }, { title: 'Kopi', when: 'kopi' }, { title: 'Kerjaan', when: 'kerjaan' }], go = (last) => wrong([...calm, { id: 'm1', say: 'pertama (HP kamu)', show: map('bantal', list) }, { id: 'm2', say: 'kedua (kopi sore)', show: map('bantal', list, { done: 1 }) }, ...last]).join('\n');
  assert.match(go([]), /"Kerjaan" is never named/); assert.equal(go([{ id: 'm3', say: 'ketiga (kerjaan kantor)', show: map('bantal', list, { done: 2 }) }]), '');
});

test('news and daily life are not mixed, and news is proved before the final render', () => {
  const page = { file: 'p.jpg', kind: 'page' }, cut = { src: 'x', w: 900, h: 300, source: 'Bisnis.com', date: '3 Desember 2026' }, news = [...calm, { id: 'k', say: 'upah minimum tahun depan', show: clip('p.jpg', { title: 'UMP' }) }];
  assert.match(before(news.slice(0, 4), { kind: 'berita', sources: {} })[0], /no clipping.*ask the user for the link/s);
  assert.match(before(news, { kind: 'berita', sources: { k: { ...cut, date: null } } })[0], /no date/); assert.deepEqual(before(news, { kind: 'berita', sources: { k: cut } }), []); assert.deepEqual(before(calm, { kind: 'keseharian', sources: {} }), []);
  assert.match(wrong(calm, { kind: undefined }).join('\n'), /export const kind = 'keseharian'/); assert.match(wrong(calm, { kind: 'news' }).join('\n'), /'berita' or 'keseharian'/);
  assert.match(wrong(calm, { given: [page] }).join('\n'), /p\.jpg was attached.*clip\('p\.jpg'/s); assert.equal(wrong(news, { given: [page], cuts: { k: cut } }).join(''), '');
  assert.match(wrong(calm, { given: [{ file: 'pasar.jpg', kind: 'image' }] }).join('\n'), /pasar\.jpg was attached.*photo\('pasar\.jpg'\)/s);
});

test('source and date under a photo are known, not made up', () => {
  const show = (o, texts = []) => wrong([...calm, { id: 'p', say: 'ini suasana di pasar pagi', show: photo('pasar.jpg', o) }], { texts }).join('\n');
  assert.equal(show({}), ''); assert.match(show({ source: 'Kompas' }), /"Kompas" is neither said nor/); assert.equal(show({ source: 'Foto sendiri' }, ['Foto sendiri, tadi pagi']), '');
});

test('a draft builds as it is', async () => {
  const text = readFileSync(join(SKILL, 'test/naskah.txt'), 'utf8').trim(), words = voice(text), source = draftScenes(words, [], people, things), dir = mkdtempSync(join(tmpdir(), 'life-draft-'));
  try {
    mkdirSync(join(dir, 'comp')); writeFileSync(join(dir, 'comp/package.json'), '{"type":"module"}'); writeFileSync(join(dir, 'comp/life.js'), `export * from ${JSON.stringify(join(SKILL, 'template/life.js'))};`); writeFileSync(join(dir, 'comp/scenes.js'), source);
    const { scenes, kind } = await import(pathToFileURL(join(dir, 'comp/scenes.js'))), plan = makePlan(scenes, { words });
    assert.equal(kind, 'keseharian'); assert.deepEqual([...misspelt(scenes), ...strays(scenes, people, things), ...rules(plan, { kind, given: [], texts: [], people, things, words })], []);
    assert.ok(scenes.filter((s) => ['person', 'thing'].includes(s.show?.kind)).length >= 5, source);
    assert.match(draftScenes(words, [{ file: 'p.jpg', kind: 'page' }], people, things), /export const kind = 'berita'[\s\S]*clip\('p\.jpg'/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('every picture of the style is there, has its words, and no two poses share one', () => {
  for (const o of [...people, ...things]) { assert.ok(existsSync(o.src) && existsSync(o.cast), o.id); assert.ok(o.words.length >= 2, `${o.id} has too few words`); assert.ok(Math.max(o.w, o.h) >= 700, o.id); }
  const seen = new Map(); for (const p of people) for (const w of p.words) { assert.ok(!seen.has(w), `"${w}" stands for ${seen.get(w)} and ${p.id}`); seen.set(w, p.id); }
});

test('the style has no colour of its own', () => {
  for (const f of ['life.css', 'visuals.js', 'stage.js']) {
    const code = readFileSync(join(SKILL, 'template', f), 'utf8');
    for (const [hex] of code.matchAll(/#[0-9a-f]{6}\b/gi)) { const [r, g, b] = [1, 3, 5].map((i) => hex.slice(i, i + 2)); assert.ok(r === g && g === b, `${f}: ${hex}`); }
    for (const [all, r, g, b] of code.matchAll(/rgba?\((\d+), ?(\d+), ?(\d+)/g)) assert.ok(r === g && g === b, `${f}: ${all}`);
  }
});

test('a number is shown with what it counts, and a clock with the time that is said', () => {
  const at = (say, show, o) => wrong([...calm, { id: 'n', say, show }], o).join('\n');
  assert.match(at('tidur (tujuh jam) semalam', amount('7 juta', { when: 'tujuh' })), /7 juta is neither said/); assert.equal(at('tidur (tujuh jam) semalam', amount('7 jam', { when: 'tujuh' })), '');
  assert.equal(at('gajinya jadi (tiga setengah juta)', amount('Rp3,5 juta', { when: 'tiga' })), ''); assert.equal(at('sebulan harganya (lima juta rupiah)', boxes([['Rp5 juta', 'lima']])), '');
  const naik = (unit, name = 'dulu') => at('upahnya naik (dulu dua juta sekarang tiga juta)', ribbon([[name, 2, 'dulu'], ['sekarang', 3, 'sekarang']], { unit }));
  assert.equal(naik(' juta'), ''); assert.match(naik(' miliar'), /2 miliar is neither said/); assert.match(naik(' juta', '2019'), /"2019" is not said/);
  assert.match(at('pulangnya jam lima sore', thing('jam', { when: 'jam', clock: '02:00' })), /another time than the voice says. Write {2}clock: '05:00'/);
  for (const clock of ['05:00', '17:00']) assert.equal(at('pulangnya jam lima sore', thing('jam', { when: 'jam', clock })), '');
  assert.match(at('jam kerja lagi dibahas', thing('jam', { when: 'jam', clock: '02:00' })), /nobody says what time it is/);
});

test('what the draft and the messages offer is what was said', () => {
  for (const [text, call] of [['olahraga 1/2 jam sehari', "boxes([['1/2 jam', '1/2']])"], ['tidur 7-9 jam semalam', "boxes([['7-9 jam', '7-9']])"], ['sleep for 5.5 hours a night', "amount('5.5 hours', { when: '5.5' })"], ['they raised $3.5 million this year', "amount('$3.5 million', { when: '3.5' })"], ['tidur tujuh jam', "amount('7 jam', { when: 'tujuh' })"]]) assert.equal(readable(text).call, call, text);
  assert.match(candidates('bangun jam 7.30 pagi', people, things).map((c) => c.call).join(), /clock: '07:30'/); assert.ok(!/satu hari/.test(readable('satu hari nanti kamu paham').call.replace(/boxes.*/, '')));
  const long = 'Kebanyakan orang dewasa sebenarnya cuma butuh tidur malam sekitar 8 jam.'.split(' ').map((w, i) => ({ w, s: i * 0.45, e: i * 0.45 + 0.35 })), draft = draftScenes(long, [], people, things);
  assert.match(draft, /sekitar`, show: person\('tidur'\)[\s\S]*say: `\(8 jam\.\)`, show: amount\('8 jam'/, 'a number that comes late has a scene of its own');
});

test('a word that is said twice is the one that means it', () => {
  const say = 'dari rumah sakit pulang ke rumah'; assert.match(candidates(say, people, things)[0].call, /thing\('rumah', \{ when: 'rumah#2' \}\)/);
  assert.deepEqual(stray(say, thing('rumah', { when: 'rumah#2' })), []); assert.match(stray(say, thing('rumah', { when: 'rumah' }))[0], /when: 'rumah#2', not 'rumah'/);
});

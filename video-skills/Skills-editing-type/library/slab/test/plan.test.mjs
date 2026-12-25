// node --test test/*.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FPS, arrivePx, leavePx, onFrame, pop, settle } from '../template/motion.js';
import { PlanError, makePlan, readSay } from '../template/plan.js';
import { KINDS, calendar, cluster, code, fan, hub, needs, object, pendant, prompt, ring, slab, spotOf, terminal, tile } from '../template/slab.js';
import { findPhrases } from '../../../../asset-kit/screen.js';

/** A transcript in which every word lasts 0.3 s and starts 0.4 s after the one before. */
const voice = (text, from = 0.3) => text.split(/\s+/).map((w, i) => ({ w, s: onRound(from + i * 0.4), e: onRound(from + i * 0.4 + 0.3) }));
const onRound = (x) => Math.round(x * 1000) / 1000;
const brands = { claude: { title: 'Claude', words: ['claude', 'klod'] }, openai: { title: 'OpenAI', words: ['chatgpt', 'openai'] }, gemini: { title: 'Gemini', words: ['gemini'] } };
const texts = (page) => [...page.above, ...page.below].map((b) => b.units.flatMap((u) => u.words).filter((w) => !w.hidden).map((w) => w.text).join(' '));

test('say: marks set the look of words and never show', () => {
  const [page] = readSay('seluruh **provider AI,** serentak _miring_ [[free reset]] __ini__ snake_case 2\\*2');
  const words = page.below[0].units.flatMap((u) => u.words);
  assert.deepEqual(words.map((w) => w.text), ['seluruh', 'provider', 'AI', 'serentak', 'miring', 'free', 'reset', 'ini', 'snake_case', '2*2']);
  assert.deepEqual(words.filter((w) => w.bold).map((w) => w.text), ['provider', 'AI']);
  assert.deepEqual(words.filter((w) => w.italic).map((w) => w.text), ['miring']);
  assert.deepEqual(words.filter((w) => w.label).map((w) => w.text), ['free', 'reset']);
  assert.deepEqual(words.filter((w) => w.under).map((w) => w.text), ['ini']);
});

test('say: *one star* is italic too, and a lone star is a star', () => {
  const words = (say) => readSay(say)[0].below[0].units.flatMap((u) => u.words);
  assert.deepEqual(words('di *satu* berkas').map((w) => [w.text, w.italic]), [['di', false], ['satu', true], ['berkas', false]]);
  assert.deepEqual(words('dua * tiga **tebal** *miring*').map((w) => w.text), ['dua', '*', 'tiga', 'tebal', 'miring']);
  assert.deepEqual(words('kata *miring,* lalu *satu*, dua 5*3').map((w) => [w.text, w.italic]), [['kata', false], ['miring', true], ['lalu', false], ['satu', true], ['dua', false], ['5*3', false]]);
});

test('say: titles, bullets, pages, and text above the picture', () => {
  const pages = readSay(`Nomor 1
    # Claude Code
    ===
    * cepat
    x tanpa langganan
    :database: simpan data
    ---
    lalu ini`);
  assert.equal(pages.length, 2);
  assert.deepEqual(pages[0].above.map((b) => b.type), ['text', 'title']);
  assert.deepEqual(pages[0].below.map((b) => [b.type, b.icon]), [['bullet', '*'], ['bullet', 'x'], ['bullet', 'database']]);
  assert.deepEqual(texts(pages[1]), ['lalu ini']);
});

test('words in ( ) are matched but not shown, {heard|shown} shows another spelling', () => {
  const plan = makePlan([{ id: 'a', say: '(Nah, kalian) coba {klod kod|**Claude Code**} tanggal {dua lima|25}' }], { words: voice('Nah, kalian coba klod kod, tanggal dua lima') });
  assert.deepEqual(texts(plan.scenes[0].pages[0]), ['coba Claude Code tanggal 25']);
  const words = plan.scenes[0].pages[0].below[0].units.flatMap((u) => u.words).filter((w) => !w.hidden);
  assert.ok(words.find((w) => w.text === 'Claude').bold);
  assert.ok(words.find((w) => w.text === 'Claude').s < words.find((w) => w.text === 'Code').s);
  assert.equal(words.find((w) => w.text === '25').s, 2.7);
});

test('the text has to be what is said', () => {
  const words = voice('seluruh provider AI serentak');
  assert.throws(() => makePlan([{ id: 'a', say: 'semua provider AI serentak' }], { words }), (e) => e instanceof PlanError && /scene "a".*semua provider AI serentak.*the voice says "seluruh provider/.test(e.message));
  assert.throws(() => makePlan([{ id: 'a', say: 'seluruh provider' }], { words }), /no scene has these words: "AI serentak" \(from 1\.10 s\)/);
  assert.throws(() => makePlan([{ id: 'a', say: 'seluruh provider AI serentak ya' }], { words }), /the voice has already ended/);
  // punctuation, capitals and joined words do not matter
  assert.doesNotThrow(() => makePlan([{ id: 'a', say: 'Seluruh provider A I — serentak!' }], { words }));
  assert.doesNotThrow(() => makePlan([{ id: 'a', say: 'pakai Next.js low-quality' }], { words: voice('pakai Next .js low quality') }));
});

test('scenes start just before their first word, on a whole frame, and leave no gap', () => {
  const plan = makePlan([{ id: 'a', say: 'satu dua tiga' }, { id: 'b', say: 'empat lima' }, { id: 'c', say: 'enam' }], { words: voice('satu dua tiga empat lima enam'), dur: 4 });
  const [a, b, c] = plan.scenes;
  assert.equal(a.start, 0);
  assert.ok(Math.abs(b.start - (1.5 - 0.19)) < 1 / FPS);
  for (const sc of plan.scenes) assert.equal(sc.start, onFrame(sc.start));
  assert.deepEqual([a.end, b.end, c.end], [b.start, c.start, plan.dur]);
  assert.equal(plan.dur, 4);
  const w = b.pages[0].below[0].units[0].words[0];
  assert.ok(w.t > b.start && w.t < w.s, 'a word shows after the cut and before it is heard');
});

test('pictures land on their word, or on the name of their product', () => {
  const words = voice('mulai dari Claude, ChatGPT, dan juga Gemini, cek Claude kalian');
  const plan = makePlan([
    { id: 'a', say: '(mulai dari Claude, ChatGPT, dan juga Gemini,)', show: cluster(['claude', ['openai', 'ChatGPT'], 'gemini']) },
    { id: 'b', say: 'cek **Claude** kalian', show: slab('usage.png', { focus: [['Resets', 'Claude']], badges: ['claude'] }) },
  ], { words, brands });
  const said = (i) => onFrame(words[i].s - 0.14), items = plan.scenes[0].show.items;
  assert.deepEqual(items.map((i) => i.reveal), [said(2), said(3), said(6)]);
  assert.ok(items.every((i) => i.t < 0), 'the first name comes late, so the badges are there from the cut and clear up on their names');
  const soon = makePlan([{ id: 'a', say: 'Claude, ChatGPT', show: cluster(['claude', 'openai']) }], { words: voice('Claude, ChatGPT'), brands }).scenes[0].show.items;
  assert.deepEqual(soon.map((i) => [i.reveal, i.t > 0]), [[undefined, true], [undefined, true]]);
  assert.deepEqual(plan.scenes[1].show.focus, [['Resets', said(8)]]);
  assert.throws(() => makePlan([{ id: 'a', say: 'satu dua', show: tile('claude', { when: 'tiga' }) }], { words: voice('satu dua') }), /scene "a": "tiga" is not said here\. It says: satu dua/);
});

test('"word#2" is the second time, "word+0.5" a little later', () => {
  const words = voice('Claude lalu Claude');
  const at = (when) => makePlan([{ id: 'a', say: 'Claude lalu Claude', show: tile('claude', { when }) }], { words }).scenes[0].show.reveal;
  assert.equal(at('Claude#2'), onFrame(words[2].s - 0.14));
  assert.equal(at('Claude#2+0.5'), onFrame(words[2].s - 0.14 + 0.5));
});

test('cuts nobody chose follow the references: most slide, no direction three times, blur round bare text', () => {
  const n = 40, say = Array.from({ length: n * 3 }, (_, i) => `kata${i}`);
  const scenes = Array.from({ length: n }, (_, i) => ({ id: `s${i}`, say: say.slice(i * 3, i * 3 + 3).join(' '), ...(i % 9 === 4 ? {} : { show: i % 7 === 2 ? ring(['claude']) : slab('a.png') }) }));
  const { scenes: out } = makePlan(scenes, { words: voice(say.join(' ')) }), cuts = out.map((s) => s.cut);
  assert.equal(cuts[0], 'open');
  const slides = cuts.filter((c) => ['up', 'left', 'down', 'right'].includes(c));
  assert.ok(slides.length / (n - 1) > 0.55 && slides.length / (n - 1) < 0.85, cuts.join(' '));
  slides.forEach((c, i) => assert.ok(i < 2 || !(slides[i - 1] === c && slides[i - 2] === c), cuts.join(' ')));
  assert.equal(cuts[4], 'dim');
  assert.throws(() => makePlan([{ id: 'a', say: 'x' }, { id: 'b', say: 'y', cut: 'spin' }], { words: voice('x y') }), /no cut "spin"/);
});

test('a second page of text replaces the first while the picture stays', () => {
  const plan = makePlan([{ id: 'a', say: 'satu dua\n---\ntiga empat', show: slab('a.png') }], { words: voice('satu dua tiga empat') });
  const [p, q] = plan.scenes[0].pages;
  assert.equal(p.start, 0);
  assert.equal(q.start, onFrame(1.1 - 0.14));
  assert.ok(p.end > q.start && p.end < q.start + 0.2, 'the old text is still fading when the new one starts');
  assert.equal(q.end, null);
});

test('captions list one entry per written line; changes made in the timeline are kept', () => {
  const scenes = [{ id: 'a', say: 'seluruh **provider** AI\n(diam)' }, { id: 'b', say: 'serentak hari ini' }], words = voice('seluruh provider AI diam serentak hari ini');
  const { caps } = makePlan(scenes, { words });
  assert.deepEqual(caps.map((c) => c.w), ['seluruh provider AI', 'serentak hari ini']);
  const same = makePlan(scenes, { words, caps }).scenes[0].pages[0].below[0].units.flatMap((u) => u.words).map((w) => w.t);
  assert.deepEqual(same, makePlan(scenes, { words }).scenes[0].pages[0].below[0].units.flatMap((u) => u.words).map((w) => w.t));
  const edited = [{ ...caps[0], w: 'semua penyedia AI' }, { ...caps[1], s: caps[1].s + 0.3, e: caps[1].e + 0.3 }];
  const plan = makePlan(scenes, { words, caps: edited }), first = plan.scenes[0].pages[0].below[0].units.flatMap((u) => u.words);
  assert.deepEqual(first.map((w) => [w.text, Boolean(w.bold)]), [['semua', false], ['penyedia', true], ['AI', false]]);
  const moved = plan.scenes[1].pages[0].below[0].units.flatMap((u) => u.words)[0];
  assert.equal(moved.t, onFrame(caps[1].s + 0.3 - 0.14));
  const without = makePlan(scenes, { words, caps: [caps[1]] });
  assert.equal(without.scenes[0].pages.length, 0, 'a deleted caption takes its line off the screen');
  assert.deepEqual(texts(without.scenes[1].pages[0]), ['serentak hari ini'], 'and leaves the others where they were');
});

test('every move has a sound, and the advice names what is wrong', () => {
  const words = voice('nomor satu Claude coba ini gratis');
  const plan = makePlan([{ id: 'a', say: 'nomor satu\n# Claude', show: pendant('claude', 'github') }, { id: 'b', say: '* coba ini\n[[gratis]]', show: calendar(25, 'Desember', 2026) }], { words, brands });
  const kinds = plan.cues.map((c) => c.k);
  for (const k of ['title', 'land', 'slide', 'item', 'label', 'flip']) assert.ok(kinds.includes(k), `${k} in ${kinds}`);
  assert.deepEqual(plan.cues, [...plan.cues].sort((x, y) => x.t - y.t));
  const many = Array.from({ length: 20 }, (_, i) => `kata${i}`).join(' ');
  const { warnings } = makePlan([{ id: 'a', say: many }], { words: voice(many), brands: { claude: { title: 'Claude', words: ['claude'], said: true } } });
  const short = makePlan([{ id: 'a', say: 'satu dua tiga', show: tile('claude') }, { id: 'b', say: 'empat lima', show: tile('claude') }, { id: 'c', say: 'enam tujuh delapan', show: tile('claude') }], { words: voice('satu dua tiga empat lima enam tujuh delapan') });
  assert.ok(short.warnings.some((w) => /"b": only 0\.8 s/.test(w)) && short.warnings.length === 1, short.warnings.join('\n'));
  const about = (show) => makePlan([{ id: 'a', say: 'pakai Claude terus', show }], { words: voice('pakai Claude terus'), brands: { claude: { title: 'Claude', words: ['claude'], said: true } } }).warnings.filter((w) => /logo is never shown/.test(w)).length;
  assert.deepEqual([about(object('gift')), about(object('clawd-cool'))], [1, 0], 'the mascot shows whose video it is');
  assert.ok(warnings.some((w) => /20 words on one screen/.test(w)) && warnings.some((w) => /Claude is named but its logo is never shown/.test(w)), warnings.join('\n'));
});

test('the build is told what to stage', () => {
  const n = needs([
    { id: 'a', say: ':database: simpan', show: hub('github', ['claude', ['openai', 'x']]), corners: 'claude', ghost: 'github' },
    { id: 'b', say: 'x', show: slab('demo.mp4', { badges: ['notion'] }), corners: '?' },
    { id: 'c', say: 'x', show: slab(code('a.ts', ['const a = 1'])) },
  ]);
  assert.deepEqual(n.marks.sort(), ['claude', 'database', 'github', 'notion', 'openai']);
  assert.deepEqual(n.media, ['demo.mp4']);
});

test('code is typed fast enough to be read before the cut', () => {
  const lines = Array.from({ length: 6 }, (_, i) => `const baris${i} = '${'x'.repeat(30)}'`), words = voice('ini kodenya dan selesai');
  const { show, end } = makePlan([{ id: 'a', say: 'ini kodenya dan selesai', show: slab(code('a.ts', lines)) }], { words }).scenes[0];
  const [text, t] = show.lines.at(-1);
  assert.ok(t + text.length / show.cps < end - 0.2, `done at ${t + text.length / show.cps}, cut at ${end}`);
});

test('a window is never empty: code is there from the cut, a command is being typed, a late one waits behind its prompt', () => {
  const words = voice('ini kodenya dan lalu selesai'), scene = (show) => makePlan([{ id: 'a', say: 'ini kodenya dan lalu selesai', show }], { words }), at = (plan) => plan.scenes[0].show;
  const done = (show, i) => show.lines[i][1] + show.lines[i][0].length / show.cps;
  const six = scene(slab(code('a.ts', Array.from({ length: 6 }, (_, i) => `const baris${i} = 1`))));
  assert.ok(done(at(six), 1) <= 0 && done(at(six), 2) > 0, 'a third of the lines is there, the next one is typed');
  const one = at(scene(slab(terminal(['$ npm install three']))));
  assert.ok(one.lines[0][1] < 0 && done(one, 0) > 0.1, 'half typed at the cut');
  const late = at(scene(slab(terminal([['$ npm install three', 'selesai']]))));
  assert.equal(late.lines[0][1], onFrame(words[4].s - 0.14));
  assert.ok(late.wait < 0, 'its prompt and the caret are there before it');
  const heard = six.cues.filter((c) => c.k === 'type');
  assert.ok(heard.length === 4 && heard.every((c) => c.t >= 0), 'only what is typed on screen is heard');
});

test('an object can hold, think, ask and carry labels, and stand on a slab', () => {
  const words = voice('nah satu dua tiga empat lima enam tujuh'), say = '(nah) satu dua tiga empat lima enam tujuh', at = (i) => onFrame(words[i].s - 0.14), one = (show) => makePlan([{ id: 'a', say, show }], { words, brands });
  const v = one(object('clawd-raise', { holds: ['claude', 'dua'], says: ['?', 'tiga'], thinks: 'book', tags: [['/clear', 'empat'], ['/compact', 'lima']] })), o = v.scenes[0].show;
  assert.deepEqual([o.holds, o.says, o.thinks.mark], [{ mark: 'claude', t: at(2) }, { text: '?', t: at(3) }, 'book']);
  assert.deepEqual(o.tags, [{ text: '/clear', t: at(4) }, { text: '/compact', t: at(5) }]);
  assert.equal(v.cues.filter((c) => c.k === 'land').length, 5, 'each of them is heard when it comes');
  const size = (show) => { const p = one(show).scenes[0].show; return KINDS.object.size(p, {}, { clawd: { w: 720, h: 480 }, 'clawd-raise': { w: 720, h: 480 } }); };
  assert.ok(size(object('clawd', { thinks: 'book' })).h > size(object('clawd')).h, 'a thought needs room above the head');
  const g = one(slab('a.png', { guest: ['clawd-wince', 'dua'] })).scenes[0].show;
  assert.deepEqual(g.guest, { mark: 'clawd-wince', t: at(2) });
  assert.deepEqual(needs([{ id: 'a', say: 'x', show: slab('a.png', { guest: 'clawd-wince' }) }, { id: 'b', say: 'x', show: object('clawd-raise', { holds: 'claude', thinks: ['book', 'x'] }) }]), { marks: ['claude', 'book'], media: ['a.png'], objects: ['clawd-wince', 'clawd-raise'] });
  assert.throws(() => one(object('clawd', { tags: ['a', 'b', 'c', 'd'] })), /object holds at most 3 tags, here are 4/);
});

test('nothing is missing on the first frame of a scene', () => {
  const words = voice('satu dua tiga empat lima'), at = (show) => makePlan([{ id: 'a', say: 'satu dua tiga empat lima', show }], { words });
  const row = at(object(['coins', 'card']));
  assert.ok(row.scenes[0].show.items[0].t < 0 && row.scenes[0].show.items[1].t > 0, 'the first of a row is there');
  assert.ok(row.cues.every((c) => c.t >= 0) && row.cues.filter((c) => c.k === 'drop').length === 1, 'only what lands is heard');
  assert.ok(at(object([['coins', 'dua'], 'card'])).scenes[0].show.items[0].t > 0, 'unless it waits for its word');
  for (const show of [cluster(['a', 'b']), ring(['a', 'b']), fan(['a', 'b']), hub('a', ['b', 'c'])]) { const s = at(show).scenes[0].show; assert.equal((s.items ?? s.around)[0].t, 0, show.kind); }
});

test('a prompt types itself while its words are said, and at a steady pace when they are not', () => {
  const words = voice('nah kalian mau buat apa? coba komen'), text = 'kalian mau — buat apa?', say = '(nah kalian mau buat apa?) coba komen';
  const { keys, sent } = makePlan([{ id: 'a', say, show: prompt(text) }], { words }).scenes[0].show;
  assert.equal(keys.length, text.length);
  assert.deepEqual(keys, [...keys].sort((a, b) => a - b));
  for (const [w, i] of [['kalian', 1], ['mau', 2], ['buat', 3], ['apa', 4]]) assert.ok(Math.abs(keys[text.indexOf(w)] - (words[i].s - 0.14)) < 0.02, `${w} is typed when it is heard`);
  assert.ok(sent > keys.at(-1) && sent < words[5].s, 'sent before the next sentence');
  const own = makePlan([{ id: 'a', say, show: prompt('buatkan toko kopi', { when: 'coba' }) }], { words }).scenes[0].show;
  assert.equal(own.keys[0], onFrame(words[5].s - 0.14));
  const slash = voice('ganti tugas ketik slash clear'), typed = (o) => makePlan([{ id: 'a', say: 'ganti tugas ketik slash clear', show: prompt('/clear', o) }], { words: slash }).scenes[0].show.keys[0];
  assert.equal(typed({ when: 'ketik' }), onFrame(slash[2].s - 0.14), 'a word that was asked for goes before the voice');
  assert.ok(Math.abs(typed({}) - (slash[4].s - 0.14)) < 0.02);
  assert.ok(Math.abs(typed({ when: 'clear' }) - (slash[4].s - 0.14)) < 0.02);
  assert.ok(makePlan([{ id: 'a', say, show: prompt('/x', { when: 'komen' }) }], { words }).warnings.some((w) => /the prompt box is empty for 2\.\d s/.test(w)));
  assert.throws(() => makePlan([{ id: 'a', say, show: prompt(' ') }], { words }), /prompt has no words/);
});

test('focus finds the largest of the same words, or the one that is meant', () => {
  const line = (text, y, h) => ({ text, y, h, words: text.split(' ').map((w, i) => ({ text: w, x: i * 0.1, w: 0.09 })) });
  const page = { lines: [line('MIT license', 0.1, 0.01), line('README MIT license', 0.5, 0.02), line('MIT license', 0.8, 0.01), line('PR #12', 0.9, 0.01)] };
  const spot = (words) => spotOf(page, words, findPhrases);
  assert.equal(spot('MIT license')[0].y, 0.5);
  assert.equal(spot('mit license#1')[0].y, 0.1);
  assert.equal(spot('MIT license#3')[0].y, 0.8);
  assert.equal(spot('PR #12')[0].y, 0.9);
  assert.throws(() => spot('MIT license#4'), /stands 3 times/);
  assert.throws(() => spot('Apache'), /"Apache" is not on this picture\. It reads: MIT license/);
});

test('ids and scenes are checked', () => {
  const words = voice('satu dua');
  assert.throws(() => makePlan([], { words }), /no scenes/);
  assert.throws(() => makePlan([{ id: 'a', say: 'satu' }, { id: 'a', say: 'dua' }], { words }), /already the id/);
  assert.throws(() => makePlan([{ id: 'a' }], { words }), /say is missing/);
  assert.throws(() => makePlan([{ id: 'a', say: 'satu dua', show: { kind: 'hologram' } }], { words }), /show must be one of/);
  assert.throws(() => makePlan([{ id: 'a', say: 'satu dua', show: cluster(Array(10).fill('claude')) }], { words }), /scene "a": cluster holds at most 9 items, here are 10/);
  assert.throws(() => makePlan([{ id: 'a', say: 'satu dua', show: slab('a.png', { badges: ['claude', 'openai', 'gemini'] }) }], { words }), /slab holds at most 2 badges, here are 3/);
});

test('the curves match what was measured', () => {
  assert.equal(settle(0), 1);
  assert.equal(settle(5 / 30), 0.5);
  assert.equal(settle(1), 0);
  assert.equal(leavePx(1 / 30), 130.3);
  assert.equal(leavePx(1), 0);
  assert.equal(arrivePx(0), 312);
  assert.equal(arrivePx(1), 0);
  assert.equal(pop(8 / 30), 1.18);
  assert.equal(pop(3), 1);
});

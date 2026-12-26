// node --test test/*.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FPS, arrivePx, leavePx, onFrame, pop, settle } from '../template/motion.js';
import { PlanError, makePlan, propose, readSay } from '../template/plan.js';
import { ACTING, KINDS, PLATES, bars, becomes, belt, calendar, call, cards, chat, clock, cluster, code, collect, compare, counter, develop, fan, flow, guard, guess, hub, meter, misspelt, needs, network, night, notes, object, pendant, pick, pile, price, prompt, race, repo, ring, scan, sheet, site, slab, song, spotOf, stream, swap, terminal, tile, timeline, trail, trend, versus, weigh, wipe, work } from '../template/slab.js';
import { compose } from '../template/type.js';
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

test('say: --- and === in the middle of a line divide it too, and never stand on the screen', () => {
  assert.deepEqual(readSay('kalau ada yang **gagal,** --- suruh dia cari').map(texts), [['kalau ada yang gagal'], ['suruh dia cari']]);
  const [page] = readSay('kamu baru pakai === (10%) potensinya'); assert.equal(page.above.length, 1); assert.equal(page.below.length, 1);
  assert.match(misspelt([{ id: 'a', say: 'satu dua ---- tiga' }]).join(), /"----" would stand on the screen/);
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
  const plan = makePlan([{ id: 'a', say: 'nomor satu\n# Claude', show: pendant('claude', 'github') }, { id: 'b', say: '* coba ini\n[[gratis]]', show: calendar(25, 'Desember', 2026, { when: 'coba' }) }], { words, brands });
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
  const v = one(object('clawd-raise', { holds: ['claude', 'dua'], says: ['?', 'tiga'], thinks: ['book', 'enam'], tags: [['/clear', 'empat'], ['/compact', 'lima']] })), o = v.scenes[0].show;
  assert.deepEqual([o.holds, o.says, o.thinks], [{ mark: 'claude', t: at(2) }, { text: '?', t: at(3) }, { mark: 'book', t: at(6) }]);
  assert.deepEqual(o.tags, [{ text: '/clear', t: at(4) }, { text: '/compact', t: at(5) }]);
  assert.equal(v.cues.filter((c) => c.k === 'land').length, 5, 'each of them is heard when it comes');
  const size = (show) => { const p = one(show).scenes[0].show; return KINDS.object.size(p, {}, { clawd: { w: 720, h: 480 }, 'clawd-raise': { w: 720, h: 480 } }); };
  assert.ok(size(object('clawd', { thinks: ['book', 'enam'] })).h > size(object('clawd')).h, 'a thought needs room above the head');
  const g = one(slab('a.png', { guest: ['clawd-wince', 'dua'] })).scenes[0].show;
  assert.deepEqual(g.guest, { mark: 'clawd-wince', t: at(2) });
  assert.deepEqual(needs([{ id: 'a', say: 'x', show: slab('a.png', { guest: 'clawd-wince' }) }, { id: 'b', say: 'x', show: object('clawd-raise', { holds: 'claude', thinks: ['book', 'x'] }) }]), { marks: ['claude', 'book'], media: ['a.png'], objects: ['clawd-wince', 'clawd-raise'] });
  const tall = (line, o) => KINDS.slab.size(slab(terminal(['$ ls', line]), o), {}).h;
  assert.ok(tall('> Mencari penyebab bugnya', { guest: 'clawd-detective' }) > tall('> Mencari penyebab bugnya') + 80, 'long lines end above the one who stands on the corner'); assert.equal(tall('siap', { guest: 'clawd-detective' }), 330);
  assert.throws(() => one(object('clawd', { tags: ['a', 'b', 'c', 'd'] })), /object holds at most 3 tags, here are 4/);
});

test('nothing is missing on the first frame of a scene', () => {
  const words = voice('satu dua tiga empat lima'), at = (show) => makePlan([{ id: 'a', say: 'satu dua tiga empat lima', show }], { words });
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
  assert.ok(makePlan([{ id: 'a', say, show: prompt('/x', { when: 'komen' }) }], { words }).errors.some((w) => /the prompt box is empty for 2\.\d s/.test(w)));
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

test('focus goes to a title, not to a taller line of text that happens to have the word in it', () => {
  const line = (text, y, h, x = 0.1) => ({ text, x, y, h, w: text.length * 0.01, words: text.split(' ').map((t, i, all) => ({ text: t, x: x + all.slice(0, i).join(' ').length * 0.01, w: t.length * 0.01 })) });
  const page = { lines: [line('caveman', 0.075, 0.0073), line('caveman', 0.154, 0.0116), line('chore(release): pin Caveman 5.1.0', 0.42, 0.0118), line('Caveman 5.1.0', 0.7, 0.0105)] };
  assert.equal(spotOf(page, 'caveman', findPhrases)[0].y, 0.154, 'the reader measures the height of a line a little differently each time');
  assert.equal(spotOf({ lines: [...page.lines, line('What is caveman', 0.9, 0.02)] }, 'caveman', findPhrases)[0].y, 0.9, 'a real heading is still the largest');
});

test('a chapter name stays long enough to be read, also when the voice goes straight on', () => {
  const say = [{ say: 'Nomor empat\n# Document Skills' }, { say: 'resmi dari Anthropic dan selalu gratis' }], words = voice('Nomor empat Document Skills resmi dari Anthropic dan selalu gratis');
  const [chapter, next] = makePlan(say, { words }).scenes, name = words[3], after = words[4];
  assert.ok(chapter.end - name.s >= 0.55, `${(chapter.end - name.s).toFixed(2)} s after "Skills" is heard`);
  assert.ok(next.start <= after.s + 0.25 + 1 / FPS, 'but the next scene is hardly late');
  assert.equal(makePlan([{ say: 'Nomor empat Document Skills' }, say[1]], { words }).scenes[1].start, onFrame(after.s - 0.19), 'other scenes are cut as before');
});

test('advice: one thing on screen that stays blurred for long', () => {
  const words = voice('pakai skill ini buat ngubah kerjaan kamu jadi SOP yang rapi'), plan = (when) => makePlan([{ id: 'meta', say: 'pakai skill ini buat ngubah kerjaan kamu jadi SOP yang rapi', show: flow([['book', when], ['puzzle', 'rapi']]) }], { words }).warnings.join();
  assert.match(plan('SOP'), /"meta": only a blurred thing is on screen for 3\.\d s/);
  assert.doesNotMatch(plan('skill'), /blurred/);
});

test('two objects side by side are refused, and so is an edit in which things only stand there', () => {
  const words = voice('satu dua tiga'), plan = (scenes) => makePlan(scenes.map((show, i) => ({ id: `s${i}`, say: ['satu', 'dua', 'tiga'][i], show })), { words });
  assert.throws(() => plan([object(['coins', 'card']), undefined, undefined]), /scene "s0": two objects side by side explain nothing/);
  const { errors } = plan([object('rocket'), tile('claude'), hub('claude', ['a'])]);
  assert.match(errors[0], /2 scenes only have a thing standing there \("s0", "s1"\); 3 scenes may have 1/);
  assert.match(errors[1], /"s0", "s1": two in a row/);
  const acting = [object('clawd-raise', { holds: 'book' }), flow([['card:SOP', 'dua'], 'clawd-typing']), object('clawd', { tags: [['a', 'tiga']] })];
  assert.deepEqual(plan(acting).errors.filter((e) => /standing there|two in a row/.test(e)), [], 'a mascot that does something, and a chain with words, explain');
  assert.deepEqual(makePlan([{ id: 'a', say: '* satu\n* dua\n* tiga', show: object('clawd') }, { id: 'b', say: 'satu', show: object('gift') }], { words: voice('satu dua tiga satu') }).errors, [], 'points beside it explain too');
});

test('a sheet shows what its formula really gives', () => {
  const words = voice('dengan rumus asli yang langsung jalan'), head = ['Pos', 'Biaya'], rows = [['Sewa', 1200], ['Iklan', 800], ['Alat', 400]];
  const one = (formula, o = {}) => makePlan([{ id: 'a', say: 'dengan rumus asli yang langsung jalan', show: sheet({ head, rows, total: ['Total', formula], when: 'rumus', done: 'jalan', ...o }) }], { words }).scenes[0].show;
  assert.deepEqual([one('=SUM(B2:B4)').value, one('=AVERAGE(B2:B3)').value, one('=MAX(B2:B4)').value, one('=MIN(B3:B4)').value], [2400, 1000, 1200, 400]);
  assert.equal(one('=SUM(B2:B4)').done, onFrame(words[5].s - 0.14));
  for (const wrong of ['=SUM(B2:B9)', '=SUM(A2:A4)', '=SUM(B2:C4)', '=B2+B3', '2400']) assert.throws(() => one(wrong), /scene "a": sheet: .* cannot be worked out/, wrong);
});

test('the pictures that explain follow the voice, and the build is told what to stage', () => {
  const words = voice('biasa panjang Caveman singkat Word lalu Excel tipografi warna tata'), say = words.map((w) => w.w).join(' '), at = (i) => onFrame(words[i].s - 0.14);
  const one = (show) => makePlan([{ id: 'a', say, show }], { words, brands: { 'microsoft-excel': { title: 'Excel', words: ['excel'] } } }).scenes[0].show;
  assert.equal(one(versus({ title: 'Biasa' }, { title: 'Caveman' })).t, at(2), 'the better one comes when it is named');
  assert.deepEqual(one(cards([{ title: 'Word' }, { mark: 'microsoft-excel', title: 'Tabel' }])).list.map((x) => x.reveal), [at(4), at(6)], 'by title, or by the name of the product');
  assert.deepEqual(one(chat([['me', 'halo'], ['claude', 'hai', 'singkat']])).list.map((m) => m.t < 0 ? 'there' : m.t), ['there', at(3)]);
  const page = one(site('Kopi pagi', { type: 'tipografi', color: 'warna', layout: 'tata' }));
  assert.deepEqual([page.type, page.color, page.layout], [at(7), at(8), at(9)]);
  assert.equal(one(site('Kopi pagi', { same: 3 })).type, Infinity, 'pages that all look alike stay that way');
  assert.deepEqual(needs([{ say: 'x', show: slab('a.png', { from: 'clawd-typing', badges: ['claude'] }) }, { say: 'x', show: slab('b.png', { from: 'github' }) }]), { marks: ['claude', 'github'], media: ['a.png', 'b.png'], objects: ['clawd-typing'] });
  const scenes = [cards([{ mark: 'claude', title: 'x' }], { from: 'clawd-raise' }), versus({ title: 'a', mark: 'openai' }, { title: 'b' }), chat([['me', 'x'], ['gemini', 'y']]), flow(['card:SKILL.md', 'clawd', 'book'])].map((show) => ({ say: 'x', show }));
  assert.deepEqual(needs(scenes), { marks: ['claude', 'openai', 'gemini', 'book'], media: [], objects: ['clawd-raise', 'clawd'] });
});

test('a comparison that is cut off before it can be read is refused', () => {
  const words = voice('jawabannya panjang sekali tapi yang ini singkat sekali dan selesai'), plan = (when) => makePlan([{ id: 'a', say: words.map((w) => w.w).join(' '), show: versus({ title: 'A' }, { title: 'B' }, { when }) }, { id: 'b', say: 'lalu' }], { words: [...words, { w: 'lalu', s: words.at(-1).e + 0.1, e: words.at(-1).e + 0.4 }] }).errors.join();
  assert.match(plan('selesai'), /scene "a": the second card stands for only 0\.\d s before the cut, it needs 1\.4 s/);
  assert.equal(plan('tapi'), '');
});

/** A screen of text as stage.js sets it, with words about as wide as Inter Tight makes them. */
const set = (say) => { const [page] = readSay(say); for (const w of page.below.flatMap((b) => b.units.flatMap((u) => u.words))) w.wide = w.text.length * 0.47 * (w.bold ? 1.18 : 1); return compose(page.below); };
const linesOn = (say) => set(say).rows.map((r) => r.words.map((w) => w.text).join(' '));

test('no text stands in more than three lines', () => {
  assert.deepEqual(linesOn('Kenalan sama\n**Claude Skills**'), ['Kenalan sama', 'Claude Skills'], 'lines stay as they were written while they are few');
  const five = set('Pernah sadar kalau\nwebsite bikinan AI\nitu kelihatan\n**generik** banget?');
  assert.equal(five.rows.length, 3); assert.equal(five.over, 0); assert.ok(five.size >= 72, `${five.size} px still reads on a phone`);
  assert.ok(five.rows.every((r) => r.w <= 851));
  const long = set('Skill ini memaksa Claude pakai aturan **tipografi,** **warna,** dan **tata letak** yang niat dari awal sampai akhir');
  assert.ok(long.over > 0, 'what does not fit into three has to be given a page of its own');
  assert.equal(set('* satu poin\n* dua poin\n* tiga poin\nsemua gratis').over, 0, 'a list has its points and a line');
  assert.ok(set('* satu\n* dua\n* tiga\n* empat\n* lima').over > 0);
});

test('nothing is seen clearly before the voice has named it', () => {
  const words = voice('ini bukan cuma teks Claude bisa bikin file Word lalu PowerPoint dan PDF'), say = words.map((w) => w.w).join(' '), at = (i) => onFrame(words[i].s - 0.14);
  const office = { 'microsoft-word': { title: 'Microsoft Word', words: ['Microsoft Word', 'ms word'] }, 'microsoft-powerpoint': { title: 'Microsoft PowerPoint', words: ['powerpoint'] } };
  const one = (show) => makePlan([{ id: 'a', say, show }], { words, brands: office }).scenes[0].show;
  assert.deepEqual(one(hub('claude-code', ['microsoft-word', 'microsoft-powerpoint', 'text:PDF'])).around.map((i) => i.reveal), [at(8), at(10), at(12)], '"Word" is enough for Microsoft Word');
  assert.deepEqual(one(cards([{ mark: 'microsoft-word', title: 'Word' }, { title: 'PDF' }])).list.map((i) => i.reveal), [at(8), at(12)]);
  assert.throws(() => one(hub('claude-code', ['microsoft-word', 'gift'])), /"gift" is never named here while the others are/);
  assert.throws(() => one(hub('claude-code', [['microsoft-word', 'ini'], 'text:PDF'])), /"microsoft word" would be seen before it is said/);
  assert.deepEqual(one(flow(['card:file Word', 'card:PDF'])).steps.map((i) => i.reveal), [at(7), at(12)]);
  assert.deepEqual(one(hub('claude-code', ['gift', 'book'])).around.map((i) => i.reveal), [undefined, undefined], 'things nobody names are simply there');
  const chapter = voice('nomor lima Caveman'), hung = makePlan([{ id: 'a', say: 'nomor lima\n# Caveman', show: pendant('flame', 'claude') }], { words: chapter }).scenes[0].show;
  assert.equal(hung.t, onFrame(chapter[2].s - 0.14), 'the tile of a chapter clears up with its name');
});

test('a counter stops on the word that says its number', () => {
  const words = voice('kamu baru pakai 10% potensinya'), one = (show) => makePlan([{ id: 'a', say: 'kamu baru pakai\n===\n(10%) potensinya', show }], { words }).scenes[0].show;
  const v = one(counter('10%'));
  assert.equal(v.t, onFrame(words[3].s - 0.14)); assert.equal(v.lit, 1); assert.ok(v.from_ < v.t - 0.5, 'it rolls before that');
  assert.equal(one(counter('10%', { dots: false })).lit, null); assert.equal(one(counter('128.662', { when: 'baru' })).lit, null);
  assert.throws(() => one(counter('banyak')), /has no number in it/);
});

test('the last of several things stands long enough to be seen', () => {
  const words = voice('bikin file Word lalu PDF sampai Excel'), office = { 'microsoft-word': { title: 'Microsoft Word', words: ['ms word'] }, 'microsoft-excel': { title: 'Microsoft Excel', words: ['excel'] } };
  const plan = (cut, tiles) => makePlan([{ id: 'a', say: words.slice(0, cut).map((w) => w.w).join(' '), show: hub('claude-code', tiles) }, { id: 'b', say: words.slice(cut).map((w) => w.w).join(' ') }].filter((s) => s.say), { words, brands: office }).errors.join();
  const soon = makePlan([{ id: 'a', say: 'bikin file Word lalu PDF', show: hub('claude-code', ['microsoft-word', 'text:PDF']) }, { id: 'b', say: 'sampai Excel' }], { words, brands: office }), seen = soon.scenes[0].end - soon.scenes[0].show.around[1].reveal;
  assert.ok(seen >= 0.5 && soon.scenes[1].start <= words[5].s + 0.25 + 1 / FPS, `the cut waits a moment: PDF is seen for ${seen.toFixed(2)} s`); assert.deepEqual(soon.errors, []);
  const fast = words.map((w, i) => (i > 4 ? { ...w, s: w.s - 0.38, e: w.e - 0.38 } : w));
  assert.match(makePlan([{ id: 'a', say: 'bikin file Word lalu PDF', show: hub('claude-code', ['microsoft-word', 'text:PDF']) }, { id: 'b', say: 'sampai Excel' }], { words: fast, brands: office }).errors.join(), /scene "a": the last tile stands for only 0\.\d s before the cut, it needs 0\.5 s/, 'but not longer than a moment');
  assert.equal(plan(7, ['microsoft-word', 'text:PDF', 'microsoft-excel']), '');
});

test('what a picture reveals has its word, or the build stops: no silent "a moment after the cut"', () => {
  const words = voice('kamu tanya lalu jawabannya singkat dan gratis'), one = (show) => makePlan([{ id: 'a', say: words.map((w) => w.w).join(' '), show }], { words }).scenes[0].show;
  const table = { head: ['Pos', 'Biaya'], rows: [['Sewa', 1200]], total: ['Total', '=SUM(B2:B2)'] };
  const without = { 'the answer': chat([['me', 'halo'], ['claude', 'hai']]), notes: notes([{ title: 'a' }, { title: 'b' }]), versus: versus({ title: 'Biasa' }, { title: 'Caveman' }), bars: bars([['Normal', 63, 'tanya'], ['Caveman', 20]]),
    counter: counter('10%'), price: price('$20', '$0'), meter: meter({ from: 0, to: 1 }), calendar: calendar(25, 'Desember'), swap: swap('notion', 'obsidian'), sheet: sheet(table),
    says: object('clawd-wince', { says: '?' }), thinks: object('clawd-think', { thinks: 'book' }) };
  for (const [name, show] of Object.entries(without)) assert.throws(() => one(show), /scene "a": .+ has no word, so it would be seen before the voice comes to it\. Give it one: /, name);
  const at = (i) => onFrame(words[i].s - 0.14);      // a thing lands a little before its word
  assert.equal(one(object('clawd-wince', { says: ['?', 'singkat'] })).says.t, at(4));
  assert.equal(one(object('clawd-think', { thinks: ['book', 'singkat'] })).thinks.t, at(4));
  assert.equal(one(chat([['me', 'halo'], ['claude', 'hai', 'jawabannya']])).list[1].t, at(3));
  assert.equal(one(chat([['me', 'halo'], ['claude', 'singkat']])).list[1].t, at(4), 'a message that is spoken comes when it is');
  assert.equal(one(versus({ title: 'Biasa' }, { title: 'Gratis' })).t, at(6), 'so does a card that is named');
  assert.throws(() => one(chat([['me', 'halo'], ['claude', 'gratis', 'tanya']])), /scene "a": the message "gratis" would be seen before it is said/);
  assert.throws(() => one(chat([['me', 'halo'], ['claude', 'hai', 0.35]])), /scene "a": 0\.35 is not a word/, 'seconds are refused: they do not follow the voice');
});

test('what is written wrong is named, all of it at once, with how it is written right', () => {
  const wrong = (show, o = {}) => misspelt([{ id: 'a', say: 'satu', show, ...o }]).join('\n');
  assert.equal(wrong(hub('claude', ['notion'])), '');
  assert.match(wrong(pendant('github')), /scene "a": pendant: "from" is missing\. Write pendant\('notion', 'claude'\)/);
  assert.match(wrong(slab('a.png', { highlight: ['x'] })), /slab: it has no option "highlight", only .*focus/);
  assert.match(wrong(slab('a.png', { focus: ['words', 'satu'] })), /focus is a list of pairs/);
  assert.match(wrong(slab('a.png', { zoom: [['satu', 50, 20, 2]] })), /x and y from 0 to 1/);
  assert.match(wrong('claude'), /show has to be one of the pictures/); assert.match(wrong(hub('claude', 'notion')), /"around" is a list/);
  assert.match(wrong(tile('claude'), { caption: 'x' }), /a scene has no "caption"/);
  assert.match(wrong(pendant('github', { when: 'satu' })), /"from" is a name in quotes/); assert.match(wrong(hub('claude', [{ x: 1 }])), /"around" holds names in quotes/); assert.match(wrong(tile('claude', { when: 0.4 })), /"when" is a word of the voice/);
  assert.equal(misspelt([{ id: 'a', say: 'x' }, { id: 'a', say: 'y' }, { say: 'z' }]).length, 2, 'an id twice, and none');
  for (const kind of Object.keys(KINDS)) assert.doesNotMatch(misspelt([{ id: 'a', say: 'x', show: { kind } }]).join(), /show has to be one of/, `${kind} is known`);
  const words = voice('satu dua tiga');
  assert.throws(() => makePlan([{ id: 'a', say: 'satu', show: counter('9') }, { id: 'b', say: 'dua tiga', show: counter('8') }], { words }), (e) => /scene "a"/.test(e.message) && /scene "b"/.test(e.message), 'both are named in one go');
});

test('the same spot of the same page is not shown twice', () => {
  const words = voice('satu dua tiga empat'), plan = (second) => makePlan([{ id: 'a', say: 'satu dua', show: slab('a.png', { focus: [['MIT', 'satu']] }) }, { id: 'b', say: 'tiga empat', show: slab('a.png', { focus: [[second, 'tiga']] }) }], { words }).errors.join();
  assert.match(plan('MIT'), /scene "b": shows the same spot of the same page as "a"/); assert.equal(plan('stars'), '');
});

test('AI on a picture is found, although the reader takes it for Al', () => {
  const page = { lines: [{ text: 'connecting Al applications', x: 0, y: 0, w: 1, h: 0.1, words: ['connecting', 'Al', 'applications'].map((text, i) => ({ text, x: i * 0.3, w: 0.2 })) }] };
  assert.equal(findPhrases(page, 'connecting AI applications').length, 1); assert.deepEqual(findPhrases(page, 'connecting us'), []);
  const twin = { lines: [{ text: 'Kop\u0456 Pagi', x: 0, y: 0, w: 1, h: 0.1, words: ['Kop\u0456', 'Pagi'].map((text, i) => ({ text, x: i * 0.3, w: 0.2 })) }] };
  assert.equal(findPhrases(twin, 'Kopi Pagi').length, 1, 'a Cyrillic letter that looks the same');
});

test('what is on the picture is not written beside it as well', () => {
  const words = voice('kamu tinggal cek 10% sisanya'), plan = (say, show) => makePlan([{ id: 'a', say, show }], { words }).errors.join();
  assert.match(plan('kamu tinggal cek\n===\n10% sisanya', counter('10%')), /"10%" stands on the picture and in the text\. Put it in \( \): \(10%\)/);
  assert.equal(plan('kamu tinggal cek\n===\n(10%) sisanya', counter('10%')), '');
  assert.match(makePlan([{ id: 'a', say: 'kamu hemat 2 jam buat belajar', show: counter('2 jam', { when: '2' }) }], { words: voice('kamu hemat 2 jam buat belajar') }).errors.join(), /"2 jam" stands on the picture and in the text/);
  assert.match(plan('kamu tinggal cek 10% sisanya', prompt('kamu tinggal cek 10% sisanya')), /also stands under it/); assert.equal(plan('(kamu tinggal cek 10% sisanya)', prompt('kamu tinggal cek 10% sisanya')), '');
});

test('a fact of a repo comes on its word', () => {
  const say = 'repo ini open source dan bintangnya sudah banyak', words = voice(say), one = (facts) => makePlan([{ id: 'a', say, show: slab(repo({ owner: 'mrdoob', name: 'three.js', facts })) }], { words }).scenes[0].show.facts;
  assert.equal(one([['bintang', '100k', 'bintangnya']])[0][2], onFrame(words[5].s - 0.14));
  assert.throws(() => one([['license', 'MIT'], ['bintang', '100k', 'bintangnya']]), /scene "a": the fact "license MIT" has no word.*leave it out/);
  assert.match(misspelt([{ id: 'a', say, show: slab(repo({ owner: 'a', name: 'b', facts: ['MIT'] })) }]).join(), /facts is a list of/);
});

test('a text that is not what the voice says is told what to do about it', () => {
  const words = voice('satu dua tiga empat lima enam'), plan = (...say) => () => makePlan(say.map((s, i) => ({ id: `s${i}`, say: s })), { words });
  assert.throws(plan('satu dua', 'lima enam'), /scene "s1": the text says "lima enam", but the voice says "tiga empat lima enam" .* Left out: "tiga empat"\. Put it back/);
  assert.throws(plan('satu dua', 'satu dua tiga empat lima enam'), /in an earlier scene already/);
  assert.throws(plan('satu dua', 'lalu begitu tiga empat lima enam'), /Never said here: "lalu begitu"\. Take it out/);
  assert.throws(() => makePlan([{ id: 'a', say: 'satu dua tiga empat lima enam', show: object('clawd-wince', { says: '?' }) }], { words }), /Give it one: says: \['\?', 'empat'\]\. This scene says: satu dua tiga/, 'the example can be copied as it stands');
});

test('what weak models filled their videos with is refused', () => {
  const eight = 'satu dua tiga empat lima enam tujuh delapan sembilan sepuluh sebelas duabelas', words = voice(eight), all = eight.split(' ');
  const errors = (shows, o = {}) => makePlan(shows.map((show, i) => ({ id: `s${i}`, say: all.slice(i * o.each, i === shows.length - 1 ? undefined : (i + 1) * o.each).join(' '), show })), { words, brands }).errors.join('\n');
  // a thing with a thing beside it is still only a thing; a mascot that holds something does something
  assert.match(errors([object('laptop', { holds: ['claude', 'satu'] }), object('padlock', { badges: ['claude'] }), undefined], { each: 4 }), /only have a thing standing there \("s0", "s1"\)/);
  assert.doesNotMatch(errors([object('clawd-raise', { holds: ['claude', 'satu'] }), object('gift', { tags: [['gratis', 'lima']] }), undefined], { each: 4 }), /only have a thing/);
  // a third of the time is the most
  const act = (w) => object('clawd-wince', { says: ['?', w] });
  assert.match(errors([act('satu'), undefined, act('lima'), undefined, act('sembilan'), undefined], { each: 2 }), /things and mascots fill \d+% of the video, 33% is the most/);
  assert.doesNotMatch(errors([act('satu'), undefined, undefined, act('tujuh'), undefined, undefined], { each: 2 }), /things and mascots fill/);
  // blurred for a moment is a secret, for longer it is nothing to look at
  assert.match(errors([hub('claude', ['github', 'openai'], { secret: true })], { each: 12 }), /scene "s0": nothing is clear for \d\.\d s, 3\.6 s is the most/);
  assert.doesNotMatch(errors([hub('claude', ['github', 'openai'], { secret: true }), undefined], { each: 6 }), /nothing is clear/);
  assert.match(errors([flow([['card:SOP', 'duabelas'], 'clawd-typing'])], { each: 12 }), /scene "s0": nothing is clear for \d\.\d s/, 'nor is a chain that waits');
  // a page that stands still has its words marked
  const page = (o) => slab('a.png', { focus: [['MIT license', 'satu']], ...o });
  assert.match(errors([page()], { each: 12 }), /scene "s0": the page stands still for \d\.\d s and nothing on it is marked/);
  assert.doesNotMatch(errors([page({ select: [['MIT license', 'dua']] })], { each: 12 }), /stands still/); assert.doesNotMatch(errors([page(), undefined], { each: 6 }), /stands still/);
  assert.match(misspelt([{ id: 'a', say: 'x', show: cards([{ title: 'Dokumen', text: 'Cukup banget' }, { title: 'Email', text: 'cukup banget' }]) }]).join(), /two cards say the same, "cukup banget"/i);
});

test('pictures for any topic: what came when, a number over time, a table, the next word, a call', () => {
  const say = 'pertama ChatGPT rilis lalu Claude naik jadi seratus dan Gemini tutup teleponnya sekarang juga ya', words = voice(say), at = (i) => onFrame(words[i].s - 0.14), one = (show) => makePlan([{ id: 'a', say, show }], { words, brands }).scenes[0].show;
  assert.deepEqual(one(timeline([{ date: '2022', title: 'ChatGPT rilis', mark: 'openai' }, { date: '2023', title: 'Claude', mark: 'claude' }])).list.map((x) => x.reveal), [at(1), at(4)]);
  assert.throws(() => one(timeline([{ date: '2022', title: 'ChatGPT rilis' }, { date: '2030', title: 'Robot' }])), /"Robot" is never named here while the others are|has no word/);
  assert.deepEqual(one(trend([['2022', 1], ['2023', 100, 'seratus']])).points.map((p) => p.t < 0 ? 'there' : p.t), ['there', at(7)]);
  assert.equal(one(compare(['openai', 'claude'], [['Gemini', ['v', 'x']]])).rows[0].t, at(9)); assert.equal(one(guess('Yang dipilih', ['Claude', 'Gemini'])).t, at(4));
  assert.equal(one(call('Anak', { end: 'tutup' })).end, at(10)); assert.throws(() => one(trend([['2022', 1], ['2023', 100]])), /the point "2023" has no word/);
  // a list that goes on: what was named stays clear, what comes later stays blurred
  const list = [{ title: 'Peran' }, { title: 'ChatGPT' }, { title: 'Bentuk' }], going = one(cards(list, { done: 1 })).list;
  assert.deepEqual(going.map((x) => x.reveal), [undefined, at(1), Infinity]); assert.equal(one(cards(list.slice(1), { done: 0 })).list[0].reveal, at(1));
  const wrong = (show) => misspelt([{ id: 'a', say, show }]).join();
  assert.match(wrong(cards([{ title: 'x' }])), /one card alone/); assert.match(wrong(calendar(1, 'Minggu Ini')), /is not a month/); assert.match(wrong(flow([['card:Kata 1', 'x'], ['card:Kata 2', 'y']])), /"Kata 1", "Kata 2" say nothing/);
  assert.match(wrong(compare(['openai', 'claude'], [['Harga', ['v']]])), /one cell for each column/); assert.match(wrong(timeline([{ date: '2022' }, { title: 'x' }])), /has a date and a title/); assert.equal(wrong(calendar(25, 'Desember')), '');
});

test('a sentence that a thing cannot explain gets a picture proposed that can be copied', () => {
  assert.equal(propose('Jangan pilih yang paling ramai, pilih sesuai kerjaan.'), "weigh('text:Paling ramai', 'text:Sesuai kerjaan', { heavy: 'right', when: 'sesuai' })");
  assert.equal(propose('Masalahnya bukan di AI-nya, tapi di prompt kamu.'), "weigh('text:AI-nya', 'text:Prompt kamu', { heavy: 'right', when: 'prompt' })");
  assert.match(propose('Kirim video ini ke orang tua kamu.'), /^stream\('robot', \['phone'\]/);
  assert.match(propose('Suruh dia jadi guru kamu'), /^prompt\('<.+>', \{ when: 'Suruh' \}\)$/);
  assert.match(propose('input data, balas email, dan bikin laporan.'), /^collect\(\[\['text:Input data', 'input'\], \['text:Balas email', 'balas'\], \['text:Bikin laporan', 'bikin'\]\], 'robot'\)$/);
  assert.match(propose('AI nggak akan ngambil kerjaan kamu.'), /^becomes\('text:<.+>', 'text:<.+>', \{ when: 'ngambil' \}\)$/, 'nothing in it can be played as it is: blanks to be filled in');
  // the words of the sentence decide who does what, and what is used up is not proposed again
  assert.equal(propose('jangan kasih dia akses ke data penting', { claude: true, things: [['database', 'data']] }), "guard(['database'], { from: 'clawd', when: 'akses' })");
  assert.equal(propose('Kamu tidur, Claude Code tetap kerja sampai pagi', { claude: true }), "night('clawd-typing', { morning: 'pagi' })");
  assert.match(propose('Kerjaan yang berulang paling cepat kena', { not: ['belt'] }), /^race\(/); assert.equal(propose('gitar jadi berubah piano', { things: [['guitar', 'gitar'], ['piano', 'piano']] }), "becomes('guitar', 'piano', { when: 'piano' })");
  const words = voice('satu dua tiga empat'), errors = makePlan([{ id: 'a', say: 'satu dua', show: object('gift') }, { id: 'b', say: 'tiga empat', show: object('rocket') }], { words }).errors.join('\n');
  assert.match(propose('Rekam rapatnya, kirim suaranya ke AI'), /^stream\('people', \['robot'\]/, 'to the AI, not from it'); assert.match(propose('AI kirim pengingat tiap pagi'), /^night|^stream\('robot'/);
  assert.equal(propose('lalu minta tiga hal: keputusan, tugas, dan tenggat waktu.'), "collect([['text:Keputusan', 'keputusan'], ['text:Tugas', 'tugas'], ['text:Tenggat waktu', 'tenggat']], 'robot')", 'the list, not a clock for one word of it');
  assert.match(errors, /For "b": becomes\(/, 'the message brings it along');
  assert.match(misspelt([{ id: 'a', say: 'x', show: becomes('text:<how it was>', 'text:Ya', { when: 'x' }) }]).join(), /"<how it was>" is a blank/);
  assert.match(misspelt([{ id: 'a', say: 'x', show: chat([['me', '<an ordinary question about it>'], ['robot', 'Ya', 'x']]) }]).join(), /"<an ordinary question about it>" is a blank/, 'and it is not copied unfilled');
});

test('two slogans are not a comparison', () => {
  const wrong = (a, b) => misspelt([{ id: 'a', say: 'x', show: versus(a, b, { when: 'x' }) }]).join();
  assert.match(wrong({ title: 'Tanpa AI', text: 'Kerja manual' }, { title: 'Pakai AI', text: 'Lebih cepat' }), /"Kerja manual" and "Lebih cepat" only claim it.*same ordinary task/);
  assert.match(wrong({ title: 'Dulu' }, { title: 'Sekarang' }), /only claim it/);
  assert.equal(wrong({ title: 'Biasa', text: 'Salin 40 baris dari email satu per satu' }, { title: 'Pakai AI', text: 'Tempel emailnya, tabelnya jadi' }), '');
  assert.equal(wrong({ title: 'Biasa', note: '63 tokens' }, { title: 'Singkat', note: '20 tokens' }), '', 'numbers compare');
  assert.equal(wrong({ title: 'Prompt biasa', picture: 'a.png' }, { title: 'Prompt lengkap', picture: 'b.png' }), '', 'pictures compare');
  assert.match(wrong({ title: 'Biasa', image: 'a.png' }, { title: 'Lengkap', picture: 'b.png' }), /a card has no "image", only title, note, text, picture, mark/);
});

test('a prompt box that stays empty is refused, not only advised against', () => {
  const words = voice('jadi mulai minggu ini pilih satu tugas lalu serahkan'), plan = (o) => makePlan([{ id: 'a', say: words.map((w) => w.w).join(' '), show: prompt('Rekap laporan', o) }], { words }).errors.join();
  assert.match(plan({ when: 'pilih' }), /scene "a": the prompt box is empty for 1\.\d s.*Leave `when` out/); assert.equal(plan({}), '');
});

test('what an AI made is shown: a picture as an answer, two of them side by side, a song that is heard', () => {
  const words = voice('kamu tulis kopi di meja lalu hasilnya begini dan sekarang dengarkan lagunya sebentar saja ya teman'), say = words.map((w) => w.w).join(' '), at = (i) => onFrame(words[i].s - 0.14);
  const media = { 'a.png': { w: 1000, h: 1500 }, 'b.png': { w: 1000, h: 1500 }, 'wide.png': { w: 1600, h: 900 } }, plan = (show) => makePlan([{ id: 'a', say, show }], { words }), one = (show) => plan(show).scenes[0].show;
  const talk = chat([['me', 'kopi di meja'], ['openai', 'a.png', 'begini']]), size = KINDS.chat.size(one(talk), media);
  assert.deepEqual(needs([{ say, show: talk }]).media, ['a.png']);
  assert.ok(size.rows[1].h > 400 && Math.abs((size.rows[1].w - 20) / (size.rows[1].h - 20) - 2 / 3) < 0.02, 'the picture keeps its shape');
  const both = versus({ title: 'Biasa', picture: 'a.png' }, { title: 'Lengkap', picture: 'b.png' }, { when: 'begini' });
  assert.deepEqual(needs([{ say, show: both }]).media, ['a.png', 'b.png']); assert.equal(KINDS.versus.size(one(both), media).beside, true, 'upright pictures stand side by side');
  assert.ok(!KINDS.versus.size(one(versus({ title: 'Biasa', picture: 'wide.png' }, { title: 'Lengkap', picture: 'wide.png' }, { when: 'begini' })), media).beside, 'wide ones one above the other');
  const tune = plan(song('lagu.mp3', { title: 'Hujan sore', when: 'dengarkan' }));
  assert.equal(tune.scenes[0].show.t, at(10)); assert.deepEqual(needs([{ say, show: song('lagu.mp3', { cover: 'a.png' }) }]).media, ['lagu.mp3', 'a.png']);
  assert.throws(() => one(song('lagu.mp3')), /the song "lagu\.mp3" has no word/);
  assert.match(makePlan([{ id: 'a', say, show: song('lagu.mp3', { when: 'teman' }) }], { words }).errors.join(), /the song stands for only/, 'a song needs a moment to be heard');
  assert.match(misspelt([{ id: 'a', say, show: song('lagu.png', { when: 'x' }) }]).join(), /song: it plays a sound/); assert.match(misspelt([{ id: 'a', say, show: slab('lagu.mp3') }]).join(), /is a sound.*song\('lagu\.mp3'/);
});

test('a picture nobody reads from is shown whole', () => {
  const m = { 'up.png': { w: 1000, h: 1500, lines: [] }, 'wide.png': { w: 1600, h: 900, lines: [] }, 'page.png': { w: 1000, h: 1500, lines: Array(20).fill({}) }, 'part.jpg': { w: 1000, h: 1500, phone: true, lines: [] } }, size = (f, o) => KINDS.slab.size(slab(f, o), m);
  const up = size('up.png'); assert.ok(Math.abs((up.w - 16) / (up.h - 16) - 2 / 3) < 0.01 && up.h > 800, JSON.stringify(up));
  assert.equal(size('wide.png').w, 864); assert.equal(size('page.png').h, 560, 'a page of text scrolls'); assert.equal(size('part.jpg').h, 560); assert.equal(size('up.png', { zoom: [['x', 0.5, 0.5, 2]] }).h, 560, 'nor what is moved in on');
});

test('a list that goes on is a secret from its first scene, also when nobody wrote that down', () => {
  const list = [{ title: 'Cahaya' }, { title: 'Sudut' }], words = voice('tambahkan dua hal Cahaya dulu lalu Sudut'), scenes = [{ id: 'a', say: 'tambahkan dua hal', show: cards(list) }, { id: 'b', say: 'Cahaya dulu', show: cards(list, { done: 0 }) }, { id: 'c', say: 'lalu Sudut', show: cards(list, { done: 1 }) }];
  const plan = makePlan(scenes, { words }).scenes;
  assert.deepEqual(plan[0].show.list.map((x) => x.reveal), [Infinity, Infinity], 'nothing is clear yet, or it would blur again after the cut');
  assert.doesNotMatch(makePlan(scenes, { words }).errors.join(), /blurred for good/); assert.match(makePlan(scenes.slice(0, 2), { words: words.slice(0, 5) }).errors.join(), /scene "b": "Sudut" stays blurred for good, the list ends here/);
  assert.deepEqual(makePlan(scenes.slice(0, 1), { words: words.slice(0, 3) }).scenes[0].show.list.map((x) => x.reveal), [undefined, undefined], 'a list of its own is simply there');
});

test('"Alat musik" waits for "alat musiknya", not for the first "musik"', () => {
  const say = 'buka aplikasi musik AI lalu tulis tema suasana dan alat musiknya', words = voice(say), at = (i) => onFrame(words[i].s - 0.14), one = (show) => makePlan([{ id: 'a', say, show }], { words }).scenes[0].show;
  assert.deepEqual(one(cards([{ title: 'Tema' }, { title: 'Suasana' }, { title: 'Alat musik' }])).list.map((x) => x.reveal), [at(6), at(7), at(9)]);
  assert.equal(one(counter('3', { when: 'suasana' })).t, at(7)); assert.equal(one(prompt('x', { when: 'alat musik' })).keys[0], at(9), 'a word with -nya is found by the word');
  assert.throws(() => one(prompt('x', { when: 'musi' })), /is not said here/);
});

test('the first notification is there from the cut, blurred until its word, and a prompt is a whole one', () => {
  const words = voice('satu syarat jangan kasih akses ke data penting'), say = words.map((w) => w.w).join(' '), one = (show) => makePlan([{ id: 'a', say, show }], { words }).scenes[0].show.list[0];
  const late = one(notes([{ title: 'Jangan beri akses', when: 'penting' }])); assert.ok(late.t < 0 && late.reveal === onFrame(words[7].s - 0.14)); assert.equal(one(notes([{ title: 'Jangan beri akses' }])).reveal, undefined);
  assert.match(misspelt([{ id: 'a', say, show: prompt('Tugas malam ini: ...') }]).join(), /leaves out what matters/); assert.equal(misspelt([{ id: 'a', say, show: prompt('Rapikan halaman harga') }]).join(), '');
});

/* ------------------------------------------------------------ pictures in which something happens */

/** Every act once, on "satu dua tiga empat lima enam tujuh delapan": the word it turns on is always said late. */
const ACTS = {
  work: work('robot', { done: 'enam' }), scan: scan('code', { finds: ['bug', 'enam'] }), collect: collect([['document', 'tiga'], ['envelope', 'enam']], 'folder'), belt: belt([['document', 'tiga'], ['envelope', 'enam']]), guard: guard(['database'], { when: 'enam' }),
  stream: stream('robot', [['phone', 'enam']]), trail: trail([['pencil', 'satu'], ['robot', 'enam']]), night: night('robot', { morning: 'enam' }), clock: clock({ when: 'enam' }), pick: pick(['document', 'envelope', 'receipt'], { take: 'envelope', when: 'enam' }),
  weigh: weigh(['text:A', 'tiga'], ['text:B', 'lima'], { when: 'enam' }), wipe: wipe('a.png', 'b.png', { when: 'enam' }), develop: develop('a.png', [['Cahaya', 'tiga'], ['Sudut', 'enam']]), race: race([['robot', 'AI'], ['people', 'Manual']], { when: 'enam' }),
  network: network({ in: 'text:Tanya', out: 'text:Jawab', when: 'enam' }), becomes: becomes('guitar', 'piano', { when: 'enam' }), pile: pile('envelope', { when: 'lima', clear: 'enam' }),
};
const EIGHT = 'satu dua tiga empat lima enam tujuh delapan';
test('every act turns on its word, has a size, and is heard', () => {
  assert.deepEqual(Object.keys(ACTS).sort(), [...ACTING].sort(), 'an act without a test');
  for (const [kind, show] of Object.entries(ACTS)) {
    const said = voice(EIGHT)[5].s - 0.14, { scenes: [sc], cues } = makePlan([{ id: 'a', say: EIGHT, show }], { words: voice(EIGHT) }), v = sc.show;
    const turn = { work: v.done, trail: v.steps?.[1]?.t, night: v.morning, collect: v.items?.[1]?.reveal, belt: v.at?.[1], stream: Array.isArray(v.to) ? v.to[0].reveal : 0, develop: v.steps?.[1]?.t, pile: v.clear }[kind] ?? v.t;
    assert.ok(Math.abs(turn - said) < 0.05, `${kind}: turns at ${turn}, its word is said at ${said}`);
    const size = KINDS[kind].size(show, {}, {}); assert.ok(size.w <= 1080 && size.h > 300 && size.h < 1000, `${kind}: ${size.w}x${size.h}`);
    assert.ok(cues.some((c) => c.t >= said - 0.9), `${kind} is not heard`); assert.ok(needs([{ say: '', show }]).marks.length + needs([{ say: '', show }]).media.length > 0 || kind === 'clock', `${kind} needs nothing staged`);
  }
});
test('an act whose word is not given stops the build, with a word of the scene to copy', () => {
  for (const show of [scan('code'), scan('text', { finds: 'bug' }), guard(['database']), clock(), pick(['document', 'envelope', 'receipt'], { take: 'envelope' }), weigh('text:A', 'text:B'), wipe('a.png', 'b.png'), race([['robot', 'AI'], ['people', 'Manual']]), network({ out: 'text:Jawab' }), becomes('guitar', 'piano')]) {
    assert.throws(() => makePlan([{ id: 'a', say: EIGHT, show }], { words: voice(EIGHT) }), (e) => /has no word/.test(e.message) && !/'kata'/.test(e.message), show.kind);
  }
  const sc = makePlan([{ id: 'a', say: EIGHT, show: collect([['text:Tiga', 'tiga'], ['text:Tujuh', 'tujuh']], 'robot') }], { words: voice(`${EIGHT} sembilan`).slice(0, 8) }).scenes[0].show;
  assert.ok(sc.items.every((i, k) => sc.fly[k] > i.said), 'nothing flies off before it is named'); assert.ok(sc.fly[0] - sc.items[0].said >= 0.45, 'a word stays until it has been read');
});
test('how an act is written is checked, and the right way is named', () => {
  const wrong = (show) => misspelt([{ id: 'a', say: 'x', show }]).join('\n');
  assert.match(wrong(pick(['a', 'b'], { when: 'x' })), /three or more.*weigh or becomes/); assert.match(wrong(trail([['pencil', 'x']])), /at least two steps/); assert.match(wrong(scan('halaman', { when: 'x' })), /'code', 'text', 'table' or a picture/);
  assert.match(wrong(work('robot', { makes: 'video' })), /'code', 'text' or 'table'/); assert.match(wrong(weigh('text:A', 'text:B', { heavy: 'kanan', when: 'x' })), /'left' or 'right'/); assert.match(wrong(race([['robot', 'AI'], ['people', 'Manual']], { wins: 2, when: 'x' })), /0, 1 or 2/);
  assert.match(wrong(trail([['pencil', 'x', { label: 'Tulis semua tugas kamu di sini dulu' }], 'robot'])), /is a sentence\. One to three words/); assert.match(wrong(wipe('a', 'b.png', { when: 'x' })), /pictures of assets\/media/);
  for (const show of Object.values(ACTS)) assert.equal(wrong(show), '', show.kind);
});
test('plates with words are few, acts carry the video, and none of them wears out', () => {
  const words = Array.from({ length: 24 }, (_, i) => `kata${i}`), say = (i) => words.slice(i * 3, i * 3 + 3).join(' '), long = { words: voice(words.join(' ')).map((w, i) => ({ ...w, s: i * 0.9 + 0.3, e: i * 0.9 + 0.9 })) };
  const plan = (shows) => makePlan(shows.map((show, i) => ({ id: `s${i}`, say: say(i), show: show?.(words[i * 3 + 1]) })), long).errors.join('\n');
  const card = () => cards([{ title: 'A' }, { title: 'B' }]), text = undefined, turn = (w) => becomes('guitar', 'piano', { when: w }), time = (w) => clock({ when: w }), good = [turn, time, turn, card, text, text, text, text];
  assert.doesNotMatch(plan(good), /plate|something happens|played|twice in a row/);
  assert.match(plan([turn, card, time, card, text, turn, text, text]), /2 scenes are plates with words on them \("s1", "s3"\); 8 scenes may have 1/); assert.match(plan([text, text, text, text, card, text, text, turn]), /something happens in 1 of 8 scenes, 2 is the least/);
  assert.match(plan([turn, turn, text, time, text, text, text, text]), /scenes "s0", "s1": becomes twice in a row/); assert.match(plan([turn, time, turn, text, turn, text, text, text]), /becomes is played 3 times \("s0", "s2", "s4"\), 2 is the most/);
  assert.ok(PLATES.every((k) => KINDS[k] && !ACTING.includes(k)));
});
test('two sentences never stand in one text: the screen has no full stops', () => {
  const words = voice('Claude tetap kerja. Caranya gampang.'), errors = (say) => makePlan([{ id: 'a', say }], { words }).errors.join('\n');
  assert.match(errors('Claude tetap kerja. Caranya gampang.'), /"kerja" ends a sentence and "Caranya" begins the next.*---/); assert.match(errors('Claude tetap **kerja.**\n Caranya gampang.'), /ends a sentence/);
  assert.equal(errors('Claude tetap kerja.\n---\nCaranya gampang.'), ''); assert.equal(errors('Claude tetap kerja. (Caranya gampang.)'), '', 'what is only heard does not run into it');
});

test('a tick on a mistake, labels that name nothing and a choice nobody has are refused', () => {
  const wrong = (say, show) => misspelt([{ id: 'a', say, show }]).join();
  assert.match(wrong('AI jawab dengan yakin, padahal salah', work('robot', { makes: 'text', done: 'salah' })), /green tick, and on "salah" that says it went right.*finds: \['warning', 'salah'\]/); assert.equal(wrong('laporannya langsung selesai', work('robot', { done: 'selesai' })), '');
  assert.match(wrong('tanya ulang dengan cara berbeda', becomes('text:Pertanyaan A', 'text:Pertanyaan B', { when: 'berbeda' })), /"Pertanyaan A", "Pertanyaan B" say nothing/); assert.equal(wrong('dari versi 1 ke versi 2', becomes('text:Versi 1', 'text:Versi 2', { when: '2' })), '', 'what is said may be written');
  assert.match(wrong('kamu pernah ketipu jawaban AI?', pick(['text:Pernah', 'text:Ketipu', 'text:Jawaban AI'])), /pieces of the sentence.*corners: '\?'/); assert.equal(wrong('kamu tim pagi, siang, atau malam?', pick(['text:Pagi', 'text:Siang', 'text:Malam'])), '');
});

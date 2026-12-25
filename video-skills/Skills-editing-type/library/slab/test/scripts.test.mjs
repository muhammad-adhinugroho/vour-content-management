// The parts of the commands that decide something, without running a renderer.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { draftScenes, named, phrases } from '../scripts/draft.mjs';
import { attachedAdvice, keepCaptionEdits, logoOnWhite, objectFiles, objectSizes } from '../scripts/build.mjs';
import { mascotWords, objectWords, python, watermark } from '../scripts/env.mjs';
import { flatIcons } from '../scripts/build.mjs';
import { fixWords } from '../scripts/slab.mjs';
import { makePlan } from '../template/plan.js';

const SKILL = dirname(dirname(fileURLToPath(import.meta.url)));
const voice = (text) => text.split(/\s+/).map((w, i) => ({ w, s: +(0.3 + i * 0.35).toFixed(3), e: +(0.3 + i * 0.35 + 0.3).toFixed(3) }));
const FREE = 'Coba guys, liat ini, di 25 Desember ini tahun 2026, seluruh provider AI serentak, mulai dari Claude, ChatGPT, dan juga Gemini itu memberikan free reset pada hari ini. Nah, kalian coba cek pada Claude kalian. Coba komen di bawah ya.';

test('a draft holds every word, so it builds as it is', async () => {
  const words = voice(FREE), source = draftScenes(words, [{ file: 'claude-usage.png', kind: 'image' }, { file: 'catatan.txt', kind: 'text' }], objectWords());
  const dir = mkdtempSync(join(tmpdir(), 'slab-draft-'));
  try {
    mkdirSync(join(dir, 'comp')); writeFileSync(join(dir, 'comp/package.json'), '{"type":"module"}');
    writeFileSync(join(dir, 'comp/slab.js'), `export * from ${JSON.stringify(join(SKILL, 'template/slab.js'))};`); writeFileSync(join(dir, 'comp/scenes.js'), source);
    const { scenes } = await import(join(dir, 'comp/scenes.js')), plan = makePlan(scenes, { words, brands: { openai: { title: 'OpenAI', words: ['ChatGPT'] } } });
    assert.ok(plan.scenes.length > 4);
    assert.match(source, /calendar\(25, 'Desember', 2026/);
    assert.match(source, /\['claude', 'openai'/, 'logos in the order they are said');
    assert.match(source, /slab\('claude-usage\.png'/);
    assert.doesNotMatch(source, /catatan/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a draft of a list opens every chapter with the same picture, and hides them all before the first', () => {
  const list = (a, b) => draftScenes(voice(`Limit Claude Code kalian cepat habis? Ada tiga cara biar lebih awet. Nomor satu, ${a}. Setiap ganti tugas, ketik slash clear. Nomor dua, ${b}. Tulis aturan proyek kalian di model ini. Pakai model yang kecil saja.`), [], objectWords());
  const source = list('clear', 'aturan');
  assert.match(source, /say: `Ada tiga cara biar \*\*lebih\*\* awet\.`, show: hub\('claude-code', \['text:1', 'text:2'\], \{ secret: true \}\)/);
  assert.match(source, /say: `Nomor satu,\n +# clear\.`, show: pendant\('text:1', 'claude-code'\)/);
  assert.match(source, /say: `Nomor dua,\n +# aturan\.`, show: pendant\('text:2', 'claude-code'\)/);
  assert.ok((source.match(/'brain'/g) ?? []).length <= 1, 'the same object is not shown twice');
  assert.match(list('Cursor', 'Notion'), /hub\('claude-code', \['cursor', 'notion'\], \{ secret: true \}\)/, 'products named in every chapter are the pictures');
});

test('a draft builds as it is: things that only stand there are few and never two in a row', async () => {
  const words = voice('Roket ini cepat sekali. Kopi pagi ini enak sekali. Uang kalian aman sekali. Kunci rumah hilang lagi. Kamera baru kalian bagus. Hadiah ini gratis untuk kalian. Otak kalian butuh istirahat. Buku ini tebal sekali.'), source = draftScenes(words, [], objectWords());
  assert.ok(source.match(/show: (object|tile)\(/g).length <= 2 && /what shows this sentence\?/.test(source), source);
  assert.doesNotMatch(source, /show: (object|tile)\(.*\n.*show: (object|tile)\(/);
});

test('only a phrase that counts opens a chapter', () => {
  const source = draftScenes(voice('Claude punya dua skill. Nomor satu: Document Skills resmi dari Anthropic. Rumusnya asli, yang langsung jalan. Nomor dua: Caveman.'), [], []);
  assert.match(source, /Nomor satu:\n +# Document Skills resmi/); assert.match(source, /Nomor dua:\n +# Caveman/);
  assert.doesNotMatch(source, /# jalan/);
});

test('a mascot is drafted only when its product is the subject', () => {
  const words = 'Coba lihat ini, semuanya gagal total dan bikin pusing. Lalu cari celahnya di sini ya.', mascots = [{ id: 'clawd-wince', words: ['gagal', 'pusing'] }, { id: 'clawd-detective', words: ['cari'] }];
  assert.doesNotMatch(draftScenes(voice(words), [], objectWords(), mascots), /clawd/);
  const about = draftScenes(voice(`Ini soal agen kalian. ${words} Nama agennya Claude Code. Semua orang memakainya sekarang. Kalian pasti sudah pernah mencobanya sendiri. Kalau belum, mulai hari ini juga.`), [], [], mascots);
  assert.match(about, /object\('clawd-wince', \{ when: 'gagal' \}\)/);
  assert.ok(mascotWords().every((m) => m.words.length > 1), 'every pose on this computer has words');
});

test('a line icon where a solid object would fit is pointed out', () => {
  assert.match(flatIcons(['security-check', 'claude'], (id) => id === 'security-check').join(), /"security-check" is a flat line icon among solid things\. The object "shield" fits better/);
  assert.deepEqual(flatIcons(['icon:security-check', 'zigzag'], () => true), [], 'not when it was asked for, or when there is no such object');
});

test('help answers without a project', () => {
  for (const args of [['--help'], ['help'], []]) { const r = spawnSync(process.execPath, [join(SKILL, 'scripts/slab.mjs'), ...args], { encoding: 'utf8' }); assert.equal(r.status, 0); assert.match(r.stdout, /build <dir>/); }
  const r = spawnSync(process.execPath, [join(SKILL, 'scripts/slab.mjs'), 'buld', '/tmp'], { encoding: 'utf8' });
  assert.equal(r.status, 1); assert.match(r.stdout + r.stderr, /no command "buld"/);
});

test('phrases end where the voice does, and no scrap stands alone', () => {
  const groups = phrases(voice(FREE));
  assert.ok(groups.every((g) => g.length >= 3 && g.length <= 12), groups.map((g) => g.length).join(' '));
  assert.equal(groups.flat().length, voice(FREE).length);
});

test('a product is found once, by its longest name', () => {
  assert.deepEqual(named(voice('Claude Code dan ChatGPT lalu Claude')).map((b) => b.id), ['claude-code', 'openai', 'claude']);
  assert.deepEqual(named(voice('pakai Claude Code')).map((b) => b.id), ['claude-code']);
});

test('fix corrects a misheard name and keeps its time and punctuation', () => {
  const { words, hits } = fixWords(voice('coba klod kod, sekarang'), 'klod kod', 'Claude Code');
  assert.equal(hits, 1);
  assert.deepEqual(words.map((w) => w.w), ['coba', 'Claude', 'Code,', 'sekarang']);
  assert.deepEqual([words[1].s, words[2].e], [0.65, 1.3]);
  assert.equal(fixWords(voice('satu dua'), 'tiga', 'empat').hits, 0);
});

test('a logo stands on white in its own colours', () => {
  assert.deepEqual(logoOnWhite({ ink: '#FFFFFF', tile: '#D97757', fit: 0.62 }), { tile: false, paint: '#D97757' });        // Claude
  assert.deepEqual(logoOnWhite({ ink: '#000000', tile: '#FFFFFF', fit: 0.62 }), { tile: false, paint: '#000000' });
  assert.deepEqual(logoOnWhite({ ink: null, tile: '#FFFFFF', fit: 0.62 }), { tile: false });                              // Gemini, in colour
  assert.deepEqual(logoOnWhite({ ink: null, tile: '#091717', fit: 0.62 }), { tile: true });                               // made for a dark tile
});

test('the build says when attached material is not shown, or hardly', () => {
  const scenes = [{ start: 0, end: 2, show: { file: 'repo.png' } }, { start: 2, end: 10, show: { kind: 'tile', mark: 'logo.png' } }];
  assert.deepEqual(attachedAdvice(scenes, []), []);
  scenes[1].end = 12; assert.match(attachedAdvice(scenes, ['repo.png']).join(), /on screen 17% of the time/);
  assert.deepEqual(attachedAdvice(scenes, ['repo.png', 'logo.png', 'x.mp4']), ['x.mp4 is attached but no scene shows it.']);
  assert.deepEqual(attachedAdvice([scenes[0], { start: 2, end: 4, show: { files: [{ mark: 'repo.png' }] } }], ['repo.png']), []);
  assert.deepEqual(attachedAdvice([{ start: 0, end: 4, show: { file: 'repo-part2.jpg' } }], ['repo.jpg']), [], 'the text of a page in a phone\'s width is that page');
});

test('what was changed or deleted in the timeline survives the next build', () => {
  const was = [{ i: 0, s: 1, w: 'coba ini', e: 2, last: 2 }, { i: 1, s: 3, w: 'lalu itu', e: 4, last: 4 }, { i: 2, s: 5, w: 'dan nanti', e: 6, last: 6 }];
  const now = [{ ...was[0], w: 'cobain ini' }, { ...was[1], s: 3.2 }];                                     // the third one was deleted
  const fresh = [{ s: 1.1, w: 'coba ini', e: 2.1 }, { s: 2.5, w: 'baru', e: 2.8 }, { s: 3.1, w: 'lalu itu', e: 4.1 }, { s: 5.1, w: 'dan nanti', e: 6.1 }].map((c, i) => ({ i, ...c, last: c.e }));
  const { caps, kept, lost } = keepCaptionEdits(fresh, was, now);
  assert.deepEqual([kept, lost], [3, []]);
  assert.deepEqual(caps.map((c) => [c.i, c.w]), [[0, 'cobain ini'], [1, 'baru'], [2, 'lalu itu']]);
  assert.equal(+caps[2].s.toFixed(3), 3.3);
  assert.deepEqual(keepCaptionEdits(fresh, was, was), { caps: fresh, kept: 0, lost: [] });
  assert.deepEqual(keepCaptionEdits(fresh, null, now), { caps: fresh, kept: 0, lost: [] });
  assert.deepEqual(keepCaptionEdits([], was, now).lost, ['cobain ini', 'lalu itu', '(deleted) dan nanti']);
});

test('every object has its picture, its shadow, a size and words', () => {
  const sizes = objectSizes(), words = [...objectWords(), ...mascotWords()];
  assert.ok(objectWords().length >= 68);
  assert.deepEqual(words.map((o) => o.id).sort(), Object.keys(sizes).sort());
  for (const [id, { w, h, dir }] of Object.entries(sizes)) {
    assert.equal(Math.max(w, h), 720, id);
    assert.ok(objectFiles(id, dir).every(Boolean), id);
  }
  for (const id of objectWords().map((o) => o.id)) assert.ok(!id.startsWith('clawd'), 'a mascot is not ours to put into git');
});

test('the command works through a link, as agents reach it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'slab-link-'));
  try {
    symlinkSync(SKILL, join(dir, 'slab'), 'dir');
    const r = spawnSync(process.execPath, [join(dir, 'slab/scripts/slab.mjs'), 'new', join(dir, 'edit')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(readFileSync(join(dir, 'edit/comp/index.html'), 'utf8'), /data-composition-id="main"/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

/** Runs a few lines of Python beside a script of this skill, and gives back what they print as JSON. */
function py(folder, lines) {
  const r = spawnSync(python(), ['-c', `import json, sys\nsys.path.insert(0, ${JSON.stringify(folder)})\n${lines}`], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}
const noPython = python() ? false : 'no Python with the speech tools on this computer';

test('a script the user gave corrects the spelling of what was heard, and nothing else', { skip: noPython }, () => {
  const lines = (heard, script) => `import voice
words = [{'w': w, 's': i, 'e': i + 0.8} for i, w in enumerate(${JSON.stringify(heard)}.split())]
done = voice.follow(words, voice.written(${JSON.stringify(script)}))
print(json.dumps(done and [' '.join(w['w'] for w in done[0]), done[1], [[w['s'], w['e']] for w in done[0]]]))`;
  const script = '# Judul\nKenalan sama Claude Skills—fitur baru. Nomor lima: tipografi yang gila, pakai meta-skill ini ya!';
  const [text, , times] = py(join(SKILL, 'scripts'), lines('Kenalan sama cloud skills. Fitur baru. Nomor 5. typografi yang keren pakai meta skill ini banget ya', script));
  assert.equal(text, 'Kenalan sama Claude Skills, fitur baru. Nomor lima: tipografi yang keren pakai meta-skill ini banget ya!');
  assert.deepEqual(times[2], [2, 2.8], 'a corrected word keeps its time');
  assert.deepEqual(times.at(-4), [12, 13.8], 'two words that are one in the script share their time');
  assert.equal(py(join(SKILL, 'scripts'), lines('Kenalan sama cloud skills fitur baru', 'Buat video tentang lima skill yang berguna untuk developer')), null, 'a description is not a script');
});

test('speech that was skipped is found, and a word heard twice at the seam stays once', { skip: noPython }, () => {
  const [gaps, words] = py(join(SKILL, '../../../VourEditor/skill/vour-editor/scripts'), `import hear, numpy as np
x = (0.3 * np.sin(np.arange(10 * hear.SR) / 9)).astype('float32'); x[8 * hear.SR:] = 0
heard = [['satu', 0.0, 2.0], ['Kode', 6.0, 7.0], ['lagi', 7.0, 8.0]]
print(json.dumps([hear.unheard(x, heard), hear.fill(heard, [['dua', 2.1, 3.0], ['kode', 5.2, 6.0]], 2.0, 6.0)]))`);
  assert.deepEqual(gaps, [[2, 6]], 'silence at the end is no gap');
  assert.deepEqual(words, [['satu', 0, 2], ['dua', 2.1, 3], ['Kode', 5.2, 7], ['lagi', 7, 8]]);
});

test('a build that fails leaves nothing behind that the next one takes for an edit in the timeline', () => {
  const dir = mkdtempSync(join(tmpdir(), 'slab-again-')), scenes = (say, show = '') => writeFileSync(join(dir, 'comp/scenes.js'), `import { slab, terminal } from './slab.js';\nexport const scenes = [${say.map((t, i) => `{ id: 's${i}', say: \`${t}\`${show && i === 0 ? `, show: ${show}` : ''} }`).join(', ')}];`);
  const build = () => spawnSync(process.execPath, [join(SKILL, 'scripts/build.mjs'), dir], { encoding: 'utf8' });
  try {
    for (const d of ['comp', 'work', 'assets/media']) mkdirSync(join(dir, d), { recursive: true });
    writeFileSync(join(dir, 'work/words.json'), JSON.stringify({ words: voice('satu dua tiga empat lima enam') }));
    scenes(['satu dua tiga', 'empat lima enam']); build();
    scenes(['satu', 'dua tiga empat', 'lima enam'], "slab(terminal(['$ ls']), { select: [['tidak ada', 'satu']] })"); assert.notEqual(build().status, 0);
    scenes(['satu dua', 'tiga empat', 'lima enam']);
    assert.doesNotMatch(build().stdout, /caption edits from the timeline/);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, 'work/caps.json'), 'utf8')).map((c) => c.w), ['satu dua', 'tiga empat', 'lima enam']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the name at the bottom comes from one file, and a video can leave it out', () => {
  const dir = mkdtempSync(join(tmpdir(), 'slab-name-')), file = join(dir, 'watermark.txt');
  try {
    writeFileSync(file, '# a note\n\n  seseorang  \nnot this\n'); assert.equal(watermark(file), 'seseorang');
    writeFileSync(file, '# only a note\n'); assert.equal(watermark(file), '');
    assert.equal(watermark(join(dir, 'missing.txt')), '');
    for (const d of ['comp', 'work', 'assets/media']) mkdirSync(join(dir, d), { recursive: true });
    writeFileSync(join(dir, 'work/words.json'), JSON.stringify({ words: voice('satu dua tiga') }));
    writeFileSync(join(dir, 'comp/scenes.js'), "export const scenes = [{ id: 'a', say: 'satu dua tiga' }];");
    assert.equal(spawnSync(process.execPath, [join(SKILL, 'scripts/build.mjs'), dir], { encoding: 'utf8' }).status, 0);
    assert.ok(readFileSync(join(dir, 'comp/index.html'), 'utf8').includes(`"handle":${JSON.stringify(watermark())}`), 'every page carries it');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the examples agents copy from keep the rules themselves', async () => {
  const { BRAND_CATALOG } = await import('../../../../asset-kit/brands.mjs'), brands = Object.fromEntries(BRAND_CATALOG.map((b) => [b.id, { title: b.title, words: [b.title, ...b.words] }]));
  const dir = mkdtempSync(join(tmpdir(), 'slab-examples-'));
  try {
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}'); writeFileSync(join(dir, 'slab.js'), `export * from ${JSON.stringify(join(SKILL, 'template/slab.js'))};`);
    for (const name of ['free-reset', 'three-ways', 'why-wrong', 'gallery']) {
      writeFileSync(join(dir, `${name}.js`), readFileSync(join(SKILL, 'examples', name, 'scenes.js')));
      const { scenes } = await import(join(dir, `${name}.js`)), said = JSON.parse(readFileSync(join(SKILL, 'examples', name, 'words.json'), 'utf8'));
      assert.deepEqual(makePlan(scenes, { words: said.words ?? said, brands }).errors, [], name);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('what only shows in motion is found: a flicker, a jump, words that lie over each other, a thing that is cut off', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'slab-motion-'));
  try {
    for (const d of ['comp', 'work', 'assets/media']) mkdirSync(join(dir, d), { recursive: true });
    writeFileSync(join(dir, 'work/words.json'), JSON.stringify({ words: voice('satu dua tiga empat lima enam tujuh delapan sembilan sepuluh sebelas duabelas') }));
    const paint = (css, move) => `draw((g, ui) => { const d = ui.el(g, 'label-of-test', { position: 'absolute', left: 100, top: 100, width: 300, height: 90, fontSize: 60 }, 'KATA'); ${css} const at = ui.start + 0.5; ui.each((now) => { const k = Math.round((now - at) * 30); ${move} }); }, { w: 700, h: 400 })`;
    writeFileSync(join(dir, 'comp/scenes.js'), `import { draw } from './slab.js';
export const scenes = [
  { id: 'steady', say: 'satu dua', show: ${paint('', "d.style.opacity = k < 0 ? 0.5 : 1;")} },
  { id: 'blinks', say: 'tiga empat', show: ${paint('', "d.style.visibility = k === 0 ? 'hidden' : 'visible';")} },
  { id: 'jumps', say: 'lima enam', show: ${paint('', "d.style.top = k === 0 ? '170px' : '100px';")} },
  { id: 'cut', say: 'tujuh delapan', show: ${paint("d.dataset.whole = 'gambar'; d.style.left = '800px';", '')} },
  { id: 'above', say: 'sembilan sepuluh\\nsebelas duabelas\\n===', show: ${paint('', '')} },
];`);
    const r = spawnSync(process.execPath, [join(SKILL, 'scripts/build.mjs'), dir], { encoding: 'utf8' });
    if (r.status === 0 && !/KATA|gambar/.test(r.stderr)) return t.skip('no browser on this computer');
    assert.match(r.stderr, /scene "blinks": "KATA" flickers at .* it is gone for 1 frame/); assert.match(r.stderr, /scene "jumps": "KATA" jumps at/); assert.match(r.stderr, /scene "cut": "gambar" is cut off by the edge of the screen/);
    assert.doesNotMatch(r.stderr, /"steady"/); assert.doesNotMatch(r.stderr, /"above"/, 'two lines over a picture do not fall through each other');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

const { KINDS } = await import('../template/slab.js');
test('every picture and its options can be asked for, so nobody has to read the code', () => {
  const ask = (...a) => spawnSync(process.execPath, [join(SKILL, 'scripts/slab.mjs'), ...a], { encoding: 'utf8' });
  const all = ask('pictures').stdout;
  for (const kind of Object.keys(KINDS)) assert.match(all, new RegExp(`\\n${kind}\\n`), kind);
  assert.match(ask('pictures', 'chat').stdout, /chat\(\[\['me'/); assert.match(ask('pictures', 'nope').stderr, /There are: slab, code/);
  assert.doesNotMatch(ask('help').stdout, /import/);
});

test('a command without its project folder says where the folder goes', () => {
  const ask = (...a) => spawnSync(process.execPath, [join(SKILL, 'scripts/slab.mjs'), ...a], { encoding: 'utf8' }).stderr;
  assert.match(ask('voice', '--script', 'work/script.md'), /the project folder comes right after the command: slab\.mjs voice <dir> --script work\/script\.md/);
  const dir = mkdtempSync(join(tmpdir(), 'slab-where-'));
  try { mkdirSync(join(dir, 'work')); mkdirSync(join(dir, 'comp')); assert.match(ask('build', join(dir, 'work')), new RegExp(`is a part of a project\\. Give the project folder itself: .*${dir.split('/').at(-1)}`)); } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('numbers are read from digits and words, and a number nobody said is refused', async () => {
  const { numbersIn } = await import('../scripts/build.mjs'), has = (text, ...n) => { const got = numbersIn(text); for (const x of n) assert.ok(got.has(x), `${x} in "${text}": ${[...got]}`); };
  has('dua puluh lima persen', 25); has('seratus juta pengguna', 100, 1e8); has('100 juta', 100, 1e8); has('enam puluh tiga lawan dua puluh', 63, 20); has('128.662 bintang', 128662); has('naik 4,5 kali', 4.5); has('dua belas orang', 12); has('$20 to $0', 20, 0); has('twenty five users', 25); has('tiga ratus lima puluh', 350); has('10% sisanya.', 10); has('2 jam', 2);
  assert.ok(!numbersIn('satu dua tiga').has(6) && !numbersIn('enam puluh tiga lawan dua puluh').has(83));
  const dir = mkdtempSync(join(tmpdir(), 'slab-numbers-'));
  try {
    for (const d of ['comp', 'work', 'assets/media']) mkdirSync(join(dir, d), { recursive: true });
    writeFileSync(join(dir, 'work/words.json'), JSON.stringify({ words: voice('dia pilih Jakarta karena delapan puluh orang bilang begitu') }));
    const build = (rows) => { writeFileSync(join(dir, 'comp/scenes.js'), `import { bars } from './slab.js';\nexport const scenes = [{ id: 'a', say: 'dia pilih Jakarta karena delapan puluh orang bilang begitu', show: bars(${JSON.stringify(rows)}) }];`); return spawnSync(process.execPath, [join(SKILL, 'scripts/build.mjs'), dir], { encoding: 'utf8' }).stderr; };
    assert.match(build([['Jakarta', 92, 'Jakarta'], ['Bandung', 8, 'karena']]), /bars: 92, 8 are neither said nor on an attachment/);
    assert.doesNotMatch(build([['Jakarta', 80, 'Jakarta'], ['Bandung', 0, 'karena']]), /neither said/);
    const run = (show, more = '') => { writeFileSync(join(dir, 'comp/scenes.js'), `import { calendar, guess } from './slab.js';\nexport const scenes = [{ id: 'a', say: 'dia pilih Jakarta karena delapan puluh orang bilang begitu', show: ${show}${more} }];`); return spawnSync(process.execPath, [join(SKILL, 'scripts/build.mjs'), dir], { encoding: 'utf8' }).stderr; };
    assert.match(run("calendar(25, 'Desember', 2026, { when: 'pilih' })"), /calendar: 25 is neither said nor on an attachment.*timeline/);
    assert.match(run("guess('Ibu kota', ['Jakarta', 'Medan'])", ", corners: 'robot'"), /corners cut what is in them in half/); assert.doesNotMatch(run("guess('Ibu kota', ['Jakarta', 'Medan'])", ", corners: '?'"), /corners/);
    const table = (say, cell) => { writeFileSync(join(dir, 'work/words.json'), JSON.stringify({ words: voice(say) })); writeFileSync(join(dir, 'comp/scenes.js'), `import { compare } from './slab.js';\nexport const scenes = [{ id: 'a', say: ${JSON.stringify(say)}, show: compare(['openai', 'claude'], [['Gambar', ['v', '${cell}'], 'gambar']]) }];`); return spawnSync(process.execPath, [join(SKILL, 'scripts/build.mjs'), dir], { encoding: 'utf8' }).stderr; };
    assert.match(table('ChatGPT enak buat bikin gambar yang bagus sekali', 'x'), /an 'x' says that it cannot do this, and nobody says so/);
    assert.doesNotMatch(table('Claude belum bisa bikin gambar yang bagus sekali', 'x'), /nobody says so/); assert.doesNotMatch(table('ChatGPT enak buat bikin gambar yang bagus sekali', ''), /compare/);
    writeFileSync(join(dir, 'work/words.json'), JSON.stringify({ words: voice('dia pilih Jakarta karena delapan puluh orang bilang begitu') }));
    writeFileSync(join(dir, 'assets/media/page.txt'), 'It takes 92% of 8 votes'); assert.doesNotMatch(build([['Jakarta', 92, 'Jakarta'], ['Bandung', 8, 'karena']]), /neither said/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

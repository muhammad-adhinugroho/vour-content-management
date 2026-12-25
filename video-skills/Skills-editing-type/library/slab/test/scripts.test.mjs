// The parts of the commands that decide something, without running a renderer.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { draftScenes, named, phrases } from '../scripts/draft.mjs';
import { attachedAdvice, keepCaptionEdits, logoOnWhite, objectSizes } from '../scripts/build.mjs';
import { mascotWords, objectWords } from '../scripts/env.mjs';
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
    const { scenes } = await import(join(dir, 'comp/scenes.js')), plan = makePlan(scenes, { words });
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
  assert.equal(source.match(/'brain'/g).length, 1, 'the same object is not shown twice');
  assert.match(list('Cursor', 'Notion'), /hub\('claude-code', \['cursor', 'notion'\], \{ secret: true \}\)/, 'products named in every chapter are the pictures');
});

test('a mascot is drafted only when its product is the subject', () => {
  const words = 'Coba lihat ini, semuanya gagal total dan bikin pusing. Lalu cari celahnya di sini ya.', mascots = [{ id: 'clawd-wince', words: ['gagal', 'pusing'] }, { id: 'clawd-detective', words: ['cari'] }];
  assert.doesNotMatch(draftScenes(voice(words), [], objectWords(), mascots), /clawd/);
  const about = draftScenes(voice(`Claude Code baru saja rilis. ${words}`), [], objectWords(), mascots);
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
    for (const f of [`${id}.webp`, `${id}-cast.webp`]) assert.ok(existsSync(join(dir, f)), f);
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

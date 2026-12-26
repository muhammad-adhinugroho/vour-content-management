import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fixWords, options, readable, steps } from '../steps.mjs';
import { FACELESS_KIT, python, watermark } from '../tool.mjs';

const temp = (fn) => { const dir = mkdtempSync(join(tmpdir(), 'faceless-')); try { return fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); } };

test('a misheard name keeps the time it was heard in', () => {
  const words = [{ w: 'kata', s: 0, e: 1 }, { w: 'be', s: 1, e: 2 }, { w: 'pjs,', s: 2, e: 3 }];
  assert.deepEqual(fixWords(words, 'be pjs', 'BPJS'), { words: [words[0], { w: 'BPJS,', s: 1, e: 3 }], hits: 1 });
  assert.equal(fixWords(words, 'tidak ada', 'x').hits, 0);
});

test('a correction is also seen in the text that is read through', () => temp((dir) => {
  mkdirSync(join(dir, 'work')); writeFileSync(join(dir, 'work/words.json'), JSON.stringify({ words: [{ w: 'kopi', s: 0, e: 0.4 }, { w: 'sorry.', s: 0.5, e: 0.9 }, { w: 'Lalu', s: 1.2, e: 1.5 }] }));
  steps({ name: 'x', build() {}, sounds: '', empty: {} }).fix(dir, { rest: ['sorry=sore'] });
  assert.equal(readFileSync(join(dir, 'work/words.txt'), 'utf8'), '[  0.00] kopi sore.\n[  1.20] Lalu\n');
  assert.equal(readable([]), '');
}));

test('options are taken out, what is left stays in order', () => {
  const o = options(['satu', '--music', 'a.mp3', '--keep-pauses', 'dua']);
  assert.deepEqual([o.flag('music'), o.has('keep-pauses'), o.flag('sfx'), o.has('song'), o.rest], ['a.mp3', true, undefined, false, ['satu', 'dua']]);
});

test('the name at the bottom is the first line that is not a note', () => temp((dir) => {
  const file = join(dir, 'w.txt');
  writeFileSync(file, '# catatan\n\n  seseorang \nbukan ini\n'); assert.equal(watermark(file), 'seseorang');
  assert.equal(watermark(join(dir, 'none')), '');
}));

test('a new project opens as an empty page in the colour of its style, and is never written over', () => temp((dir) => {
  writeFileSync(join(dir, 'gsap.min.js'), '//');
  const { create, findVoice } = steps({ name: 'x', build() {}, sounds: '', empty: { title: 'Contoh', colour: '#fff', vendor: join(dir) } }), project = join(mkdtempSync(join(tmpdir(), 'faceless-')), 'edit');
  create(project);
  const page = join(project, 'comp/index.html');
  assert.match(readFileSync(page, 'utf8'), /<title>Contoh<\/title>[\s\S]*background:#fff[\s\S]*data-composition-id="main"/);
  assert.ok(existsSync(join(project, 'comp/assets/vendor/gsap.min.js')));
  writeFileSync(page, 'mine'); create(project); assert.equal(readFileSync(page, 'utf8'), 'mine');
  assert.equal(findVoice(project), null);
  writeFileSync(join(project, 'assets/media/vo.m4a'), ''); writeFileSync(join(project, 'assets/media/lagu.mp3'), '');
  writeFileSync(join(project, 'assets/media/attachments.json'), JSON.stringify({ attachments: [{ file: 'lagu.mp3', kind: 'audio' }] }));
  assert.equal(findVoice(project), join(project, 'assets/media/vo.m4a'), 'a song that was attached is not the voice');
  rmSync(project, { recursive: true, force: true });
}));

test('the mixer has no sounds of its own', { skip: python() ? false : 'no Python with the speech tools on this computer' }, () => {
  const r = spawnSync(python(), [join(FACELESS_KIT, 'mix.py'), '/tmp'], { encoding: 'utf8' });
  assert.notEqual(r.status, 0); assert.match(r.stderr, /--sounds/);
});

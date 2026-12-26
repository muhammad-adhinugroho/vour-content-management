import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { python } from '../tool.mjs';

const KIT = dirname(dirname(fileURLToPath(import.meta.url)));
test('a long transcript without any punctuation is one to hear again', { skip: python() ? false : 'no Python with numpy and soundfile' }, () => {
  const code = `
import sys; sys.path.insert(0, ${JSON.stringify(KIT)})
from voice import bare
w = lambda text: [{'w': x} for x in text.split()]
long = 'tiap januari kamu bikin resolusi lari pagi nabung tidur lebih cepat masuk februari sepatunya sudah berdebu kamu bukan malas targetnya yang kebesaran badan jarang gerak langsung lari'
print(bare(w(long)), bare(w(long.replace('resolusi', 'resolusi.'))), bare(w('lari pagi')), bare([]))`;
  const r = spawnSync(python(), ['-c', code], { encoding: 'utf8' }); assert.equal(r.stdout.trim(), 'True False False False', r.stderr);
});

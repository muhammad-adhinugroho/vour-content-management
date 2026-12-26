// The 3D models, drawn in a real browser: each in colour, moving, whole. About 15 s; without a browser there is nothing to ask.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { browser } from '../../../../faceless-kit/page.mjs';
import { MODELS } from '../scripts/build.mjs';
import { SKILL, objectWords } from '../scripts/env.mjs';
import { drawModels } from '../scripts/models.mjs';

const TIMES = [[0.5, -0.4, 0.9], [0.9, 0.02, 1.3], [1.1, 0.22, 1.5], [1.4, 0.55, 1.8], [3.0, 2.1, 3.4]], skip = !browser();

test('every model is in colour, moves on its word, is there at every moment and stays on its canvas', { skip }, async () => {
  const { sizes, seen } = await drawModels('all', { columns: 5, pixels: 90, times: TIMES }), stored = JSON.parse(readFileSync(join(SKILL, 'assets/objects/sizes.json'), 'utf8'));
  assert.deepEqual(Object.keys(sizes).sort(), objectWords().map((o) => o.id).sort(), 'a model without words is never found, words without a model lead nowhere');
  for (const [id, { colour, moves, cut, empty }] of Object.entries(seen)) {
    assert.ok(colour > 60, `${id} is grey (${colour})`); assert.ok(moves > 0.05, `${id} stands still (${moves.toFixed(3)})`); assert.equal(empty, undefined, `${id} is gone ${empty} s after its word`);
    assert.ok(cut < 0.03, `${id} is cut off by its canvas (${(100 * cut).toFixed(1)}% of the border). Give it more room: room: 0.4`);
    assert.ok(Math.abs(sizes[id][0] - stored[id][0]) < 8 && Math.abs(sizes[id][1] - stored[id][1]) < 8, `${id} is ${sizes[id]} now and ${stored[id]} in sizes.json. Run  node scripts/models.mjs`);
  }
});

test('so are the poses of the mascot and what the acts are built of', { skip }, async () => {
  const { seen } = await drawModels([...MODELS].filter((id) => id.startsWith('clawd')), { columns: 5, pixels: 90, times: TIMES });
  for (const [id, { colour, moves, cut, empty }] of Object.entries(seen)) { assert.ok(colour > 60 && moves > 0.05, `${id}: colour ${colour}, moves ${moves.toFixed(3)}`); assert.equal(empty, undefined, id); assert.ok(cut < 0.03, `${id} is cut off by its canvas (${(100 * cut).toFixed(1)}%)`); }
  const parts = await drawModels('parts', { columns: 4, pixels: 90 }); assert.equal(Object.keys(parts.seen).length, 7); for (const [id, { cut }] of Object.entries(parts.seen)) assert.ok(cut < 0.12, `${id} is cut off`);
});

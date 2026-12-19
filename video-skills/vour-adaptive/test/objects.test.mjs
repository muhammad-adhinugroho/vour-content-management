// The Node-side object list (lib/graphite-objects.mjs) must match what the browser modules can build.
// objects3d.js and graphite3d.js import three at load time, so their ids are read from the source text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GRAPHITE_OBJECTS } from '../lib/graphite-objects.mjs';
import { LIGHTBOX_OBJECTS } from '../lib/lightbox-objects.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ASSETS = join(HERE, '..', 'template', 'comp', 'assets');
const V2 = join(HERE, '..', '..', 'Skills-editing-type', 'library', 'graphite', 'template', 'comp', 'assets', 'v2-models.js');

/** Keys of the object literal that follows `marker` in src (top-level entries only). */
function literalKeys(src, marker) {
  const at = src.indexOf(marker);
  assert.ok(at >= 0, `marker not found: ${marker}`);
  let i = src.indexOf('{', at) + 1;
  let depth = 0;
  let part = '';
  const parts = [];
  for (; i < src.length; i++) {
    const ch = src[i];
    if ('{([' .includes(ch)) depth++;
    if ('})]'.includes(ch)) { if (depth === 0) break; depth--; }
    if (ch === ',' && depth === 0) { parts.push(part); part = ''; } else part += ch;
  }
  parts.push(part);
  return parts.map((p) => p.replace(/\/\/.*$/gm, '').trim()).filter(Boolean).map((p) => /^(\w+)/.exec(p)[1]);
}

test('objects3d.js is the shared V2 models file, byte for byte, plus a knownObjects export', () => {
  const src = readFileSync(join(ASSETS, 'objects3d.js'), 'utf8');
  const v2 = readFileSync(V2, 'utf8');
  assert.ok(src.startsWith(v2), 'objects3d.js does not start with v2-models.js verbatim');
  assert.match(src.slice(v2.length), /export const knownObjects = modelIds;/);
});

test('GRAPHITE_OBJECTS lists the V2 library ids, the Graphite card objects, then the topic models', () => {
  const v2 = literalKeys(readFileSync(join(ASSETS, 'objects3d.js'), 'utf8'), 'const library=');
  const cards = literalKeys(readFileSync(join(ASSETS, 'graphite3d.js'), 'utf8'), 'export const CARD_OBJECTS =');
  assert.ok(v2.includes('server') && cards.includes('clock'), `parse failed: ${v2} / ${cards}`);
  const topics = literalKeys(readFileSync(join(ASSETS, 'topic3d.js'), 'utf8'), 'export const TOPIC_MODELS =');
  assert.ok(topics.includes('checklist') && topics.includes('coin'), `parse failed: ${topics}`);
  assert.deepEqual(GRAPHITE_OBJECTS, [...v2, ...cards, ...topics]);
  assert.equal(new Set(GRAPHITE_OBJECTS).size, GRAPHITE_OBJECTS.length, 'duplicate ids');
});

const LB = join(HERE, '..', '..', 'Skills-editing-type', 'library', 'lightbox', 'template');

test('LIGHTBOX_OBJECTS lists the ids Lightbox hero() renders: the V2 library of its v2-models.js', () => {
  // objects.js hero() builds model3D(id) from ./v2-models.js; that file must be the one copied as objects3d.js
  const objects = readFileSync(join(LB, 'objects.js'), 'utf8');
  assert.match(objects, /import \{\s*model3D\s*\} from '\.\/v2-models\.js'/);
  assert.match(objects, /export function hero\([^)]*\)\s*\{[\s\S]*?model3D\(id,/);
  const lbModels = readFileSync(join(LB, 'v2-models.js'), 'utf8');
  assert.ok(readFileSync(join(ASSETS, 'objects3d.js'), 'utf8').startsWith(lbModels), 'Lightbox v2-models.js differs from objects3d.js');
  const ids = literalKeys(lbModels, 'const library=');
  assert.ok(ids.includes('terminal') && ids.includes('lens'), `parse failed: ${ids}`);
  const topics = literalKeys(readFileSync(join(ASSETS, 'topic3d.js'), 'utf8'), 'export const TOPIC_MODELS =');
  assert.deepEqual(LIGHTBOX_OBJECTS, [...ids, ...topics], 'lightbox renders the V2 library and the topic models');
});

test('the object catalog describes exactly the graphite objects, with unique aliases that never shadow an id', async () => {
  const { OBJECT_CATALOG, resolveObject, rankObjects } = await import('../lib/object-catalog.mjs');
  assert.deepEqual(OBJECT_CATALOG.map((o) => o.id), GRAPHITE_OBJECTS);
  for (const id of LIGHTBOX_OBJECTS) assert.ok(OBJECT_CATALOG.some((o) => o.id === id), id);
  const aliases = OBJECT_CATALOG.flatMap((o) => o.aliases);
  assert.equal(new Set(aliases).size, aliases.length, 'aliases are unique');
  for (const a of aliases) assert.ok(!GRAPHITE_OBJECTS.includes(a), `alias ${a} is not an id`);
  for (const o of OBJECT_CATALOG) {
    assert.ok(o.looks.length > 15 && o.short.length > 3, `${o.id} looks`);
    assert.ok(o.meanings.length >= 5, `${o.id} meanings`);
    for (const a of o.aliases) assert.equal(resolveObject(a), o.id);
  }
  assert.equal(resolveObject('People'), 'circle');
  assert.equal(resolveObject('nope'), 'nope');
  // the three-person model is named "circle": "people", "teman" must find it, not the camera lens
  for (const w of ['people', 'teman', 'relationships']) assert.equal(rankObjects([w])[0].id, 'circle', w);
  // what the speaker means picks a model that shows it
  for (const [w, id] of [['mental', 'brain'], ['habits', 'checklist'], ['kebiasaan', 'checklist'], ['aware', 'aware'], ['bitcoin', 'coin'],
    ['blockchain', 'blocks'], ['trading', 'candles'], ['ai', 'neural'], ['agent', 'robot'], ['typing', 'keyboard'], ['security', 'shield']]) {
    assert.equal(rankObjects([w])[0].id, id, w);
  }
  assert.equal(rankObjects(['camera'])[0].id, 'lens');
  assert.equal(rankObjects(['dunia'])[0].id, 'globe');
});

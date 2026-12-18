// The Node-side object list (lib/graphite-objects.mjs) must match what the browser modules can build.
// objects3d.js and graphite3d.js import three at load time, so their ids are read from the source text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GRAPHITE_OBJECTS } from '../lib/graphite-objects.mjs';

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

test('GRAPHITE_OBJECTS lists the V2 library ids then the Graphite card objects', () => {
  const v2 = literalKeys(readFileSync(join(ASSETS, 'objects3d.js'), 'utf8'), 'const library=');
  const cards = literalKeys(readFileSync(join(ASSETS, 'graphite3d.js'), 'utf8'), 'export const CARD_OBJECTS =');
  assert.ok(v2.includes('server') && cards.includes('clock'), `parse failed: ${v2} / ${cards}`);
  assert.deepEqual(GRAPHITE_OBJECTS, [...v2, ...cards]);
  assert.equal(new Set(GRAPHITE_OBJECTS).size, GRAPHITE_OBJECTS.length, 'duplicate ids');
});

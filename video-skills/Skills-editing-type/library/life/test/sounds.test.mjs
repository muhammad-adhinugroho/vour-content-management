// The table of sounds: whatever a picture or a cut asks for is in it, and every name in it exists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { OWN_SOUNDS, SKILL, stock } from '../scripts/env.mjs';

const { own, things, sounds, apart } = JSON.parse(readFileSync(join(SKILL, 'scripts/sounds.json'), 'utf8')), read = (f) => readFileSync(join(SKILL, 'template', f), 'utf8');

test('every cut and every move has its sound', () => {
  const asked = new Set([...read('life.js').matchAll(/\[(?:v|x|s)\.[\w.]+(?: [-+] [\d.]+)?, '([a-z]+)'/g)].map((m) => m[1]).concat([.../CUT_SOUND = \{([^}]*)\}/.exec(read('plan.js'))[1].matchAll(/'([a-z]+)'/g)].map((m) => m[1])));
  assert.ok(asked.size > 6, `only ${[...asked]}`); assert.deepEqual([...asked].filter((k) => !own[k]), []); assert.deepEqual([...asked].filter((k) => !sounds[k]), [], 'the pack stands in where the folder of the creator is not there');
  for (const cut of ['slide', 'zoom', 'blur']) { assert.ok(own[cut].db >= -8, `${cut} is heard between two sentences`); assert.ok(own[cut].files.length > 1, `${cut} takes turns`); }
});

test('what is named in the table exists, and nothing drowns the voice', () => {
  const ids = new Set([...stock('figures'), ...stock('things')].map((o) => o.id)); assert.deepEqual(Object.keys(things).filter((id) => !ids.has(id)), []);
  for (const [name, s] of [...Object.entries(own), ...Object.entries(things)]) { assert.ok(Array.isArray(s.files) && s.files.length && s.long > 0, name); assert.ok(s.db <= -6 && s.db >= -16, `${name}: ${s.db} dB; the voice is the loudest`); } assert.ok(apart > 0.05);
  assert.ok(!/ES_/.test(JSON.stringify({ own, things, sounds })), 'Epidemic Sound files are claimed on the platforms');
});

test('people are silent, and so is what people do with a thing', async () => {
  const people = new Set(stock('figures').map((o) => o.id)); assert.deepEqual(Object.keys(things).filter((id) => people.has(id)), [], 'no steps, no breath, no sleeping: a person has no sound');
  const body = /langkah|lari|kunyah|teguk|drink|napas|breath|dengkur|snor|hmm|kaget|hore|tepuk|ramai|krek|sikat|heart|laugh|ketik|typing/i; assert.deepEqual([...new Set([...Object.values(own), ...Object.values(things)].flatMap((s) => s.files))].filter((f) => body.test(f)), []);
  for (const id of ['sepatu-lari', 'kopi', 'gelas-air', 'burger', 'bantal', 'ranjang', 'laptop', 'sikat-gigi']) assert.ok(!things[id], `${id} makes no sound by itself`);
  const { KINDS, person, thing, chain } = await import('../template/life.js'), heard = (v) => KINDS[v.kind].sounds(v).map((c) => c[1]);
  assert.deepEqual(heard({ ...person('tidur'), act: { t: 1 }, mark: { t: 1, how: 'zzz' } }), []); assert.deepEqual(heard({ ...person('rebahan'), act: { t: 1 }, mark: { t: 1, how: 'cross' } }), ['cross']);
  assert.ok(heard({ ...thing('koin'), act: { t: 1, how: 'nudge' } }).includes('thing:koin')); assert.ok(!heard({ ...chain([]), list: [{ id: 'pegal', t: 1, mark: { t: 1, how: 'sweat' } }] }).includes('sweat'));
});

test('the files are there', { skip: !existsSync(OWN_SOUNDS) && 'assets/Sounds is outside Git' }, () => {
  const have = new Set(readdirSync(OWN_SOUNDS).map((f) => f.replace(/\.\w+$/, ''))); assert.deepEqual([...new Set([...Object.values(own), ...Object.values(things)].flatMap((s) => s.files))].filter((f) => !have.has(f)), []);
});

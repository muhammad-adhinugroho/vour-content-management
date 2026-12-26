// What is heard: the 3D things on their word, and nothing for words or logos.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makePlan } from '../template/plan.js';
import { becomes, collect, guard, object, prompt, trail, work } from '../template/slab.js';
import { THREE, tick } from '../template/shapes.js';

const voice = (text) => text.split(/\s+/).map((w, i) => ({ w, s: +(0.3 + i * 0.35).toFixed(3), e: +(0.3 + i * 0.35 + 0.3).toFixed(3) }));
const cues = (say, show) => { const words = voice(say); return { words, cues: makePlan([{ id: 'a', say, show }], { words }).cues }; };

test('a thing is heard when its word is said', () => {
  const lock = cues('datamu harus selalu kamu kunci rapat', object('padlock', { when: 'kunci' })), at = lock.cues.find((c) => c.k === 'thing:padlock');
  assert.ok(at && Math.abs(at.t - lock.words[4].s) < 0.2, JSON.stringify(lock.cues));
  const way = cues('tulis dulu lalu Claude kerjakan semuanya', trail([['pencil', 'tulis'], ['clawd-typing', 'kerjakan']]));
  assert.ok(way.cues.some((c) => c.k === 'thing:typing'), 'the poses of the mascot by what they do');
});
test('words and logos have no sound of their own', () => {
  const k = [...cues('simpan judul dan isinya di folder', collect([['text:Judul', 'judul'], ['text:Isi', 'isinya']], 'folder')).cues, ...cues('ganti gitar jadi piano sekarang juga', becomes('guitar', 'text:Piano', { when: 'piano' })).cues].map((c) => c.k);
  assert.ok(!k.some((x) => /^thing:.*(text|:.*:)/.test(x)), k.join(' ')); assert.ok(k.includes('fly') && k.includes('drop') && k.includes('spin') && k.includes('land') && !k.includes('win'), k.join(' '));
});
test('a sound lasts as long as its move, and every blow is heard', () => {
  const at = (r, k) => r.cues.filter((c) => c.k === k), typed = at(cues('tulis saja secangkir kopi di meja lalu kirim', prompt('secangkir kopi di meja')), 'type');
  assert.equal(typed.length, 1); assert.ok(typed[0].until - typed[0].t > 1, `typing ends ${typed[0].until}`);
  const busy = at(cues('Claude mengetik kodenya sampai pagi tanpa berhenti', work('clawd-typing', { makes: 'code' })), 'type'); assert.ok(busy.length === 1 && busy[0].until - busy[0].t > 1.5);
  const blows = cues('robot itu tidak boleh menyentuh data penting kamu sama sekali hari ini juga', guard(['database'], { from: 'robot', when: 'boleh' })); assert.ok(at(blows, 'bump').length >= 2, blows.cues.map((c) => c.k).join(' ')); assert.equal(at(blows, 'cross').length, 1);
});
test('a tick is as thick at both arms, the long one is twice the short one, at a right angle', () => {
  const t = tick(new THREE.Group(), new THREE.MeshBasicMaterial(), 1, [0, 0, 0]); t.userData.draw(1);
  const size = t.children.map((m) => { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return [b.max.x - b.min.x, b.max.y - b.min.y]; }), thick = size.map((s) => s[1]);
  assert.ok(Math.abs(thick[0] - thick[1]) < 1e-4); assert.ok(Math.abs((size[1][0] - thick[1]) / (size[0][0] - thick[0]) - 2) < 0.02); assert.ok(Math.abs(t.children[1].rotation.z - t.children[0].rotation.z - Math.PI / 2) < 0.1);
  t.userData.draw(0.2); assert.deepEqual(t.children.map((m) => m.visible), [true, false], 'down first'); t.userData.draw(0.7); assert.deepEqual(t.children.map((m) => m.visible), [true, true], 'then up');
});

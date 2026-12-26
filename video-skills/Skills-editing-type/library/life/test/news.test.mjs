import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dated, dateIn, excerpt, roomy, usable } from '../scripts/news.mjs';
import { clip, misspelt } from '../template/life.js';
import { makePlan } from '../template/plan.js';

/** A page as the reader of pictures gives it: lines with their place from 0 to 1. */
const line = (text, y, h = 0.024, x = 0.02) => { const wide = 0.0065 * (h / 0.024) * 1.6, words = []; let at = x; for (const w of text.split(' ')) { words.push({ text: w, x: at, w: w.length * wide }); at += (w.length + 1) * wide; } return { text, x, y, w: at - wide - x, h, words }; };
const PAGE = { w: 2048, h: 2560, lines: [
  line('HOME EKONOMI APBN PAJAK', 0.05, 0.012), line('UMP 2027 Naik Tinggi, Konsumsi dan Inflasi jadi', 0.2), line('Taruhan', 0.236),
  line('Kenaikan UMP 2027 dapat meningkatkan daya beli', 0.28, 0.011), line('Kamis, 3 Desember 2026 | 09:04', 0.34, 0.009), line('Suasana penjualan pakaian', 0.7, 0.011),
  line('Hal ini karena sekitar 57,9% pekerja Indonesia', 0.8, 0.014), line('masih berada di sektor informal', 0.822, 0.014), line('TERPOPULER', 0.41, 0.02, 0.77),
] };

test('a headline is cut out whole, over all its lines, and nothing else with it', () => {
  const e = excerpt(PAGE, 'Naik Tinggi', 'title');
  assert.deepEqual(e.lines.map((l) => l.text), ['UMP 2027 Naik Tinggi, Konsumsi dan Inflasi jadi', 'Taruhan']);
  assert.ok(e.box.y > 0.17 && e.box.y + e.box.h < 0.28, 'neither the menu nor the line under it');
  assert.ok(e.lines.every((l) => l.x >= 0 && l.x + l.w <= 1 && l.y >= 0 && l.y + l.h <= 1), 'its words have their places in the cutting');
});

test('one letter the reader got wrong does not hide a headline, and what is not there is answered with what is', () => {
  const misread = { ...PAGE, lines: PAGE.lines.map((l) => ({ ...l, text: l.text.replace('Inflasi', 'lnflasi'), words: l.words.map((w) => ({ ...w, text: w.text.replace('Inflasi', 'lnflasi') })) })) };
  assert.equal(excerpt(misread, 'Konsumsi dan Inflasi', 'title').lines.length, 2);
  assert.throws(() => excerpt(PAGE, 'Harga beras naik', 'title'), /not on this picture.*"(UMP 2027 Naik|Kenaikan UMP)/s);
});

test('a passage is the lines round the words, in their column', () => {
  assert.deepEqual(excerpt(PAGE, 'sekitar 57,9% pekerja', 'quote').lines.map((l) => l.text), ['Hal ini karena sekitar 57,9% pekerja Indonesia', 'masih berada di sektor informal']);
});

test('the box round a proof has room for its comma and stays off the next word', () => {
  const l = line('Naik Tinggi, Konsumsi', 0.2), end = l.words[1].x + l.words[1].w, [b] = roomy([{ x: l.words[0].x, y: l.y, w: end - l.words[0].x, h: l.h }], [l], 0.8);
  assert.ok(b.x + b.w > end && b.x + b.w < l.words[2].x, 'between the two words'); const [last] = roomy([{ x: l.words[2].x, y: l.y, w: l.words[2].w, h: l.h }], [l], 0.8); assert.ok(last.x + last.w > l.words[2].x + l.words[2].w + 0.004);
  const c = line('Naik Tinggi,', 0.2), whole = roomy([{ x: c.words[1].x, y: c.y, w: c.words[1].w, h: c.h }], [c], 0.8)[0], bare = line('Naik Tinggi', 0.2), plain_ = roomy([{ x: bare.words[1].x, y: bare.y, w: bare.words[1].w, h: bare.h }], [bare], 0.8)[0];
  assert.ok(whole.x + whole.w - (c.words[1].x + c.words[1].w) > plain_.x + plain_.w - (bare.words[1].x + bare.words[1].w), 'the comma at the end of a line stays inside the box');
});

test('a page behind a wall is no proof', () => {
  assert.ok(usable('UMP 2027 Naik Tinggi. '.repeat(40)).ok);
  assert.match(usable('Please verify you are human').why, /check/);
  assert.match(usable('Berlangganan untuk membaca artikel ini').why, /subscription/);
  assert.match(usable('Kami memakai cookie. Terima semua').why, /cookie/);
  assert.match(usable('').why, /nothing/);
  assert.ok(usable(`Kami memakai cookie. ${'Upah minimum provinsi naik tahun depan. '.repeat(40)}`).ok, 'a real article may mention its cookies');
});

test('a day is written as the voice would say it', () => {
  assert.equal(dated('2026-12-03', 'id'), '3 Desember 2026'); assert.equal(dated('2026-12-03', 'en'), '3 December 2026');
  assert.equal(dateIn('Annisa - Bisnis.com\nKamis, 3 Desember 2026 | 09:04'), '3 Desember 2026'); assert.equal(dateIn('Published Dec 3, 2026'), 'Dec 3, 2026'); assert.equal(dateIn('tidak ada'), null);
  // what the news is about is not when it was written
  assert.equal(dateIn('Aturan baru berlaku mulai 1 Januari 2027 di semua kantor.\nKota Contoh memangkas jam kerja.'), null); assert.equal(dateIn('Mulai 1 Januari 2027', new Date('2026-12-26')), null);
  assert.equal(dateIn('Aturan berlaku mulai 1 Januari 2025 di semua kantor\nRina Putri - 3 Desember 2026 09.04 WIB', new Date('2026-12-26')), '3 Desember 2026'); assert.equal(dateIn('3 Des 2026', new Date('2026-12-26')), '3 Des 2026');
  assert.equal(usable('Masuk ke akun kamu untuk membaca. '.repeat(5) + 'Kata sandi. Lupa kata sandi? ' + 'x '.repeat(80)).ok, false);
});

test('clip: whole first, then near the words that prove it', () => {
  const words = 'upah minimum tahun depan benar benar naik tinggi di banyak provinsi'.split(' ').map((w, i) => ({ w, s: 0.3 + i * 0.4, e: 0.6 + i * 0.4 }));
  const { scenes: [{ show: v }] } = makePlan([{ id: 'a', say: 'upah minimum **tahun depan** benar benar (naik tinggi di banyak provinsi)', show: clip('page.jpg', { title: 'UMP 2027', proof: ['Naik Tinggi', 'naik'] }) }], { words });
  assert.ok(v.near >= 0.8 && Math.abs(v.near - 2.96) < 0.7);
  assert.match(misspelt([{ id: 'a', say: 'x', show: clip('page.jpg') }])[0], /title: 'words of the headline'/);
  assert.match(misspelt([{ id: 'a', say: 'x', show: clip('page.jpg', { title: 'UMP', proof: 'Naik' }) }])[0], /proof: \['/);
});

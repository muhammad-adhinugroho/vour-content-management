import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stock } from '../scripts/env.mjs';
import { candidates } from '../scripts/meaning.mjs';

const people = stock('figures'), things = stock('things'), first = (text) => candidates(text, people, things).map((c) => c.id);

test('everyday sentences find the picture that means them', () => {
  for (const [text, id] of [
    ['habis gosok gigi, langsung pakai sepatu', 'gosok-gigi'], ['besoknya pegal', 'pegal'], ['jalan lima menit', 'jalan-kaki'], ['harga beras naik lagi', 'beras'], ['tiap berangkat berdesakan di kereta', 'di-kereta'],
    ['antre dari subuh', 'antre'], ['ditipu lewat telepon', 'telepon'], ['anak sekolah masuk jam tujuh', 'temani-belajar'], ['macet dua jam tiap pagi', 'macet'], ['ke dokter kalau sudah parah', 'ke-dokter'],
    ['kumpul keluarga pas lebaran', 'keluarga'], ['nikah itu mahal', 'menikah'], ['isi bensin tiap dua hari', 'pompa-bensin'], ['libur panjang akhir tahun', 'liburan'], ['rebahan seharian', 'rebahan'], ['jangan bolos dua hari berturut-turut', 'rebahan'], ['badan jarang gerak', 'rebahan'], ['targetnya yang kebesaran', 'mendorong-batu'],
  ]) assert.equal(first(text)[0], id, text);
});

test('a word that is written the same but means something else brings no picture', () => {
  for (const [text, id] of [['rapat dari pagi sampai sore', 'pegal'], ['jalan keluar dari utang', 'jalan-kaki'], ['kamu nggak sendirian', 'sedih'], ['kredit macet naik', 'macet'], ['pasar kerja lagi lesu', 'belanja-pasar'], ['buruh turun ke jalan', 'jalan-kaki'], ['undangan numpuk di meja', 'lembur-malam'], ['helm ketinggalan', 'helm-proyek'], ['bayar air bulanan', 'gelas-air']]) assert.ok(!first(text).includes(id), `${text}: ${id}`);
});

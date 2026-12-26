import assert from 'node:assert/strict';
import { test } from 'node:test';
import { known, quantities, shownAs, timesIn } from '../scripts/amounts.mjs';

const of = (text) => quantities(text).map((q) => `${+q.n.toFixed(6)}${q.unit ? ` ${q.unit}` : ''}`);

test('a number is read with its scale and its unit, in digits or in words', () => {
  for (const [text, ...want] of [
    ['tujuh jam sehari', '7 h'], ['57,9 persen pekerja', '57.9 %'], ['lima puluh tujuh koma sembilan persen', '57.9 %'], ['seratus empat puluh ribu', '140000'], ['140 ribu', '140000'],
    ['tiga setengah juta', '3500000'], ['dua setengah jam', '2.5 h'], ['setengah jam', '0.5 h'], ['Rp5.729.876 per bulan', '5729876 rp'], ['Rp3,5 juta', '3500000 rp'], ['lima juta rupiah', '5000000 rp'],
    ['5 juta rupiah', '5000000 rp'], ['$3.5 million', '3500000 $'], ['sleep for 5.5 hours', '5.5 h'], ['two and a half hours', '2.5 h'], ['1/2 jam', '0.5 h'], ['dua ribu dua puluh tujuh', '2027'],
    ['lima juta tujuh ratus dua puluh sembilan ribu delapan ratus tujuh puluh enam rupiah', '5729876 rp'], ['dua kali', '2 x'], ['tiga koma lima juta', '3500000'], ['sepuluh menit', '10 min'], ['kopi sore'],
  ]) assert.deepEqual(of(text), want, text);
});

test('a range is two numbers with one unit, and is not one number', () => {
  assert.deepEqual(of('7-9 jam'), ['7 h', '9 h']); assert.deepEqual(of('tujuh sampai delapan jam'), ['7 h', '8 h']); assert.ok(quantities('7-9 jam').every((q) => q.range)); assert.deepEqual(of('dua tiga kali'), ['2 x', '3 x']); assert.deepEqual(of('twenty five minutes'), ['25 min']); assert.ok(quantities('1/2 jam')[0].fraction);
});

test('the time of day, as it is said', () => {
  for (const [text, ...want] of [
    ['tahu-tahu sudah jam dua', '02:00'], ['jam lima sore', '05:00'], ['jam 7.30 pagi', '07:30'], ['jam 10:30', '10:30'], ['pukul 19.00 WIB', '19:00'], ['jam setengah dua', '01:30'], ['jam dua lewat sepuluh', '02:10'],
    ['jam delapan kurang seperempat', '07:45'], ['jam tujuh tiga puluh', '07:30'], ['jam satu pagi', '01:00'], ['jam dua belas malam', '12:00'], ['at 2 am', '02:00'], ["five o'clock", '05:00'], ['8 jam kerja'], ['jam kerja'], ['8 jam 10 menit'],
  ]) assert.deepEqual(timesIn(text).map((x) => x.time), want, text);
});

test('what is shown is compared as a quantity, not as a string', () => {
  const say = quantities('tidur tujuh jam, gajinya tiga setengah juta, naik 57,9 persen');
  for (const ok of ['7 jam', '3,5 juta', 'Rp3,5 juta', '57,9%', '7']) assert.ok(quantities(ok).every((q) => known(q, say)), ok);
  for (const no of ['7 juta', '7%', '3,5 miliar', '57,9 juta', '8 jam', '5,79%']) assert.ok(!quantities(no).every((q) => known(q, say)), no);
  // "dulu delapan, sekarang tujuh jam": the unit stands only once
  assert.ok(known(quantities('8 jam')[0], quantities('dulu delapan sekarang tujuh jam')));
});

test('a number is written the way it was said, in its language', () => {
  const as = (text) => shownAs(quantities(text)[0], text);
  for (const [text, want] of [['tidur tujuh jam', '7 jam'], ['57,9 persen', '57,9%'], ['empat puluh dua koma dua persen', '42,2%'], ['seratus empat puluh ribu', '140 ribu'], ['sleep for 5.5 hours', '5.5 hours'], ['$3.5 million', '$3.5 million'], ['Rp5.729.876 per bulan', 'Rp5.729.876'],
    ['gajinya 3,5 juta rupiah', '3,5 juta'], ['dua setengah jam', '2,5 jam'], ['two and a half hours', '2.5 hours'], ['140 ribu.', '140 ribu'], ['seribu lima ratus orang', '1.500 orang'], ['tahun 2027', '2027']]) assert.equal(as(text), want, text);
});

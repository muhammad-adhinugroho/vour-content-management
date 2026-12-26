// News, 24 s, about an invented page: the headline as a clipping, the words that prove the sentence, a passage of the text, a number.
import { amount, boxes, clip, person } from './life.js';

export const kind = 'berita';
export const scenes = [
  { id: 'judul', say: `**Jam kerja** di Kota Contoh (dipangkas.)`, show: clip('contoh-media.jpg', { title: 'Kota Contoh Pangkas', proof: ['Pangkas Jam Kerja', 'dipangkas'] }) },
  { id: 'tujuh', say: `Mulai Januari, jadi (tujuh jam) **sehari.**`, show: amount('7 jam', { when: 'tujuh', from: '8 jam', id: 'kerja-di-meja' }) },
  { id: 'gaji', say: `**Gajinya** tetap sama.`, show: person('terima-gaji') },
  { id: 'syarat', say: `Tapi ada **syaratnya.** (Target bulanan harus tercapai.)`, show: clip('contoh-media.jpg', { quote: 'target bulanan tidak tercapai', proof: ['target bulanan', 'Target'] }) },
  { id: 'belum', say: `(Pekerja harian dan pekerja lepas) **belum termasuk.**`, show: boxes([['Pekerja harian', 'harian'], ['Pekerja lepas', 'lepas']], { id: 'kartu-karyawan' }) },
  { id: 'senang', say: `Jadi jangan **senang** dulu.`, show: person('senang', { mark: ['cross', 'jangan'] }) },
  { id: 'tanya', say: `Tanya **atasan kamu** sebelum pulang lebih cepat.`, show: person('dimarahi-atasan') },
];

// One scene of every kind, built under the same rules as any edit. Agents copy what reference/scenes.jpg shows, so it is made from this
// file (life.mjs gallery) and never by hand. The page is invented.
import { amount, boxes, chain, clip, close, map, person, photo, points, ribbon, thing } from './life.js';

const LIST = [{ title: 'HP' }, { title: 'Kopi', text: 'sore hari', when: 'kopi' }, { title: 'Kerjaan', text: 'dibawa ke kasur' }];
export const kind = 'berita';
export const scenes = [
  { id: 'thing', say: `coba kurangi **kopi sore** dulu`, show: thing('kopi', { when: 'kopi' }) },
  { id: 'person', say: `cicilan **numpuk** lagi bulan ini`, show: person('menghitung-tagihan') },
  { id: 'clock', say: `tahu-tahu sudah **jam dua**`, show: thing('jam', { when: 'jam', clock: '02:00' }) },
  { id: 'metaphor', say: `rasanya **ketinggalan** terus dari orang lain`, show: person('mengejar') },
  { id: 'chain', say: `(lari pagi nabung lalu tidur lebih cepat)`, show: chain([['lari', 'lari pagi', 'lari'], ['menabung', 'nabung', 'nabung'], ['tidur', 'tidur lebih cepat', 'tidur']]) },
  { id: 'mark', say: `sepatunya **sudah berdebu** di rak`, show: thing('sepatu-lari', { when: 'sepatunya', mark: ['dust', 'berdebu'] }) },
  { id: 'cross', say: `kamu bukan **malas** kok`, show: person('rebahan', { mark: ['cross', 'bukan'] }) },
  { id: 'days', say: `jangan bolos **dua hari** berturut-turut`, show: thing('kalender', { when: 'berturut-turut', days: ['cross', 2, 'dua'] }) },
  { id: 'close', say: `coba lihat **HP kamu** (layarnya masih terang dan notifikasinya terus bunyi sampai pagi begini)`, show: close('hp', [['left', 'Layar terang', 'layarnya'], ['right', 'Notifikasi', 'notifikasinya']]) },
  { id: 'map', say: `tiga hal yang bikin **melek** (HP kopi sore hari dan kerjaan yang dibawa ke kasur)`, show: map('susah-tidur', LIST) },
  { id: 'points', say: `malam ini **coba**
* taruh HP di luar
* lampu dimatikan
* tidur jam sama`, show: points('tidur') },
  { id: 'clip', say: `**jam kerja** di Kota Contoh (sekarang benar benar dipangkas tahun depan)`, show: clip('contoh-media.jpg', { title: 'Kota Contoh Pangkas' }) },
  { id: 'proof', say: `aturan itu mulai **Januari** (jadi tujuh jam sehari untuk semua kantor)`, show: clip('contoh-media.jpg', { title: 'Kota Contoh Pangkas', proof: ['Jadi 7 Jam', 'tujuh'] }) },
  { id: 'quote', say: `tapi **ada syaratnya** (target bulanan harus tetap tercapai semua dulu)`, show: clip('contoh-media.jpg', { quote: 'target bulanan tidak tercapai', proof: ['target bulanan', 'target'] }) },
  { id: 'amount', say: `jam kerjanya jadi (tujuh jam) **sehari** saja`, show: amount('7 jam', { when: 'tujuh', from: '8 jam', id: 'kerja-di-meja' }) },
  { id: 'ribbon', say: `jam kerjanya turun (dulu delapan sekarang tujuh)`, show: ribbon([['dulu', 8, 'delapan'], ['sekarang', 7, 'tujuh']], { unit: ' jam' }) },
  { id: 'boxes', say: `pilih **satu** dulu (yang gampang lalu yang susah)`, show: boxes([['yang gampang', 'gampang'], ['yang susah', 'susah']], { id: 'bingung-arah' }) },
  { id: 'photo', say: `ini **meja kerja** aku pagi tadi`, show: photo('meja.jpg', { source: 'Foto sendiri' }) },
  { id: 'text', say: `besok pagi **lihat bedanya**` },
];

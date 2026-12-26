// Daily life, 33 s: one person all through the video, a list that goes on (map with done), a clock that shows the time that is said.
import { boxes, map, person, thing } from './life.js';

const LIST = [{ title: 'HP' }, { title: 'Kopi sore', text: 'jam empat', when: 'kopi' }, { title: 'Kerjaan', text: 'dibawa ke kasur' }];

export const kind = 'keseharian';
export const scenes = [
  { id: 'melek', say: `Badan capek, (tapi) jam satu pagi kamu **masih melek?**`, show: person('susah-tidur', { act: ['restless', 'melek'] }) },
  { id: 'tiga', say: `Coba cek **tiga hal** ini. (Pertama, HP.)`, show: map('susah-tidur', LIST) },
  { id: 'lagi', say: `Satu video **lagi,**
---
satu video **lagi,**`, show: person('menatap-hp', { when: 'video' }) },
  { id: 'jam', say: `tahu-tahu sudah **jam dua.**`, show: thing('jam', { when: 'jam', clock: '02:00' }) },
  { id: 'kedua', say: `(Kedua, kopi sore.)`, show: map('susah-tidur', LIST, { done: 1 }) },
  { id: 'ngopi', say: `**Ngopi** jam empat, malamnya mata masih segar.`, show: thing('kopi', { when: 'Ngopi' }) },
  { id: 'ketiga', say: `(Ketiga, kerjaan yang dibawa ke kasur.)`, show: map('susah-tidur', LIST, { done: 2 }) },
  { id: 'kantor', say: `Badan di ranjang, kepala masih **di kantor.**`, show: person('kerja-di-meja', { when: 'kantor' }) },
  { id: 'satu', say: `Malam ini coba **satu saja** dulu.` },
  { id: 'taruh', say: `Taruh **HP** (di luar kamar.)`, show: boxes([['di luar kamar', 'luar']]) },
  { id: 'beda', say: `Besok pagi, **lihat bedanya.**` },
];

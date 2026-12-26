# Life: gaya video tanpa wajah untuk topik sehari-hari

Tanggal: 26 Desember 2026 · Status: disetujui pengguna

## Tujuan dan alasannya

Pengguna ingin dua gaya faceless yang terpisah. Gaya AI (`slab`) sudah jadi. Life adalah yang kedua: video 9:16 dari
rekaman suara saja, tentang topik sehari-hari dan berita terbaru yang menyentuhnya. Tampilannya mengikuti video di
`~/Downloads/Faceless/Life`, dengan L05 dan L03 sebagai patokan.

Hasil bedah videonya ada di `workspace/references/FacelessLifeAI/` (hanya lokal): `laporan.html`, `data/adegan.json`,
`data/gerak.json`. Referensinya membahas bisnis dan pemasaran, jadi cara menampilkan berita dirancang di dokumen ini.

## Yang ingin dicapai

- Life muncul di pilihan mode faceless, di samping AI, dengan panduan sendiri. Folder dan slug `life`, judul **Life**.
- Satu rekaman suara bahasa Indonesia menjadi `out/final.mp4` (1080×1920) dan `out/final-wa.mp4`, pada -14 LUFS.
- Bila ditonton berdampingan dengan L05 dan L03 di layar ponsel, terlihat satu keluarga, termasuk geraknya.
- Ditonton tanpa suara, isinya tetap dipahami.
- Gemini Hydrogen Low dan DeepSeek gratis bisa menyelesaikannya dengan panduan dan pesan galat saja.

## Yang tidak dikerjakan

- Mengubah tampilan, perilaku, atau panduan gaya AI. `slab` tetap bawaan mode faceless.
- Satu kanvas besar tanpa potongan untuk seluruh video, seperti L04 dan L06. Patokannya L05 dan L03. Bisa ditambah nanti.
- 16:9, wajah pembicara, suara buatan untuk video jadi, memilih atau mengunduh musik.
- Mencari berita otomatis. Pengguna yang melampirkan tautan atau tangkapan layarnya.

## Yang membuatnya gagal walau berjalan

- Gambar yang hanya menjadi tanda untuk satu kata.
- Gambar atau teks yang terlihat salah potong, bertumpuk, atau berkedip.
- Life yang terlihat seperti gaya AI yang diabu-abukan.
- Berita tanpa bukti, sumber, atau tanggal, atau dengan angka karangan.

## Keputusan pengguna (26 Desember 2026)

1. **Batas topik: dari pokok videonya.** AI, aplikasi, atau kode memakai gaya AI. Selain itu Life.
2. **Gambar: kelompok 1 dan 2.** Hal yang diucapkan, dan kiasan yang terjadi (siluet melakukan atau mengalami arti
   kalimatnya). Tanda untuk satu kata ditolak. Contohnya di `workspace/life/kiasan-di-referensi.png`.
3. **Tepi layar: utuh dulu, lalu dekat.** Benda boleh melewati tepi layar hanya setelah tampil utuh, dan bagian yang
   sedang disebut selalu terlihat penuh. Contohnya baris A di `workspace/life/potongan-di-referensi.png`.
4. **Berita: kliping wajib, foto boleh.** Foto hanya berkas yang dilampirkan pengguna sendiri. Foto di dalam artikel tidak
   diambil, karena biasanya ada hak ciptanya. Sketsanya di `workspace/life/sketsa-bukti-berita.png`; tulisan "foto dari
   halaman" di sketsa itu sudah tidak berlaku.
5. **Mesin: alat bersama** tanpa tampilan, dipakai AI dan Life.
6. **Topik pertama: kerja dan karier, lalu kesehatan dan kebiasaan.** Aset awal dibuat untuk dua topik ini.
7. **Berita dibahas khusus dalam satu video, tidak dicampur.** Jadi ada dua jenis video Life: *berita* (seluruh videonya
   tentang satu berita) dan *keseharian* (tanpa berita).

Usulan saya yang sudah disampaikan dan belum dikoreksi:

- Gaya yang dipilih di Studio selalu dipakai. Agen tidak mengganti gaya, hanya boleh menyebutkannya di balasan.
- Tokoh siluetnya beragam, bukan hanya pebisnis berjas.
- Teks tidak pernah terpotong. Judul lama hilang dulu sebelum kamera pindah.
- Ornamen sudut boleh keluar dari layar, karena tidak membawa isi.
- Judul berita tetap dalam bahasa aslinya.

## Cara membangun yang dipertimbangkan

| Cara | Untung | Rugi |
|---|---|---|
| **Alat bersama (dipilih)** | Pemeriksa yang diperbaiki sekali berlaku untuk AI dan Life | Beberapa berkas gaya AI ikut diubah |
| Life punya salinan sendiri | Gaya AI tidak disentuh | Setiap perbaikan dikerjakan dua kali dan lama-lama berbeda |
| Life memanggil berkas di folder gaya AI | Paling cepat | Perubahan di gaya AI bisa merusak Life tanpa ketahuan |

## Alat bersama: `video-skills/faceless-kit/`

Kedudukannya seperti `asset-kit`: utilitas, bukan gaya. Tidak ada warna, huruf, ukuran, atau gerak di dalamnya.

| Isi | Asalnya sekarang di `slab` |
|---|---|
| Merapikan suara dan mencocokkannya dengan naskah | `scripts/voice.py` |
| Campuran suara, efek, dan musik ke -14 LUFS | `scripts/mix.py` |
| Membaca `say`, mencocokkannya kata demi kata dengan transkrip, saat tiap kata, perubahan teks dari garis waktu | sebagian `template/plan.js` |
| Angka dan ukuran di sebuah teks, dalam angka atau kata | `numbersIn()`, `measured()` di `scripts/build.mjs` |
| Pemeriksa terpotong, bertumpuk, dan berkedip | `inspect()`, `seen()`, `watch()` di `template/stage.js` |
| Membuka halaman di browser tanpa jendela dan membaca hasilnya | `scripts/page.mjs` |
| Mencari Python, FFmpeg, HyperFrames, watermark | sebagian `scripts/env.mjs` |

Yang tetap milik tiap gaya: jenis gambar, aturan adegan, ukuran teks, kurva gerak, CSS, aset, usulan pengganti, dan
panduan.

**Pengaman gaya AI.** Sebelum apa pun dipindah, tiga contoh dan galeri gaya AI dirender dua kali untuk memastikan
pembandingnya stabil. Setelah dipindah, hasilnya dibandingkan frame demi frame dan contoh suaranya sampel demi sampel. Satu perbedaan
berarti pemindahan itu dibatalkan. Tes dan selftest gaya AI harus lolos. Tes yang menyalin folder `slab` ke tempat
sementara (`skill-paths.test.ts`, `engine.test.ts`) ikut menyalin alat bersamanya. Proyek lama tidak terpengaruh karena
punya salinan berkasnya sendiri di `comp/`.

## Tampilan, dalam angka

Dari `laporan.html` dan `gerak.json`, pada 1080×1920 dan 30 fps.

- **Kanvas** `#FFFFFF`, tinta `#434343`, tanpa warna sama sekali. Lampiran pengguna ikut dibuat hitam putih.
- **Benda**: render abu-abu berkontras tinggi, agak miring, bergerak pelan, bayangan lembut ke kanan bawah.
- **Siluet**: hitam pekat, garis cahaya putih tipis, kepala tanpa wajah.
- **Teks tiga ukuran bertumpuk**: pengantar 60-72 px reguler, kata utama 115-190 px tebal, penutup kecil, sedikit
  bergeser. Huruf Inter Tight. Sasaran 5-6 kata per layar, paling banyak tiga baris.
- **Kata masuk**: naik dari 39 px di bawah garis, opasitas 18% ke 100%, 20 frame.
- **Kata utama**: huruf muncul acak dengan jarak lebar, lalu merapat dalam 14 frame.
- **Potongan bermomentum**: keluar sekitar 150 px dalam 20-24 frame, masuk sekitar 180 px dalam 25 frame, memakai kurva
  L05. Lebih pelan daripada gaya AI. Potongan lain: zoom, kabur lalu tajam, memudar ke putih, dan potong diam ke sisi lain
  dari benda yang sama.
- **Kisi titik** lingkaran 700-800 px yang memudar ke tepi, pada pembuka, layar teks, dan momen penting.
- **Ornamen sudut**: duri, bercak, atau pita hitam di dua sudut berseberangan, berputar 20-29 derajat per detik. Satu
  bentuk per video, sekitar sepertiga adegan.
- **Pembagian waktu**: benda dan siluet bersama 50-70% (L05 53%, L03 71%). Di video berita, kliping dan foto ikut dihitung.
  Angka ini dilaporkan di setiap build, bukan alasan menolak. Teks saja paling banyak seperlima, dan ini ditolak.
- **Nama** kecil di bawah, dari `video-skills/watermark.txt`.

Yang membedakannya dari gaya AI: tanpa warna, tanpa papan layar, tanpa maskot, tanpa label hitam, kata utama jauh lebih
besar, dan gerak yang lebih pelan.

## Cara menulis video

Sama seperti gaya AI, karena pembacanya sama: `comp/scenes.js` berisi kata dan gambar, tanpa detik. `[[kata]]` di Life
menjadi kotak putus-putus.

```js
export const kind = 'keseharian';
export const scenes = [
  { id: 'buka', say: `Capek, tapi **susah tidur** juga?`, show: person('susah-tidur', { act: 'gelisah' }) },
  { id: 'hp', say: `Coba lihat **HP** kamu semalam`, show: thing('hp', { when: 'HP' }) },
  { id: 'aturan', say: `Malam ini, taruh **di luar kamar**`, show: boxes([['di luar kamar', 'luar']]) },
];

// di video dengan kind = 'berita':
//   show: clip('situs-part1.jpg', { title: 'judul di halaman', proof: ['kata buktinya', 'bukti'] })
```

Contoh di atas karangan. Nama dan pilihannya boleh berubah saat dibangun.

| Gambar | Untuk apa | Asal |
|---|---|---|
| `thing` | Benda yang diucapkan, bergerak pada katanya: jatuh, retak, berkurang, dicoret | L05, L03 |
| `person` | Siluet melakukan atau mengalami kalimatnya, dengan benda yang ikut bergerak | L04, L06 |
| `close` | Satu benda, beberapa sisi: utuh, dekat ke bagian yang disebut, utuh lagi | L03 iPhone |
| `map` | Benda di tengah, tiap langkah menambah satu label, di akhir terlihat semua | L03 uang |
| `clip` | Kliping judul berita | rancangan baru |
| `photo` | Foto atau rekaman lampiran, hitam putih, dengan sumber dan tanggal | L03, L05 |
| `boxes` | Kotak putus-putus yang ditarik kursor: daftar pendek, atau dulu lawan sekarang | L05, L06 |
| `points` | Benda atau siluet di satu sisi, daftar berbintang di sisi lain, paling banyak empat | L05, L03 |
| `amount` | Angka yang diucapkan, bergulir dan berhenti pada katanya | L03, L04 |
| `ribbon` | Pita hitam yang naik atau turun lewat angka yang diucapkan atau dilampirkan | bentuk dari L06, fungsinya baru |

Teks saja tetap boleh, tetapi tidak di adegan pertama.

## Berita

`comp/scenes.js` menulis jenisnya: `export const kind = 'berita'` atau `'keseharian'`. Draf otomatis memilih `'berita'` bila ada
halaman yang dilampirkan.

- **Berita**: satu peristiwa per video. Beberapa halaman boleh dilampirkan bila membahas peristiwa yang sama. Video final
  tidak dibuat tanpa kliping, sumber, dan tanggal; agen meminta tautannya di balasan. Pratinjaunya tetap bisa ditonton.
- **Keseharian**: tidak menyelipkan berita. Halaman yang dilampirkan, misalnya hasil penelitian atau halaman lembaga
  kesehatan, tetap boleh tampil sebagai kliping sumber.

Jenis video ini tafsiran saya atas keputusan 7, termasuk penolakan video berita tanpa bukti.

1. Pengguna melampirkan tautan atau tangkapan layar. Engine sudah menyimpan tampilan halaman, potongan selebar ponsel,
   dan teksnya.
2. `clip` mencari judulnya lewat pembaca teks, memotong bagian itu, dan membuatnya hitam putih. Teks dan huruf halamannya
   asli, tidak disusun ulang.
3. Pada kata yang disebut, kamera mendekat, kursor menarik kotak putus-putus di bukti, dan baris lain memudar.
4. Nama media dan tanggal tampil di kotak putus-putus. Keduanya harus ada di lampiran atau diucapkan. Engine ikut
   menyimpan nama situs dan tanggal terbit dari data halamannya ke `attachments.json` (tambahan saja, gaya lain tidak
   terpengaruh). Tangkapan layar tanpa teks dibaca lewat pembaca teks yang sama.
5. Setiap halaman yang dilampirkan harus tampil sebagai kliping minimal sekali. Halaman yang bukan berita dan tidak punya
   tanggal cukup memakai nama situsnya.
6. Halaman yang gagal disimpan, atau hanya berisi layar berbayar atau verifikasi, dianggap tidak ada dan disebut di
   balasan. Agen tidak mengarang isinya.
7. Foto milik pengguna tidak wajib punya sumber dan tanggal. Kalau ditulis, isinya harus diucapkan atau ada di catatannya.
8. `photo` menolak potongan halaman, dan kliping tidak memuat foto beritanya.

## Aturan yang ditolak saat build

Dari alat bersama: kata yang berbeda dari suara, terpotong, bertumpuk, berkedip, angka yang tidak diucapkan atau
dilampirkan. Aturan umum di `AGENTS.md` 1.7 dan `docs/pelajaran-gaya-ai.md` berlaku, kecuali tiga hal yang bertentangan
dengan L05 dan L03:

| Aturan umum | Di Life | Sebabnya |
|---|---|---|
| Benda paling banyak sepertiga video | Tidak berlaku | Benda dan siluet mengisi 53% dan 71% video patokan |
| Adegan benda diam paling banyak satu dari delapan, tidak berurutan | Diganti: setiap benda atau siluet harus bergerak atau berubah pada katanya | L05 menahan satu gembok selama empat adegan |
| Semua hal buram sampai disebut | Benda utama jernih sejak potongan. Butir daftar, label, angka, dan kotak belum tampil sampai katanya diucapkan | Buram lalu jernih adalah ciri gaya AI |

Khusus Life:

| Aturan | Pesannya memuat |
|---|---|
| Benda hanya pada kata yang menamainya | gambar lain yang cocok, siap disalin |
| Pose siluet hanya bila kalimatnya memuat salah satu kata pemicunya | pose yang cocok dengan kalimat itu |
| Dua benda berdampingan | satu gambar pengganti |
| Benda melewati tepi sebelum tampil utuh, atau bagian yang disebut tidak penuh | urutan `close` yang benar |
| Video berita tanpa kliping, sumber, atau tanggal | berkas dan kalimat yang bisa dipakai, atau tautan yang perlu diminta |
| Warna di frame mana pun | adegan dan berkasnya |
| Teks lebih dari tiga baris, atau teks saja lebih dari seperlima video | tempat memotongnya |

Setiap aturan punya tes untuk yang salah dan yang benar. Semua kesalahan disebut sekaligus.

## Aset

Semua dibuat dengan ChatGPT lewat ego-browser (sudah diizinkan), dalam satu percakapan supaya satu keluarga, lalu
dipotong dan diberi bayangan Life. Ikut masuk Git sebagai `.webp` kecil di folder gaya.

- **Siluet, sekitar 22 pose.** Kerja: bekerja di meja, lembur malam, tertidur di meja, wawancara, antre melamar, berjabat
  tangan, menunduk di depan atasan, membawa kardus barang sendiri, naik tangga, bingung di papan arah. Kesehatan: tidur, duduk
  susah tidur di tepi ranjang, menatap HP, makan, lari, memegang kepala. Umum: memanggul beban, mendorong batu, ditarik tali,
  mengejar, berlutut lelah, senang.
- **Benda, sekitar 36.** Kerja: laptop, map lamaran, kartu karyawan, kursi kantor, kardus, amplop, slip gaji, jam dinding,
  koper, uang, dompet, koin, kopi, dan sejenisnya. Kesehatan: bantal, ranjang, HP, gelas air, nasi bungkus, mi instan,
  gorengan, sayur, buah, gula, obat, termometer, tensimeter, timbangan, sepatu lari, dan sejenisnya. Umum: koran, rumah,
  motor, payung, kunci. Daftar akhirnya diambil dari naskah uji.
- **Ornamen**: digambar dengan kode.
- Uang kertasnya generik, bukan tiruan rupiah asli. Tidak ada merek atau logo di benda mana pun.
- **Satu tokoh utama untuk semua pose umum** (bingung, lelah, mengejar, dan seterusnya): orang yang sama,
  berpakaian biasa, supaya penonton mengikuti satu orang. Peran lain (atasan, pewawancara, pelamar) dibedakan dari pakaian dan
  posisinya. Pengemudi ojek, pedagang, ibu yang belanja, dan pelajar menyusul saat topiknya dikerjakan.
- **Tahap 2 (26 Desember 2026, diminta pengguna):** 40 siluet dan 62 benda untuk belanja, harga bahan pokok, transportasi, rumah,
  keluarga, sekolah, sakit dan dokter, olahraga, liburan, dan akhir tahun. Daftarnya diambil dari 135 kalimat sehari-hari yang
  dicocokkan dengan aset lama: 69 di antaranya waktu itu belum punya gambar.
- Setiap aset punya kata pemicu dalam bahasa Indonesia dan Inggris.
- **Kalau tidak ada benda atau pose yang cocok**, `boxes`, `points`, `amount`, dan `ribbon` selalu boleh, juga di adegan
  pertama. Pesan galatnya menawarkan itu, dan agen menyebut aset yang kurang di balasannya. Aset baru tidak dibuat saat
  mengedit, melainkan sebagai pekerjaan terpisah.
- Benda milik gaya AI tidak dipakai.

**Tahap 3 (26 Desember 2026, setelah pengguna melihat video pertama).** Masukannya: masih banyak ruang kosong, gambar kurang
mewakili topik, dan perpindahan perlu efek suara. Yang berubah: gambar utama lebih besar, benda topik yang buram di dua sudut,
cahaya jendela, beberapa gambar untuk kalimat yang menyebut beberapa hal (`chain`), benda yang berubah pada katanya (`mark`,
`days`), dan bunyi di setiap gerakan dari folder efek pengguna. Ukurannya di `reference/style.md`. Bagian di atas yang menyebut
satu gambar kecil di halaman kosong tidak berlaku lagi.

**Logo produk tidak ditampilkan di Life; nama mereknya ditulis.** Referensi membuat logo menjadi hitam, sedangkan
`AGENTS.md` 1.4 mewajibkan warna asli, dan Life tidak punya warna. Ini pilihan saya.

## Suara

Efek pelan dari 71 SFX PACK pada potongan dan kata utama. Musik hanya bila pengguna memberi berkasnya. Belum ada rekaman:
waktunya dihitung dari naskah seperti gaya AI, dan videonya bisa ditonton tanpa suara dulu.

## Pendaftaran

`profiles/styles.txt`, `originals/life/SKILL.upstream.md` (lalu `tools/manage.py`), `scripts/relink-skills.mjs`,
`routes/studio.ts`, `video/scaffold.ts`, `agents/steps.ts`, `package.json`, `AGENTS.md`, `docs/visual-styles.md`, tes engine
dan Swift, serta contoh untuk picker di `workspace/references/Styles/Life.mp4`. Bawaan faceless di `routes/edits.ts`,
`routes/topics.ts`, dan `EditsLandingView.swift` tidak berubah.

`AGENTS.md` mendapat dua tambahan: pengecualian khusus Life di 1.7 ("utuh dulu, lalu dekat", dan tiga baris di tabel
aturan di atas), dan `faceless-kit` sebagai utilitas bersama di 1.1.

## Urutan kerja dan titik persetujuan

Dikerjakan di worktree terpisah di komputer yang sama, karena beberapa sesi memakai folder repo utama dan commit mereka bisa
ikut membawa pekerjaan yang belum jadi. `assets/` dan `workspace/` dibaca lewat path penuh. Penggabungan ke `main` menunggu
permintaan pengguna.

1. Alat bersama, dengan bukti gaya AI tidak berubah.
2. **Cuplikan 10 detik dengan empat siluet dan empat benda. Pengguna melihat tampilannya sebelum aset lain dibuat.**
3. Sisa aset, semua gambar, aturan, dan perintah `life.mjs`.
4. Panduan, galeri, dan pendaftaran.
5. Uji model murah di salinan repo, tanpa akses tulis ke repo asli.
6. **Video contoh berita, dengan rekaman pengguna, untuk disetujui.**

## Bukti bahwa ini selesai

- Naskah uji: satu berita tentang kerja dan satu keseharian tentang kebiasaan atau kesehatan, ditulis saat
  pengerjaan. Suara Damayanti milik macOS dipakai untuk uji. Video contoh terakhir memakai rekaman pengguna dan berita asli yang tautannya disetujui pengguna.
- Kurva gerak, ukuran teks, dan pembagian waktu diukur dari hasil render dan dibandingkan dengan L05 dan L03.
- Diperiksa di awal, tengah, dan akhir setiap adegan, dan setiap frame pada animasi teks.
- `npm run typecheck`, `npm test`, `npm run doctor`, selftest AI dan Life, dan `node scripts/verify-git-tree.mjs` lolos.
- Tidak ada commit atau push sebelum diminta.

## Diserahkan kepada pembangun

Pembagian berkas di dalam `library/life`, nama fungsi dan pilihan, daftar aset akhir, tata letak persis tiap gambar, pilihan
efek suara, dan ambang angka di pemeriksa selama cocok dengan referensi.

## Hal yang bisa menghambat

- Repo ini juga diubah sesi lain. Draf pertama dokumen ini ikut masuk ke commit mereka, `93b50fd`. Bila gaya AI berubah
  selama alat bersama dipindah, perubahannya diambil dulu sebelum dibandingkan.
- Musik dan efek referensi dibaca dari spektrogram, belum didengarkan.
- `~/.cache/vour-editor` menunjuk ke folder yang hilang. Transkripsi masih jalan lewat Python gaya lain. Memasangnya perlu
  izin unduhan.

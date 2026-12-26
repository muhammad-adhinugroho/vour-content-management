# Life: gaya video tanpa wajah untuk topik sehari-hari

Tanggal: 26 Desember 2026 · Status: menunggu persetujuan pengguna

## Tujuan dan alasannya

Pengguna ingin dua gaya faceless yang terpisah. Gaya AI (`slab`) sudah jadi. Life adalah yang kedua: video 9:16 dari
rekaman suara saja, tentang topik sehari-hari yang dikaitkan dengan berita terbaru. Tampilannya mengikuti video di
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
4. **Berita: kliping wajib, foto boleh.** Foto hanya dari lampiran pengguna. Sketsanya di
   `workspace/life/sketsa-bukti-berita.png`.
5. **Mesin: alat bersama** tanpa tampilan, dipakai AI dan Life.

Usulan saya yang sudah disampaikan dan belum dikoreksi:

- Gaya yang dipilih di Studio selalu dipakai. Agen tidak mengganti gaya, hanya boleh menyebutkannya di balasan.
- Video Life boleh tanpa berita. Kalau beritanya disebut, buktinya wajib tampil.
- Tokoh siluetnya beragam: pekerja, ibu yang belanja, pengemudi ojek, pelajar, pedagang.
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
- **Pembagian waktu**: benda dan siluet bersama 50-70% (L05 53%, L03 71%). Teks saja paling banyak seperlima.
- **Nama** kecil di bawah, dari `video-skills/watermark.txt`.

Yang membedakannya dari gaya AI: tanpa warna, tanpa papan layar, tanpa maskot, tanpa label hitam, kata utama jauh lebih
besar, dan gerak yang lebih pelan.

## Cara menulis video

Sama seperti gaya AI, karena pembacanya sama: `comp/scenes.js` berisi kata dan gambar, tanpa detik. `[[kata]]` di Life
menjadi kotak putus-putus.

```js
export const scenes = [
  { id: 'buka', say: `Gaji baru masuk, **udah habis** lagi`, show: person('terima-uang', { act: ['terbang', 'habis'] }) },
  { id: 'berita', say: `Harga beras naik **12 persen**`, show: clip('beras-part1.jpg', { title: 'Harga beras naik', proof: ['naik 12 persen', 'persen'] }) },
  { id: 'isi', say: `Yang kena duluan: **makan siang** kamu`, show: thing('nasi-bungkus', { when: 'makan' }) },
];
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

1. Pengguna melampirkan tautan atau tangkapan layar. Engine sudah menyimpan tampilan halaman, potongan selebar ponsel,
   dan teksnya.
2. `clip` mencari judulnya lewat pembaca teks, memotong bagian itu, dan membuatnya hitam putih. Teks dan huruf halamannya
   asli, tidak disusun ulang.
3. Pada kata yang disebut, kamera mendekat, kursor menarik kotak putus-putus di bukti, dan baris lain memudar.
4. Nama media dan tanggal tampil di kotak putus-putus. Keduanya harus ada di halaman lampiran atau diucapkan. Lampiran
   gambar tanpa teks dibaca lewat pembaca teks yang sama.
5. Setiap halaman yang dilampirkan harus tampil sebagai kliping minimal sekali.
6. Halaman yang gagal disimpan (berbayar, terblokir) disebut di balasan. Agen tidak mengarang isinya.

## Aturan yang ditolak saat build

Dari alat bersama: kata yang berbeda dari suara, terpotong, bertumpuk, berkedip, angka yang tidak diucapkan atau
dilampirkan. Aturan umum di `AGENTS.md` 1.7 dan `docs/pelajaran-gaya-ai.md` berlaku semua. Khusus Life:

| Aturan | Pesannya memuat |
|---|---|
| Benda hanya pada kata yang menamainya | gambar lain yang cocok, siap disalin |
| Pose siluet hanya bila kalimatnya memuat salah satu kata pemicunya | pose yang cocok dengan kalimat itu |
| Dua benda berdampingan | satu gambar pengganti |
| Benda melewati tepi sebelum tampil utuh, atau bagian yang disebut tidak penuh | urutan `close` yang benar |
| Berita tanpa kliping, sumber, atau tanggal | berkas dan kalimat yang bisa dipakai |
| Warna di frame mana pun | adegan dan berkasnya |
| Teks lebih dari tiga baris, atau teks saja lebih dari seperlima video | tempat memotongnya |

Setiap aturan punya tes untuk yang salah dan yang benar. Semua kesalahan disebut sekaligus.

## Aset

Semua dibuat dengan ChatGPT lewat ego-browser (sudah diizinkan), dalam satu percakapan supaya satu keluarga, lalu
dipotong dan diberi bayangan Life. Ikut masuk Git sebagai `.webp` kecil di folder gaya.

- **Siluet, sekitar 20 pose**: menerima uang, dompet kosong, belanja, berdagang, naik motor ojek, belajar, menatap HP,
  menelepon, bekerja di meja, antre, berjabat tangan, bingung di papan arah, berlutut lelah, memanggul beban, mendorong
  batu, ditarik tali, tenggelam, mengejar, naik tangga, senang.
- **Benda, sekitar 36**: beras, minyak goreng, telur, tabung gas, galon, struk, dompet, uang, koin, celengan, motor, bus,
  rumah, bantal, obat, kopi, mi instan, HP, tas sekolah, koper, paket, koran, dan sejenisnya. Daftar akhirnya diambil dari
  naskah uji.
- **Ornamen**: digambar dengan kode.
- Uang kertasnya generik, bukan tiruan rupiah asli. Tidak ada merek atau logo di benda mana pun.
- Setiap aset punya kata pemicu dalam bahasa Indonesia dan Inggris.
- Benda milik gaya AI tidak dipakai.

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

`AGENTS.md` mendapat dua tambahan: pengecualian "utuh dulu, lalu dekat" khusus Life di 1.7, dan `faceless-kit` sebagai
utilitas bersama di 1.1.

## Urutan kerja dan titik persetujuan

1. Alat bersama, dengan bukti gaya AI tidak berubah.
2. **Cuplikan 10 detik dengan empat siluet dan empat benda. Pengguna melihat tampilannya sebelum aset lain dibuat.**
3. Sisa aset, semua gambar, aturan, dan perintah `life.mjs`.
4. Panduan, galeri, dan pendaftaran.
5. Uji model murah di salinan repo, tanpa akses tulis ke repo asli.
6. **Video contoh berita, dengan rekaman pengguna, untuk disetujui.**

## Bukti bahwa ini selesai

- Naskah uji: satu berita dan satu keseharian, ditulis saat pengerjaan. Suara Damayanti milik macOS dipakai untuk uji.
  Video contoh terakhir memakai rekaman pengguna dan berita asli yang tautannya disetujui pengguna.
- Kurva gerak, ukuran teks, dan pembagian waktu diukur dari hasil render dan dibandingkan dengan L05 dan L03.
- Diperiksa di awal, tengah, dan akhir setiap adegan, dan setiap frame pada animasi teks.
- `npm run typecheck`, `npm test`, `npm run doctor`, selftest AI dan Life, dan `node scripts/verify-git-tree.mjs` lolos.
- Tidak ada commit atau push sebelum diminta.

## Diserahkan kepada pembangun

Pembagian berkas di dalam `library/life`, nama fungsi dan pilihan, daftar aset akhir, tata letak persis tiap gambar, pilihan
efek suara, dan ambang angka di pemeriksa selama cocok dengan referensi.

## Hal yang bisa menghambat

- Berkas di repo ini juga diubah pihak lain. Saat dokumen ini ditulis: `routes/edits.ts`, `captions.ts`, dan
  `EngineAPIClient.swift`. Ketiganya tidak disentuh.
- Musik dan efek referensi dibaca dari spektrogram, belum didengarkan.
- `~/.cache/vour-editor` menunjuk ke folder yang hilang. Transkripsi masih jalan lewat Python gaya lain. Memasangnya perlu
  izin unduhan.

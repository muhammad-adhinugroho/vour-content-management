# Pustaka editing

Buka [peninjau lokal](index.html) di browser. Pilih TH01–TH08, klik penanda atau gunakan tombol panah untuk maju dan mundur per frame. Putar video untuk meninjau suara. Simbol ◆ menandai rekomendasi aset di bawah frame. Klik nama gaya untuk melihat aset yang sesuai.

[Status instalasi](STATUS.md) · [Catatan 125 penanda](REFERENCES.md) · [Peta aset](asset-map.csv) · [Kredit model](../Assets/Models/ATTRIBUTION.md)

## Graphite dan Lightbox V2

[Katalog visual 12 model](shared-v2/Katalog.jpg) · [Pemilihan per ucapan](shared-v2/context.md) · [Contoh Graphite](library/graphite/examples/v2/plan.js) · [Contoh Lightbox](library/lightbox/examples/v2/scenes.js)

Edit model dan batas caption di `shared-v2`. Jalankan `node shared-v2/sync.mjs` dari folder ini untuk memperbarui salinan mandiri di kedua skill. Periksa dengan `node shared-v2/sync.mjs --check`. Petunjuk khusus gaya berasal dari `profiles/graphite-v2.md` dan `profiles/lightbox-v2.md` melalui `tools/manage.py`. Proyek lama menyimpan salinan runtime masing-masing.

Dengan Chrome dan puppeteer-core tersedia, jalankan `node tools/test-v2.cjs /tmp/edit-proofs-v2` lalu `node tools/gallery-v2.cjs /tmp/edit-proofs-v2` untuk memperbarui katalog.

## Konten teknologi

[Studio teknologi](tech/index.html) · [Panduan integrasi](tech/GUIDE.md) · [Peta skill dan aset](tech/mapping.csv)

## Memilih gaya

| Gaya | Cocok untuk | Referensi | Teknik yang diadaptasi |
|---|---|---|---|
| [Graphite](library/graphite/LOCAL.md) | Tutorial dan kartu 3D | TH02, TH03, TH05, TH07, TH08 | Nomor bab, empat folder, jeda bukti |
| [Lightbox](library/lightbox/LOCAL.md) | Demo produk | TH02, TH04, TH07, TH08 | Sorotan produk, kartu kaca dan warna wajah asli |
| [Cortex](library/cortex/LOCAL.md) | Psikologi, konsep | TH04, TH06 | Ikon menjadi metafora visual |
| [Eclipse](library/eclipse/LOCAL.md) | Cerita dramatis | TH01, TH03, TH06 | Judul merah, desaturasi, siluet |
| [Amethyst](library/amethyst/LOCAL.md) | Poster kaca | TH01, TH05 | Hierarki teks dan susunan objek |
| [Skylight](library/skylight/LOCAL.md) | Podcast panjang | TH01, TH06, TH08 | Tracking wajah, B-roll dan bab mandiri |
| [Gym Edits](library/gym-edits/LOCAL.md) | Latihan fisik | — | Sinkronisasi ketukan dan potongan atlet |
| [Vlog Edits](library/vlog-edits/LOCAL.md) | Perjalanan | — | Lokasi, judul dan irama musik |
| [Eyeshine](library/eyeshine/LOCAL.md) | Horor naratif | — | Ruang 3D Blender dan narasi |

Papercut dan Final Phase Lite tetap terpisah dari sembilan paket ini. Untuk kolase Papercut, mulai dari sticker-*-halftone dan grid-clean-upscaled.jpg. Gunakan Final Phase Lite setelah memilih versi edit yang akan ditinjau.

## Contoh penggunaan

Di sesi baru Claude Code atau agen yang membaca ~/.agents/skills, sebutkan nama gaya, file sumber, bahasa dan tujuan. Contoh permintaan

> Gunakan Graphite untuk tutorial bahasa Indonesia dari take.mp4. Ikuti struktur TH02, gunakan folders saat empat kategori menyatu seperti TH05, lalu kembali ke wajah. Buat preview 9:16.

Untuk memasukkan [empat folder](analysis/folders-4.45.jpg) yang [menyatu](analysis/folders-5.95.jpg), tambahkan kartu ke PLAN.cards di comp/assets/plan.js pada proyek Graphite baru. Sesuaikan semua waktu dengan ucapan dan hindari kartu bertumpuk.

```js
{ on: 2.32, off: 6.24, obj: 'folders',
  title: [['4', 2.32], ['folder', 2.71], ['jadi', 2.77], ['1', 3.30]],
  sub: [['isi', 4.08], ['lebih', 4.27], ['rapi', 4.70]], subStyle: 'hand' }
```

Graphite dan Skylight menerima `export EDIT_LANG=id` untuk bahasa Indonesia. Eclipse, Cortex, Amethyst dan Lightbox memakai opsi `--lang id` pada langkah transkripsi yang mendukungnya. Whisper multibahasa small diunduh pada pemakaian pertama. Model small.en khusus bahasa Inggris.

## Aset dan sumber

Peta CSV mencakup 37 PNG transparan, 36 model GLB, dua latar JPG dan dua MP4. Kolom utama dan alternatif menunjukkan kecocokan kreatif. Format perlu disesuaikan dengan renderer. Pakai aset sesuai isi ucapan, pertahankan rasio gambar dan salin hanya aset terpilih ke proyek produksi. JPG hijau dan _raw_sources dikecualikan. Aset bawaan tiap paket tetap berada bersama kredit dan template aslinya.

Untuk TH07 gunakan rekaman layar sendiri di mesh Screen model iphone-pro.glb. Untuk TH02 pilih grid-window-shadow.jpg lalu gambar bar timeline sebagai elemen terpisah agar panjang dan warna mudah diubah. TH03–TH05 adalah perbandingan dua panel. Ambil pola ritme dari panel hasil edit. Jangan salin bingkai Raw, merek, klaim angka, atau isi video acuan.

## Cara membaca analisis

FFprobe membaca PTS setiap frame mulai dari indeks 0. FFmpeg mendekode setiap frame tanpa menggandakan frame dan membuat representasi 108×192 untuk pengukuran. Δ adalah rata-rata selisih absolut RGB dari frame sebelumnya pada skala 0–255. changed_fraction menghitung proporsi piksel dengan Δ di atas 40. Kolom gelap dan terang memakai batas rerata RGB 38 dan 220. Audio berupa RMS mono 16 kHz di antara dua PTS. Kandidat perubahan dipilih dari Δ minimal 17 dengan jarak lebih dari 0,18 detik. Gerakan, kilatan dan zoom bisa memicu kandidat. Panel kecil bisa lolos deteksi.

Penanda manual berasal dari tinjauan cuplikan, panel dan area transisi. Penanda merupakan contoh visual. Untuk memeriksa tepian dan teks kecil, buka video asli. Pratinjau per frame menggunakan atlas JPEG 180×320 dengan 100 frame per lembar dan urutan sesuai hasil decode. Durasi akhir memakai median selisih PTS untuk frame terakhir.

## Pemeliharaan

- library/ adalah sumber aktif. Kedua direktori global memakai symlink ke folder yang sama. Pertahankan lokasi folder ini agar tautan tetap aktif.
- originals/ menyimpan dokumen distribusi dan salinan file sebelum modifikasi. Lisensi paket di library/ tetap berlaku.
- profiles/ berisi berkas teks sumber. Edit styles.txt untuk deskripsi dan panduan, assets.txt untuk kategori per nama file tanpa ekstensi, references.txt untuk penanda dan cues.txt untuk rekomendasi aset per frame. Pemisah kolom adalah tanda |.
- tools/manage.py membangun ulang SKILL.md dari SKILL.upstream.md, LOCAL.md, CSV, halaman dan laporan. Ubah sumber profil agar perubahan bertahan. File skrip dan template produksi tidak ditimpa oleh generator.
- analysis/ berisi data turunan, metadata SHA-256, cuplikan dan atlas. Nama sumber dan ID video lama dikunci agar penanda tidak tertukar. Tambahkan MP4 baru lalu jalankan analisis, atlas dan generator. Simpan edit produksi di luar library/.

Dari folder ini, untuk memperbarui profil dan memeriksa registrasi

```sh
PY="$HOME/.gym-edits/venv/bin/python"
"$PY" tools/manage.py --install
python3 tools/status.py
```

Untuk memperbarui analisis setelah menambah video vertikal dengan audio

```sh
"$PY" tools/analyze.py
"$PY" tools/atlas.py
"$PY" tools/manage.py
```

Pada instalasi baru, tools/runtime.sh menyiapkan Python 3.12 melalui uv. tools/setup.sh menjalankan setup paket terpilih beserta unduhan model gratis. Contoh `bash tools/setup.sh graphite`. Eyeshine memakai profil Blender terpisah di ~/.cache/eyeshine/blender-user. Tes antarmuka memerlukan Chrome lokal dan Playwright untuk Python. Gunakan uv agar paket tes terpisah dari lingkungan Python setiap skill. Playwright tidak perlu terpasang di lingkungan gym-edits.

```sh
uv run --with playwright python tools/test_viewer.py
uv run --with playwright python tools/test_graphite.py
```

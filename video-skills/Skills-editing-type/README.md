# Pustaka editing

Buka [peninjau lokal](index.html) di browser. Pilih TH01–TH08, klik penanda atau gunakan tombol panah untuk maju dan mundur per frame. Putar video untuk meninjau suara. Simbol ◆ menandai rekomendasi aset di bawah frame. Klik nama gaya untuk melihat aset yang sesuai.

[Status instalasi](STATUS.md) · [Catatan 125 penanda](REFERENCES.md) · [Peta aset](asset-map.csv) · [Kredit model](../Assets/Models/ATTRIBUTION.md)

## Memilih gaya

Satu video memakai satu gaya. Graphite dan Lightbox adalah paket aslinya. Yang ditambahkan hanya pilihan bahasa rekaman pada langkah transkripsi.

| Gaya | Cocok untuk | Referensi | Teknik yang diadaptasi |
|---|---|---|---|
| [Graphite](library/graphite/LOCAL.md) | Tutorial dan kartu 3D | TH02, TH03, TH05, TH07, TH08 | Nomor bab, jeda bukti |
| [Lightbox](library/lightbox/LOCAL.md) | Demo produk | TH02, TH04, TH07, TH08 | Sorotan produk, kartu kaca dan warna wajah asli |
| [Eclipse](library/eclipse/LOCAL.md) | Cerita dramatis | TH01, TH03, TH06 | Judul merah, desaturasi, siluet |
| [Amethyst](library/amethyst/LOCAL.md) | Poster kaca | TH01, TH05 | Hierarki teks dan susunan objek |
| [Skylight](library/skylight/LOCAL.md) | Podcast panjang | TH01, TH06, TH08 | Tracking wajah, B-roll dan bab mandiri |
| [Gym Edits](library/gym-edits/LOCAL.md) | Latihan fisik | — | Sinkronisasi ketukan dan potongan atlet |
| [Vlog Edits](library/vlog-edits/LOCAL.md) | Perjalanan | — | Lokasi, judul dan irama musik |
| [Eyeshine](library/eyeshine/LOCAL.md) | Horor | — | Ruang 3D Blender dan narasi |

Papercut dan Final Phase Lite tetap terpisah dari delapan paket ini. Untuk kolase Papercut, mulai dari sticker-*-halftone dan grid-clean-upscaled.jpg. Gunakan Final Phase Lite setelah memilih versi edit yang akan ditinjau.

## Contoh penggunaan

Di sesi baru Claude Code atau agen yang membaca ~/.agents/skills, sebutkan nama gaya, file sumber, bahasa dan tujuan. Contoh permintaan

> Gunakan Graphite untuk tutorial bahasa Indonesia dari take.mp4. Ikuti struktur TH02, lalu kembali ke wajah. Buat preview 9:16.

Graphite menerima `export GRAPHITE_LANG=id` dan Skylight `export EDIT_LANG=id` untuk bahasa Indonesia. Eclipse, Amethyst dan Lightbox memakai opsi `--lang id` pada langkah transkripsi yang mendukungnya. Graphite, Lightbox dan Skylight juga bisa mendeteksi bahasa dengan `GRAPHITE_LANG=auto`, `LB_LANG=auto` dan `EDIT_LANG=auto`. Variabel `SPEECH_TERMS` berisi istilah yang sering salah dengar; Studio mengisinya dari `video-skills/speech-terms.txt`. Whisper multibahasa small diunduh pada pemakaian pertama. Model small.en khusus bahasa Inggris.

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
python3 tools/test_language.py
```

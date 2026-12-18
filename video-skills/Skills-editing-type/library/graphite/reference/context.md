# Menyunting berdasarkan makna ucapan

Baca transkrip lengkap dan lihat framing pembicara di awal, tengah, dan akhir tiap bagian. Catat untuk setiap adegan waktu masuk dan keluar, kutipan, maksud, kata fokus dan waktu pengucapannya, tindakan objek, ruang kosong di dada, dan posisi teks. Kerjakan dalam bahasa rekaman. Gunakan satu gagasan per adegan. Pertahankan kata persis, termasuk negasi. Sinkronkan perubahan dengan vokal atau konsonan pertama yang terdengar. Uji ulang saat ada jeda atau perubahan nada.

## Pilih objek karena tindakannya

| ID model | Kapan masuk | Gerak yang terlihat |
|---|---|---|
| terminal | Eksekusi perintah, CLI, menjalankan skrip | Kursor bergerak dan berkedip |
| browser | Jasa website, susunan halaman, hasil redesign | Blok halaman muncul bertahap |
| chip | Proses AI lokal, CPU, perangkat keras | Inti prosesor duduk di soket |
| server | Hosting, deploy, menambah kapasitas | Modul rak tersusun |
| database | Penyimpanan, query, lapisan data | Tumpukan cakram merapat |
| lock | Mengunci akses, autentikasi, perlindungan akun | Gembok menutup |
| chain | Blockchain, relasi antarblok atau integrasi | Dua mata rantai menegang |
| mic | Rekaman suara, input audio, podcast | Kapsul mikrofon berputar |
| lens | Fokus, mengamati, memahami, kamera | Diafragma membuka |
| habits | Rutinitas berulang, konsistensi | Indikator terisi lalu muncul centang |
| circle | Tim, komunitas, teman | Figur muncul dan dikelilingi orbit |
| globe | Jangkauan global, dunia | Bola dunia berputar |

Contoh keputusan untuk “Jangan taruh API key di browser, simpan di server”. Tekankan “jangan” bersama larangannya. Tahan wajah saat peringatan, lalu pilih server pada solusi. Jika membahas layanan pembuatan website gunakan browser untuk menjelaskan susunan halaman dan tunjukkan hasil aktual dari pengguna saat mengklaim hasil. Untuk “wallet terkunci” pilih lock. Untuk “membuka akses” hindari gerakan mengunci. Jika topiknya harga kripto, rantai tidak membuktikan harga. Jangan menambahkan grafik, angka, atau logo tanpa sumber. Hindari mic pada setiap talking head. Tanpa padanan jelas, tahan wajah atau buat objek khusus. Jangan menyalin hitungan, isi layar atau tulisan contoh ke produk akhir.

## Variasi penekanan

- Pembuka singkat boleh di tengah. Taruh kata kunci di baris tersendiri bila jeda mendukung. Penjelasan teknis panjang dibagi per frasa dengan nama API, simbol, unit dan angka tetap utuh.
- Kontras masalah dan solusi boleh bergeser dari kiri ke kanan. Pilih sisi dari ruang kosong aktual. Pertahankan satu titik tumpu per frasa, hindari gerak bolak-balik tiap kata. Penutup boleh kembali mendekati tengah. Jika ada mikrofon di kiri, coba anchor 0.535 untuk blok penutup lalu periksa frame.
- Untuk daftar yang benar-benar diucapkan, buka satu item per penanda suara. Pertahankan wajah bila objek tidak memberi informasi tambahan. Variasikan arah, ukuran dan penekanan sesuai makna, satu aksen utama per kelompok.

## Pemeriksaan wajib sebelum ekspor

1. Lihat video setelah crop. Tandai batas wajah sampai dagu, mikrofon termasuk dudukan, dan kedua tangan pada seluruh durasi termasuk gerakan, transisi dan frame penutup. Gunakan kotak gabungan per interval atau satu kotak konservatif untuk seluruh adegan. Jangan memakai koordinat dari video lain. Ulangi untuk setiap rasio.
2. Isi PLAN.avoid untuk Graphite vertikal dan PLAN.avoidH untuk horizontal. Pada Lightbox impor protect dari ./caption-fit.js dan panggil protect(zones) sebelum membuat teks. Format setiap zona adalah `{kind:'face',s:0,e:3,box:[kiri,atas,kanan,bawah]}` dalam proporsi 0 sampai 1. Gunakan kind face, mic dan hands, dengan beberapa kotak bila perlu. Tanpa s dan e zona berlaku sepanjang video. Tandai benda yang memang tidak ada dengan `{kind:'mic',absent:true}` setelah inspeksi. Tambahkan zona UI khusus jika ada.
3. Caption vertikal memakai irisan area UI TikTok, Reels dan Shorts dengan cadangan gerak. Kelompok ditempatkan di ruang bebas terdekat. Jika skala turun di bawah 80%, pecah frasa atau buat kartu. Periksa garis pena, animasi, ukuran huruf dan keterbacaan di telepon. Untuk kartu penuh layar, letakkan teks di dalam x 12–71% dan y 16–63%. Hindari teks di belakang rambut ketika batas UI tidak memungkinkan.
4. Setelah build dan sebelum render, jalankan `uv run --with playwright python "<skill>/scripts/check-captions.py" "<proyek>/comp"` dengan Chrome lokal. Tambahkan folder comp_h untuk format horizontal. Perintah memeriksa DOM tiap frame pada 30 fps. Perbaiki semua bagian yang gagal termasuk zona belum dipetakan. Pemeriksaan mengandalkan koordinat dari inspeksi video. Ia tidak mengenali benda dari piksel. Periksa manual elemen kustom yang tidak memakai komponen bawaan.
5. Jalankan hyperframes check dengan versi milik skill, perbaiki semua warning dan error sebelum ekspor. Beri waktu baca frasa. Untuk penutup pendek, tahan frame akhir dan tambahkan hening secukupnya agar baris akhir terbaca sedikitnya dua detik. Gunakan keyframe tiap 15 frame untuk klip 30 fps. Periksa suara dan durasi MP4 akhir.

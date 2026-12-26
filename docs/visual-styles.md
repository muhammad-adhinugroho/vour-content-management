# Referensi produksi Vour

Satu video memakai satu gaya. Jangan mengambil adegan, objek, warna atau templat dari gaya lain.

Gunakan kata yang sedang diucapkan untuk menentukan kapan visual berubah. Angka frame di bawah dimulai dari nol pada 30 fps. Waktu contoh menunjukkan titik observasi, bukan durasi yang harus disalin.

## Graphite

Cocok untuk tutorial dan cerita bertahap. Pembicara tampil dengan warna asli, teks putih dan satu kata merah menyala. Sekitar tiap dua detik gambar dipotong langsung ke kartu abu-abu berkisi dengan satu objek 3D. Ukuran, waktu dan suara ada di `video-skills/Skills-editing-type/library/graphite/reference/style.md`.

## Lightbox

Cocok untuk video pendek yang rapi tentang produk atau ide. Wajah tampil 75–80% waktu dengan caption dua kata, dan kata besar atau klip berada di belakang kepala. Lingkaran putih membuka adegan abu-abu terang dengan satu objek yang bergerak sesuai ucapan. Rinciannya ada di `video-skills/Skills-editing-type/library/lightbox/reference/style.md`.

## AI

Gaya bawaan untuk video tanpa wajah: topik AI dan tech apa pun dari rekaman suara saja, mulai dari berita, cara kerja, tips, perbandingan, kerja dan keseharian, sampai tool dan repo. Setiap kalimat diperagakan: robot mengetik dan layarnya terisi, kaca pembesar menemukan bug, ban berjalan memproses tugas, perisai menahan akses, amplop menumpuk, timbangan miring, malam berganti pagi. Kanvasnya abu-abu terang. Bendanya model 3D dari bahan aslinya (kuningan, kaca, kulit, kertas) dengan bayangan panjang ke kanan bawah, dan setiap benda melakukan sesuatu tepat pada katanya: gembok mengunci, baterai habis, buku terbuka. Gerakannya terdengar, dengan efek suara Anda sendiri dari `assets/Sounds` yang selalu turun saat ada kata yang diucapkan, dan kalimatnya naik kata demi kata mengikuti suara. Layar asli tampil di papan 3D, produk tampil sebagai logo aslinya, dan hubungan antarproduk digambar dengan garis. Kalau topiknya Claude atau Claude Code, maskotnya ikut berperan sebagai tokoh 3D yang berkedip, mengetik, dan melompat, dengan pose yang sesuai kalimatnya: bekerja di laptop, ngopi sambil memeriksa hasil, membaca sampai ketiduran, mencari bug, atau meluncurkan roket. Adegan lama dipercepat lalu dipotong saat paling cepat, dan adegan baru meneruskan arahnya sambil melambat.

Setiap gambar harus menjelaskan kalimatnya, bukan sekadar melambangkan sebuah kata. Kartu putih berisi teks paling banyak satu dari enam adegan, dan sedikitnya seperempat adegan memperagakan sesuatu. Dua benda berdampingan, gambar yang terpotong, dan teks yang tertutup ditolak sebelum video dirender. Nama di bagian bawah video diambil dari `video-skills/watermark.txt`.

Lampirkan tangkapan atau rekaman layar bila ada, karena itulah buktinya. Untuk topik gambar, video, atau musik buatan AI, lampirkan hasilnya: gambar terbentuk tahap demi tahap atau disapu dari versi biasa ke versi lengkap, dan lagu benar-benar terdengar. Tulis `(jeda 3 detik)` di naskah pada tempat lagunya diputar. Tautan ke repo atau dokumen disimpan sebagai tampilan utuh, potongan selebar ponsel yang barisnya terbaca, dan teksnya, supaya contoh dan angka aslinya bisa dipakai. Tanpa rekaman suara, videonya tetap bisa disusun dari naskah dengan tempo perkiraan, lalu mengikuti rekaman Anda begitu ditambahkan. Ukuran dan kurvanya ada di `video-skills/Skills-editing-type/library/slab/reference/style.md`.

## Life

Untuk video tanpa wajah di luar AI, aplikasi, dan kode: kerja, uang, tidur, kesehatan, kebiasaan, aturan. Cukup rekaman suara. Kanvas putih, tanpa warna, orang berbaju hitam yang mengalami isi kalimatnya, dan benda sehari-hari dalam foto hitam putih. Halamannya penuh: gambar utama besar, benda topik yang buram di sudut, cahaya jendela. Kalimat yang menyebut beberapa hal memperlihatkan semuanya satu per satu, dan benda berubah pada katanya (dicoret, berdebu, tanggalnya terisi). Perpindahan dan gerakan gambar punya bunyinya, orang tidak, dan suara Anda selalu yang paling jelas. Kata yang penting tampil sangat besar, hurufnya merapat saat diucapkan. Ukurannya ada di `video-skills/Skills-editing-type/library/life/reference/style.md`.

Ada dua jenis video, dan keduanya tidak dicampur. **Keseharian** membahas kebiasaan atau masalah penonton, tanpa berita. **Berita** membahas satu peristiwa dari awal sampai akhir, dan halaman aslinya wajib dilampirkan: judulnya tampil sebagai kliping dengan nama media dan tanggal, lalu kamera mendekat ke kata yang membuktikan kalimatnya. Tanpa halaman itu videonya bisa ditonton di pratinjau, tetapi tidak dirender final. Foto di dalam artikel tidak diambil; foto sendiri boleh dilampirkan.

Benda hanya dipakai untuk hal yang diucapkan, dan siluet hanya untuk yang dilakukan atau dialami. Bila tidak ada gambar yang cocok, kalimatnya tampil di kotak putus-putus dan agen menyebut gambar yang kurang.

## Canvas

Untuk esai visual, tampilkan wajah saat menyatakan gagasan, lalu beri bukti berupa foto, layar, lukisan atau grafik. Pilih satu bentuk utama per gagasan. Paket memakai kertas #eeecf0, tinta #121212, bidang gelap #161818, biru #2148e0 dan garis #1466e0. Gunakan Inter Black untuk kata utama dan Playfair Display italic untuk perubahan nada. Tempatkan kata pendukung kecil pada ruang kosong.

Dua contoh lokal berdurasi 1.019 frame per versi. Bandingkan 9:16 dengan 16:9 pada waktu yang sama.

| Frame | Detik | Keputusan komposisi |
| --- | --- | --- |
| 45–90 | 1,5–3 | Kata besar mengikuti suara di bawah wajah. Versi lebar mempertahankan ruang lingkungan. |
| 135–225 | 4,5–7,5 | Lukisan mengisi bidang. Tempatkan teks pada area tenang dan pertahankan subjek saat rasio berubah. |
| 360 | 12 | Susun dua foto bertingkat pada vertikal dan berdampingan pada horizontal. |
| 405–495 | 13,5–16,5 | Titik biru bergerak pada grafik tangga gelap. Setiap pengulangan kata memicu satu kenaikan. |
| 540–585 | 18–19,5 | Tambahkan foto di atas kertas sesuai urutan penjelasan. Pertahankan tepi dan bayangan. |
| 675–765 | 22,5–25,5 | Garis biru mengarahkan mata ke kata fokus, lalu figur biru mengambil alih. |
| 900–990 | 30–33 | Bidang biru menahan kutipan. Simbol terang pada bidang gelap menutup cerita. |

Untuk demo, gunakan tangkapan layar nyata. Tandai satu sasaran saat namanya diucapkan. Hitung ulang posisi lingkaran setelah crop. Acuan 35% wajah dalam panduan paket berasal dari video studi terpisah sepanjang 57,5 detik.

## Studi papan kerja vertikal

Video 59,33 detik menggunakan antarmuka papan desain sebagai panggung. Adaptasi prinsipnya sesuai gaya yang dipilih. Ambil urutan penjelasan untuk Graphite, isolasi produk untuk Lightbox, dan perubahan antara pembicara dan bukti untuk Canvas. Pertahankan identitas visual tiap gaya.

Pada frame 225, kartu profil sosial memenuhi sekitar 45% lebar gambar. Pada 120, jendela editor memenuhi 87%. Gunakan tangkapan layar bersudut bulat untuk profil dan panel aplikasi untuk editor. Jangan menambahkan bingkai perangkat fisik bila yang dibahas hanya tampilan aplikasi. Pada 405, panel berakhir di sekitar 65% tinggi gambar dan subtitle mulai tepat di bawahnya. Sisakan jeda sebelum teks dan periksa seluruh rentang gerak, terutama ketika panel masuk atau keluar.

Periksa pada ukuran ponsel. Pastikan mata, tangan yang menunjuk, kata aktif dan target kontrol terbaca bersamaan. Uji frame sebelum, saat dan sesudah setiap potongan. Dengarkan ulang tanpa gambar untuk memastikan efek klik tidak menutupi konsonan. Penampil lokal di Studio memuat indeks lengkap dan data tiap frame.

## Storyboard

Pilih **Edits → From my footage → Storyboard** untuk video pembicara vertikal. Pratinjau di Studio memakai rekaman Awareness yang sama dengan Graphite dan Lightbox. Layar pelacak kebiasaan dan editor pikiran adalah ilustrasi. Untuk tutorial aplikasi, ganti ilustrasi dengan tangkapan layar sumber.

| Detik pada contoh | Fokus saat menilai |
| --- | --- |
| 0–2,34 | Judul miring dan kata terpilih di atas pembicara |
| 2,34–4,30 | Layar ponsel di kanan dan tiga tanda centang |
| 4,30–6,16 | Jendela desktop, dua trek dan playhead |
| 6,16–8,54 | Cabang hubungan dari wajah ke tiga kelompok |
| 8,54–12,78 | Kembali ke pembicara dan penekanan kata |
| 12,78–16,73 | Kartu simpulan berwarna jingga |

Saat AI dimatikan, impor video membuat komposisi awal dengan judul proyek. Sesuaikan adegan, teks dan waktu di comp/plan.js. Saat AI diaktifkan, agen menerima panduan Storyboard untuk menyesuaikan adegan dengan narasi sumber.

# Membuat konten faceless

Satu halaman untuk agen mana pun yang diminta membuat video tanpa wajah (9:16). Ikuti dari atas ke bawah. Rinciannya ada di panduan tiap gaya, bukan di sini.

## 1. Pilih satu gaya

| Pokok videonya | Gaya | Panduan yang wajib dibaca | Perintah |
| --- | --- | --- | --- |
| AI, aplikasi, tool, kode, prompt, berita tech | **AI** (`slab`) | `video-skills/Skills-editing-type/library/slab/SKILL.md` | `node video-skills/Skills-editing-type/library/slab/scripts/slab.mjs` |
| Kerja, uang, tidur, kesehatan, kebiasaan, aturan, berita sehari-hari | **Life** (`life`) | `video-skills/Skills-editing-type/library/life/SKILL.md` | `node video-skills/Skills-editing-type/library/life/scripts/life.mjs` |

Lihat pokoknya, bukan satu katanya: "pakai AI untuk mengatur gaji" adalah AI, "kenapa gaji cepat habis" adalah Life. Kalau Studio sudah memilihkan gaya, pakai yang itu. Satu video memakai satu gaya; jangan mengambil adegan, warna, atau benda dari gaya lain.

## 2. Jalankan berurutan

`<dir>` adalah folder proyeknya. Studio sudah membuatkannya; tanpa Studio, buat di `workspace/edits/<nama-video>` dengan perintah `new`. `CMD` di bawah adalah perintah dari tabel di atas, ditulis lengkap.

| Langkah | Perintah | Selesai kalau |
| --- | --- | --- |
| 1 | `CMD doctor` | tidak ada yang `MISSING`. Kalau ada, sampaikan ke pengguna lalu berhenti |
| 2 | `CMD new <dir> <rekaman>` | hanya bila `<dir>/comp` belum ada |
| 3 | `CMD voice <dir>` | ada `work/words.txt`. Belum ada rekaman: tulis naskah di `work/script.md`, lalu `CMD voice <dir> --script work/script.md` |
| 4 | baca `work/words.txt`, lalu `CMD fix <dir> "klod=Claude"` | semua nama tertulis benar |
| 5 | `CMD draft <dir>` | ada `comp/scenes.js`. Ini bahan awal, bukan videonya |
| 6 | sunting `comp/scenes.js` adegan demi adegan memakai tabel "What to show" di panduannya | setiap gambar memperagakan kalimatnya |
| 7 | `CMD build <dir>` | tidak ada baris berawalan `x`, dan muncul `Every rule is kept` |
| 8 | `CMD look <dir>`, lalu lihat `work/look.jpg` | tanpa membaca teksnya, isi tiap kalimat tetap terbaca dari gambarnya |
| 9 | `CMD final <dir>` | ada `out/final.mp4` dan `out/final-wa.mp4` |

Satu-satunya berkas yang Anda tulis adalah `comp/scenes.js`. Jangan menyunting `comp/index.html`, berkas gayanya, atau menulis skrip sendiri. Kode di `scripts/` dan `template/` tidak perlu dibaca: panduannya cukup, dan `build` menyebut semua yang salah sekaligus, lengkap dengan tulisan yang benar. Lebih cepat menulis lalu `build` daripada menebak aturannya dari kode.

## 3. Menulis adegan

- `say` berisi transkripnya, berurutan, setiap kata. Bahasanya bahasa pembicara, tidak diterjemahkan.
- Waktu ditulis sebagai **kata**, bukan detik: `when: 'kunci'`.
- Cari kata kerja kalimatnya, lalu peragakan. Bukan simbol dari sebuah kata, bukan kartu berisi kalimat yang sama.
- Kalimat yang menyebut beberapa hal memperlihatkan semuanya, satu per satu pada katanya (di Life: `chain`). Yang disangkal dicoret, bukan diperlihatkan apa adanya (di Life: `mark: ['cross', 'bukan']`).
- Angka, tanggal, kutipan, dan layar hanya yang diucapkan atau dilampirkan. Tidak ada yang dikarang.
- Logo hanya untuk produk yang disebut atau dilampirkan. AI secara umum digambar sebagai robot. Life tidak memakai logo.
- Ajakan seperti "follow" hanya kalau diucapkan.

Contoh yang sudah jadi: `video-skills/Skills-editing-type/library/slab/examples/three-ways/scenes.js` dan `video-skills/Skills-editing-type/library/life/examples/susah-tidur/scenes.js`.

## 4. Suara

**Suara orang selalu yang paling jelas, dan itu sudah otomatis.** Efek dipilih, ditempatkan, dan diatur volumenya oleh perintah `final`:

- Di setiap kata, semua efek dan lagu yang diputar di adegan turun sendiri sampai 10 dB di bawah kata itu, juga di kata yang diucapkan pelan. Di jeda antarkalimat, swoosh dan bunyi lain terdengar penuh.
- Bagian efek yang bernada tinggi (centang, denting, debu) turun lagi di bawah huruf mati seperti k, t, dan s, karena huruf itulah yang membedakan kata.
- **Orang tidak berbunyi**: tidak ada langkah kaki, napas, bunyi tidur, mengunyah, meneguk, bergumam, tepuk tangan, atau keramaian. Yang berbunyi hanya perpindahan, gerakan gambar, dan benda dengan bunyinya sendiri (koin, jam, pesan masuk).
- Dalam 0,15 detik hanya satu bunyi yang terdengar, yang paling penting.
- Hasil akhirnya −14 LUFS.

Yang perlu Anda lakukan:

| Keadaan | Lakukan |
| --- | --- |
| Biasa | tidak ada. Jangan mencampur suara dengan FFmpeg, jangan menambah efek, jangan mengubah `sounds.json` untuk satu video |
| Baris `mix:` di akhir | harus berbunyi `every word at least N dB above the rest`, dengan N 7 atau lebih |
| Pengguna memberi musik | `CMD final <dir> --music <berkasnya>`. Jangan memilih atau mengunduh musik sendiri |
| `mix: "kata" at 3.2 s is only 4 dB louder ...` | musiknya menutupi kata itu. Pakai angka yang disebut pesannya, misalnya `--music-db -30` |
| Pengguna meminta bunyi orang (langkah, dengkuran) | sampaikan bahwa gaya ini sengaja tidak memakainya. Jangan menambahkannya sendiri |
| Pengguna ingin efek lebih sedikit, atau tanpa efek | `--sfx soft`, atau `--sfx none` |
| Hanya suaranya yang berubah | `CMD mix <dir>` membuat `work/mix.wav` untuk didengar, tanpa merender gambar |

## 5. Kalau ditolak

- Baris `x` menyebut adegannya, sebabnya, dan tulisan yang benar. Salin yang disarankan, isi bagian di antara `< >`, lalu build lagi.
- Perbaiki sebabnya. Jangan mengecilkan, menyembunyikan, atau menghapus sesuatu supaya pesannya hilang.
- Baris yang sama muncul ketiga kalinya: ganti jenis gambar untuk adegan itu.
- Baris `!` adalah saran. Ikuti kecuali ceritanya memang perlu lain.

## 6. Sebelum diserahkan

1. `CMD look <dir> cuts`: di awal setiap adegan sudah ada sesuatu, dan yang belum disebut masih buram (di Life gambar utamanya boleh langsung jelas).
2. `CMD sheet <dir>`: tidak ada detik yang kosong, tidak ada dua adegan yang tampak sama.
3. Setiap angka dan nama cocok dengan ucapan atau lampirannya.
4. Baris `mix:` seperti di bagian 4.
5. Laporkan ke pengguna: isi videonya, lampiran yang tidak terbaca, gambar yang tidak tersedia, dan bahwa Anda belum mendengar suaranya kalau memang tidak bisa mendengar.

Jangan mengunggah atau menerbitkan apa pun. Jangan commit isi `workspace/`, `assets/Sounds`, `assets/Logos`, atau `assets/Mascots`: repositori ini publik.

## Kalau yang diminta adalah mengubah gayanya

Baca dulu `AGENTS.md` bagian 1.7 dan `docs/pelajaran-gaya-ai.md`. Setelah mengubah `faceless-kit`, jalankan tes dan `selftest` kedua gaya.

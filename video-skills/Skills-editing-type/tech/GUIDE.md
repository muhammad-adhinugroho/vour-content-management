# Studio teknologi

Buka [katalog offline](index.html) untuk meninjau gerakan. [Pemetaan](mapping.csv) memasangkan skill dengan komponen dan aset dari folder Assets proyek. Jalur aset pada CSV dihitung dari direktori Edit Video. Sumber komponen dihitung dari direktori tech. Pertahankan kredit di Assets/Models/ATTRIBUTION.md. Motion graphics dibuat dengan Canvas 2D. Untuk detail perangkat 3D, gunakan model GLB lokal dengan renderer 3D, kemudian masukkan hasil render ke proyek.

## Membuat proyek baru

Dari direktori tech, gunakan nama skill dan tujuan yang belum ada. Contoh untuk tutorial API

```sh
python3 tools/start.py tech-education "$HOME/Graphite/Tutorial-API"
```

Perintah tersebut membuat proyek di mesin utama, memasang adapter bila tersedia, dan menyalin PNG pilihan beserta brief ke tech-assets. Lanjutkan dengan materi asli dan rencana waktu. Template contoh bawaan perlu diganti sebelum render. Gunakan alur manual berikut untuk proyek yang sudah dibuat.

## Alur kerja

1. Pilih skill dan buka panduan mesin utamanya di Skills-editing-type/library. Ikuti langkah pembuatan proyek baru, pemilihan ucapan dan penyiapan suara di sana. Pertahankan timecode versi final setelah potongan.
2. Untuk Graphite atau Lightbox, jalankan salah satu perintah berikut dari direktori tech setelah perintah new. Ganti jalur dengan folder produksi yang berisi comp.

```sh
python3 tools/attach.py graphite "$HOME/Graphite/NamaProyek"
python3 tools/attach.py lightbox "$HOME/Lightbox/NamaProyek"
```

3. Pada Graphite, tambahkan kartu ke PLAN.cards dalam comp/assets/plan.js. Pakai satu objek per kartu. Pilih properti tech untuk komponen baru atau obj untuk objek 3D bawaan. Kartu otomatis mengikuti durasi dan palet monokrom.

```js
{on:2,off:5,title:[['Alur',2],['data',2.3]],tech:{kind:'api',lines:['Browser','API','Server']}}
```

4. Pada Lightbox, import techScene dalam comp/scenes.js. Panggil di dalam edit sebelum start(). Tambahkan text atau label ke layer yang dikembalikan. Sembunyikan caption wajah selama adegan penuh. Pertahankan pemanggilan start satu kali.

```js
import {techScene} from './tech/lightbox.js'
// di dalam edit
const layer=techScene({kind:'laptop',s:2,e:5,src:'assets/site.png'})
```

5. Jalankan build, periksa cuplikan, lalu render dan mix dengan mesin dasar. Untuk engine lain seperti Cortex, Skylight, Eclipse atau Amethyst, gunakan PNG transparan dalam exports atau render overlay MOV dengan tools/export.py. Masukkan sebagai aset sesuai format engine, atau kompositkan sesudah render. Hindari memanggil adapter Graphite dan Lightbox pada satu proyek yang sama.

## Parameter

- kind mengikuti nama pada katalog. s dan e dalam detik. x, y dan width diukur dalam piksel komposisi. Grafik dihitung dari posisi waktu sehingga bisa diputar mundur.
- title, subtitle dan cta menerima teks polos. lines adalah array string, maksimal enam baris untuk kode, tiga simpul untuk diagram, dan tiga baris untuk kutipan. Potong contoh panjang menjadi beberapa kartu.
- src berupa jalur PNG/JPG lokal relatif terhadap comp/index.html untuk layar perangkat atau browser. Salin hanya gambar yang diperlukan. Gambar panjang bergulir mengikuti waktu, area berlebih dipotong dari tengah. Untuk responsive, gunakan src untuk desktop dan mobileSrc untuk layar ponsel. Pada redesign, gunakan beforeSrc untuk desain lama dan src untuk desain baru.
- values adalah array angka 0–100 untuk tinggi batang. Grafik candles hanya ilustrasi, tanpa data pasar. Data, teks dan layar default adalah contoh. Ganti atau tandai sebagai simulasi.
- accent memakai warna CSS. Palet Graphite monokrom. Lightbox menggunakan aksen merah secara default.
- Contoh lengkap tersedia di examples/graphite.js dan examples/lightbox.js. Dua MP4 contoh sengaja tanpa audio.

## Pemeliharaan

Edit profiles.json untuk mengubah pilihan aset dan instruksi. Edit kit/tech.js untuk logika gambar. Jalankan `python3 tools/install.py --install` untuk memperbarui panduan, katalog dan tautan. Jangan pindahkan folder sumber setelah pemasangan. Setiap proyek mendapat salinan runtime sendiri. Gunakan --refresh pada attach.py hanya saat ingin memperbarui proyek lama. Skrip menolak perubahan lokal pada salinan runtime.

Ekspor menggunakan Python dengan Playwright, Chrome lokal dan FFmpeg. Dari direktori tech, jalankan perintah berikut.

```sh
/opt/homebrew/opt/python@3.14/bin/python3.14 tools/export.py --all
/opt/homebrew/opt/python@3.14/bin/python3.14 tools/export.py chip --duration 3 --theme graphite --out /tmp/chip.mov
/opt/homebrew/opt/python@3.14/bin/python3.14 tools/demo.py
```

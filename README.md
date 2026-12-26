# Vour Content

Studio macOS untuk penyuntingan video, carousel, riset, dan pengelolaan konten.

## Menjalankan aplikasi

Gunakan Mac Apple Silicon dengan macOS 15 atau lebih baru, Xcode 26.1 atau lebih baru, Node.js 22, npm, FFmpeg dan ffprobe. Jalankan perintah berikut dari direktori proyek.

```sh
npm ci
npm run macos:open
```

Aplikasi di `dist/VourContent.app` ditandatangani secara lokal. Anda dapat membukanya dari Finder setelah build. Aplikasi membawa Node dan menjalankan engine dari direktori proyek. Simpan direktori ini beserta `node_modules` dan `apps/engine/dist`. Jalankan ulang build bila lokasi proyek atau instalasi Node berubah.

Buka **Setup** untuk memeriksa CLI agen, Python, dan alat tambahan. Transkripsi memerlukan lingkungan Python vour-editor dan model lokal. Ekspor komposisi memakai HyperFrames melalui npx. Ekspor carousel memakai Chromium dari Playwright. Perintah `npx playwright install chromium` memasang browser tersebut jika diperlukan. Jalankan agen hanya pada proyek yang Anda percayai karena agen dapat mengubah berkas dan menjalankan perintah lokal.

## Video

Di **Edits**, pilih **Try it on a sample** atau impor rekaman. Gunakan spasi untuk memutar, ⌘B untuk membelah klip, C untuk memberi tanda, F untuk layar penuh, dan Esc untuk kembali. Saat mengetik, pintasan editor dinonaktifkan.

Bahasa rekaman dideteksi otomatis. Agar nama tool dan repo tidak salah tulis, tambahkan di baris paling atas `video-skills/speech-terms.txt`, satu istilah per baris. Daftar dibaca setiap kali agen mulai bekerja.

Keputusan penyuntingan disimpan dalam `.final-phase-lite/nle.json` di tiap proyek. Dialog bawaan mengikuti potongan video selama segmennya sejajar. Rekaman dan musik impor tetap terpisah. Ekspor memperbarui `out/final.mp4` dan `out/final-wa.mp4`. Komposisi HTML tanpa render menggunakan **Live edit** sampai ekspor pertama.

## Konten faceless

Video tanpa wajah dibuat dari rekaman suara saja, dengan gaya **AI** atau **Life**. Di **Video edits**, pilih **faceless**, lalu isi naskahnya atau unggah rekaman suaranya. Agen yang bekerja tanpa Studio mengikuti [`docs/membuat-konten-faceless.md`](docs/membuat-konten-faceless.md), dari memilih gaya sampai `out/final.mp4`.

## Verifikasi

```sh
npm run typecheck
npm test
npm run build
npm run doctor
node scripts/verify-git-tree.mjs
```

Perintah doctor juga memeriksa tautan skill lokal. Untuk memasang ulang tautan, gunakan **Setup** atau `npm run skills:relink`. Audit Git memeriksa indeks setelah staging. Simpan cadangan terpisah untuk isi `workspace`, media sumber, model 3D, dan font pribadi karena semuanya dikecualikan dari Git.

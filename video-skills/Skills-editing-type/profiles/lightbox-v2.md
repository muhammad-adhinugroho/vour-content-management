## Lightbox V2

Petakan zona subjek untuk setiap take dan jalankan scripts/check-captions.py sesuai [pemeriksaan wajib](reference/context.md) sebelum ekspor. Koreksi konflik sebelum render.

Baca [panduan konteks dan katalog 3D](reference/context.md) sebelum membuat scenes.js. Gunakan ritme dan warna asli Lightbox. Rancang gerak berdasarkan kata fokus. Pertahankan dominasi wajah, kartu kaca untuk daftar, aksen merah tunggal, serta model berwarna hitam, putih dan krom. Ikuti [contoh V2](examples/v2/scenes.js) untuk struktur adegan dan [CSS kartu](examples/v2/edit.css). Ganti semua waktu, kata dan motif sesuai sumber.

- Import `hero` dari `./objects.js`. Panggil di dalam scene. `s`, `e`, `t` dan `beat` memakai detik absolut. `t` adalah saat objek masuk, default sama dengan s. Tempatkan beat pada kata fokus di antara t dan e. Tambahkan cue halus sesuai aksi. Gunakan satu model per scene.
- Caption wajah menerima `anchor` sebagai pusat kelompok relatif terhadap lebar melalui `captions`, `stack` atau `text` di #caps. Gunakan `stack` untuk beberapa baris, dengan `x` relatif satu sama lain dalam piksel. Gunakan `gap` sesuai ukuran huruf. Periksa penempatan garis pena setelah teks diukur. Teks dalam scene dan bigWord di belakang kepala tetap diatur terpisah.
- Simpan perubahan spesifik video di scenes.js dan edit.css. Build menyalin ulang modul runtime.

```js
// Di dalam edit, jika ucapan sesuai
stack([{html:'langsung di',it:true,t:0,size:78,x:440,gap:60},
       {html:'terminal',t:.46,size:106,x:540}],{anchor:.46,y:1150,out:1.4});
const g=scene({s:1.5,e:3.9,inn:'circle',out:'blur',ground:'spot'});
hero(g,{id:'terminal',s:1.5,e:3.9,beat:2.7});
faceReturn(3.9);
```


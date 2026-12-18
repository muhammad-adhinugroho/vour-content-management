## Graphite V2

Petakan zona subjek untuk setiap take dan jalankan scripts/check-captions.py sesuai [pemeriksaan wajib](reference/context.md) sebelum ekspor. Koreksi konflik sebelum render.

Gunakan [panduan konteks dan katalog 3D](reference/context.md) untuk setiap video baru sebelum membuat PLAN. Pertahankan dua dunia Graphite, hard cut dan warna asli. Utamakan ritme pembicara. Perlakukan contoh dan pengukuran TH sebagai referensi. Variasi teks V2 menggantikan anjuran rata tengah pada referensi lama.

- `PLAN.cards` menerima 12 ID bersama. `beat` adalah detik absolut kata fokus di dalam kartu. Model dipasang otomatis untuk ID di katalog. Judul dan subjudul diisi ulang mengikuti rekaman. Kartu monokrom. Periksa agar judul muat, pecah bila panjang. `subSize` opsional dalam piksel vertikal.
- `PLAN.caps` menerima `align` untuk perataan baris, `anchor` untuk pusat horizontal kelompok, `centerY` untuk proporsi tinggi, dan `dx` dalam em untuk variasi tiap baris. Setiap frasa diukur satu kali. Gunakan `centerY` hanya jika sesuai semua format keluaran. Tanpa nilai itu 16:9 memakai posisi tersendiri.
- Lihat [contoh ritme V2](examples/v2/plan.js) sebagai acuan penempatan. Gunakan waktu transkrip baru untuk setiap video.

```js
// Contoh jika ucapan persis sama
const card = {on:2,off:4,obj:'server',beat:3.1,title:[['simpan',2],['di',2.6]],sub:[['server',3.1]]};
const cap = {on:4,off:5.7,align:'right',anchor:.535,dx:[-.35,0],lines:[[['aksesnya',4]],[['terkunci',4.7,'r']]]};
```


# Rencana kerja: gaya Life

> **Untuk agen pelaksana:** dikerjakan langsung di satu sesi (superpowers:executing-plans), tugas demi tugas. Langkah memakai
> kotak centang (`- [ ]`).

**Tujuan:** gaya faceless kedua, `life`, dari rekaman suara menjadi `out/final.mp4`, ditambah alat bersama tanpa tampilan yang
dipakai AI dan Life.

**Arsitektur:** bagian `slab` yang tidak punya tampilan pindah ke `video-skills/faceless-kit/`. `slab` mengimpornya dan hasil
rendernya harus tetap sama persis. `library/life` memakai alat yang sama, dengan kurva, huruf, gambar, aturan, dan asetnya
sendiri. Video tetap ditulis di `comp/scenes.js` sebagai kata dan gambar, tanpa detik.

**Teknologi:** Node.js 22 (ESM, `node --test`), HyperFrames 0.8.181, GSAP lokal, Python (numpy, soundfile, OpenCV, Pillow),
FFmpeg, Hono/vitest, Swift/XCTest.

**Spesifikasi:** `docs/superpowers/specs/2026-12-26-life-style-design.md`

## Aturan untuk semua tugas

- Tidak ada commit atau push. Pengganti commit di akhir tiap tugas:
  `git add -A && git diff --cached --binary > <repo utama>/workspace/life/tahap-<N>.patch`.
- Dikerjakan di worktree. Repo utama hanya dibaca, kecuali `workspace/life/` dan `workspace/references/Styles/Life.mp4`.
- Tidak mengunduh apa pun tanpa izin pengguna. Gambar baru hanya lewat ChatGPT di ego-browser, tanpa logo.
- Tampilan, perilaku, dan panduan `slab` tidak berubah. `slab` tetap bawaan mode faceless.
- 1080×1920, 30 fps, kanvas `#FFFFFF`, tinta `#434343`, tanpa warna. Suara akhir -14 LUFS.
- Paling banyak tiga baris teks dan empat butir daftar. Teks layar sama dengan ucapan.
- Setiap aturan yang menolak build punya tes untuk yang salah dan yang benar, dan pesannya memuat tulisan yang bisa disalin.
- Benda, adegan, dan kode tampilan `slab` tidak dipakai di `life`.

## Yang paling mungkin mengganggu pengguna

1. Kata berakhiran, seperti "gajinya" dan "begadangmu": pose dan benda tetap mengenali kata pemicunya. (Tugas 7)
2. Judul berita dua baris, atau satu huruf salah baca oleh pembaca teks: kliping tetap menemukannya. (Tugas 6)
3. Halaman berbayar, verifikasi, atau persetujuan cookie yang tersimpan sebagai halaman sukses: dianggap tidak ada bukti, dan
   disebut namanya. (Tugas 6)
4. Belum ada rekaman, hanya naskah: video tetap bisa dibangun dan ditonton tanpa suara. (Tugas 4)
5. Topik tanpa benda atau pose yang cocok, misalnya pajak: tetap selesai dengan kotak, daftar, atau angka. (Tugas 7)

## Peta berkas

| Berkas | Isi |
|---|---|
| `video-skills/faceless-kit/words.js` | baca `say`, cocokkan dengan transkrip, saat tiap kata, suntingan dari garis waktu |
| `video-skills/faceless-kit/numbers.mjs` | angka dan ukuran di sebuah teks |
| `video-skills/faceless-kit/checks.js` | terpotong, bertumpuk, berkedip, gambar terlambat |
| `video-skills/faceless-kit/tool.mjs` | Python, FFmpeg, HyperFrames, watermark, halaman tanpa jendela |
| `video-skills/faceless-kit/steps.mjs` | perintah bersama: voice, fix, look, render, mix, final, sheet |
| `video-skills/faceless-kit/voice.py`, `mix.py` | suara dan campuran |
| `library/life/template/{motion,type,plan,life,visuals,stage}.js`, `life.css` | kurva, huruf, waktu dan aturan, gambar, layar |
| `library/life/scripts/{life,build,draft,env}.mjs`, `assets.py` | perintah, build, draf, letak berkas, pemotong aset |
| `library/life/assets/{things,figures,fonts,vendor}` | aset, masing-masing dengan `words.txt` dan `sizes.json` |

---

### Tugas 0: Worktree dan pembanding gaya AI

- [x] Buat worktree `life-style` dari `main`. Klon `node_modules` dengan `cp -c`. Tautkan `assets/{Models,Background,Logos,
      Mascots,EditKit}` dan `workspace/references` ke repo utama. Salin dokumen desain dan rencana ini.
- [x] Jalankan `npm run typecheck`, `npm run test:video`, dan tes engine. Catat hasil awalnya.
- [x] Tulis `workspace/life/parity.mjs <akar repo> <folder hasil>`: untuk `free-reset`, `three-ways`, `why-wrong`, dan
      `gallery`, buat proyek sementara, `build`, `render`, `mix` (dengan suara uji), lalu tulis `ffmpeg -f framemd5` dari gambar
      dan md5 dari `mix.wav`, `scenes.json`, `cues.json`.
- [x] Jalankan dua kali pada kode sekarang. Yang diharapkan: kedua hasil sama. Kalau tidak, cari sumber perbedaannya sebelum
      lanjut.

### Tugas 1: Alat bersama, kata dan angka

**Menghasilkan:**
`words.js`: `FPS`, `onFrame(t)`, `plain(s)`, `PlanError`, `readSay(say)`, `withWord(message, words)`, `match(scenes, words)`,
`moments(sc, lead)` → `{at, said, guess}`, `applyCaps(blocks, caps)`, `capOf(block)`, `keepCaptionEdits(fresh, was, now)`,
`visible(block)`. `numbers.mjs`: `numbersIn(text)`, `measured(text)`.

- [x] Tes `faceless-kit/test/words.test.mjs`: `readSay` memisah `===`, `---`, `[[ ]]`, `{a|b}`; `match` melempar `PlanError`
      berisi "Left out" bila satu kata hilang; `moments().at('gaji')` menemukan "gajinya"; tidak ada warna, `px`, atau nama gaya
      di berkas mana pun di folder ini. Jalankan: gagal karena berkasnya belum ada.
- [x] Pindahkan kodenya tanpa mengubah isinya. `slab/template/plan.js` mengimpor dari `../../../../faceless-kit/words.js` dan
      mengekspor ulang nama lamanya. Saat menyalin ke `comp/`, build mengganti awalan `../../../../faceless-kit/` dengan `./`
      dan ikut menyalin `words.js`.
- [x] Jalankan tes kit, tes `slab`, dan `parity.mjs`. Yang diharapkan: semua lolos, hasil render sama.

### Tugas 2: Alat bersama, pemeriksa dan perintah

**Menghasilkan:**
`checks.js`: `inspect(scene, show, {W, H, mayLeave})`, `seen(node)`, `watch(scene, show)`, `late(scene, show, most)`.
`mayLeave(node, t)` mengembalikan `true` bila benda itu boleh melewati tepi pada saat itu; bawaannya selalu `false`.
`tool.mjs`: `tool(name)` → `{die, run, read, python, probe, hyperframes, env}`, `watermark()`, `askPage(comp, seconds)`.
`steps.mjs`: `steps({name, here, build, sounds, page})` → `{create, findVoice, voice, fix, look, render, mix, final, sheet}`,
`fixWords(words, heard, right)`. `mix.py --sounds <berkas.json>`: daftar efek milik tiap gaya.

- [x] Tes: `fixWords` membagi waktu kata; `watermark()` membaca baris pertama tanpa `#`; `mix.py` menolak tanpa `--sounds`.
- [x] Pindahkan. Nama di halaman menjadi `window.__edit` dan `window.__editInspect`. Daftar efek `slab` menjadi
      `slab/scripts/sounds.json` dengan angka yang sama.
- [x] `skill-paths.test.ts` dan `engine.test.ts` ikut menyalin `faceless-kit`.
- [x] Jalankan tes kit, tes dan selftest `slab`, tes engine, dan `parity.mjs`. Semua harus lolos dan sama.

### Tugas 3: Aset pertama

**Menghasilkan:** `assets.py <lembar.png> <things|figures> nama...` → `<nama>.webp`, `<nama>-cast.webp`, `sizes.json`.

- [x] Tes `assets.py` dengan lembar buatan berisi dua bentuk: keluar dua berkas utuh, saturasi nol, sisi terpanjang 900 px untuk
      siluet dan 720 px untuk benda.
- [x] Di ChatGPT, satu percakapan: lembar siluet (susah tidur di tepi ranjang, menatap HP, bekerja di meja, memanggul beban) dan
      lembar benda (HP, bantal, kopi, jam dinding). Permintaan memuat: orang yang sama berpakaian biasa, hitam pekat, garis cahaya
      putih tipis, kepala tanpa wajah; benda abu-abu kontras tinggi; latar transparan; tanpa bayangan, tulisan, atau merek.
- [x] Potong, lalu periksa setiap gambar satu per satu: utuh, satu keluarga, tanpa wajah, tanpa tulisan.

### Tugas 4: Inti Life sampai cuplikan 10 detik

**Menghasilkan:**
`motion.js`: `rise(t)` (39 → 0 px, 20 frame), `inkOf(t)` (0,18 → 1), `gather(t)` (jarak huruf, 14 frame), `leavePx`, `arrivePx`
(kurva L05), `SPIN = 24`. `type.js`: `compose(blocks)` → baris dengan ukuran 60-72 dan 115-190. `life.js`: `thing(id, o)`,
`person(pose, o)`, `boxes(list, o)`, `KINDS`, `misspelt(scenes)`, `needs(scenes)`. `plan.js`: `makePlan(scenes, data)`.
`life.mjs`: `doctor`, `new`, `voice`, `fix`, `build`, `look`, `render`, `mix`, `final`, `sheet`.

- [x] Tes kurva terhadap `gerak.json`: `rise` per frame paling jauh 1 px dari `kata.life.sisa_px`; `arrivePx` dan `leavePx`
      menghasilkan kecepatan L05 dengan selisih paling besar 1 px per frame.
- [x] Tes huruf: kata `**tebal**` 115-190 px, pengantar 60-72 px, tidak ada baris melebihi 850 px, baris keempat dilaporkan.
- [x] Tes waktu: benda utama sudah ada sejak potongan; kotak kedua baru ada pada katanya; dua teks tidak pernah hadir bersamaan;
      naskah tanpa rekaman menghasilkan rencana yang sah.
- [x] Tulis layarnya: benda atau siluet, tiga ukuran teks, kisi titik, ornamen sudut (duri, bercak, pita), kursor, nama di bawah.
- [x] Naskah cuplikan 10 detik tentang susah tidur, suara Damayanti. `build`, `look`, `look cuts`, `final`.
- [x] Ukur dari hasil render: jarak kata per frame, kecepatan di sekitar potongan, ukuran huruf, saturasi. Sandingkan dengan L05
      dan L03 dalam satu gambar.
- [x] **Berhenti. Tunjukkan cuplikan dan sandingannya. Lanjut setelah pengguna setuju.**

### Tugas 5: Gambar lainnya

**Menghasilkan:** `close(id, [[titik, kata, label]])`, `map(id, [[label, kata]])`, `points(id, o)`, `amount(nilai, o)`,
`ribbon([[label, nilai, kata]], o)`, `photo(berkas, o)`.

- [x] Tes `close`: sebelum benda tampil utuh minimal 0,8 detik, `mayLeave` bernilai `false`; bagian yang disebut selalu di dalam
      layar; adegan terakhir utuh lagi.
- [x] Tes `map` (label baru hanya pada katanya, semua terlihat di akhir), `amount` (berhenti pada katanya), `ribbon` (hanya angka
      yang diucapkan atau dilampirkan), `photo` (hitam putih, menolak potongan halaman).
- [x] Tulis gambarnya. Tambahkan setiap jenis ke `examples/gallery/scenes.js`. `build` dan `look` galeri tanpa galat.

### Tugas 6: Berita

**Menghasilkan:** `clip(berkas, {title, proof: [kata di halaman, kata diucapkan]})`; `export const kind = 'berita' |
'keseharian'`; `Attachment.site?: string`, `Attachment.published?: string` (ISO) di `attachments.ts`; `usable(page)` →
`{ok, why}` di `library/life/scripts/build.mjs`.

- [x] Tes engine: halaman dengan `og:site_name` dan `article:published_time` tersimpan sebagai `site` dan `published`; halaman tanpa
      keduanya tetap tersimpan seperti sekarang.
- [x] Tes kliping: judul dua baris ditemukan; satu huruf salah baca tetap ditemukan; judul yang tidak ada menyebut baris yang
      paling mirip; foto berita tidak ikut terpotong ke dalam kliping.
- [x] Tes berita: `kind = 'berita'` tanpa kliping, sumber, atau tanggal menolak `final` tetapi tidak menolak `look`; halaman di bawah
      400 huruf atau berisi kata verifikasi, langganan, atau cookie dianggap tidak ada; `published` ditulis dalam bahasa ucapannya
      ("26 Desember 2026").
- [x] Tulis kodenya. Coba dengan satu halaman berita asli yang ditangkap engine.

### Tugas 7: Aturan dan draf

**Menghasilkan:** `rules(plan)`, `strays(scenes, known)`, `propose(text, known)` → tulisan gambar yang bisa disalin,
`draftScenes(words, attachments, things, figures)`; perintah `draft`, `read`, `pictures`, `kit`.

- [x] Tes untuk setiap baris di tabel "Aturan yang ditolak saat build" pada spesifikasi, satu yang salah dan satu yang benar. Kasus
      salah memuat contoh nyata: gembok untuk "hidup lebih tenang", otak untuk "manfaat", dua benda berdampingan, benda yang tidak
      bergerak pada katanya, dan teks saja lebih dari seperlima.
- [x] Tes: "gajinya" mengenali pemicu "gaji"; naskah tentang pajak tanpa benda yang cocok lolos dengan `boxes`, `points`, dan
      `amount`, dan pesannya menyebut benda yang kurang.
- [x] Tes: draf selalu lolos build apa adanya, dan `kind` menjadi `'berita'` bila ada halaman.
- [x] Tulis aturannya. Semua galat disebut sekaligus.

### Tugas 8: Sisa aset

- [x] Tulis naskah uji `workspace/life/naskah.md`: satu berita tentang kerja, satu keseharian tentang kebiasaan. Tetapkan daftar
      aset akhir dari spesifikasi dan naskah ini.
- [x] Buat sisa siluet dan benda di percakapan yang sama. Periksa seperti Tugas 3.
- [x] `words.txt` untuk setiap aset, Indonesia dan Inggris. Tes: setiap aset punya gambar, bayangan, ukuran, dan minimal tiga kata;
      tidak ada kata yang dimiliki dua pose.
- [x] Lembar semua aset dengan namanya di `reference/assets.jpg`.

### Tugas 9: Panduan, galeri, selftest

- [x] `originals/life/SKILL.upstream.md`: cara jalan, cara menulis adegan, "What to show" dengan contoh kerja dan kesehatan, berita
      lawan keseharian, langkah periksa sebelum diserahkan. `reference/style.md`: angka tampilan.
- [x] Dua contoh lengkap di `examples/` dan galeri. `life.mjs gallery` membuat `reference/scenes.jpg`. `life.mjs selftest`
      mencetak `SELFTEST OK`.
- [x] Baris Life di `profiles/styles.txt`, lalu `tools/manage.py`. Tes: setiap gambar di `life.js` ada di panduan dan galeri.

### Tugas 10: Pendaftaran

- [x] Ubah tesnya dulu: `engine.test.ts` (empat gaya pertama Graphite, Lightbox, AI, Life), `skill-paths.test.ts` (proyek Life
      terbuka sebagai halaman kosong, bawaan tetap `slab`), `steps.test.ts` (`life.mjs build` → langkah 4), `EditsLandingTests.swift`
      (Life ditawarkan di faceless, pilihan Life tidak diganti saat mode sama).
- [x] `studio.ts`, `scaffold.ts`, `steps.ts`, `relink-skills.mjs`, `package.json` (`test:video`), `AGENTS.md`,
      `docs/visual-styles.md`, `docs/pelajaran-gaya-ai.md` (satu baris bila ada pelajaran baru).
- [x] `npm run typecheck`, `npm test`, `node scripts/verify-git-tree.mjs`.

### Tugas 11: Uji model murah

- [x] Salinan repo sementara, dengan tulisan ke repo asli diblokir (`sandbox-exec`). Prompt diambil dari `scaffoldProjectFromUpload`.
- [x] Gemini Hydrogen Low dan DeepSeek gratis, masing-masing satu naskah berita dan satu keseharian.
- [x] Untuk setiap hasil: tonton tanpa suara, periksa awal, tengah, dan akhir setiap adegan, dan catat tempat model tersesat.
      Perbaiki di pesan atau aturan dulu, baru di panduan. Ulangi yang gagal.

### Tugas 12: Video contoh dan pemeriksaan akhir

- [x] Ajukan satu berita asli beserta tautannya dan naskahnya. **Berhenti sampai pengguna setuju dan mengirim rekamannya.**
- [x] Buat videonya, ukur terhadap L05 dan L03, dan simpan sebagai `workspace/references/Styles/Life.mp4`.
      Disetujui pengguna pada 26 Desember 2026, dengan suara uji. Video dari rekaman pengguna sendiri belum dibuat.
- [x] Jalankan semua: `typecheck`, `test`, `doctor`, selftest AI dan Life, `parity.mjs`, `verify-git-tree.mjs`.
      Semua lolos, kecuali `doctor`: ia baru bisa lolos setelah digabung ke `main` dan `npm run skills:relink` dijalankan dari sana.
- [x] Minta satu pemeriksa baru membaca seluruh perubahan. Perbaiki temuannya.
- [ ] **Serahkan video dan ringkasannya. Gabung ke `main` hanya bila diminta.**

---
name: lightbox
description: "Lightbox V2. White product spotlight, 3D hero objects and compact captions. Demo ponsel, produk, antarmuka dan step-by-step dalam video vertikal."
---

# Lightbox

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

## Panduan proyek Vour Content Management

TH07 gunakan tiga siklus ikon → layar → wajah. TH04 bingkai layar sekali saja. TH02 dan TH08 tampilkan nomor di luar area demo. Untuk iphone-pro.glb gunakan mesh Screen, flipY=false, rasio 1206×2622. Bila renderer hanya menerima gambar, render dahulu ke PNG atau klip.

Baca [LOCAL.md](LOCAL.md) di direktori skill untuk memilih aset dan acuan frame. Gunakan saat sesuai brief. Ikuti bahasa rekaman, pilih model multibahasa untuk bahasa Indonesia. Simpan adaptasi di proyek keluaran. Jangan menyertakan watermark atau media referensi sebagai bahan render.

A talking take becomes a 9:16 short: the user on screen in real colour 75-80% of the time with things behind their head, and a few light-grey full-screen scenes with
one real object each. Look at `reference/preview.jpg` and `reference/scenes.jpg`, then read `reference/style.md`. Edits to copy: `examples/face-mini/scenes.js`
(5.6 s, the pieces) and `examples/editing-2027/scenes.js` (55 s, the real thing).

- `LB` = `node "<this skill>/scripts/lb.mjs"`. One command, the same on Windows, Mac and Linux. Never write .sh or .bat files for this skill.
- Videos go in `~/Lightbox/<name>/` unless the user says otherwise. Tools live in `~/.lightbox`.
- On Windows use PowerShell, quote every path, `~` is `$HOME`.
- **Format: 9:16, 1080x1920.**

## Before the first video

`LB doctor`. Anything MISSING: `LB setup` (its own Python in `~/.lightbox/venv`, the speech model, the person cut-out model, the renderer and its Chrome; about 1.5 GB
once; ends with "All set"). If ffmpeg, Node or Python is missing it prints the one install command: tell the user, run it only after a yes, and on Windows run setup
again from a NEW terminal. Then once: `LB selftest` must print **SELFTEST OK** (1-8 minutes).

## What you need from the user (one message, then don't ask again)

- **Their talking take** (camera, phone or webcam; 16:9 or vertical; HDR off is best) and, if they care, which part. 25-55 s of finished video.
- Optional: 3-8 of their own finished videos (they play as tiles behind the head and inside giant words), their music file, their brand colour. Nothing else. No mid-edit questions.

## Run it

1. `LB new <dir> <take>`. Needs about 1 GB free.
2. `LB words <dir>` (`--lang fr` for other languages): read the take (`work/take_words.txt`). Choose 40-55 s: **hook, myth or cost, turn ("now"), three things, close.** One idea only.
3. Write `work/clip.json`: `{"title", "src": "raw/take.mp4", "segments": [[start, end], ...], "fix": {"misheard": "right"}, "frame": {"head": 0.39, "top": 0.172}}`
   (`"lang": "fr"` if needed). Then `LB cut <dir>`. **Read the words back and check every join**: a segment end that is 0.2 s long drags in the start of the
   next sentence. Put misheard words in `fix` and cut again.
4. `LB frame <dir>`, look at `work/aroll_sheet.png`. 16:9 takes: the wall is extended above and the bottom falls into dark; head ~39% of the height, hair at 17%.
   Locked camera, **colour untouched**.
5. Plan every line as face, on the face, or full screen: **the user on screen 75-80%**: face with captions and something behind the head by default, 2-3 full-screen
   scenes per short (4-5 s each), the rest as split screens or glass cards. Something new every 1-2 s.
6. `LB matte <dir> 0-6.3 15.9-18.8 ...` for the behind-the-head beats only (about 4 frames a second on a fast Mac, up to 5x slower on an old PC). Look at
   `work/matte_sheet.png`: hair, hats and glasses whole, no wall fringe.
7. `work/sprites.json` = `{"name": {"src": "path to a video", "t": 3.0, "x": 0.5}}`, then `LB sprites <dir>`: the user's own videos as playing tiles (their work only, never other people's
   footage). No videos: use the take itself (`"src": "work/aroll.mp4"` at different `t`).
8. Write `comp/scenes.js` (+ `comp/edit.css` for drawn objects). Start from the examples; every time is a word's time in `work/words.json`.
9. `LB build <dir>`, `LB look <dir> 1.2,3.4,...` and **read the stills**: the middle and the first 0.2 s of every scene, every label, both ends of each wipe.
10. `LB final <dir> <name> [--sfx full|soft|none] [--music <their file>|none] [--music-db -23]` → `out/<name>.mp4`, -14 LUFS.
    A `bed.wav` or `bed.mp3` in `~/.lightbox` is used as their bed every time. Never pick or download music.
11. **Colour check, always:** `LB colour <dir> out/<name>.mp4 1 5 12 ...` at face times, with and without things behind the head. Whole face within 3 levels of the raw take.
12. `LB sheet <dir> <video>`, look at it, transcribe the final once: every word must still be there.

## Components (template/lightbox.js, objects.js)

| On the face | Full screen | Marks and sound |
|---|---|---|
| `captions(words, hidden)` two words, hidden where a scene shows the words | `scene({s,e,inn:'circle'\|'white'\|'blur',out:'blur'\|'none',ground:'spot'\|'clean',gopt:{shadow:'band'\|'window'\|'blind'}})` | `label` red sweep |
| `stack` italic + bold hook | `text` it / bd, `words` per word | `pen` circle or line |
| `bigWord` behind the head, `reelsRow`, `obj` in `#behind` | `obj` + `stopwatch`, `bulb` (three.js); draw others in DOM/SVG | `select` drag box |
| `glass` card | `cutout` giant word made of clips, `tile` | `cue(t, kind)`: every component registers its own sound |
| `faceReturn(t)` after every blur-out | `split({from:'full'\|'top'})` + `.hold(scene)`, `grid`, `rings`, `leaf`, `loops` | |

Sounds: whoosh, whooshS, click, pop, tick, label, pen, paper, card, riser, hit, type. All made in code.
New objects: real 3D in `objects.js` style (black, chrome, white + the accent; `MeshBasicMaterial` for anything that must stay true red or white) or DOM with
gradients and shadows. **The object must act on the word** (the printer prints the item, the stopwatch runs, the bulb switches on).
Accent: red `#f0352b` by default; set `--acc` in `comp/edit.css` for the user's brand colour.

## Rules

- New objects about the user's own words every time; the example's receipt, stopwatch and bulb are examples, not a kit to repeat.
- One object per scene, one accent per scene, a few words per scene.
- A scene that follows a scene (`inn:'white'`) needs the earlier one to overlap 0.3 s (`e` later, `out:'none'`), or the face flashes through.
- No empty middle: whatever fills the centre arrives within ~0.4 s of the scene (grey ghost first, then fill on the word).
- Behind-the-head words: foot under the hair (y ~300, size 264-372 by letter count, at most ~92% wide). Needs a matte over those seconds.
- Captions and cards sit under the scenes, so wipes cover them. A word that is huge behind the head is dropped from the captions (automatic).
- Dark or saturated tiles inside `cutout`; light ones break the letters.
- Numbers on screen must be ones the user said. No invented stats or view counts. No logos or footage the user doesn't own.
- **Never change the user's colour:** no `dimRoom`, no grade; the bottom fade is only the last rows. Locked camera on the face, no slow pushes.
- If the user doesn't want sound effects: `--sfx none` (or `soft`: only the moves).

## What it can't do

- 9:16 only. The face cut-out is a person model: hats, headphones and a microphone touching the head usually stay; a picture frame right beside the head sometimes does too.
- Tested on a Mac; written for Windows and Linux too, but not run there yet. If a step fails there, read the error, fix it on their computer and go on.

## Files

`scripts/lb.mjs` the one command · `cut.py` + `snap.py` cut and word times · `frame.py` 9:16 · `matte.py` cut-out · `sprites.py` tiles · `build.mjs` page · `cues.mjs` reads the sounds from the page ·
`mix.py` every sound in numpy · `colour.py` the colour proof · `template/` runtime, objects, css, starter · `assets/` fonts, three.js, GSAP, face detector · `examples/` · `reference/`.

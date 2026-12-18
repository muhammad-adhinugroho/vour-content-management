---
name: graphite
description: "Graphite V2. Grey grid 3D explainer cards, white captions and red script for talking heads. Tutorial bernomor, folder dan demo aplikasi."
---

# Graphite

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

## Panduan proyek Vour Content Management

TH02 dan TH08 gunakan satu kartu per klausa dalam PLAN.cards. TH05 gunakan obj='folders' pada PLAN.cards selama 3,92 detik. Gerakan 3D mengikuti durasi kartu. Untuk audio Indonesia ekspor EDIT_LANG=id sebelum listen dan words. TH07 gunakan layar aktual untuk pengantar demo. Gunakan phone hanya jika angka penayangan contoh sudah disesuaikan dengan data sumber. TH03 gunakan perubahan warna ketika bukti masuk. Untuk ID di luar katalog, tambahkan objek ke renderer sebelum mengisi PLAN.

Baca [LOCAL.md](LOCAL.md) di direktori skill untuk memilih aset dan acuan frame. Gunakan saat sesuai brief. Ikuti bahasa rekaman, pilih model multibahasa untuk bahasa Indonesia. Simpan adaptasi di proyek keluaran. Jangan menyertakan watermark atau media referensi sebagai bahan render.

A talking-head reel in two worlds: the speaker (white captions, one red glowing word) and a pale grey graph-paper card with one
greyscale 3D object, hard cuts between them every ~2 s. Read `reference/style.md` first: the look, colours, type, timing and sound.

**Format: both, from one plan.** `comp/` is the 9:16 page (1080x1920); `build h` copies it to `comp_h/` at 1920x1080 and the same
code recomposes (grid 60% of the height, title above, subtitle below, captions at 80% height). The talking shot is never squeezed:
9:16 is a full-height crop centred on the face (`--face-x`), 16:9 is the take as shot. A take filmed vertical: make `v` only.

## Where things are

- `SK` = this skill's `scripts` folder: `~/.claude/skills/graphite/scripts` (Windows: `%USERPROFILE%\.claude\skills\graphite\scripts`).
- Every step is `node "$SK/graphite.mjs" <command>`. Same commands on Windows, Mac and Linux. Never write .sh or .bat files for this skill.
- Videos go in `~/Graphite/<name>/` unless the user says otherwise (`V` below). Tools live in `~/.graphite/` (Python venv, self-test).
- On Windows use PowerShell; quote every path (they often have spaces); `~` is `$HOME`.

## Before the first video

1. `node "$SK/graphite.mjs" doctor`. Anything MISSING: run `node "$SK/graphite.mjs" setup`. It makes its own Python in `~/.graphite/venv`,
   installs numpy, soundfile, pillow and faster-whisper, downloads the speech model (~480 MB) and the renderer's Chrome (~200 MB),
   and ends with "All set". If ffmpeg, Node or Python is missing it prints the one install command
   (Windows `winget install Gyan.FFmpeg`, Mac `brew install ffmpeg`): tell the user, run it only after they say yes, and on Windows
   run setup again from a NEW terminal (winget only updates PATH for new ones; setup also looks in winget's own folders).
2. Once per computer: `node "$SK/graphite.mjs" selftest` (about 2 minutes). It makes a 6.5 s test video in both shapes and prints
   SELFTEST OK.

## What you need from the user

- A talking take (any framing; 16:9 is fine) and which stretch: one story, 20-60 s, ending on a word. If they don't say, run
  `listen` and propose the best 20-60 s stretch (a hook, one idea, a clean ending) with its words.
- Their music, only if they want a bed under the voice (`--music <file>`, any format). Never pick or download one. No music = voice
  and the code-made sounds only.
- Nothing else: every card object is built in code. No stock, no image generator, no paid anything.

## How to run it

1. `new "$V"` copies the template page into `$V/comp`.
2. `listen "$V" --take <video>`: every word of the whole take in `work/take_words.txt` (+ `wave_take_words.png`). Read it to pick the
   stretch and to find the mistakes: restarts, repeated sentences, "um", long pauses. Keep the LAST clean take of each line.
   It also writes `work/take_frame.png`: one frame with a red 0.0-1.0 ruler across it. Read the face's centre off it for `--face-x`.
3. **Voice first.** `prep "$V" --take <video> [--audio <clean wav>] --from <s> --to <s> --face-x 0.5`, or with mistakes cut out:
   `--keep 12.40-18.92,20.10-31.45` (ranges of the take, joined in order). Writes `work/voice.wav` (48 kHz), `comp/assets/talk_v.mp4`
   (9:16 crop on the face; `--face-x` = the face's centre on the ruler, 0-1) and `work/talk_h.mp4`. Put every range edge in a
   silence: check it on `wave_take_words.png`. Every join is a hard jump cut on the face; that's the style.
4. `words "$V"`: word times of the cut voice in `work/words.txt` and `work/wave_words.png`. **Check every start on the sheet**: faster-whisper
   can run up to 0.3 s early around pauses. Put each word on the onset you see.
5. **Plan** in `comp/assets/plan.js` (the first video's plan is there as the worked example; `examples/first-video/plan.js` keeps a copy).
   Times are seconds of the voice. Aim for: face ~50-57%, cards ~43-50%, a cut every ~2 s (0.45-0.55 a second), face holds ≤ 3.8 s,
   cards 1.1-2.7 s. Two cards in a row are fine.
   - `cards: { on, off, obj, title: [[word, t]...], title2?, sub?, subStyle?: 'hand', subBig? }`. A card starts on the first
     word of its title. The object IS the line (money → tag, time → calendar/clock, views → phone, tools → tiles, a product → icon,
     free → free).
   - `caps: { on, off, lines: [[[word, t, style?]...]...], dx?: [em per line] }`. 1-3 words a line, 1-3 lines, lines staggered
     with `dx`. Style `s` white sans (default), `r` red glow script (the feeling word), `w` white glow script, `R` big red glow
     sans (money). One accent per group. Groups replace each other whole; never over a card.
   - `dur` (voice + ≥ 2 s on the closing line), `drops` (music dropouts on punch words, ~4-5 a 30 s; only matter with music),
     `clockRing` (age of the clock's ring), `labels` (the words on the price tags: `{ tag: ['$$$', 'PRICE'], free: ['FREE', 'NEW SKILL'] }`).
   - Only the speaker's words on cards and captions, spelled as they said them. Real numbers only.
6. `build "$V" both` (writes the length into both pages, makes `comp_h`, runs the renderer's check), then
   `snap "$V" v 0.8,3.9,...` and `snap "$V" h ...`: one frame in every card and caption group, in `work/snap_v/`, `work/snap_h/`.
   LOOK at them: nothing clipped by the 3D layer's square, no object over the title, captions on the chest, not the face.
7. `render "$V" both` (a few minutes per shape), `mix "$V" [--music <file>]` (every sound cue comes from the plan),
   `finish "$V" both --name <Name>` → `out/<Name>_9x16.mp4` and `out/<Name>_16x9.mp4` at -12 LUFS, ≤ -1 dBTP.
8. Show the user both files and the snapshots. Their notes go into this file's Rules, with the date.

### The 3D objects (`comp/assets/graphite.js`)

Built procedurally in three.js with a studio environment map, then made grey (`grayscale(1)`) with a soft drop shadow down-right,
in a square layer 1.32x the grid. Each has an entrance (pop or short drop/slide up, 0.35-0.5 s) and keeps drifting.
`tag` / `free` (swinging price tag, words from `labels`), `calendar` (tear-off pages, faster and faster), `phone` (view
counter to 4.8 M), `tiles` (three app tiles pop in a row), `clock` (hands race 11 pm to 7 am, then it rings and shakes on
`clockRing`), `card` (metal card spins in), `eyes` (black icon, two glowing eyes, one blink). New object: write a
`makeX()` that returns a Group with `userData.anim(age)`, add it in `build()` with a size, add its pop time to `OBJ_POP` in
`scripts/mix.py`. Keep it greyscale, one object per card, inside the layer (nothing enters from outside it: it would be clipped).

## Rules

- Two worlds only: the talking shot and the grey card. Hard cuts. No B-roll, dissolves, flashes or zooms on the face.
- Every card: title on the spoken words (fades in light grey, darkens in ~7 frames) + ONE greyscale 3D object + optional subtitle.
- Cards are monochrome. Red lives only on the talking shot, always glowing.
- Caption words come on one at a time on their spoken word: from 62% size, lower and blurred to full in ~6 frames.
- Sound is small and dry: click bursts on the title words, pops on objects, a shimmer under red words, the object's own sound
  (tear-offs, counter ticks, clock ticks and bell). No booms, no whooshes, no risers. Music (if any) ~20 dB under the voice.
- **Never regrade the user's camera.** A bright room stays bright: the captions carry a soft shadow and sit on the shirt.
- Learn the edit, never the content: no one else's footage, voice, music, logos or words in the video.
- Cross-platform: only `graphite.mjs` commands, Node and Python. No bash-only commands (`open`, `cd … &&`, `VAR=x cmd`, `rm -rf`)
  in instructions to the user.

## Files

- `scripts/graphite.mjs` the CLI (setup, doctor, selftest, new, listen, prep, words, build, snap, render, mix, finish)
- `scripts/mix.py` the mix: voice + optional music + every sound made in code from the plan
- `scripts/words.py` word times + the waveform sheet
- `template/comp/` the HyperFrames page: `index.html`, `assets/graphite.js` (runtime + 3D objects), `assets/plan.js` (the plan),
  fonts (Plus Jakarta Sans, Kaushan Script, Caveat Brush: SIL Open Font License), vendor (three.js r186 MIT, GSAP)
- `examples/first-video/` the first video's plan and what it taught
- `reference/style.md` the look, measured

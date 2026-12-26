---
name: life
description: "Faceless video about daily life and the news in it: work, money, sleep, health, habits. One person in black, things in black and white, headlines as clippings. Topik sehari-hari dari suara saja, 9:16."
---

# Life

## Panduan proyek Vour Content Management

Untuk video tanpa wajah di luar AI, aplikasi, dan kode. Cukup rekaman suara, bahasanya dideteksi otomatis. Tulis kind: berita (satu peristiwa, halaman aslinya wajib tampil sebagai kliping) atau keseharian (tanpa berita). Benda hanya untuk hal yang diucapkan, siluet hanya untuk yang dilakukan atau dialami.

Ikuti bahasa rekaman, pilih model multibahasa untuk bahasa Indonesia. Simpan adaptasi di proyek keluaran. Jangan menyertakan watermark atau media referensi sebagai bahan render.

A voice becomes a 9:16 video without a face and without a colour: a white page that is never empty: somebody or something large with a long soft shadow, the words that matter beside it, light from a window, and things of the topic out of focus in the corners. Every move and every thing is heard. News is shown as the
headline itself, cut out of its page. Look at `reference/scenes.jpg` (every kind of picture with its name) and `reference/figures.jpg` and `reference/things.jpg` (every person and thing), then read the example nearest to the job:
`examples/susah-tidur/scenes.js` (daily life, 32 s) or `examples/jam-kerja/scenes.js` (news, 22 s, about an invented page).

- `LF` below is `node "<this skill>/scripts/life.mjs"`, one command for everything. Write it out, or define a function in the same call: `LF() { node "<this skill>/scripts/life.mjs" "$@"; }`.
- **This page is enough.** You do not have to read the code of the style, nor write files of your own beside `comp/scenes.js`. The build names everything that is written wrong, for all scenes at once, and how
  it is written right.
- You write **words and pictures, never seconds**. Every scene holds the words that are heard during it; the build finds their times, sets the type, picks the cuts and adds the sounds.
- **Format: 9:16, 1080x1920, 30 fps.** The length follows the voice.

## Run it

`<dir>` is the project folder the Studio made; it has the voice in `assets/media` or `raw`, and what the user attached in `assets/media`.

1. `LF doctor` once. If something is missing, say so and stop.
2. `LF voice <dir>` → `work/words.json` and `work/words.txt`. No recording yet: `LF voice <dir> --script work/script.md`. Read `words.txt`; correct what was misheard: `LF fix <dir> "be pe je es=BPJS"`.
3. Attached a page? Read its `.txt` in `assets/media` first, all of it. `LF read <dir>` lists the words on its pictures.
4. `LF draft <dir>` writes a `comp/scenes.js` that already builds. **It is a start, not the video.** Go through it scene by scene with "What to show".
5. `LF build <dir>`. Lines after `x` are rules: nothing is rendered until they are solved, and every one says what to write instead. Lines after `!` are advice. Build again until there is no `x`. The same
   line a third time: take another kind of picture for that scene.
6. `LF look <dir>` → `work/look.jpg`, a still of every scene. Look at it. **Cover the words with your thumb: does the picture alone say the sentence?** `LF look <dir> cuts` shows the frames round every cut,
   `LF look <dir> 3.2,4.1` any moment.
7. `LF final <dir>` → `out/final.mp4` and `out/final-wa.mp4` (WhatsApp), -14 LUFS. `--music <the user's file>` only when they gave one; never pick or download music. Then "Before you hand it over".

## Which video is it

The first line under the imports says it: `export const kind = 'keseharian';` or `'berita'`.

| | `'keseharian'` | `'berita'` |
|---|---|---|
| About | how something is in an ordinary life, and what to do | **one** event, from the first to the last second |
| Carried by | one person who goes through it, the things of the day, a list that goes on | the headline as a clipping, the words in it that prove the sentence, numbers that are said, what it means for the viewer |
| Never | a piece of news slipped in | a second story; a claim without the page it is from |
| Attached page | a study, an official page: shown as a clipping, as the source | has to be shown, with where it is from and from when |

News without a page that can be shown is not rendered: say in your reply which link or screenshot you need. A page that shows only a login, a check or a cookie notice counts as none; the build says so.
Never make up a headline, a date, a source or a number. The page has no date? Ask the user. What the user answers goes into `work/notes.md` in their words, and then into the scene: `date: '3 Desember 2026'`.

## Writing a scene

```js
import { boxes, person, thing } from './life.js';

export const kind = 'keseharian';
export const scenes = [
  { id: 'melek', say: `Badan capek, (tapi) jam satu pagi kamu **masih melek?**`, show: person('susah-tidur', { act: ['restless', 'melek'] }) },
  { id: 'jam', say: `tahu-tahu sudah **jam dua.**`, show: thing('jam', { when: 'jam', clock: '02:00' }) },
  { id: 'taruh', say: `Taruh **HP** (di luar kamar.)`, show: boxes([['di luar kamar', 'luar']]) },
];
```

`say` is the transcript, in order, every word of it. The build stops when a word is missing or different.

| Write | Get |
|---|---|
| `**susah tidur**` | the words that matter: one run of 1-3 words a scene. They stand alone and very large between the small words before and after them |
| `(tapi)` · `(di luar kamar)` | heard, not shown: small words, and everything the picture already says |
| `{dua lima\|25}` | heard one way, written another. **Only for numbers, units and misheard names, never to translate or rephrase** |
| `* tidur jam sama` | a point of a list, four at the most |
| `[[catat ini]]` | words in a dashed box; at most every fourth scene |
| `===` | the picture sits here: text before it stands above, text after it below |
| `---` | the text is replaced while the picture stays |

A moment is a **word of that scene**: `when: 'HP'`, `'HP#2'` the second time it is said, `'HP+0.3'` a little later. Never a number of seconds.
5 or 6 words on a screen, never more than three lines. Commas and full stops are not shown, so a text holds one sentence: the next one starts a new page (`---`) or a new scene.

## What to show

Go down this list and take the first that fits. `LF kit <the sentence>` names the people and things that mean it, as you write them.

| The sentence | Show |
|---|---|
| stands on a page the user attached | the headline: `clip('page.jpg', { title: 'words of the headline', proof: ['naik 7,1%', 'tujuh'] })` · a passage of its text: `clip('page.jpg', { quote: 'pekerja harian belum', proof: ['belum termasuk', 'belum'] })`. The file is the page itself, always |
| is about a picture or recording the user made | `photo('pasar.jpg', { source: 'Foto sendiri' })` |
| names two to four things, one after another: "lari pagi, nabung, tidur lebih cepat", "besoknya pegal, lusa bolos" | each of them, one after another down the page: `chain([['lari', 'Lari pagi', 'lari'], ['menabung', 'nabung', 'nabung'], ['tidur', 'tidur lebih cepat', 'tidur']])`, all of these words in `( )`. One picture for such a sentence is refused |
| says what somebody does, feels or goes through | that person: `person('lembur-malam')`, `person('pusing')` |
| is a figure of speech for it: "ketinggalan terus", "nanggung beban sendiri", "naik jabatan" | somebody it happens to: `person('mengejar')`, `person('memanggul-beban')`, `person('naik-tangga')` |
| names a thing you can hold | the thing, on its word: `thing('kopi', { when: 'kopi' })` |
| says what became of it: "sudah berdebu", "bukan malas", "selesai", "lupa" | the same picture with a mark on that word: `thing('sepatu-lari', { when: 'sepatunya', mark: ['dust', 'berdebu'] })`, `person('rebahan', { mark: ['cross', 'bukan'] })`. There are `cross`, `check`, `dust`, `crack`, `sweat`, `zzz`, `question` |
| counts days: "dua hari berturut-turut", "tiap hari" | the calendar fills them in: `thing('kalender', { when: 'berturut-turut', days: ['cross', 2, 'dua'] })`, `days: ['check', 'all', 'tiap']` |
| says a time of day | `thing('jam', { when: 'jam', clock: '02:00' })`, the time that is said |
| names several sides of one thing | `close('hp', [['left', 'Layar terang', 'layar'], ['right', 'Notifikasi', 'notifikasi']])`: whole first, then the camera moves in. What is said from there on goes in `( )` |
| opens or goes on with a list | `map('susah-tidur', LIST)` in the first scene of it, `map('susah-tidur', LIST, { done: 1 })` in the next: the same list every time, in the middle who or what the video is about |
| gives a few things to do at once | `points('tidur')` with `* lines` in `say` |
| says a number | `amount('5 kilo', { when: 'lima', id: 'lari' })`: the number, and under it who or what it is about; `from: '8 jam'` when it was another one. The spoken number in `( )`, with the unit that is said. It comes late in the sentence: begin a new scene shortly before it |
| says that a number rose or fell | `ribbon([['2026', 2.2, 'dua'], ['2027', 3, 'tiga']], { unit: ' juta' })` |
| has an answer, two choices, before and after, words that are read | `boxes([['yang gampang', 'gampang'], ['yang susah', 'susah']], { id: 'bingung-arah' })`, and those words in `( )`. `id` is who or what it is about, large over the boxes |
| has to land on its own | no `show`: bare text, one scene in five at the most, never the first |

**Something happens in every scene.** A picture that only stands there names a word; one that comes, goes, is crossed out, gathers dust or fills up says the sentence. Ask of each scene: what changes on its word?

**The page is never empty.** Somebody or something is seen at least 62% of the time; `boxes` and `amount` count when they have an `id`. In the corners stand things the video speaks of, out of focus. The build
finds them; choose them yourself with `export const around = ['kalender', 'sepatu-lari', 'koin'];`.

**A thing stands only for itself.** A padlock is not "tenang", a brain is not "manfaat", a gavel is only a court or the law. An idea is shown by somebody it happens to, or it is read. The build refuses the rest,
and offers what fits.

**A person stands only for what they do.** The pose has to be in the sentence, and not its opposite: "bukan malas" is crossed out. The same person goes through the whole video: that is what the viewer follows. A pose may stay for the next sentence, not come
back later without a reason in the words.

**What is read is what is heard.** Boxes, labels and points take the words of the voice, in its language: "Harga jual dinaikkan", not "Harga naik". The build knows every word that was said, every number with its unit, and the time on a clock. A box holds about 30 letters.

**What stays on the screen still reads right.** Words you put in `( )` leave a gap. At the start or the end of a sentence nobody notices; in the middle the rest is read as one: "satu buat (jajan) sisanya" says
"satu buat sisanya". Start a new page there with `---`, or make two scenes of it. Only round a number (`amount`) the text stands before and after it by itself.

**Nothing fits?** Take `boxes`, `amount` or `points`; they are always allowed. Say in your reply which picture was missing. Do not make or download one.

`act` is what happens on the word. A thing: `'nudge'` (default), `'drop'`, `'shake'`, `'lift'`, `'sink'`, `'shrink'`. A person: `'breathe'` (default), `'restless'`, `'sink'`, `'climb'`, `'sway'`. With a word of its own:
`act: ['restless', 'melek']`. Everything about one picture: `LF pictures clip`.

By themselves come: the light, the dotted field, the corners (black shapes when the topic has no things: `export const ornament = 'blots';` or `'ribbon'`), the cuts, the sounds, and the creator's name at the bottom (from
`video-skills/watermark.txt`; another one or none: `export const handle = '';`).

## Sound

**It comes by itself, and the voice always stays on top.** `LF final` gives every cut its swoosh and every move its sound, on its frame. Under every word they go down to 10 dB below it, and what is bright in them (a tick, a chime) below its consonants; between two sentences they are heard in full.

**People are silent.** No steps, no breath, no sleeping, chewing, drinking, humming, clapping, no crowd: a person is seen, not heard. A thing sounds only when it does so by itself: a coin, a clock, a message, a lock. Shoes do not walk and a cup is not drunk.

Write no sounds into a scene, mix nothing with ffmpeg, and leave `sounds.json` as it is: it belongs to all videos. Music only from the user: `LF final <dir> --music <file>`; when it covers a word, the message says which `--music-db` to give. Fewer effects: `--sfx soft`; none: `--sfx none`. Only the sound again, without the picture: `LF mix <dir>` → `work/mix.wav`.

## What makes it good

- **The first scene shows the problem of the viewer**, on somebody or as the headline. Not a greeting, not a symbol.
- **One scene, one phrase**, 1.5 to 5 seconds. Two scenes in a row never show the same thing doing the same.
- **Whole, then near.** Nothing is cut off, unless it was seen whole and the camera moved in on it.
- **Nothing comes before it is said.** The main thing is there from the cut; labels, boxes, points and numbers wait for their word.
- **Particular beats general.** "Ngopi jam empat" with the cup beats "kebiasaan buruk" with a sad face.
- **The last scene says what to do or what to look for**, in the speaker's words. A call to action only when the voice says one.
- Health, law and money: show only what the voice says. Add no advice, no cause, no number of your own.

## Before you hand it over

1. `work/look.jpg` once more, words covered: every picture says its sentence, and the one after it says something else.
2. Watch the cuts (`LF look <dir> cuts`): nothing jumps, no word is half gone.
3. News: is the headline the one of this event? Do the words in the dashed box prove exactly what is said at that moment? Are source and date those of the page?
4. Numbers, names and times: as they are said.
5. `LF final` printed "every word at least N dB above the rest": the voice is on top of the sounds.
6. Tell the user: what the video shows, which page could not be read, which picture was missing, and that the sound was not listened to when you could not.

## Files, for whoever changes the style

`scripts/life.mjs` the command · `build.mjs` checks and page · `meaning.mjs` what a picture stands for · `rules.mjs` what an edit has to keep to · `amounts.mjs` numbers with their units and the time of day · `news.mjs` clippings · `draft.mjs` first scenes · `sounds.json` which of the creator's effects (`assets/Sounds`, not in Git) is heard for what · `assets.py` cuts new people and
things from a sheet · `template/` `life.js` pictures, `plan.js` times and cuts, `motion.js` curves, `type.js` lines, `stage.js` scenes, `visuals.js` drawing, `marks.js` what happens to a picture · `assets/figures`, `assets/things` with the
words each stands for in `words.txt` (a word belongs to one pose only; `!rumah-sakit` is where the word means something else) · `examples/`, `reference/style.md` the measurements · `test/` · `video-skills/faceless-kit/` what every faceless style shares.
New pictures come from one ChatGPT conversation, four on a sheet with a clear background: the same person in the same black paper cut, or black-and-white studio photographs of things. No brand, no text, nobody cut off. Attach a sheet that is right to every request for people, or the face turns white after a while.
After a change: `node --test test/*.test.mjs`, `LF selftest`, `LF gallery`, `python scripts/assets.py --sheet reference`, then `tools/manage.py`.

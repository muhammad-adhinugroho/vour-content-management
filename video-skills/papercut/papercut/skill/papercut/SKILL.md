---
name: papercut
description: "Papercut: a talking-head or podcast clip cut like an editor's portfolio reel, loud with motion. The 16:9 talk sits in a black 9:16 reel. Every ~1.2 s it cuts away from the face to off-white graph-paper cards and black grid cards that spell the line one word at a time on the spoken word, packed with archive pictures from the web: one red #D22836 keyword per card, a stepped pixel-circle portal with pictures flickering every 2 frames, a pile of prints dealt in, words around a black-and-white photo in a handwriting font, Muybridge-style film sequences, zoom-throughs with speed lines, one colour collage with an RGB split, prints stuck over the speaker shots, design guides that measure the words, slice cuts, a burst of every picture on the big word, a grid outro. White and black bar reveals (2 frames) then grey then a red flicker then white; impact shakes on the hits. Sound, all made in code: the drop, a pitch-drop pop on 3 of 4 words, a click on every bar and every landing picture, sub booms on card changes, the bass out on the quiet line and back on the hit. -14 LUFS. Learned frame by frame from joshrenders' Instagram reel (Dfhio7IoxLu, 'POV: I fixed your podcast'). Makes 9:16 and 16:9 on this computer, $0. Use whenever the user says papercut, the podcast edit, the paper style, the joshrenders style, graph paper cards, or asks for this style."
---

# Papercut

Papercut was learned frame by frame from one reel (joshrenders, "POV: I fixed your podcast") with Reverse Engineer, then pushed
past it: about twice the reel's motion and sound hits. Pacing (0.65-0.8 cuts a second), moving shots, held frames and loudness
still match the reel. Working code to copy for your next video: `examples/decisions-1111/` (a talking take) and
`examples/hormozi-reps/` (a podcast clip).

**Format: both.** The reference's content is a 16:9 band (1080x608 at y=656) on a black 9:16 reel. Build once at 16:9
(1920x1080), deliver the 9:16 (band on black) and the 16:9 (band full frame). Never crop one into the other.
**No hook of the editor's screen.** The reel opens on the creator filming their own monitor to show they made it. That's the creator, not the
edit. Papercut opens straight on the edit.

Read `reference/study-joshrenders.md` first (look, type, every transition frame by frame, beat map, sound), then
`reference/notes-01.md` (one line per cut). `reference/targets.json` holds the measured numbers the edit is scored against.

## What you need from them

- A talking take, any framing. Papercut reframes it into two shots with the face in the right half (wide: crop 87% from the
  left edge; close: crop 69%), so the left 45% stays free for captions and prints.
- No music by default (effects only). If they want a bed, set `PAPERCUT_MUSIC=/path/to/bed.wav` (48 kHz) before `mix.py`.
- Nothing else: the card pictures come from the web (below). Never their face on the cards.

## How to run it

Start a project folder and copy `examples/decisions-1111/` into it (`scripts/`, `band/assets/papercut.js`). That code is one real
20 s video, so rewrite its timings, words and picture lists. Run every script from the project folder (or set
`PAPERCUT_PROJECT=<folder>`). Python: `~/.claude/skills/papercut/.venv/bin/python` (made by setup.sh: numpy, scipy, Pillow,
soundfile, faster-whisper); add `-I` when a script reads downloaded files. Renders: HyperFrames (`npx hyperframes`), local, free.
Copy the fonts too: `mkdir -p band/assets/fonts && cp ~/.claude/skills/papercut/assets/fonts/*.woff2 band/assets/fonts/`
(Patrick Hand and Barlow Condensed, SIL Open Font License). The main type is Helvetica Neue, built into every Mac.

1. **Voice first.** Cut the stretch, transcribe with word times (`scripts/transcribe.py work/voice.wav work/words.json`), check each word start on the
   waveform (whisper merges short words). Write the voice WAV and the two framings, same length. **Grade: as bright as the raw take** (`eq=contrast=1.04:saturation=1.06,colorbalance=rs=0.02:bs=-0.02`), no darkening, no vignette.
2. **Plan every line** as speaker / paper card / dark card (reel: speaker 48%, paper 39%, dark 14%; cut away from the face within
   3 s; ~0.8 cuts a second). Give **every word a picture or a move**: what the word means, shown with a real archive picture.
3. **Get the pictures from the web:** `python3 -I scripts/fetch_images.py work/dl slot="search words" ...` searches Wikimedia
   Commons, keeps public-domain/CC files only, downloads 4 thumbnails per slot plus `credits.json`. One worker at a time:
   Commons answers 429 to parallel requests and blocks original files for a while (thumbnails still work).
   Look at a contact sheet, pick, then `scripts/gen_web_assets.py` makes the prints (black-and-white with grain; colour only
   for the one colour collage and one centre photo; objects on white become multiply cut-outs on paper).
   Write `IMAGE_CREDITS.md`: CC BY / BY-SA pictures need the credit in the description when it's published.
4. **Write the plan** in `scripts/build_band.py` (writes `band/index.html`). The vocabulary (all on the spoken word):
   - Type: `word(fx='pop')` one word at a time, Helvetica Neue Medium, ~13% of the band tall, left of the face; `fx='flick'`
     bar 2 frames → grey → red sweep → white; `fx='bardark'` on paper; `fx='grey'`; `fx='rgb'` RGB split for the colour word; lockup
     (small word over the big flicker word) on the first shot.
   - Motion keyframes `kf=[[dt,x,y,scale,rot,opacity(,scaleX)],...]`: `POP` (overshoot), `SLIDE`, `DEAL` (prints flying in,
     rotated), `DROPIN` (bounce onto a line), `BURST` (pictures exploding out of a word), `LINE` (a red rule drawing on).
   - Cards: `card('paper'|'grid'|'flat')` with a 5% push; the portal (tall rect → cross → 5 cells → 11-cell circle, a picture every
     2 frames) with a red ring drawn round it; the orbit (photo or film sequence in the middle, handwriting words at the corners);
     `seq` film frames (Muybridge) with sprockets and a timecode; `zoomthru` nested pictures with `speed` lines; the colour collage.
   - On the speaker: `sticker()` prints on paper stuck beside the caption; `slices()` the frame splits into strips that slam in
     on a cut word (`scope` cinemascope bars exist in the runtime but stay off the speaker's shots); design guides (`line`, `label` type-on: W/H, X/Y, BASELINE) when the line is about
     size or place; a spinning record on "music"; `hit(t, amp)` impact shake on every big moment.
   - The outro: every picture snaps into a grid one a frame, the key word slams on top in red.
5. **Render** `cd band && npx hyperframes check && npx hyperframes render -o ../work/band.mp4 -q delivery`.
6. **Sound** (`scripts/mix.py` cue sheet): the drop on frame 0, a thump on cuts to paper, the mask hit on the portal,
   whoosh+boom back to the speaker, sub booms on card changes, a click on every bar, sticker,
   line and landing picture (quieter for piles, grids and portal flips), a pop on 3 of 4 words, the ding when a word turns red
   or a sound is shown, bleeps under typing and waveforms, glitch ticks on flickers, slices and snips. The bed stops for a beat
   before a slice, drops out under the quiet black card and under the big line, and slams back on the hit. No riser into the drop. Voice at the reel's
   level, bed 11.5 dB under before effects, master -14 LUFS, true peak -1 dB.
7. **Assemble** both shapes with ffmpeg (lines in `examples/decisions-1111/README.md`, no hook).
8. **Check** 2 frames either side of every cut plus every flicker, portal and slice, frame by frame. A sticker that
   outlives its shot into a slice, or an empty first frame on a card, is the usual miss.

## Rules

- Learn the edit, never the content. None of the reference's footage, faces, photos, words or sounds. The sounds in `sfx/`
  are made in code (`scripts/make_sfx.py`), free to use anywhere.
- **No screen-recording hook** of the edit on a monitor; open straight on the edit.
- **Pictures from the web, never the speaker's face** on the cards. Archive and public-domain pictures that mean the word.
- **Way more animation than the reel**: every word gets a picture or a move, every move gets a sound. Don't trim back toward
  the reel's density.
- **Never darken the speaker's shots**: no moody grade, no vignette, no black letterbox bars over them. The reel's dark warm
  podcast look does not carry over.
- **No music by default**: effects only. Add a bed only when they ask (`PAPERCUT_MUSIC`). If there is one, keep it out at the
  start and drop it in on a big beat partway (the Hormozi example drops it on "100 repetitions"), not on frame 0. No ~2 s
  voice-only silences on important lines.
- **No risers** (`prerise`, `riser_drop`, `swish` exist only so old cue sheets run). `drop.wav` starts on the hit.
- When a sound is in question, `scripts/sfx_lineup.py` makes `work/Papercut-Sound-Lineup.mp4`: every effect numbered, played
  alone, with where it sits.
- One red (`#D22836`) per card. One colour collage per video; other pictures black-and-white (one colour centre photo is fine).
- Never slow-push or zoom a speaker shot. Static punch-ins and impact shakes are fine.
- No captions at the bottom centre, no caption boxes or strokes, no cross-dissolves, no flash frames.
- Pictures under CC BY / BY-SA need their credit in the video's description: `work/dl/credits.json` has every one.

## Files

- `reference/` the study, cut notes, targets, sources
- `assets/fonts/` Patrick Hand (handwriting) and Barlow Condensed, with their OFL licences
- `examples/decisions-1111/` the first video (a talking take): scripts, word times, README with the ffmpeg lines, `IMAGE_CREDITS.md`
- `examples/hormozi-reps/` a podcast clip: how the clip was found and cut, the plan, credits
- `scripts/papercut.js` the runtime: every effect as a function of time (bars, flicker, rgb, keyframes, portal, seq, zoomthru, spin, draw, type, rings, speed lines, slices, scope, push, dust, timecode, waveform, impacts)
- `scripts/build_band.py` the plan → `band/index.html`; `scripts/gen_assets.py` paper, black grid, dust
- `scripts/fetch_images.py` Wikimedia Commons search + credits; `scripts/gen_web_assets.py` prints, cut-outs, film frames
- `scripts/mix.py` the cue-sheet mix and master; `scripts/transcribe.py` word times (faster-whisper)
- `sfx/` 22 sounds made in code by `scripts/make_sfx.py` (pops, clicks, booms, thump, drop, ding, bleeps, glitch); re-run it to rebuild them

# Study: joshrenders (Joshua | Video editor), "POV: I fixed your podcast"

Source: https://www.instagram.com/p/Dfhio7IoxLu/ (@joshrenders). 1080x1920, 30 fps, 16.9 s, -14.1 LUFS.
(frame-by-frame strips `ff_*.png`, full frames `full/`, bed spectrograms `spec_bed_a.png` / `spec_bed_b.png`). Cut-by-cut notes:
`study/notes-01.md`.

How this was read: measured with `reverse-engineer/scripts/measure.py` (numbers below marked *measured*), then every cut sheet,
every grid sheet and the strip looked at by eye, every frame pulled around each transition, and full-resolution frames measured
with PIL for type and colour (marked *seen*). Sound read from the Demucs music-and-effects stem, two zoomed spectrograms with
the words and cuts drawn on, onset detection and the isolated hits, not by ear.

## The idea in one line

A podcast clip in a 16:9 band on a black reel, where the speaker shots keep cutting away to off-white graph-paper and black
grid cards that spell the sentence one word at a time, around black-and-white photos, with one red keyword, and every word gets a sound.

## Share of screen time

| What | Seconds | Share |
|---|---:|---:|
| Hook: phone shot of the editor's monitor playing the edit, label on (full 9:16) | 2.87 | 17% |
| Speakers in the band (two people, 4 shots + 1 jump cut) | 6.69 | 40% |
| Paper cards (graph paper, black words, B&W photo cards, red keyword) | 5.43 | 32% |
| Dark cards (black grid or `#090909`, white words, collage) | 1.91 | 11% |

Inside the band (after the hook): speakers 48%, paper 39%, dark 14% (*measured* from the cut times, *seen* by type).
The edit is more card than face. A talking shot never lasts more than 3.1 s before it leaves for a card.

## Home base

The band: the 16:9 picture, 1080x608, rows 656 to 1263 of the 1920 frame, black above and below (*measured* on f_6.5).
Speaker shots are warm and dark (`#3c2e24` browns, crushed blacks on 100% of frames, *measured*), shallow focus, locked off,
off-centre: the face sits in one third and the caption sits in the empty other side (speaker A face left / words right; speaker B
face right / words left). No slow pushes. Punch-ins happen only on cuts: medium -> close about 1.4x at 7.67 s, with letterbox bars
closing in from 2.31:1 to 3.04:1 over 20 frames (*measured* row by row), and a ~1.1x jump cut at 14.87 s.

## Look (measured)

| Where | Colour | Notes |
|---|---|---|
| Reel background | `#000000` | above and below the band |
| Paper card | `#EFEFF0` | 10th pct `#E1E1E1`, 90th `#F7F7F7`; graph grid every 77 px of 1080 (7.1% of width), lines ~12 levels darker; 45° halftone dots ~5.5 px; dust and scratches change every frame |
| Black grid card | `#000000` | grid lines 7 to 8 of 255 (max 15), every 61.6 px of 1080 |
| Dark card | `#090909` | dim dot-matrix clusters, scratches |
| Red keyword | `#D22836` | MATHEMATICS median (210, 40, 54); "brain" `#C12D38`; handwritten "Everything" `#B9353B` |
| Speaker skin / room | `#997c6e`, `#3c2e24` | palette from summary.md |
| Hook curtain | `#130002` | top of the hook frame; mean brightness 36/255 |

Grade: speakers warm, dark, crushed blacks, mean saturation 0.14 overall (*measured*). Photos inside cards are black and white,
grainy, high contrast; one colour photo only (the stage photo, 10.87 s). Red is the only accent colour in the whole edit.

## Type

- **Captions:** Helvetica Neue Medium (system font on the Mac; Inter 500 with tight tracking off it), sentence case, white, no
  stroke or box. One word at a time; two lines at the end of a sentence ("to split / Big problems"). Ascender-to-baseline 13% of
  the band height, beside the face in the empty side, centre at 51 to 57% of the band height (*seen*, full/f_6.5, f_7.0).
- **Companion words:** same font, ~4% of the band, at the big word's top corners ("You / Posted / about").
- **Card words:** same font, black on paper, white on dark, centred, 16% ("value") to 22% ("On") of the band.
- **Red keyword:** `#D22836`, one per card: "MATHEMATICS" caps 14% of the band split by the photo mask; "brain"; handwritten
  "Everything".
- **Handwriting around photos:** rounded upright monoline hand, ~5% of the band, words placed at the photo's corners and sides.
- **Hook label:** Instagram-style white rounded box, black condensed sans, 2 lines centred, box 69% of the frame wide at
  17 to 29% of the height, on 0 to 2.27 s.

## Transitions, frame by frame

**Word block reveal (2.90, 5.17, 5.33, 7.67, 9.43, 13.10, 14.87 s).** A solid bar the size of the coming word for 2 frames (3
on "Big problems"): white on footage and dark cards, black on paper. Then the word in 50% grey for 2 to 5 frames, then full.

**Red arrival (f86-99, "Posted").** White bar 2 frames, dark grey pixel-smeared word 1, lighter blocky grey 2, red-to-pink
gradient 2, grey-red 2, white with pink edge 1, grey 1, light grey 1, white from f99. 13 frames.

**Red sweep (7.90 s "essential.", 15.03 s "problems").** The word goes red, then white sweeps in left to right over 3 to 5
frames. Paired with a sound: the ding, the hi glitch.

**Dot-matrix dissolve (f110-121).** Braille-like clusters of round dots (white on footage, black on paper) spread over the
outgoing shot for 2 frames, carry across the cut, shrink in over 3 frames around the new word.

**Stepped pixel-circle mask (f125-148).** Tall black rectangle (2 frames) -> stepped cross (2 frames) -> stepped circle about 40%
of the band wide, cutting into the red word. Inside: a collage that swaps every 2 to 4 frames. Exit: red blocks fill the circle
in steps over 3 frames, hard cut.

**Scope squeeze (f230-249).** On the punch-in the bars close from 468 to 355 px tall, ease out, 20 frames.

**Type-on with a red prompt (f299-309).** The old word is retyped into the new one, a red ">" in front, then the word turns red and
a 5-picture collage pops around it, the cards jumping position every 1 to 2 frames for 9 frames.

**Photo card with corner words (f149-189).** The photo arrives red-tinted for 2 frames, then words build around it one at a time
on their spoken word, each behind a 2-frame black bar. All words go 1 frame before the cut.

## Motion

No slow pushes on speakers. Static punch-ins only on cuts (about 1.4x, 1.1x). The only moving frame edge is the scope squeeze.
Cards are mostly held: 31% of frames are identical to the one before, with held runs of up to 23 frames (*measured*), broken by
dust and scratches changing each frame and collage cards jumping on 1s and 2s. Words swap in place on the spoken word with no
transition.

## Beat map

Hook (0 to 2.87): the monitor shot, the label "POV: I fixed your podcast / Intro" for 2.27 s, a noise riser climbing 29 dB,
no voice.
- 2.87 to 3.73: speaker A, the drop (sub + hit), "You / Posted / about" with the red arrival, dot dissolve out.
- 3.73 to 4.97: paper, "The" -> "value" -> "of", then red "MATHEMATICS" with the stepped circle and collage; sub hit at 4.85.
- 4.97 to 6.33: paper, runner photo, "As the / Foundation / for / Everything" (red), each word behind a black bar.
- 6.33 to 9.43: speaker B. Whoosh + boom in. "Yeah, I still think math is" one word at a time, bass out. Punch-in with the scope
  squeeze, "essential." block reveal, bass back, red sweep + ding. Back to medium, "It's something that,".
- 9.43 to 10.87: dark card, bass out. "Shapes" behind a white bar, "your" retyped to red "brain" with a jumping collage.
- 10.87 to 12.63: boom, paper, colour stage photo, "Teaches you / To rely" handwritten around it.
- 12.63 to 13.10: boom, black grid card, "On" -> "your" big and white.
- 13.10 to 14.17: paper, phone card with an X-ray building, "Logical" ... "Thinking", stepped bleeps.
- 14.17 to 16.9: boom, speaker B, "to split" then jump cut, "Big problems" with a red sweep and glitch clicks, "in a smaller part."

## Pacing (measured, corrected by eye)

- measure.py: 12 cuts, 0.71 a second, median shot 1.33 s. By eye: 2.30 s is the label going off, not a cut, and 3 cuts were missed
  (2.87 hook -> band, ~4.97 MATHEMATICS -> photo card, 14.87 jump cut). Corrected: 14 cuts in 16.9 s, 0.83 a second; median
  shot 1.09 s, shortest 0.44 s, longest 2.87 s (the hook). After the hook, 0.93 cuts a second.
- On cards, words also swap in place every 0.2 to 0.4 s, so something changes on nearly every word.
- 41 words, 146 a minute, 3.1 words per shot; cuts within 120 ms of a word start 58% (*measured*).

## Sound (measured)

- -14.1 LUFS, range 2.8 LU. Music and effects 8.1 dB under the voice, 18.3 dB above 300 Hz: the bed is mostly sub.
- **Music:** a sub-bass bed (30 to 120 Hz) from the drop at 2.83 s. It drops out twice: 6.5 to 7.6 s (the first speaker-B line)
  and 9.5 to 10.6 s (the dark card), and comes back on the next hit. The 181.8 BPM tempo reading is weak (strength 0.18) and is
  picking up the word pops, not a beat.
- **Riser:** filtered noise under the hook, -43 dB to -14.5 dB, centroid 1.3 to 2.1 kHz, cut dead by the drop.
- **Pops on words:** 35 to 45 ms pitch-drop thumps, about 300 Hz down to 86 Hz. 31 of 41 words (76%) have one within 80 ms.
- **Booms:** sub hits at 2.83, 4.85, 6.28, 7.67 s; sub-boom swells that start ~0.25 s early and peak on the cut at 10.87, 12.63,
  14.17 s (-8 to -10 dB). Hits above 3 kHz 1.24 a second, sub hits 24.9 a minute.
- **Whoosh** up to 16 kHz with a boom on the cut to the second speaker (6.26 s).
- **Ding** (1 kHz sine with 2 and 4 kHz harmonics) on the red sweep of "essential." (7.9 to 8.3 s).
- **Stepped bleeps** (300 to 1500 Hz) while the X-ray builds (13.5 to 14.0 s); **hi glitch clicks** (8 to 16 kHz) on the red sweep
  of "problems" (14.9 to 15.2 s).
- Silence: none in the mix. The quietest stretches are the two bass dropouts, where only the voice, the pops and dry ticks remain.
- `study/01/sfx/` has 16 isolated hits; personal use only.

## Into the user's format

The band is already 16:9, so it carries over one to one: scale 1080x608 -> 1920x1080 (x1.778) and keep every size as a share of
the band height. The 9:16 reel version is that same 1920x1080 render scaled into rows 656 to 1263 of a 1080x1920 black frame,
with the hook full frame before it. The hook is recomposed for each shape, never cropped. The user talks alone to camera, centred:
reframe his shots with a static crop that puts his face in one third so the empty side carries the words.

## What we don't copy

- Their footage, faces, voices, music, photos (the statue, the famous portraits, the paintings, the MRI and stage pictures) and
  their exact words. Photo cards use the user's own frames and stills from his own edits in black and white; the X-ray, waveform
  and counter images are drawn in code.
- Their sub-bass music: the user's own bed with a code-made sub layer that drops out where theirs does.
- Sounds cut from the reference (`study/01/sfx/`) stay in the user's personal edits only. Code-made versions (noise riser,
  pitch-drop pops, sub swells, sine ding, stepped bleeps) replace them before the style goes to anyone else.
- The handwriting font is unknown: Patrick Hand (free) instead. Helvetica Neue is a Mac system font; Inter 500 off the Mac.
- The hook's monitor is a real filmed room: drawn in code (perspective monitor, NLE layout, the edit playing in it) unless the
  user films his own screen.

## Rules for the skill

- Do: keep the 16:9 band on black for reels; cut away from the face within 3 s; spell the line on paper and dark cards one word
  at a time, on the spoken word; one red `#D22836` keyword per card; bar-reveal every key word (2 frames, then grey, then full);
  B&W photo cards with words at the corners; a pop on ~3 of every 4 words, booms on card changes, bass out on the quiet line and
  back on the hit; a riser into a drop under the hook.
- Never: slow pushes on the speaker, captions at the bottom centre, boxes or strokes on captions, more than one accent colour,
  colour photos except one, cross-dissolves, the user's other styles' shutter bursts or flash frames.

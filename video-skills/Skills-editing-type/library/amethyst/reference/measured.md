# X-Ray summary: ref.mp4

720x1280 (vertical), 60.0 fps, 18.1s, h264, 843 kb/s. Read in 29s.

Engines: faces: YuNet, person matte: MODNet, screen text: RapidOCR, words: faster-whisper base (en). Readers looked at 3 frames a second; motion and cuts at every frame (30 fps).


Every number below is measured. Every **made:** line is a first guess from the numbers: confirm or overrule it by looking (reference/how-to-read.md, reference/provenance.md).

## Pacing and cuts

- 11 shots, 33.1 cuts a minute, median shot 1.2s, 90% under 3.6s, longest 4.4s.
- First 3 seconds: 2 cuts. Punch-ins 0, jump cuts 0, flashes 0, dissolves / fades 10.
- Cut types: dissolve / soft transition 10.

## Camera and frame movement

- Locked shots 32% of the time, moving 68%; median shake 0.07px (1080p frame; under 1.4 = tripod or stabilised); fastest zoom 8.5%/s; shake hits / zoom bumps 9.9 a minute.
- 'Picture slides left' = the camera pans right. 'Made in the edit' = the whole picture moves as one flat image (digital push, Ken Burns). 'Parallax' = foreground and background move differently (real camera or 3D camera).

| # | time | length | move | how it moves | bursts |
|---|---|---|---|---|---|
| 1 | 0.00 | 1.90 | pull-out 16.1%, in the first 0.5s then holds (an entrance move on the cut); picture slides left 2.2% of width (camera pans right), linear (steady); picture drifts up 3.1% of height (camera tilts down), ease in-out (S) | move added in the edit (the whole picture moves as one flat image) | shake hit 0.73s, zoom bump out 0.33s |
| 3 | 2.57 | 4.40 | push-in 2.8%, linear (steady); picture slides right 5.4% of width (camera pans left), ease in (slow start, speeds up) | real camera move or 3D camera (parallax) |  |
| 4 | 6.97 | 1.20 | picture slides right 3.5% of width (camera pans left), ease out (fast start, settles); rolls -1.2 deg, in the first 0.2s then holds (an entrance move on the cut) | move added in the edit (the whole picture moves as one flat image) |  |
| 7 | 9.43 | 2.80 | picture slides right 3.8% of width (camera pans left), ease out (fast start, settles) | move added in the edit (the whole picture moves as one flat image) |  |
| 9 | 12.63 | 1.77 | push-in 3.6%, linear (steady); picture drifts up 13.6% of height (camera tilts down), in the first 0.4s then holds (an entrance move on the cut); rolls -1.2 deg, ease in-out (S) | move added in the edit (the whole picture moves as one flat image) | shake hit 12.67s |

## Framing, angle and light (talking-head frames)

- No faces big enough to measure (faceless, or faces under 7% of the frame height).

## Captions and text on screen

- 23 captions (76.1 a minute), on screen 93% of the time. Words at once: median 1.0, max 4.
- Size: letters 4.14% of frame height (box height, p10-p90 3.38-10.58); width 46.2% of frame; area 1.91% of the frame (max 11.74%).
- Place: centre 43.2% down (p10-p90 35.3-65.5), 50.5% across. Against the face: no face 23.
- Look: main colour #695e71, ALL CAPS 70%, highlighted word (2 colours) 0%, outline/shadow 91%, box behind 0%, two sizes together (small line + big keyword) 100%. Weight: medium 14, bold 3, light/regular 5, black/heavy 1.
- Over the face 0%, over the mouth 0%, over the person's body 0%, behind the person (likely) 0%.
- Timing: captions appear -0.15s from the first word being said (positive = before the word; reader steps are 0.33s).
- How they arrive (first captions, frame by frame): 0.3s fades in over 4 frames, overshoots 9% (pop); 1.0s fades in over 4 frames, overshoots 4% (pop); 2.0s slides in over 17 frames; 3.0s slides in over 2 frames; 3.7s slides in over 8 frames, overshoots 6% (pop); 5.3s scales / types on over 3 frames.
- Other text: title / big text 6, on-screen text 4, small text / UI / label 1. See text.json and boards/text_*.png.

## Colour grade

| kind of shot | time | black / mid / white (0-255) | contrast | sat | shadows | mids | highlights | white balance | noise | vignette |
|---|---|---|---|---|---|---|---|---|---|---|
| graphic | 79% | 48 / 212 / 226 | 113 | 24.9 | strong purple | strong purple | strong purple | purple | 0.00 | 0.93 |
| graphic + object | 14% | 37 / 212 / 231 | 145 | 24.3 | blue (cool) | strong purple | strong purple | slight blue (cool) | 0.00 | 0.95 |
| photo | 7% | 29 / 194 / 226 | 182 | 14.6 | slight red-orange | magenta | strong purple | slight red-orange | 0.00 | 0.94 |

- Black and white: 0% of the time. Black point under 10 = deep blacks; over 20 = lifted / faded. White point under 235 = soft, matte highlights.
- Sat (chroma) ~5 = nearly grey, 10-18 = natural, over 22 = punchy. Noise under 0.8 = clean digital (graphics, renders, AI, denoised); over 1.5 = camera grain or added grain.
- `grade.cube` is a starting-point LUT of this look. Use it on B-roll and graphics; keep the user's own camera colour unless they ask for a grade.

## How each shot was made (first guesses: confirm by eye)

| # | time | length | first guess | why | 2nd guess |
|---|---|---|---|---|---|
| 1 | 0.00 | 1.90 | designed card with a shaded object: 3D render (Blender, Cinema 4D, Spline, three.js), AI image or cut-out photo | clean 71%-flat background with a shaded object (2295 colours, tone spread 6.33) | 2D motion graphic with gradients |
| 2 | 1.90 | 0.67 | designed card with a shaded object: 3D render (Blender, Cinema 4D, Spline, three.js), AI image or cut-out photo | clean 61%-flat background with a shaded object (2273 colours, tone spread 6.64) | 2D motion graphic with gradients |
| 3 | 2.57 | 4.40 | 2D motion graphic: vector shapes, gradients, UI (After Effects, Figma, code) | 84% flat, 699 colours | 3D object on a clean background |
| 4 | 6.97 | 1.20 | still image (photo, AI image or render) moved in the edit (Ken Burns) | nothing inside the picture changes, the whole picture moves as one |  |
| 5 | 8.17 | 1.00 | 2D motion graphic: vector shapes, gradients, UI (After Effects, Figma, code) | 82% flat, 940 colours | 3D object on a clean background |
| 6 | 9.17 | 0.27 | 2D motion graphic: vector shapes, gradients, UI (After Effects, Figma, code) | 64% flat, 442 colours | 3D object on a clean background |
| 7 | 9.43 | 2.80 | 2D motion graphic: vector shapes, gradients, UI (After Effects, Figma, code) | 55% flat, 866 colours | 3D object on a clean background |
| 8 | 12.23 | 0.40 | 2D motion graphic: vector shapes, gradients, UI (After Effects, Figma, code) | 77% flat, 405 colours | 3D object on a clean background |
| 9 | 12.63 | 1.77 | 2D motion graphic: vector shapes, gradients, UI (After Effects, Figma, code) | 76% flat, 1391 colours | 3D object on a clean background |
| 10 | 14.40 | 3.60 | 2D motion graphic: vector shapes, gradients, UI (After Effects, Figma, code) | 66% flat, 1125 colours | 3D object on a clean background |
| 11 | 18.00 | 0.13 | 2D motion graphic: vector shapes, gradients, UI (After Effects, Figma, code) | 66% flat, 1267 colours | 3D object on a clean background |

Share of time: mix.aroll_share 0%, mix.broll_share 0%, mix.graphic_share 79%, mix.graphic_object_share 14%, mix.3d_ai_share 0%, mix.photo_share 7%, mix.screen_share 0%, mix.face_on_screen_share 0%.

## Sound

- Loudness -14.6 LUFS, true peak 2.0 dBTP, range 3.6 LU. Sound hits 66.2 a minute, 10% of cuts land on a hit, booms at 1.649, 2.485, 2.67, 3.019, 3.599, 4.783, 5.968, 7.755.
- Tempo guess 86.1 bpm (confidence 0.19; under 0.3 = no steady beat).
- Between words: bed present (-14.8 dB against the voice). Speaking pace 142.0 words a minute, talking 74% of the time.
- Levels are measured, never heard: the voice is not separated from the music, so hits during speech are rough.

## Flags: problems and odd moments to check

- Text touching the frame edge: 1 (e.g. 0.3s): cut off or deliberate bleed? Look.
- Captions under the platform buttons / description zone: 6 (e.g. 0.3s, 8.7s, 9.3s, 10.3s, 11.7s).
- Audio peaks at 2.0 dBFS: clipping risk. Don't copy; master to -1 dBTP.
- Captions that appear >0.6s after the word: 1: lag, or a pre-built caption block?

## Candidate guardrails (guardrails.json)

- **HARD** Median shot is about 1.2s (±30%)  _(measured: 1.2s)_
- No shot holds longer than 5.1s  _(measured: longest 4.4s)_
- **HARD** About 33 cuts a minute (±25%)  _(measured: 33.1/min)_
- **HARD** A face is on screen about 0% of the time (±12 points)  _(measured: 0%)_
- Motion graphics fill about 79% of the time (±12 points)  _(measured: 79%)_
- Designed cards with a shaded (3D) object fill about 14% of the time (±12 points)  _(measured: 14%)_
- **HARD** Locked-off frame: no handheld wobble  _(measured: shake 0.07px)_
- Zooms never faster than 12.8% a second  _(measured: fastest 8.5%/s)_
- About 68% of shots have a move (±15 points)  _(measured: 68%)_
- **HARD** Never more than 4 words on screen at once  _(measured: max 4, median 1.0)_
- **HARD** Caption letters 3.4-10.6% of frame height  _(measured: median 4.14%)_
- **HARD** Captions sit 35-66% down the frame  _(measured: median 43.2%)_
- **HARD** Captions never cover the mouth  _(measured: 0% of captions do)_
- Captions on screen about 93% of the time (±15 points)  _(measured: 93%)_
- Mid-tones around 194/255 (±15)  _(measured: 194.0)_
- Colour strength (chroma) about 15 (±30%)  _(measured: 14.6)_
- Faded / lifted blacks  _(measured: black point 29.4)_
- **HARD** Loudness -15 LUFS (±1.5)  _(measured: -14.6 LUFS)_
- **HARD** True peak at or below -1 dBTP  _(measured: reference 2.0 dBTP)_

Curate these with reference/guardrails.md: keep what defines the style, loosen what's just this video, add what only eyes can see.

## Look next

1. `boards/strip_*.png` the whole video: lanes under the pictures: white = cuts; colour bar = how it was made (blue A-roll, green B-roll, orange graphic, pink card with a shaded object, purple 3D/AI, yellow photo, cyan screen); blue = face; yellow = captions; red = sound hits; green = words
2. `boards/shots_*.png` every shot with its move and first guess; `frames/` full-resolution frames per shot.
3. `boards/cuts_*.png` every cut frame by frame. 4. `boards/text_*.png` every caption and title as read. 5. `boards/layout.png` where captions and faces sit.
6. `boards/camera_*.png` the moves over time. 7. `boards/color.png` palette and grade by tone.
8. For any moment: `node <skill>/scripts/xray.mjs frames <video> --from <s> --to <s>` (every frame) and look.


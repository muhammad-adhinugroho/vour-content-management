---
name: amethyst
description: "Amethyst: short vertical videos (Shorts, Reels, TikTok, 9:16) as lavender motion posters, with the user talking in them. Every line gets a poster: a lavender page with a faint dashed grid, one huge condensed italic serif word in a violet gradient that wipes in letter by letter out of a blur, small grey sans words that blur in on their onset, one glossy violet-glass 3D object (gem, crystal, chain link, credit card, $0, play tile, crown, cursor, timeline, chess queen) that rises from below with motion blur, giant out-of-focus violet petals in the corners, and white-bloom cuts (the frame washes to soft white and the next poster comes out of it). Also a violet stage that slides down and opens into a platform for the big word, head-and-shoulder silhouettes with one in violet, a glowing heartbeat line, orbit arcs, dotted breakdown labels, phones playing the user's own videos, and the user as a real-colour cut-out with the grid and glass behind the head. Built in code on this computer, $0, Mac and Windows. Learned frame by frame from the Pinterest '2-D Motion Reel' (Art_of_Elite). Use whenever the user says amethyst, /amethyst, the purple style, the lavender style, the violet poster edit, the glass purple edit, the 2D motion reel style, or asks for a short in this look from a talking take, a voice note or a script."
---

# Amethyst

Lavender motion posters on a voice. **Default: faceless** (the voice only, every line its own poster, like the reference);
face mode (the user cut out in real colour) only when they ask for it.
Read `reference/study.md` (the reference frame by frame) and `reference/guardrails.json` before planning.
Worked examples: `examples/faceless/plan.js` (a real 28.6 s faceless short, 19 posters; its phone clips are not included),
`examples/faceless-mini/plan.js` (the starter, 4 posters) and `examples/face-mini/plan.js` (face mode).

**Status:** tested on macOS; written for Windows and Linux too (one Node command, no shell scripts). Write the user's notes into Rules below with the date.

`AM = node <this skill>/scripts/amethyst.mjs`. Same command on Windows, macOS, Linux. Tools live in `~/.amethyst` (on a computer that
already has Eclipse set up, its `~/.eclipse` tools are shared). First time: `$AM doctor`; if anything is MISSING, `$AM setup`.

## What you need from them (one message, then don't ask again)

- **A talking take** (camera, phone or webcam, 16:9 or vertical) and which 20-50 s to use; or a finished video's clean cut (never the edited
  picture); or a voice note / script (then it runs faceless, like the reference, and Kokoro reads it).

## Steps

1. **Project:** `$AM new <dir>` (page + glass library + starter plan). Projects: `~/Amethyst/<name>/`.
2. **Voice:** `$AM listen <dir> --from-file <take>` prints every word with its time; pick the lines. `$AM take <dir> --from-file <take or its .wav> --keep a-b,c-d`
   (cuts go in silences; a take whose video has no sound: give its .wav here and the video to `face`). `$AM words <dir>` and check the onsets on
   `work/wave_words.png`: faster-whisper can drop a word at a join ("I'm") and run 0.1-0.25 s early; fix a wrong onset by hand in the plan
   (the waveform sheet shows where each word really starts).
3. **Plan:** `comp/assets/plan.js` (below). One poster per phrase, starting 0-4 frames before its first word. Write the face scenes first.
4. **Face (face mode only; skip for faceless):** `$AM face <dir> <the take>`: cuts the user out in real colour for every `face` scene (about 3-4 min for 17 s on a fast computer).
   Framing comes from `faceFrame: { head, top }` (head height and where its top sits, as shares of 1920). **The cut-out must reach the bottom
   of the frame:** the log prints `picture y a..b`; b must be over 1920. A close-up take (head half the frame) needs `head: 0.38, top: 0.30`;
   a wide take can go smaller (`0.22 / 0.42`, the reference's silhouette size). `"hold": <source second>` in work/face.json = the frame held
   after the last word (pick one with the mouth closed).
5. **Look:** `$AM snap <dir> 0.5,2.6,...` (one just after the display word of every poster) and read `work/snap.png`. Fix: words over the head,
   objects hidden behind the head, petals covering the face, a display word cut off where it shouldn't be, empty posters.
6. **Render:** `$AM render <dir>` (2 render workers by default, `--workers N` to change; under a minute faceless), look at a 2 fps strip of `work/picture.mp4` next to `reference/ref_shots.png`.
7. **Sound:** `$AM mix <dir>` (`--music <file>` for the user's own music, else a soft bed made in code;
   a soft air swell into every white cut), `$AM finish <dir> --name <Name>` (-14 LUFS). Copy the mp4 to the Desktop.

## The plan

`PLAN = { dur, vo, faceFrame, endWhite, cues, scenes }`. `vo` = when the voice starts; write times as `T(voice seconds)`.
`endWhite` = when the last poster starts washing to white. Helpers at the top of the example: `ws`, `sans`, `serif`, `blk`, `pet`, `glass`, `glow`.
Scene: `{ id, t0, t1, world: 'lilac'|'white'|'violet', face, grid, cam, in, out, layers, type }`.
- `grid: { y: [top, bottom] }` (default 360-940), `false` = none. `world: 'violet'` + a `stage` layer = the violet stage poster.
- `cam`: `{x, y, z, r}` numbers or keyframes `[[t, v, ease], ...]`, drift `vx vy` (px/s), `vz` (zoom/s, default 0.012).
- `in`: default = out of the white bloom with a pull-back from 1.14x: `{ z, dur, white, max, blur }`. `{ dir: 'up'|'down'|'left'|'right', amt }` = a tilt/pan
  (once a video). `out`: default = into the white bloom over 0.16 s. `false` turns either off.
- `face: { base: 0 }` (CUT() in the example) = the user's cut-out; `x y s` move/scale it, `rim: false` drops the light rim and violet shadow.
  Layers with `z` under 20 go BEHIND the user, 20 and over in front. Reframe = the next scene, same face, `cam: { z: 1.16-1.3, y: 60-80 }`, type `dz: 0`.
- Layers `{ k, x, y, d, z, on, off, enter, rot, spin, float: [px, speed, phase], vx, vy, scale, oKf, blur }` (`d` = how much the camera moves it):
  `img` (glass object or photo, `glowc` glow colour, `blur` = depth of field), `petal` (`r`, `arms`, `a0`, `blur`, `seed`), `glow`, `arcs` (orbit lines that draw on),
  `ecg` (heartbeat line), `stage` (violet band + platform, x 0 y 0), `sil` (silhouettes rising, `n`, `hero`, `h`, `gap`; x = centre, y = the bottom),
  `phone` (`frames: [...]` played at `fps` 10, or `src`), `dotline` (`from`, `to`, x 0 y 0), `label`, `strike` (red line through a thing), `html` (with `fn`),
  `glint` (a four-point light flash on glass, `every` to repeat), `ripple` (rings out of a click), `people` (a row of photo silhouettes `src: [...]`,
  the `hero` one violet; x = centre, y = bottom), `crowd` (a winding stream of small grey walkers going into the distance, `src: [...]`, `path`, `n`),
  `stack` (an exploded view: glass panes in 3D that pull apart, `panes: [{ html, bg }]`).
  `img` with `seq: 'turn/<name>', n` plays a Blender turntable (48 frames) across the poster (`f0`/`f1` pick a part); the example's `glass()` uses it
  for the objects in its `TURN` list and the still otherwise.
  `enter: { t, y: 760, r, dur: 0.6, blur: 22 }` = rises from below with motion blur.
- Type: `blk([ lines ], { x: 540, y, align, z, dz })`; lines `sans('word@0.4 *word@0.7', yOffset, { size, caps, x, onViolet })` (`*` = bigger, darker),
  `serif('WORD@1.2 *WORD@1.4', yOffset, { size, fill: 'grad'|'red'|'white'|'ink', sq })` (`*` = that word red). Small line 44-50, display 150-210
  (a reframe 260-300, a long word 128-150). The display line sits ~62 px under a small line above it.
- Cues: `[t, 'boom' | 'shimmer' | 'riser' | 'pop' | 'drop', { gain }]`; the air swells on cuts are automatic.

## Glass library (`art/`, rendered in Blender with `scripts/glass.py`, own work)

gem, crystal, queen, rook_black, link, card, zero ($0), play, crown, cursor, timeline. Turntables (48 frames, `art/turn/`): zero, gem
(`Blender -b -P scripts/glass.py -- art <name> --turn 48 --deg 40 --size 900`, ~2.5 min an object; run it alone, nothing else heavy).
People (`art/people/`): bust1-5 and walk1-3, CC0 photos cut out as black silhouettes (credits in `art/CREDITS.txt`). A new object: add a function to `glass.py` and run
`Blender -b -P scripts/glass.py -- art <name>` (Blender is only needed to MAKE objects; videos don't need it). Photos: `$AM find` / `get` / `cutout`
(public domain only, `src/CREDITS.txt`). The user's own videos in phones: extract 20 frames at 10 fps (`ffmpeg -ss <s> -t 2 -i <video> -vf fps=10,scale=360:-2`).

## Rules

- Faceless by default (the voice only, like the reference); face mode only when the user asks for it.
- Every poster opens ON its object (it rises in the first 0.1 s), never a half-second of empty page. The hero object is big: 70-90 % of the
  width, centred under the display word, like the reference's queen. Reframes (the same poster closer) 2-3 times a video.
- One heavy job at a time on the user's computer (Blender, cut-out models, renders); renders on 2 workers.

- One phrase, one poster, one display word, one object. If a poster needs explaining, change the object.
- Lavender page, violet type, one red word at most twice a video. No black backgrounds, no other accent colour.
- Every word on its onset. Never more than 6 small words on screen.
- Every cut through the white bloom; one tilt per video at most. Something moves on every frame (drift, float, petals turning).
- The user is never recoloured, dimmed or blurred (only the white flash at a cut). Their cut-out reaches the bottom of the frame.
- Face mode (only when asked): user on screen 55-70 %; reframe (same poster closer) 2-3 times a video; the posters between carry the glass, the stage, the silhouettes.
- Shorts-safe: type in the top 62 % of the height; nothing that matters in the right 120 px below the middle.
- **Learn the edit, never the content:** no chess-queen-between-rooks composition, no marble statue at a laptop, no brand logo rows,
  none of the reference's words.

## What it can't do yet

- 9:16 only. Not yet run on a Windows PC (the code follows the Eclipse / Graphite cross-platform patterns).
- Turntables only for the $0 and the gem; the other glass objects are stills that drift and tilt (Blender + `glass.py --turn` makes more).

## Files

`scripts/amethyst.mjs` the one command · `facecam.py` real-colour cut-out · `words.py` word times · `mix.py` bed + air swells · `glass.py` Blender glass objects ·
`cutout.py`, `find.py`, `get.py`, `voice.py` (from Eclipse) · `template/comp` page, runtime `assets/amethyst.js`, Bodoni Moda + Inter (OFL), GSAP ·
`art/` glass objects, `art/turn/` turntables, `art/people/` silhouettes · `examples/` · `reference/` study, guardrails, measured scan, reference boards.

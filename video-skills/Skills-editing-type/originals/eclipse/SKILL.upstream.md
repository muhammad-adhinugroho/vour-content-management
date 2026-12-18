---
name: eclipse
description: "Eclipse: turns a talking take into a short vertical video (Shorts, Reels, TikTok, 9:16) made of moving minimalist posters in black, white and one red. The user is on screen in their real colour, talking, captions under the chin, with giant red discs, switchboards, pocket watches, light bulbs and scrolling words BEHIND their head; between those shots every phrase gets its own poster: one surreal black-and-white cut-out that pictures the line, one red shape, tiny poster type in the margins, two overlapping lines of tight lowercase type that land on the spoken words, and a camera that throws you into the next poster. It ends on a red eclipse around the user. Also works faceless, from a voice note or just a topic (free local voice). Built in code on this computer, $0 (public-domain photos, local cut-outs, sound made in code), Windows, Mac and Linux. Use whenever the user says eclipse, /eclipse, the red disc style, moving posters, minimalist poster edit, Swiss / Japanese poster motion graphics, black white and red edit, things behind my head, or asks for a short in this look from a take, a voice note or a script."
---

# Eclipse

Moving posters on a voice, with the user talking in real colour between and inside them. Look at `reference/preview.jpg` and `reference/posters.jpg` first, then read
`reference/style.md` and `reference/guardrails.json`. Plans to copy: `examples/face-mini/plan.js` (6 s, 5 scenes, every helper),
`examples/editing-2027-face/plan.js` (50 s, 33 scenes, the real thing), `examples/ai-cant-copy/plan.js` (19 s, no face until the end).

- `EC` = `node "<this skill>/scripts/eclipse.mjs"`. One command, the same on Windows, Mac and Linux. Never write .sh or .bat files for this skill.
- Videos go in `~/Eclipse/<name>/` unless the user says otherwise (`V` below). Tools live in `~/.eclipse`.
- On Windows use PowerShell, quote every path, `~` is `$HOME`.

## Before the first video

`EC doctor`. Anything MISSING: `EC setup` (its own Python in `~/.eclipse/venv`, the speech model, the two cut-out models, the renderer; about 2 GB once; ends
with "All set"). If ffmpeg, Node or Python is missing it prints the one install command: tell the user, run it only after a yes, and on Windows run setup again
from a NEW terminal. Then once: `EC selftest` must print **SELFTEST OK** (1.5-10 minutes).

## What you need from the user (one message, then don't ask again)

- **Their talking take** (any camera, phone or webcam; 16:9 or vertical; HDR off is best) and, if they care, which part. 15 to 60 s of finished video.
  If they don't say, run `listen` and pick the best stretch yourself: a claim, the middle, a last line that turns on one word.
- Or no face: a voice note, or a topic (you write 35-45 words for 16-18 s, a free local voice reads it).
- Optional: their own music file. Without one a quiet bed is made in code. Never pick or download a track.

## Steps

1. **Project:** `EC new V` (page + art library + starter plan).
2. **Voice:** `EC listen V --from-file <take>` prints every word of the take with its time (`work/take.txt`, waveform `work/wave_take.png`). Choose what to keep: drop
   restarts, mistakes, filler and long pauses; cut inside silences. `EC take V --from-file <take> --keep 0.4-6.1,7.0-12.3 --rate 1.035`
   (rate 1.0-1.05). This also writes `work/face.json`, so the picture follows the same cuts.
   Then `EC words V` and **read `work/words.txt`: a join that keeps 0.2 s of the next line adds a stray syllable**; re-cut until it reads clean.
   Put each word on the start you SEE on `work/wave_words.png`. Other languages: `--lang fr`.
   No recording: write `script.txt` (one phrase a line, `| 0.4` = pause after it) and `EC voice V`.
3. **Pictures:** for each phrase decide the ONE image that IS the line (light bulb for a head = same brain; gramophone = louder; pocket watch + draining red timer =
   no time; empty chair = nobody did it; tiny diver on a block = one thing; diving helmet = deep). Surreal joins beat stock: swap a head, fill a
   screen, shrink a figure, multiply a thing. Look in `art/` first (bust_body, bust, bulb, tv, helmet, watch_face, gramo, diver, stone, eye0, eye1, reel, panel,
   hourglass, hand, chair, typew, chimp, bino, cine, magnet, buzz, sr71, saturn, all `.webp`). More:
   `EC find V tv "television set"` → look at `src/tv.png` → `EC get V tv 3 tv` → `EC cutout V tv.jpg tv.png`. Photos on a plain ground cut best.
   Options: `--gamma 1.75` darker (for white type), `--poly` / `--drop` split or erase, `--hole` a screen, `--silhouette`.
   **Look at every cut-out on red before using it.** CC0 and public domain only; `src/CREDITS.txt` keeps the sources.
4. **Plan:** write `comp/assets/plan.js` (see below). One scene per phrase, starting 0-4 frames before it.
5. **Face:** `EC face V <take>` makes the real-colour footage for every `face` scene in the plan (0.6 s a frame on a fast Mac, up to 5x that on an old PC; it
   prints an estimate). Look at `work/face_sheet.png`: clean edges, cap and hair whole. Run it again when a face scene's times change (`--only 3` redoes one range).
   Wrong size or place: `"head": 0.39` (head height as a share of the frame) and `"top": 0.172` in `work/face.json`.
   Needs about 2 GB of free disk.
   Photo cut-outs use a big model on computers with 14 GB of memory or more, a light one under that (`ECLIPSE_CUT=isnet` or `birefnet` to force one).
6. **Look:** `EC snap V 0.1,1.9,...` (one after the last word of every scene + one mid-scene), read `work/snap.png`. Fix: type cut off or white on white,
   covered words, words on the mouth, floating cut edges, two subjects competing, empty margins.
7. **Render:** `EC render V`, then `EC cuts V` and read `work/cuts.png`: every throw leaves and arrives the same way.
8. **Sound:** put `cues` in the plan, `EC mix V` (or `--music <their track>`), `EC finish V --name <Name>` → `out/<Name>_9x16.mp4`, -14 LUFS.
   Transcribe the finished file once: every word must still be there. Show the user the video, say how much of it they're on screen.

## The plan

`PLAN = { dur, vo, red, cutSound, cues, scenes }`. `vo` = when the voice starts; write times as `T(voice seconds)`. **Copy the helpers from `examples/face-mini/plan.js`**
(`ws`, `two`, `micro`, `hair`, `corner`, `cap`, `ROOM`, `CUT`): a scene is then 3-6 lines.
Scene: `{ id, t0, t1, world: 'light'|'dark', face, cam, in, out, lamp, groundKf, layers, type }`.
- `cam`: `{x, y, z, r}` numbers or keyframes `[[t, v, ease], ...]`, plus drift `vx vy` (px/s), `vz` (zoom/s). Hook: `y: [[0, 560], [0.82, 0, 'io5']]`.
- `in: { dir, amt, dur }`, `out: { dir, amt, dur }`: `right left up down zoom`. Defaults: in 620-900 px over 0.8 s (outExpo), out 240-760 px over
  0.3 s (in5), zoom out 2.6x. **The out of one scene and the in of the next share a direction.**
- `lamp: { t, dur, side }`: the poster starts dark and the light comes up. At most two a video. `groundKf`: fade the ground to black (eclipse).
- Layers: `{ k, x, y, d, z, ... }`. `d` = how much the camera moves it: 0 pinned margin type, 0.5 far, 0.8 red shape, 1 subject, 1.1-1.5 in front.
  Any layer: `on, off, enter: {x, y, k, dur, ease}, rot, spin, sway, vx, vy, scale, oKf, blend`.
  Kinds: `img` (shadow, bright, flip, rim), `disc`, `pie` (draining timer), `rect`, `dots` (dotted ring), `circle`, `hair`, `micro` (style `head`/`caps`),
  `pill`, `roundel`, `barcode`, `matrix`, `cross`, `aster`, `steps` (jumping square), `marquee` (giant word, `blur` in front or grey behind),
  `rings`, `live` (the user moving in black and white), `swap` (pictures changing in a screen), `wheel` (copies round a hub), `slabs` (built from slices),
  `solid` (real 3D ico / cube / octa), `filament` (bulb), `eye` (eye inside a screen, `irisOn`, `stare`), `hands` (watch), `bubbles`, `eclipse`, `html` (anything else, with `fn`).
- Type: `{ x, y, d, shadow, color, off, colorKf, lines: [{ size, x, y, weight, ls, words: [[word, t], ...] }] }`. Small line 74-108 px, big line
  122-190 px, big line's `y` = about 0.65 x the small size, offset 30-70 px in `x`. White + `shadow: true` on a cut-out, black on the bright ground.
- Cues: `[t, kind, {gain, dur}]`: `switch` (lamp), `bulb`, `static`, `ticks`, `bubbles`, `under` (bed goes underwater), `drop`, `riser`, `boom`, `shimmer`, `horn`, `pop`.
  Whooshes and low hits on cuts and the dry tick under each word are automatic.

## The face (real colour)

- `face: ROOM` (`{ base: 1 }`) = their real room, full frame. `face: CUT` (`{ base: 0 }`) = the colour cut-out on the poster ground (dark grounds work best).
- Layers with `z` under 20 go BEHIND the head, 20 and over in front. Put the top of the picture behind the head at y 150-700.
- Type goes under the chin: `cap(small, big)` (y 1215, white, shadow, `d: 1`). Never over the mouth or eyes.
- `in`/`out` of a ROOM scene: left, right or zoom, amt 200 (the room has only 210 px spare each side); `out` up or down 700 is fine. CUT scenes throw like posters.
- `face.glow` = the red rim for the eclipse. `faceMask` in the plan hides a lamp or shelf the cut-out model keeps beside them.
- Split a long poster in two: the face says the first half, the poster shows the second. Or fuse: the phrase's own picture behind the head
  (film reel, switchboard with red lights, hands round a red disc, big red X, numbered discs, bulb switching on, pocket watch, a jet flying past, pictures
  changing every 0.24 s, a giant scrolling word, a REC frame with nothing else).
- **How much face:** 50-60% of the video, never more than two face scenes in a row without a poster, and no poster stretch over 5 s. Open on a poster or on the
  user in black and white (`live`), then go to colour.
- **Never change their colour:** no black and white on ROOM or CUT scenes, no dimming, no grade. Skin within 1-2 levels of the raw take.
- The user in black and white for the hook: `EC live V <take> hook --at 0-3.6 [--rate 1.035] --crop 0.16,0.05,0.62,0.95 --height 1200`, about 5 s a frame on a Mac, one
  job at a time (up to 9 GB of memory with the big model). `t` in the plan = the video time of the first frame, so lips stay in sync.

## Rules

- One phrase, one scene, one picture, one red shape. If a poster needs explaining, change the picture.
- Black, white, warm grey, one red (`red` in the plan; the user's own colour is fine, but only one). The only other colour is the user.
- Alternate light and black. One negative-space poster (tiny subject, one small line) before the biggest one.
- Every word on its onset. Never more than 6 on screen; a line that needs more is two scenes.
- Something moves on every frame, and margin type never does. No motion blur, dissolves, flashes, glows on type.
- The eclipse once, on the last word. End on it (a short loops better), or hard cut to black with a wordmark and the sound stopping dead.
- Over 30 s: 25-33 scenes, about 1.6 s each; a list ("the captions, the cards, the 3D objects") is one fast poster per item (0.6 s).
- Vary the directions: never the same throw three times in a row. One jump cut inside a subject per video.
- Shorts-safe: type between 12% and 75% of the height, nothing that matters in the right 120 px below the middle.
- **Learn the edit, never the content:** no film stills or characters, celebrities, logos, other designers' posters. The user is only ever real footage of themselves.
- Margin type is real words about the video, spelled right; it's texture, so HyperFrames' "below floor", contrast and overlap notes on it are expected.

## What it can't do

- 9:16 only. Hair against a busy ground can need `--poly`; glass keeps the old ground's tint until `--gamma`/`--white` hide it.
- The face cut-out is a person model: hats, headphones and microphones touching the head usually stay, a chair back or a picture frame touching the head sometimes does too (hide it with `faceMask`, or put a layer over it).
- Tested on a Mac; written for Windows and Linux too, but not run there yet. If a step fails there, read the error, fix it on their computer and go on.

## Files

`scripts/eclipse.mjs` the one command · `facecam.py` the face in real colour · `live.py` black-and-white moving cut-out · `cutout.py` photo cut-outs · `find.py` Commons CC0/PD ·
`voice.py` Kokoro · `words.py` word times · `mix.py` bed + every effect in numpy · `template/comp` page, runtime `assets/eclipse.js`, Inter Tight, GSAP ·
`art/` cut-outs (CC0 / public domain, `CREDITS.txt`) · `assets/` face detector · `examples/` · `reference/`.

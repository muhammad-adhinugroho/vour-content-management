---
name: vlog-edits
description: "Vlog Edits: turns a vlog, day-in-my-life or travel video (a file, a YouTube link or a Google Drive link) plus the user's song into a 10-25 second cinematic vlog hook, 16:9 1080p, music only, every cut on the beat: a small typed title top left (ONE DAY TWO WHEELS), a REC camcorder overlay, the white glowing silhouette flash, picture-in-picture windows sliding in, one big tall gold serif place name on the drop (SINGAPORE), quick whips and a warm film grade. Local and free (numpy, OpenCV, ffmpeg, a small cut-out model), Windows, Mac and Linux, any AI agent. Use whenever the user says vlog edit, vlog hook, day in my life edit, travel edit, cinematic vlog intro, make me a vlog edit from this video, or gives vlog / travel footage and a song and wants a hook made from it."
---

# Vlog Edits

You (the AI agent) are the editor. The tools in `scripts/` do the heavy lifting: download, proxy, shot list and contact
sheets, beat grid, cut-outs, the compositor, the mix and a checker. **You make every creative choice by looking at the
contact sheets**: which moments, in which order, the title words, the place name, which shots get the white flash.

The look was learned frame by frame from Cedric Reiter's Instagram reel "The next station is" (a 10-second travel hook).
`reference/STUDY.md` describes it, `reference/GUARDRAILS.md` turns it into limits, `reference/guardrails.json` is what
`check` scores against. Read `reference/STUDY.md` once before your first edit.

Every command is `node <skill>/scripts/vlog.mjs <command> ...` where `<skill>` is the folder this file is in (the same on
Windows, macOS and Linux; put paths with spaces in quotes). Below, `vlog` means `node <skill>/scripts/vlog.mjs`.

## Where you might be running

- **A local computer (Mac, Windows, Linux):** the user can give a file path. Projects go in `~/Vlog Edits/<name>/` unless
  they say otherwise. When it's done, tell them the path of `out/final.mp4`.
- **A cloud session (for example Claude Code on the web from a phone):** there are no local files. Ask for a **YouTube link or a
  Google Drive link** (shared as "Anyone with the link") for the video, and a link or an ncs.io page for the song. Work in a
  folder in the session. When done, hand over the final file the way the app allows (attach / download link / commit), and
  keep `out/final_720p.mp4` (under 50 MB) ready for phones.

## 0. First time only

1. `vlog setup` until it prints **All set** (private Python + packages in `~/.vlog-edits`, the 15 MB person cut-out model,
   about 300 MB in total). If a line says MISSING, show the user the one command it prints (winget on Windows, brew on Mac,
   apt-get on Linux) and run it only after they say yes. Without a system ffmpeg it uses a bundled one.
2. `vlog selftest` (about a minute): prints **SELFTEST OK**.
3. Heavy steps (setup, get on a long video, matte, render) one at a time, so the computer stays usable.

## 1. Ask once, then work

You need: the video (file / YouTube / Drive / direct link), the song (file / link / ncs.io page) and the length (default
18 s; 10-25). Optional: the place name and title if they have one in mind. Ask in one message only if something is missing,
then don't stop to ask again. No song? Suggest a NoCopyrightSounds track (ncs.io): `song` takes the ncs.io page link and
writes the credit line to `MUSIC_CREDIT.txt`.

## 2. Footage: get it and look at all of it

```
vlog get "<video file or link>" "<project>"
```
It makes `work/proxy.mp4` (1080p, 30 fps), `work/shots.json` and `work/sheets/sheet_NN.jpg`: every shot (plus one thumbnail
every 3 s in long shots) numbered, with its **source time**, length, a motion bar, and a red **TEXT?** flag when it looks like
burned-in captions or a watermark. **Open every sheet** and note the moments you want by source time.

How to pick moments (the hook is the best 15 seconds of the whole video):
- **Motion first:** riding, walking, driving, trains, pans, pours, hands doing something. A static shot only if it is beautiful
  and short.
- **The vlogger:** shots where the person is seen (back, profile, walking away, arms out) are where the white flash goes;
  mark them with `*` when you pass them to `plan`. Don't use talking-to-camera shots.
- **Places:** streets, landmarks, signs, skylines, sunsets, transport, food and coffee details, the room at night.
- **Order = a little story:** start somewhere quiet (morning / leaving home), the drop on the widest moving shot of the place,
  then details and motion, end on a wide or a sunset.
- **Skip or crop any frame with burned-in captions, subtitles, watermarks or logos** (the TEXT? flag is a hint: always check
  with your eyes). Crop with the shot's `zoom` + `y` (zoom 1.15, y 0.42 pushes bottom captions out) or pick a clean second.
- Need a finer look? `vlog look "<project>" 412.0-416.0 --every 0.25` makes a sheet of that stretch.

## 3. Song: the strongest section, the drop

```
vlog song "<song file, link or ncs.io page>" "<project>" --length 18
```
It finds the tempo and beats (numpy, no librosa), the drops (bar where the energy and bass jump), and the best section: a
strong drop about **2.6 s after the start** (that's where the place name lands, like the reference at 2.67 s), with energy that
holds to the end. Look at `work/energy.png`. If you prefer another drop, run it again with `--drop <seconds in the song>` or
`--start <seconds>`. A good section starts on a quieter bar and drops hard; avoid sections that end in silence.

## 4. Plan

Draft it on the beat grid, then edit it:
```
vlog plan "<project>" --picks 425.5*,203.1,96.4*,... --title "ONE DAY|TWO WHEELS" --place SINGAPORE [--titles "ONE MORE|COFFEE@9.6"] [--sub "JUST HIT"]
```
- `--picks`: source seconds in play order, `*` = the vlogger is in the shot (gets the flash). Fewer picks than slots: the rest
  are filled with high-motion moments (check them!). The 1st pick after the intro picks is the **drop shot**: the plan prints
  which slot is at the drop.
- **Title** (2-4 words, two lines split by `|`, upper case, small line first): name the day from what the footage shows, in
  the spirit of "THE NEXT STATION IS": ONE DAY|TWO WHEELS, SLOW MORNING|IN TOKYO, NEXT STOP|LISBON, FIRST LIGHT|ON THE RIDGE.
  It types on letter by letter from 0.07 s and leaves on the drop.
- **Place name** (one word or two, the city / island / country the footage shows): tall gold serif, on the drop, behind
  the person, for about 1 s, then wiped off left to right.
- **Longer than ~16 s:** chain sections. Add a second title with `--titles "TEXT|TEXT@<edit second>"` on a strong bar near
  the middle, and (over ~20 s) a second place name or a reprise of the first on a new street.

Then open `plan.json` and make it yours (schema below): swap moments, set `speed` (1.0-2.0) for slow shots, set `zoom/x/y`
to frame the person or crop captions out, move a flash to the shot where the person is big and clear, set window corners away
from the subject. Keep every cut on `work/beats.json` beats (or half beats).

## 5. Render, mix, check (max 3 rounds)

```
vlog matte  "<project>"        # cut-outs for every flash + the place-name shot (only what the plan needs)
vlog render "<project>"        # work/picture.mp4   (quick look first: vlog render "<project>" --frames 0,40,78,80,82,95)
vlog mix    "<project>"        # out/final.mp4 + out/final_720p.mp4
vlog check  "<project>"        # out/check.md + out/sheet.jpg
```
**Open `out/sheet.jpg`** (6 frames a second) and `out/check.md`. Look for: a frame with captions/watermarks (re-pick),
a flash with no clear person or a bike/chair glowing (move the flash or set a smaller `zoom`), the gold name over the face
instead of behind the person (choose a shot where the person stands in the middle third), a window covering the subject
(change `corner`), a shot that is too dark or repeats. Fix the biggest problem, run matte (only if flashes or place names
moved) + render + mix + check again. **At most 3 rounds**, then deliver and say honestly what still misses.

## Guardrails (from the measured reference; `reference/GUARDRAILS.md` has the evidence)

| What | Range | Where it comes from |
|---|---|---|
| Cuts | 1.45-1.9 per second, shots 0.29-1.07 s, median 0.43-0.64 s | 16 story changes in 10.07 s, shots 0.37-0.90 s, median 0.53 |
| White silhouette flash | 5.9-8.1 per 10 s, 3-5 frames each, 0.4-3.15 s apart, 6-11.5 % of frames | 7 white events, 29 white frames of 302 |
| Windows (picture-in-picture / tiles) | 2.8-4.2 runs per 10 s, 0.16-2.85 s each, 22-46 % of time, 17-40 % of the width | opening tile cascade 0-2.67 s, square stutter, closing mosaic |
| Title | 1.8-3.2 s, top left (x 7.5-10 %, y 20-25 %), ~22 % wide | 78 frames, 432 x 100 px block |
| Place name | 1 per title section, 0.8-1.2 s, 50-57 % of the height, on the drop (0-1 frame off) | 29 frames incl. exit, 1682 x 579 px, gold #f6b808 |
| Whips | 1.8-3.2 per 10 s | car pass + building whip + tilt |
| Effects vs clean | 40-62 % of time with an effect | 53 % in the reference |
| Beat | 60 %+ of cuts within 50 ms of a beat or half beat | cuts follow the drum grid after the drop |
| Sound | 3-7.5 hits per second (music + effects), -14 LUFS (+-1), true peak under -1 dBTP | 5.6 attacks/s, -14 LUFS |

## plan.json

Times are **seconds of the edit** except `src` (seconds of the source video). A shot lasts until the next shot's `t`.
```json
{
 "length": 18.0, "fps": 30, "size": [1920, 1080],
 "song": {"start": 76.83, "bpm": 146.0, "drop_in_edit": 2.63},
 "shots": [
  {"t": 0.0,  "src": 664.86, "speed": 1.0, "zoom": 1.04, "push": 0.03},
  {"t": 0.41, "src": 447.28, "speed": 1.35, "zoom": 1.1, "x": 0.5, "y": 0.45, "person": true},
  {"t": 0.82, "src": 26.83,  "speed": 1.2, "person": true},
  {"t": 1.23, "src": 132.37, "speed": 1.1, "person": true},
  {"t": 1.64, "src": 412.81, "speed": 1.05},
  {"t": 2.06, "src": 410.20, "speed": 1.0, "person": true},
  {"t": 2.63, "src": 565.70, "speed": 1.2, "zoom": 1.08, "person": true},
  {"t": 3.46, "src": 577.78, "speed": 2.0}
 ],
 "titles": [{"text": "ONE DAY|TWO WHEELS", "at": 0.07, "end": 2.63},
            {"text": "ONE MORE|COFFEE", "at": 9.45, "end": 11.9}],
 "places": [{"text": "SINGAPORE", "at": 2.63, "end": 3.46, "behind": true, "exit": "wipe"}],
 "flashes": [{"at": 0.82, "frames": 4}, {"at": 2.63, "frames": 4}],
 "windows": [{"at": 0.1, "end": 0.41, "kind": "tiles"},
             {"at": 0.48, "end": 0.82, "kind": "tiles"},
             {"at": 5.4, "end": 5.8, "kind": "slide", "corner": "br", "size": 0.3}],
 "whips": [{"at": 3.46, "dir": "right", "frames": 8}],
 "rec": {"on": true, "sub": "JUST HIT", "start": 0.23, "timecode": true},
 "grade": {"warm": 1.0, "sat": 1.28, "exposure": 1.0, "contrast": 1.0, "vignette": 0.075},
 "sfx_auto": true, "sfx": [{"at": 7.2, "name": "shutter_3", "db": -12}], "sfx_mute": []
}
```
- **shots**: `t` cut time, `src` source second, `speed` (1 = real time; 1.2-2.0 makes slow vlog footage snappy), `zoom`
  (>=1, crop in), `x`/`y` (0-1, where to crop toward), `push` (slow zoom over the shot, 0.03), `person` (for you; the flash
  uses the cut-out either way), `grade` (per-shot override, e.g. `{"exposure": 1.1}` for a dark shot).
- **titles**: `text` with `|` between the small top line and the big bottom line; `frames_per_letter` (default 1).
- **places**: `text`, `at`/`end`, `behind` (person in front of the letters), `exit` `wipe` | `fade` | `cut`, `y` (0.5),
  `height` (0.54 of the frame), `width` (max 0.88).
- **flashes**: `at` must be a cut (a shot's `t`): the incoming shot's person glows white for `frames` frames (2 before the
  cut, the rest after). `stutter: true` makes it blink.
- **windows**: `kind` `tiles` (the next shot builds up in pieces over the frame, the opening cascade) or `slide` (a small
  window of the next shot slides in from the side into a `corner`: `br` `bl` `tr` `tl` `l` `r`, `size` 0.17-0.4 of the
  width). `end` should be the next cut; `shot` (index) to show another shot.
- **whips**: `at` a cut, `dir` `right` `left` `up` `down` `in` (zoom), `frames` 6-10.
- **rec**: the camcorder overlay: thirds grid, plus marks, corner brackets, REC, a pulsing red dot, timecode; `sub` a tiny
  line above REC (2-3 words, optional), `x`/`y` to move it.
- **grade**: `warm` 0-1 (cool lifted blacks + amber highlights), `sat`, `exposure`, `contrast`, `vignette`.

## Sound rules

- **Music only, no voice.** The user's song is the bed; never use the vlog's own audio or music.
- The sound kit in `assets/sfx` is the skill author's own recordings: camera **shutters** on flashes and every other plain
  cut, **flash** under the white figure, **tick**s for the typing and the windows, a **beep** when REC appears, a soft **sub**
  on the place name, a **whip** at -26 dB (short and quiet: never a loud whoosh). `sfx_auto: true` places them from the plan;
  add or mute with `sfx` / `sfx_mute`.
- Never generate, synthesise or download other sound effects.
- Mixed to about -14 LUFS with true peaks under -1 dBTP; the music fades out over the last 0.6 s.
- NCS songs: put the credit from `MUSIC_CREDIT.txt` in the video description.

## Deliver

`out/final.mp4` (1920x1080, 30 fps, H.264 + AAC) and `out/final_720p.mp4`. Tell the user: the length, which moments you used
(by source time), the title and place name, the song section, the check score, the NCS credit if any, and anything that
still misses. Vertical 9:16: set `"size": [1080, 1920]` (or `plan --vertical`) and re-render; it crops each shot to the
middle (use `x` to follow the subject).

---
name: gym-edits
description: "Gym Edits: turns workout footage (a video file, a YouTube link or a Google Drive link) and a song the user picks into a 20-30 second music-only gym edit, 16:9 1920x1080 (9:16 optional): the lifter cut out in colour in front of a band with one huge red word (DISCIPLINE or a word that fits), flickering black-and-white gym footage behind him on the beat, the white glowing silhouette flash as the main transition, vertical and diagonal strips, side panels, the rise / clone effect, stepped wipes, a motion-blur whip, a teal-green grade with crushed blacks and warm skin, camera shutters and flickers on the cuts, every cut on a beat. Runs locally for free on Mac, Windows or Linux (also a cloud session), with any AI agent. Use whenever someone says gym edit, gym hook, workout edit, discipline edit, phonk gym edit, motivation edit, fitness edit, or 'make me a gym edit from this video'."
---

# Gym Edits

A 20-30 s gym motivation edit from the user's workout footage and the song they choose: the lifter stays in colour, cut out, in
front; black-and-white gym footage flickers behind him on the beat; every new lift arrives as a white glowing silhouette.
You make the creative choices by LOOKING at contact sheets; the tools do the heavy lifting (cut-outs, beat grid, compositing,
mixing, measuring). Read `reference/STUDY.md` (the look, frame by frame) and `reference/GUARDRAILS.md` (the limits) before planning.

- `GYM` = `node "<this skill folder>/scripts/gym.mjs"` (the folder that holds this SKILL.md). One command, the same on Windows, Mac
  and Linux. Never write .sh or .bat files for this skill. On Windows use PowerShell and quote every path.
- Projects go in `~/GymEdits/<name>/` unless the user says otherwise (`P` below). Tools live in `~/.gym-edits`.
- One heavy step at a time (get, matte, render): the user's computer may have 8-16 GB of memory.

## Where you might be running

- **A local computer** (Mac, Windows, Linux): the user can give file paths, YouTube links or Google Drive links.
- **A cloud session** (for example a coding agent on the web, started from a phone): there are no local files. Ask for a
  YouTube link or a Google Drive link ("Share -> Anyone with the link") for the footage, and a song link (ncs.io page, Drive or
  YouTube). When the edit is done, give the user the final file the way their app allows (download / attach), and keep the 720p
  copy `out/final_720p.mp4` (well under 50 MB) ready for chats and phones. No GPU is needed.

## Before the first edit

`GYM doctor`. Anything MISSING: `GYM setup` (its own Python in `~/.gym-edits/venv`, the 15 MB cut-out model; about 200 MB once;
ends with "All set"). Missing ffmpeg: setup falls back to a private copy, but the install line it prints is better
(Windows `winget install Gyan.FFmpeg`, Mac `brew install ffmpeg`, Linux `sudo apt-get install -y ffmpeg`): run it only after the
user says yes; on Windows open a NEW terminal after installing. Missing Python 3.10-3.13 or Node: same, with the line it prints.
Then once: `GYM selftest` must print **SELFTEST OK** (one to three minutes).

## What you need from the user (one message, then don't ask again)

1. **The workout footage:** a video file, a YouTube link or a Google Drive link. Their own training, or footage they have the
   right to use. Longer is fine (a 15-minute video is normal): you will pick the moments.
2. **The song:** a file, or a link (ncs.io song page, YouTube, Drive, a direct mp3). If they have none, suggest a NoCopyrightSounds
   track (ncs.io, free for YouTube with the credit line; phonk works best) and let them choose.
3. Optional: the word (default DISCIPLINE; one word, e.g. GRIND, FOCUS, RELENTLESS, UNBROKEN), the length (default 24 s),
   vertical 9:16 instead of 16:9.

## The method: study -> guardrails -> plan -> render -> score and fix (at most 3 rounds)

The study and the guardrails are already done (`reference/`); you apply them. Steps:

1. **Footage:** `GYM get <file or link> P` -> `P/work/proxy.mp4` (1080p30 working copy), `P/work/shots.json` and contact sheets
   `P/work/sheets/shots_01.jpg ...` (every cell = one shot: three frames, its number, its source times). **Open and look at every
   sheet.** Long source? `--from 60 --to 600` keeps only that part.
2. **Pick the lifts** (write down 15-30 shot numbers, in the order you want them):
   - Only training: no talking-to-camera shots (a person facing the lens at a desk or a mic), no frames with burned-in titles,
     captions, set labels, logos, study screenshots or subtitles. If a good lift has text in one corner, keep it and crop the
     text out later with `zoom` + `center`; if the text is across the middle, skip it.
   - The FIRST pick is the hook: a strong rear or side angle of a big lift, the person whole and well lit, the rep going for 3 s.
   - Shots that will carry a white flash or a device behind the lifter need a clearly visible person (half the frame high or
     more). Close details (a plate, a grip, chalk, a dumbbell rack) are great clean shots between them.
   - Variety: alternate angles (rear / side / low / close), light and dark, slow-motion reps; a locked-off camera for the clone.
   - Check doubtful ones: `GYM look P --shots 12,40,57` (8 frames across each) or `GYM look P 612.4,630.1` (frames at seconds of
     the proxy). Note the second where each rep looks best: that becomes its in-point (`12@613.2`).
3. **Song:** `GYM song <file or link> P --length 24` -> `P/work/beats.json` (tempo, every beat, downbeats, accents) and
   `P/work/energy.png`. It picks the section that hits hardest (loudest, most bass and attacks, no break inside) and starts it so
   the first downbeat lands at 0.1 s. **Look at energy.png:** the red block must sit on the drop / the hardest part, not on an
   intro or a break. If not, rerun with `--start <seconds>` (one of the grey "next best" starts, or your own). If the tempo is
   halved or doubled (a phonk song reported at 70 BPM), the grid still works; cuts land on half beats. A song page from ncs.io also
   writes `P/MUSIC_CREDIT.txt`: give that text to the user for their description.
4. **Plan:** `GYM plan P --shots 12@613.2,40,57,... --word DISCIPLINE` writes a DRAFT `P/plan.json`: your shots in your order laid on
   the beat grid with the reference rhythm (hook with the title, then flashes, strips, bands, panels, clones, a stepped wipe,
   the closing band). Then read it and make it yours (schema below): put the best lifts on the flashes and devices, move
   in-points to the strongest moment of each rep, set `zoom`/`center` to crop text or tighten on the person, swap a device to a
   shot where it reads better. Keep every `at` on a beat (`"b12"`) or half beat (`"b12.5"`).
5. **Cut-outs:** `GYM matte P` (about 0.04 s a frame on a laptop CPU). It prints how much of each shot is person and draws
   `P/work/sheets/matte.jpg` (each shot's cut-out over red). **Look at it:** a flash or a device on a shot with a broken or empty
   cut-out shows nothing; move the effect or the shot. If the video model loses the person on your footage, `GYM matte P --model
   birefnet` (slower, 224 MB download).
6. **Render, mix, check:** `GYM build P` (= render + mix + check; `GYM render P --preview` for a fast half-size look first).
   Results: `P/out/final.mp4`, `P/out/final_720p.mp4`, `P/out/CHECK.md`, `P/out/sheet.jpg` (every 10th frame), `P/out/cuts.jpg`
   (around the first cuts). Single frames of the plan without a full render: `GYM render P --frames 90,120,300` -> `P/work/frames/`.
7. **Score and fix, at most 3 rounds:** read CHECK.md and LOOK at sheet.jpg and cuts.jpg. Fix FAILs first (pacing, then flashes,
   then sync, then sound, then the look); WARNs when the sheet agrees. Look for: text or logos that survived, a talking head,
   flashes with no visible silhouette, the word hidden behind the lifter (move `center` so he covers less of it), plates that are
   all the same, a grade that is too dark (`"grade": {"exposure": 0.15}`) or too green (`"teal": 0.8`). Edit plan.json, `GYM build P`
   again. Stop when it passes and looks right; say honestly what still misses.
8. **Deliver:** `P/out/final.mp4` (and the 720p copy), plus the music credit if there is one. Say in one line what the edit shows.

## plan.json

Times (`at`): a number = seconds of the edit; `"b12"` = beat 12 of the section (beat 0 = the first downbeat, at 0.1 s);
`"b12.5"` = half way to beat 13; `"f90"` = frame 90. Shots run until the next shot starts; the last one runs to `length`.

| Field | Meaning |
|---|---|
| `length` | seconds, 20-30 (the song section length from beats.json; the draft sets it) |
| `lead` | black frames at the start (3) |
| `word`, `word_color` | the red word (one word, capitals) and its colour (`#DE171A`) |
| `song.start` | where the section starts in the song, seconds (from beats.json; change with `song --start`, then `plan --force`) |
| `grade` | `teal` 0-1.2 (green-teal strength), `warm_skin` 0-1.5, `exposure` stops (-0.5..0.5), `contrast` (0.8-1.2), `desat` (0-0.3) |
| `shots[]` | `at`, `src` (in-point, seconds of work/proxy.mp4), `speed` (1 = as filmed; 0.5 = half speed), `zoom` -> `zoom_to` (slow push across the shot), `center` [x, y] 0-1 of the source (where the crop sits), `edge` "left"/"right" (soft dark blur on that edge), `flash` (frames of white silhouette BEFORE this shot shows, 3-7), `bridge` (frames of colour cut-out over the old shot after the flash, 0-2), `mirror`, `label` (your note), `grade` (per-shot override) |
| `devices[]` | `type`, `at`, `frames`, options: `title` (the band + word, once, in the hook), `flicker` (`word`: true/false), `vertical` (`from`: "right"/"left"), `diagonal` (`dir`: 1/-1, `pivot`: true), `panels`, `rise`, `steps` (ends on the next cut: `at` = next cut minus `frames`), `border`, `whip` (`dir`), `focus`, `outro` (the last 18-29 frames) |
| `pool` | extra source ranges `[[from, to], ...]` (seconds of the proxy) for the B&W plates; by default the plates come from your shots |
| `sfx` | `"auto"` (the sound rules below), `"none"`, or your own list `[{"sound": "shutter_2", "at": "b12", "db": -12}]`; `sfx_extra` adds to auto |

A full worked example (a 21 s edit at 145 BPM; `examples/plan.example.json` is the complete plan of a real 24 s test edit):

```json
{
 "version": 1, "fps": 30, "size": [1920, 1080], "length": 21.02, "lead": 3,
 "word": "DISCIPLINE", "word_color": "#DE171A",
 "song": {"start": 25.976, "bpm": 145.0},
 "grade": {"teal": 1.0, "warm_skin": 1.0, "exposure": 0.0, "contrast": 1.0, "desat": 0.12},
 "shots": [
  {"at": "f3",   "src": 340.12, "speed": 1.0, "zoom": 1.18, "zoom_to": 1.25, "center": [0.45, 0.31], "edge": "left", "label": "rear raise, the hook"},
  {"at": "b7",   "src": 333.95, "zoom": 1.04, "zoom_to": 1.10, "flash": 3, "bridge": 2, "label": "front raise"},
  {"at": "b8.5", "src": 277.02, "zoom": 1.10, "zoom_to": 1.03, "flash": 4, "label": "overhead extension"},
  {"at": "b10",  "src": 223.48, "flash": 4, "label": "step-up"},
  {"at": "b11.5","src": 141.12, "zoom": 1.15, "zoom_to": 1.22, "center": [0.52, 0.47], "edge": "right", "label": "hinge, vertical strip"},
  {"at": "b14",  "src": 666.12, "zoom": 1.02, "zoom_to": 1.12, "label": "curl, whip + two diagonals"},
  {"at": "b18",  "src": 624.35, "label": "profile, panels"},
  {"at": "b20",  "src": 654.28, "label": "wide curl, the clone"},
  {"at": "b21.5","src": 418.02, "flash": 4, "label": "sled"},
  {"at": "b23",  "src": 459.52, "flash": 3, "label": "low angle"},
  {"at": "b24.5","src": 605.12, "label": "drive, stepped wipe out"},
  {"at": "b26",  "src": 147.20, "zoom": 1.06, "label": "grip close-up, pivot band"},
  {"at": "b29",  "src": 529.11, "flash": 6, "label": "row"},
  {"at": "b31",  "src": 511.52, "flash": 5, "label": "incline press"},
  {"at": "b33",  "src": 315.50, "zoom": 1.23, "zoom_to": 1.16, "center": [0.45, 0.39], "flash": 6, "label": "rear raise again, the end"}
 ],
 "devices": [
  {"type": "focus",    "at": "f3",   "frames": 2},
  {"type": "title",    "at": "b0.5", "frames": 73},
  {"type": "vertical", "at": "b11.5","frames": 31, "from": "right"},
  {"type": "whip",     "at": "b14",  "frames": 3, "dir": 1},
  {"type": "diagonal", "at": "b15",  "frames": 21, "dir": 1},
  {"type": "diagonal", "at": "b16.5","frames": 21, "dir": -1},
  {"type": "panels",   "at": "b18.5","frames": 15},
  {"type": "rise",     "at": "b20.5","frames": 14},
  {"type": "steps",    "at": "f303", "frames": 10},
  {"type": "diagonal", "at": "b26.5","frames": 22, "pivot": true},
  {"type": "outro",    "at": "f606", "frames": 25}
 ],
 "pool": [[612.0, 614.5]],
 "sfx": "auto"
}
```

## Guardrails (from the measured study; `check` tests all of them)

Per second, per 10 s or share of screen time, so they scale to any length. Full table with sources: `reference/GUARDRAILS.md`.
- Hook: 2-4 black frames, then ONE shot held about 3 s (78-103 frames) while the title band opens behind the lifter; the word is
  on screen once, 60-85 frames, ending before the first flash.
- Lead shots after the hook: shortest 10-16 frames, median 15-24, longest 30-56; 1.0-1.6 real cuts a second.
- White flashes: 4.7-6.9 per 10 s, 3-7 frames each, starts 15+ frames apart, 11+ frames of no white between two. Three in a row
  right after the hook, then spread, then three close together near the end.
- 50-69% of frames carry an effect, 30-50% are clean graded footage; B&W footage on screen 30-53% of the time, but the whole frame
  B&W at most 2.5% (the lifter stays in colour).
- At most two effects stacked; 3 plain frames or a new shot between two independent effects.
- Each device per 10 s / frames: vertical 0.45-1.15 / 24-36, diagonal 1.0-2.4 / 17-26, panels 0.45-1.2 / 12-23, rise 0.4-1.1 /
  10-21, steps 0.3-1.2 / 8-14, whip 0.45-1.6 / 2-6, outro once / 18-29. B&W plates change every 2-4 frames.
- Every cut and device start within 1.5 frames of a beat or half beat.
- Sound: 1.0-2.2 placed effects a second, about -14 LUFS, true peak under -1 dBTP; grade around luma 68, contrast 59, saturation .37.

## Choosing the 20-30 s of the song

The hardest part: the drop or the chorus with the full beat, bass in, no breakdown inside. `song` scores every downbeat start by
loudness, bass and attack density and penalises a quiet stretch inside; check `energy.png` with your eyes. The edit ends one beat
after a bar line so the last hit is heard. 24 s is a good default; never over 30.

## Sound rules (`"sfx": "auto"`)

Music only, no voice, no original camera sound. The user's song carries the edit. On top, at frame-accurate times, from the
kit in `assets/sfx` (real camera shutter recordings, a flash, a static flicker, a glitch, a tick):
- a camera shutter on every cut; louder on the white flashes, with the flash sound under it;
- the static flicker on the title, flicker, strips and the closing band;
- a charge (the static, swelling) into the big transitions: out of the hook and into the last shot;
- a run of shutter clicks on the four steps of a stepped wipe; taps on pop-ons (panels, clones);
- about 1.5 placed sounds a second, with rests. **Never a whoosh or whip sound** (the whip is picture only).

## Files

- `scripts/gym.mjs` the CLI; `scripts/*.py` the tools (get, look, song, plan, matte, render, mix, check, fetch, timeline).
- `reference/STUDY.md`, `GUARDRAILS.md`, `guardrails.json` the measured look and the limits. `examples/plan.example.json`.
- `assets/fonts/Anton-Regular.ttf` (SIL OFL, `assets/fonts/OFL.txt`), `assets/sfx/*.wav` the sound kit.

---
name: vour-adaptive
description: >-
  One editing style that stages every sentence by what it means. Two modes: talking head (one take of
  the creator's face) and screen + hands (one camera file of desk, monitor and hands with the voice on it).
  Built for tech content in Indonesian, and for any language the speaker uses (detected, never translated). The agent reads the transcript and picks a register per beat by
  meaning (face, screen, graphite for steps, lightbox for a product, canvas for proof), while one accent,
  one type system and one word-by-word talking-head caption keep it reading as a single film. One
  HyperFrames composition, one render, 9:16 or 16:9, outputs final.mp4 and final-wa.mp4 at -14 LUFS.
  Retention rules are checked before and after render. Use when the user says "vour adaptive",
  "adaptive edit", asks for the Vour Adaptive style, or wants a reel or video edited where the visual
  staging changes with the meaning of each line.
---

# Vour Adaptive: one style, register chosen per beat

Each beat of the transcript gets a **register**: a way to stage that line. The agent chooses it from the
meaning (a list, a product, a proof, the speaker alone, the real screen), writes it into the plan, and the
user can override it. The accent colour, heading font and caption look never change, so the video stays one film.

Everything runs through one CLI: `node ~/.claude/skills/vour-adaptive/scripts/va.mjs <command> <video dir> ...`
(the skill is symlinked into `~/.claude/skills` by `scripts/relink-skills.mjs`). Reference per register:
`reference/registers.md`. Reel length, caption and CTA rules also follow `video-skills/faceless-reel/references/retention-rules.md`.

## Pipeline

```bash
VA="node $HOME/.claude/skills/vour-adaptive/scripts/va.mjs"
$VA new    <video dir> --mode talk --format v --take <take.mp4> [--screen <screen.mp4>] [--face-x 0.5] [--force]
$VA reframe <video dir>                       # after changing plan.format or plan.faceX: re-frame the take, then build
$VA words  <video dir>                        # work/tx/words.json (word timings); detects the language, writes plan.lang
$VA objects [word ...]                        # 3D objects ranked for the words a line uses; no words: the whole catalog
# read work/tx/words.json, write the beats into <video dir>/comp/assets/plan.js (see Planning)
$VA matte  <video dir>                        # speaker cut-out, only needed for lightbox beats with a cut-out
$VA build  <video dir>                        # validate, normalise for the format, write PLAN.md and work/cues.json
$VA snap   <video dir> 0.5,3,7.5,12           # HyperFrames stills at those seconds: work/snap/at-<t>s.png
$VA finish <video dir>                        # strict build, render, mix, retention report
$VA check  <video dir>                        # build without writing + check of out/final.mp4 when it exists
$VA render <video dir>                        # strict build + render only: work/picture.mp4
$VA selftest [project dir]                    # synthetic take through new, build, snap; fails on a blank still or a wrong caption
```

1. `new` copies the template into `<dir>/comp`, makes `work/aroll.mp4` and `work/voice.wav` from the take, writes
   `plan.js` from the template's 20 s example, with the real `dur`, `format`, `mode`, `faceX` and media paths
   (the example beats stay until you replace them). It refuses to
   overwrite an existing `comp/` without `--force`. A 16:9 take used for `--format v` is cropped centred on
   `--face-x` (0 to 1), never squeezed. In `screen` mode the take is also the screen source. The original take is
   kept in `work/source/` for `reframe`. Right after `new`, `snap` a face moment and check the face sits in the
   frame; if not, set `plan.faceX` (0 left, 1 right) and run `reframe`.
2. `words` transcribes `work/voice.wav` with VourEditor's `transcribe.py`. Run it **without** `--language`: the language is
   detected (`work/tx/lang.json`), printed, and written to `plan.lang` (the only field `words` writes). Pass `--language`
   (or `EDIT_LANG`) only when the user names the language: forcing the wrong one makes the ASR translate the speech.
   ASR mishears product names: fix `work/tx/words.json` by hand, keeping the timings.
3. Plan: replace the example beats and caps (below). The example plan ends at 20 s; yours must end at `dur`.
4. `matte` cuts the speaker out for every lightbox beat with `subject: 'cutout'` (the default in `talk` mode), and
   writes `beat.fg` into `plan.js`. Skipped in 16:9 and in `screen` mode.
5. `build` is the validation loop: run it after every plan edit and fix what it prints before going on.
6. `snap` shows what each beat looks like. Look at the PNGs (first frame, each register change, the CTA)
   before rendering; never render blind. `check` is a no-write `build` that also checks `out/final.mp4` when it exists.
7. `finish` runs a strict build (a missing canvas image is a warning in `build` but an error here; a missing SFX file is checked only by `render` and `finish`),
   `hyperframes render` (the picture plus the composition's own sound, see below), `mix_dual.py` (`out/final.mp4` + `out/final-wa.mp4`, -14 LUFS, from `work/voice.wav` + `work/cues.json`; it takes only the picture's video stream) and the measured render
   check, then prints a summary and writes `work/retention.json`. `render` stops after `work/picture.mp4`.
8. `selftest` builds a synthetic take, runs `new`, `build` and `snap` on every beat, and fails on a blank still. It also
   snaps one moment inside a caption chunk per register and fails unless talking registers show the caption with one
   font, size, colour and position and no box, and stage registers show none (read from the page in HyperFrames' Chrome).
   Run it after touching the template. `VA_DRY=1` makes `words`, `matte`, `render` and `finish` print the
   command they would run instead of running it.

## The plan file is the source of truth

`<video dir>/comp/assets/plan.js` is data only (`export const PLAN = {...}`, JSON-compatible): `format`, `mode`,
`target`, `accent`, `dur`, `faceX`, `media`, `beats[]`, `caps[]`, `cta`. Edit that file, then `build` (after
changing `format` or `faceX`, `reframe`, which builds too).

- Derived, never edit: `comp/assets/plan.resolved.js` (normalised plan the page renders), `PLAN.md` (readable
  table), `work/cues.json` (SFX cue sheet), `comp/index.html` size, clip tags and its sound block (between
  `<!-- va:audio -->` markers: the voice, `assets/media/voice.wav`, and one `<audio>` per SFX cue, `assets/sfx/<file>`, so
  the HyperFrames preview and any HyperFrames render carry the SFX). `build` regenerates all of them.
- Only `new`, `matte` and `words` write `plan.js` (`matte` sets `beat.fg`, `words` sets `plan.lang`, each leaving the rest byte for byte).
- **Override a register**: change that beat's `register` in `plan.js` (add the fields the new register needs,
  see `reference/registers.md`), then `build`. The user can ask in chat; the agent edits the file.
- Beat shape: `{on, off, register, lead?: [[word,t]], keyword: [[word,t]], obj?, asset?, list?, subject?, fg?, face?, sfx?}`.
  `obj` is an id or an alias from the object table below (`people` becomes `circle`); `build` writes the real id.
  `caps` is `[{on, off, words: [[word, t, 'k'?]]}]` (`'k'` marks the accent word); `cta` is `{on, off, text}` or `null` (only the speaker's own call to action).

## Meaning to register

| The line means | Register | Status |
|---|---|---|
| the speaker carries it alone, hook, opinion, CTA | `face` | ready |
| the real thing on the real screen, hands visible | `screen` | ready |
| steps, structure, "ada 3 hal", relations | `graphite` | ready (9:16 and 16:9) |
| a product, feature, UI demo | `lightbox` | ready (9:16 only) |
| story, proof, quote, data, real photo or screenshot | `canvas` | ready (9:16 and 16:9) |
| screen flow, design, workflow, "agent builds X" | `storyboard` | not yet (phase 3), use `canvas` for now |
| problem, threat, twist, warning | `eclipse` | not yet (phase 2), use `canvas` for now |
| concept, psychology, "kenapa otak..." | `cortex` | not yet (phase 3), use `graphite` for now |
| aspiration, promise, big headline | `amethyst` | not yet (phase 3), use `graphite` for now |

Choose by meaning, never to rotate for variety. A phase 2 or 3 register in the plan fails `build` with a message
naming the phase and a replacement.

## Planning rules

- **The speaker's language, verbatim.** Every caption, title (`lead`), keyword, list card and the CTA is in the
  speaker's language (`plan.lang`), and captions, titles and keywords are the speaker's own words taken verbatim from
  `work/tx/words.json`. Never translate, never paraphrase into another language. `build` warns for every on-screen word
  not in the transcript (`on-screen word "X" at beat N is not in the transcript`).
- **Choose the object by what the speaker means**, not by its id: `circle` is three people figures (people, mental,
  relationships), `lens` is a camera lens. Run `va objects <keyword>` when unsure; `build` warns when another object
  fits the beat's words clearly better (`beat 2: "mental" suggests people (circle: three people figures), not lens`).

- **Beats are contiguous**: the first starts at 0, each `on` equals the previous `off`, the last `off` equals `dur`.
  Cut on speech pauses from `words.json`, one idea per beat. `on` is a little before the first word.
- **Same register at most 8 s in a row**; if a line needs longer, alternate with `face` or `screen`.
- **Talk mode**: face share 30 to 50 % of runtime (counted as `va matte` cuts: `face` beats, lightbox beats whose `subject` is `'cutout'` (the default in `talk` mode),
  and half of a canvas `face: true` beat). The
  face is the anchor. Beats on `screen` need `media.screen` (`new --screen`); without it never plan one.
- **Screen mode**: open and close on `screen`, concept registers in between. The checker warns
  (`screen mode should open on "screen"` / `should close on "screen"`; the closing beat is the last one starting before the CTA).
- **Frame 0**: `beats[0].on = 0`, a `keyword` (the hook word) and a hero (`face`, `screen`, or a beat with `obj` or `asset`).
- **First cut at or before 1.5 s** (`beats[0].off`). Then a new beat every 2 to 4 s (target 2.5+ cuts per 10 s).
- **`lead + keyword` at most 6 words** per beat, and at most 6 words in each caption chunk.
- **`sfx: 'auto'` on every register change** (every beat whose register differs from the previous one). The file is
  the register default (`reference/registers.md`); a filename from the 71 SFX PACK overrides it.
- **CTA only when the speaker asks.** `plan.cta` exists only if the speaker says a call to action ("comment below", "follow for more", "link in bio"), with their own words as `cta.text`, timed where they say it, its pill at most 1.5 s. Never write one yourself: no CTA in the speech means `cta: null`. `build` fails on a CTA whose words are not in the transcript.
  Never "Follow for more", "like", "subscribe".
- **Light/dark flips** (3 or more) are a target the checker reports as a warning until `eclipse` lands in phase 2.
  Do not fake them.
- **Never trim the take.** The plan covers the whole take. A 9:16 reel for TikTok/Reels must be 18 to 21 s: when the
  take is longer, propose a cut-down to the user (which lines to drop) and wait; do not cut it yourself.
  `target: 'long'` or `format: 'h'` has no length rule.
- Captions: write `caps` from `words.json`, 2 to 5 words per chunk, the keyword marked `'k'`. They should cover at least
  60 % of the runtime (a warning otherwise, also for empty `caps`). Write them for the whole take: the runtime shows them
  only on talking registers (`face`, `screen`, the speaker half of `canvas` `face: true`); on stage registers the
  headline carries the words.

## Retention checks

Hard errors fail `build`, `render` and `finish`:

- first cut over 1.5 s; frame 0 without a hero or face plus a hook keyword
- more than 6 words on screen (a beat's `lead + keyword`, or one caption chunk)
- a register change without `sfx` on the new beat
- a CTA the speaker never said (its words are not in the transcript), or a CTA pill longer than 1.5 s
- `target: 'reel'` with `format: 'v'` and `dur` outside 18 to 21 s
- measured on the render by `finish` and `check`: a run of more than 2 uniform frames (a black or flat gap at a wipe)

Warnings only (printed, never fail): light/dark flips under 3, cuts per 10 s under 2.5, one register over 8 s in a
row, face share outside 30 to 50 % in `talk` mode, a `screen` mode plan that does not open or close on `screen`,
captions covering under 60 % of the runtime, measured first cut over 1.5 s. `finish` prints the plan and
measured numbers and writes `work/retention.json`.

Other plan errors that `build` reports: beats overlap or leave a gap, unknown register or object, a `screen` beat
without `media.screen`, a canvas beat without an `asset` under
`assets/media/`, a `list` with more than 3 items, a `media.take`, `media.screen` or `fg` path outside `assets/media/`
(these go into `index.html`; `build` HTML-escapes them), a `talk.mp4` that does not match `plan.format`.

## 3D objects (`obj` for `graphite` and `lightbox`)

**Strict: the object shows what the speaker says.** A viewer must see at once why the object is there. Choose it from
the words of the beat (run `va objects <word>`): "habits" → `checklist`, "aware" → `aware`, "mental"/"mind" → `brain`,
"people"/"friends" → `circle`, "AI" → `neural`, "bitcoin" → `coin`. `build` fails when an object matches none of the
beat's words (keyword, lead, captions spoken during it); set `objReason` on the beat only when the speaker's context
makes the link obvious. When no object fits, leave `obj` out: graphite and lightbox then show a text card (big title,
keyword), which beats an unrelated object. Topic kits for AI, crypto and tech are below; each model acts out what it is
(keys press, coins spin, candles grow).

Generated from `lib/object-catalog.mjs` (full table with meanings: `reference/registers.md`; ranked: `va objects <word>`).

<!-- objects:catalog compact, generated: do not edit by hand -->
`terminal` terminal window · `browser` browser window · `chip` CPU chip · `server` server rack · `database` database cylinders · `lock` padlock · `chain` two chain links · `mic` studio microphone · `habits` round dial with dots · `circle` three people figures · `globe` desk globe · `lens` camera lens · `tag` price tag (graphite only) · `calendar` flip calendar (graphite only) · `phone` phone with a view counter (graphite only) · `folders` four file folders (graphite only) · `tiles` three app tiles (graphite only) · `clock` alarm clock (graphite only) · `card` payment card (graphite only) · `eyes` app icon with glowing eyes (graphite only) · `free` FREE price tag (graphite only) · `checklist` weekly habit tracker · `aware` bust with a halo ring · `brain` brain · `eye` single eye · `neural` neural network · `robot` robot head · `chat` chat bubbles · `sparkle` sparkle star · `coin` coin with a ₿ glyph · `diamond` crystal octahedron · `wallet` wallet taking a coin · `blocks` linked blocks · `candles` candlestick chart · `key` chrome key · `exchange` two chasing arrows · `keyboard` keyboard typing · `laptop` laptop with code · `cloud` cloud with upload arrow · `codewin` code editor window · `gear` two meshing gears · `shield` shield with a check · `rocket` rocket lifting off · `plug` plug into socket · `mobile` smartphone app grid · `rack` server rack with lights
<!-- /objects:catalog -->

## Look: one accent, one type system

- `plan.accent` (default `#ff5145`) is the only accent for every register. Registers keep their own stage (grey grid,
  white light, paper); never hard-code a second accent colour.
- One font family for caption and headline (Plus Jakarta Sans, set in `comp/assets/tokens.css`). The only exception is
  the accented keyword: `graphite` uses Kaushan Script, `canvas` Playfair Display Italic. The keyword is always in the
  accent: on light stages (`graphite`, `lightbox`, `canvas`) one project-wide shade, `--accent-key-light` (the accent
  darkened toward ink just enough for 3:1 on `#dcdcdc`; unchanged if it already reads); strokes, the caption keyword on
  the take, the CTA and dark stages use the pure accent.
- Caption (talking registers only) is Graphite's talking-head caption: white Plus Jakarta Sans 800 on the chest
  (`--cap-y-v` 0.60 H, `--cap-y-h` 0.80 H), 1 or 2 balanced lines at one size, no box, a soft shadow; the `'k'` word in
  Kaushan Script and the accent with a glow made from it. `face` draws no headline (the caption carries the keyword);
  `screen` keeps its keyword headline.
- Headline is two-tier: `lead` small, `keyword` about 2 to 3.5 times larger (3.5 is the `tokens.css` default; each register sets its own sizes). On stage
  registers (`graphite`, `lightbox`, `canvas`) the `lead` is the title, on from the stage's first frame; the keyword
  arrives on its spoken word. Keep headlines out of the bottom band, where the CTA pill goes. Stages are centred on the
  frame; the 9:16 `graphite` card is the Graphite awareness reel's: grid 0.79 W centred, the title large and dark above
  it (two lines when long), the keyword under the grid.
- Do not add fonts, colours or caption styling per register; change `tokens.css` or the plan, not a register.

## Format and 16:9

Format is chosen per project (`new --format v|h`, default `v`; one format per render). The take is framed for the
format when it is cut, so to switch: set `plan.format` to `h` and run `reframe` (it re-cuts `work/aroll.mp4` and
`comp/assets/media/talk.mp4` from the kept take, then builds). `build`, `render` and `finish` fail while `talk.mp4`
does not match `plan.format`; a changed `plan.faceX` without `reframe` is a warning. The build swaps the registers
that have no 16:9 layout and prints each swap (`swap beat 3: lightbox → canvas`); the plan file keeps the original
register.

| In 9:16 | In 16:9 becomes |
|---|---|
| `lightbox` | `canvas` |
| `cortex` | `graphite` |
| `amethyst` | `graphite` |
| `storyboard` | `canvas` |
| `eclipse` | `canvas` |

Phase 1 registers with a 16:9 layout: `face`, `screen`, `graphite`, `canvas`. A lightbox beat swapped to canvas
without its own `asset` gets the grey placeholder `assets/media/proof.png`: give it a real proof image, or change
the register on purpose. A 16:9 take in a `v` project is cropped on `faceX` (`reframe` after changing it); a 4:3 or 9:16 take in an `h` project is
letterboxed black.

## Inputs and assets

- One take per project. `talk` mode uses its picture and voice; `screen` mode expects a single camera file showing
  desk, monitor and hands with the voice on it (no separate screen capture, no sync step).
- Canvas proof images and any other media live in `comp/assets/media/` and are referenced as `assets/media/<file>`.
- Output: `out/final.mp4` (1080x1920 or 1920x1080) and `out/final-wa.mp4`. Do not edit `work/` by hand except
  `work/tx/words.json` corrections.

## Done when

`build` prints no error, the `snap` stills of frame 0, every register change and the CTA look right (caption and
headline in place, no blank frame), `finish` exits 0, and `work/retention.json` shows no errors. Report the warnings
and the paths of `out/final.mp4` and `out/final-wa.mp4`.

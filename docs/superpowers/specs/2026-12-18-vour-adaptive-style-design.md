# Vour Adaptive: one editing style, register chosen by meaning

Date: 2026-12-18 · Status: ready for approval

## Intent

The studio offers 14 editing styles. Seven of them (Graphite, Lightbox, Canvas, Storyboard,
Eclipse, Cortex, Amethyst) are not really different genres. They are different ways to stage a
sentence depending on what it means: a list, a product, a proof, a screen flow, a threat, a
concept, a promise. Picking one of them per video forces every sentence into the same staging.

The creator (Muhammad, tech content in Indonesian, on camera or as voice + screen + hands) wants
one style that picks the staging per beat from the meaning being emphasised, while the video
still reads as one film. A TikTok reference he supplied (`~/Downloads/ssstik.io_1797604496097.mp4`,
MCP + Figcraft, 44.8 s) does exactly this: the stage colour changes per concept (green, blue,
cream, sky, dark) while the accent (yellow/orange), heading type and the bottom caption stay
constant, and real screen footage opens and closes the video.

## Goals

- One style, **Vour Adaptive** (slug `vour-adaptive`), replaces the seven in the Studio picker.
- Each beat gets a **register**, chosen by the agent from the transcript's meaning and written
  to the plan, overridable per beat by the user before render.
- **One accent colour and one type system per video** across all registers (default red,
  configurable per project). Registers keep their own stage and texture.
- Two base modes: **talking-head** (the creator's face) and **screen** (voice + real screen
  recording + hands). Every concept register works in both.
- **Inputs (decided).** Screen mode is **one camera file** filming desk, monitor and hands with
  the voice on it (like the TikTok opener); no separate screen capture, no sync step in phase 1.
  Talking-head mode is one take; `screen` beats appear in talking-head mode **only when an extra
  screen file is supplied** with the project, otherwise the planner never picks `screen`.
- A **persistent bottom caption**, word by word, keyword in the accent, on every register.
- **Retention rules (decided thresholds).** From
  `video-skills/faceless-reel/references/retention-rules.md`:
  - Hard failures on every video, both modes, both formats: frame-0 hero or face + hook keyword,
    first cut ≤ 1.5 s, ≤ 6 words per screen, no run of > 2 uniform frames at a transition, an SFX
    cue on every register change, a specific CTA ≤ 1.5 s.
  - The 18–21 s length applies only to a 9:16 reel targeted at TikTok/Reels. The agent proposes
    a cut-down when the take is longer; it never trims the take on its own.
  - Light/dark flips (≥ 3) and cuts per 10 s are **targets reported by the checker, not
    failures**, until the `eclipse` register lands in phase 2. After that, flips become a hard
    rule for 9:16 reels.
- One composition, one timeline, one render, both outputs (`final.mp4` + `final-wa.mp4`).
- **Format (decided).** Chosen per project, **9:16 default**, 16:9 optional; one format per
  project render. In a 16:9 project, a register without a 16:9 layout is swapped by the planner
  for the nearest register that has one (e.g. `lightbox` → `canvas`, `cortex`/`amethyst` →
  `graphite`), no new 16:9 layouts are designed. Phase 1 registers with 16:9 layouts: `graphite`,
  `canvas`, `face`, `screen`.

## Non-goals

- `faceless-reel` stays separate (3D motion-graphics reels, different purpose).
- Genre styles stay separate: Gym Edits, Vlog Edits, Eyeshine, Skylight, Papercut, and
  `vour-editor` (16:9 found-footage documentary).
- No new visual research. Registers reuse the measured looks of their source styles.

## Anti-goals (failure even if it technically works)

- A video that feels like several videos glued together (palette jumps, segment seams, caption
  that changes position or font between registers).
- Register choice that ignores meaning (rotating registers for variety).
- Losing the creator's face rhythm in talking-head mode: the face is still the anchor.
- Breaking existing projects made with the old styles.

## Registers

| Register | Use when the line means | Stage (kept from source style) | Source |
|---|---|---|---|
| `graphite` | steps, structure, "ada 3 hal", relations | pale grey graph-paper card, one greyscale 3D object, title above | `library/graphite` |
| `lightbox` | product, feature, UI demo | white soft-light stage, single hero object, glass list cards | `library/lightbox` |
| `canvas` | story, proof, quote, data, real photos/screens | paper ground, real photo/screen with edges and shadow, guiding line | `workspace/references/Canvas` (moves into repo) |
| `storyboard` | screen flow, design, workflow, "agent builds X" | dotted board, phone/desktop mockups, coloured cursors | `library/storyboard` |
| `eclipse` | problem, threat, twist, warning | black ground, desaturated silhouette/collage | `library/eclipse` |
| `cortex` | concept, psychology, "kenapa otak…" | halftone collage, object as metaphor | `library/cortex` |
| `amethyst` | aspiration, promise, big headline | glass poster objects, poster hierarchy | `library/amethyst` |
| `face` | the speaker carries the line alone | full talking shot (talking-head mode) | — |
| `screen` | the real thing on the real screen | the creator's screen recording, hands visible | — |

Typography (decided): the bottom caption and the main headline use **one font family across
all registers** (set in `tokens.css`). Each register may keep **one signature face only for the
accented keyword** (Graphite: its red script; Amethyst: italic serif poster; others: the shared
heading face). The signature keyword is always in the project accent.

Subject per beat (my call): follow the source style. `graphite` cuts away to a face-free card,
`lightbox` puts the speaker cut-out on the white stage, `canvas` alternates face and proof,
`eclipse`/`cortex`/`amethyst` treat the face as they do today, `storyboard` shows the face beside
the board. Face share (30–50%) counts `face` beats plus beats where the speaker cut-out is on
stage.

Accent override: every source style's own accent (Graphite/Lightbox/Eclipse red, Cortex mint,
Amethyst lavender, Canvas blue) is replaced by the project accent token. Neutral stage colours
(greys, paper, black, lavender ground at low saturation) stay.

## Planning rules (agent)

- Split the transcript into beats on speech pauses (`work/tx/words.json`), one idea per beat.
- Pick the register from the meaning table above. Same register at most ~8 s in a row; if a
  run is longer, alternate with `face` or `screen`.
- `eclipse` beats are the light/dark flips; schedule one on each line that must land so flips
  land every 3–5 s.
- Talking-head mode: open on a register hero or the face with the hook keyword on frame 0;
  face share stays roughly 30–50% of runtime (my call, from Graphite/Lightbox practice).
- Screen mode: open and close on `screen` (as in the TikTok reference); concept beats between.
- The machine plan file (`beats[]`, see below) is the **single source of truth**. `PLAN.md` is a
  readable table generated from it (time, words, register, object/asset, keyword). The user
  overrides a register by asking the agent (Studio note or chat) or by editing the plan file;
  `PLAN.md` is regenerated on every build. A per-beat register editor in the Studio app is out
  of scope for phase 1 (my call).

## How it's built (approach 3, picked)

Approaches considered:

1. **Orchestrator + stitched segments**: render each beat with its old engine, concatenate with
   FFmpeg. Fastest, but seven engines must be forced onto one accent/font, transitions are
   seams, seven renders. Rejected: produces the glued-together feel the change exists to remove.
2. **One HyperFrames composition, registers as stage modules**: one timeline, caption layer,
   token set, audio mix, speaker/screen layer; each register is a stage module ported from its
   source style. Right end state, largest single step.
3. **Approach 2 in phases** (picked): build the core plus Graphite, Lightbox and Canvas first,
   then port Eclipse, Cortex, Amethyst, Storyboard one at a time. The user can judge real output
   after phase 1.

### Composition layers (bottom to top)

1. Stage: the active register's ground and objects.
2. Subject: speaker matte (talking-head) or screen recording (screen mode), placed per register.
3. Headline: register-specific big type (two-tier: lead-in + keyword in accent).
4. Caption: persistent bottom caption, word by word, keyword in accent. Same font, size and
   position across registers; safe zone respected in 9:16 and 16:9.
5. Transitions: hard cuts by default; at most 2–3 expressive transitions; never more than 2
   uniform frames.

### Shared pieces

- `tokens.css`: `--accent`, `--accent-ink`, heading/body/caption fonts, caption size and safe
  area. Registers read only these tokens for accent and type.
- Plan file (JS, like Graphite's `PLAN` / Lightbox's `scenes.js`): `beats[]` with
  `{on, off, register, words, keyword, obj, asset, subject}`.
- Runtime: one deterministic GSAP timeline registered for HyperFrames, seeked by `hf-seek`;
  register modules expose `build(beat, ctx)` returning their timeline segment.
- Reused tooling: transcription (`vour-editor/scripts/transcribe.py`), speaker matte
  (existing `matte.py` / `facecam.py`), SFX pack (`71 SFX PACK`), dual output mix
  (pattern of `faceless-reel/scripts/mix_dual.py`), caption checker (`check-captions.py`).
- A checker script that fails the build on retention-rule violations it can measure (first cut,
  duration, uniform-frame runs, words per screen, SFX cue per change, flips count).

### Phases

1. Core + `face` + `screen` + `graphite` + `lightbox` + `canvas`; Canvas moved from
   `workspace/references/Canvas` into the repo; Studio picker shows Vour Adaptive and hides the
   seven; scaffold creates Vour Adaptive projects.
2. Port `eclipse` (needed for flips; first in line).
3. Port `cortex`, `amethyst`, `storyboard`.
4. When all seven are ported, old style folders stay as internal sources for register modules
   only (not user-facing, not linked as standalone skills).

### Where things go (my calls)

- Skill: `video-skills/vour-adaptive/` (SKILL.md, `reference/registers.md`, `template/`,
  `scripts/`), linked by `scripts/relink-skills.mjs` like `vour-editor`.
- Engine: `apps/engine/src/routes/studio.ts` lists `vour-adaptive` as Featured and drops the
  seven (and the dead Tech-styles block); `apps/engine/src/video/scaffold.ts` scaffolds it
  (and its broken `library` path for base CLIs is fixed while there).
- macOS app: `EditsLandingView.swift` default style becomes `vour-adaptive` (it hard-codes
  `graphite` today) and gains the screen-mode choice next to talking-head and faceless;
  `ReverseEngineerView.swift` base-engine list keeps the old engines (they remain valid bases
  for custom styles) but labels are unchanged.
- `video-skills/final-phase-lite/lib/styles.mjs`: Favorit becomes `vour-adaptive`.
- `docs/visual-styles.md` becomes the register guide or points to it.

## Constraints

- Local, $0, Apple Silicon; HyperFrames render via npx; deterministic capture rules (no
  `Math.random`, no CSS transform on GSAP targets, unique audio ids).
- Indonesian recordings: multilingual transcription model, `EDIT_LANG=id`.
- Loudness −14 LUFS; outputs as today (`out/final.mp4` 1080×1920 or 1920×1080, `final-wa.mp4`).
- Existing projects made with old styles keep working (their folders are untouched).

## Decision log

- Scope B (seven meaning-driven styles merge; genre styles stay) — user.
- One accent per video — user.
- Two modes, talking-head and screen; `faceless-reel` not merged — user.
- Approach 3 (phased single composition) — user.
- Screen input = one camera file; retention thresholds as above; format per project, 9:16
  default with register swap in 16:9; one font family + per-register signature keyword face —
  user ("ikuti saran").
- Name `vour-adaptive`, file locations, subject-per-beat, plan file as source of truth, no
  Studio per-beat editor in phase 1, face share 30–50% — my calls.

## Left to the builder

- Exact module API and file split inside `template/`.
- How much of each source runtime is ported vs reimplemented, as long as the stage looks match
  the source style's reference frames.
- Caption typography values within the token system.
- Checker implementation details.

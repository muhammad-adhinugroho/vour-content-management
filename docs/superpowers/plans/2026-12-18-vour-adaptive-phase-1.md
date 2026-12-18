# Vour Adaptive Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the `vour-adaptive` editing style with its core composition and the `face`, `screen`, `graphite`, `lightbox` and `canvas` registers, and make it the style the Studio offers instead of the seven meaning-driven styles.

**Architecture:** A new skill `video-skills/vour-adaptive/` holds a HyperFrames template whose runtime renders one plan (`comp/assets/plan.js`, `PLAN.beats[]`) through register modules on one GSAP-seeked timeline, with one token set, one caption layer and one 3D layer. Pure Node libraries validate the plan, swap registers for 16:9, generate `PLAN.md` and check retention rules on the plan and on the rendered MP4. A CLI (`scripts/va.mjs`) scaffolds, transcribes, builds, renders and finishes; the engine and the macOS app scaffold it.

**Tech Stack:** HyperFrames (npx `hyperframes`), GSAP, three.js (vendored from Graphite), Node 22 ESM + `node:test`, Python 3 (existing `transcribe.py`, Lightbox `matte.py`, faceless-reel `mix_dual.py`), FFmpeg, Hono engine (vitest), SwiftUI (XCTest).

**Spec:** `docs/superpowers/specs/2026-12-18-vour-adaptive-style-design.md`

## Global Constraints

- Slug `vour-adaptive`, skill folder `video-skills/vour-adaptive/`, linked by `scripts/relink-skills.mjs`.
- Phase 1 registers: `face`, `screen`, `graphite`, `lightbox`, `canvas`. Registers with 16:9 layouts in phase 1: `face`, `screen`, `graphite`, `canvas`.
- Not yet available (validation error naming the phase): `storyboard`, `eclipse`, `cortex`, `amethyst`.
- 16:9 swaps: `lightbox → canvas`, `cortex → graphite`, `amethyst → graphite`, `storyboard → canvas`, `eclipse → canvas` (last two are my call; spec names the first three).
- One accent per project, default `#ff5145`; one font family for caption and headline (`Plus Jakarta Sans`); signature keyword face per register: `graphite` Kaushan Script, `canvas` Playfair Display Italic, others the shared family. Signature keyword always in the accent.
- Format per project, `v` (1080×1920) default, `h` (1920×1080) optional; 30 fps; `out/final.mp4` + `out/final-wa.mp4`; −14 LUFS.
- Modes: `talk` (one take) and `screen` (one camera file of desk + monitor + hands with voice). `screen` beats in `talk` mode only when `media.screen` is set.
- Hard retention failures (every video): frame-0 hero or face + hook keyword; first cut ≤ 1.5 s; ≤ 6 words per screen (headline and each caption chunk); no run of > 2 uniform frames in the render; SFX cue on every register change; CTA present, ≤ 1.5 s, not "Follow for more".
- Reel length 18–21 s is a hard failure only when `target: 'reel'` and `format: 'v'`.
- Warnings only (phase 1): light/dark flips < 3, cuts per 10 s < 2.5, same register > 8 s in a row, face share outside 30–50 % in `talk` mode.
- Determinism: no `Math.random`, no CSS transform on GSAP targets, unique `<audio>` ids, all motion a pure function of `t`.
- Old style folders and old projects stay untouched and still scaffold when called by slug.

## Review Focus

- A take shot 16:9 used in a `v` project: the face must be cropped centred on `faceX`, never squeezed (Task 4 test).
- A plan written for `v` then switched to `h`: unavailable 16:9 registers are swapped and the swap is reported, not silently dropped (Task 2 test).
- A plan with a phase-2 register (`eclipse`) from an eager agent: build fails with a message naming the phase and a replacement (Task 2 test).
- A rendered MP4 with a 3-frame black gap at a wipe passes the plan check but must fail the render check (Task 3 test).
- A `talk` plan with a `screen` beat but no `media.screen` file: validation error, not a blank stage (Task 2 test).

---

## File Structure

```
video-skills/vour-adaptive/
  SKILL.md                      agent instructions: pipeline, meaning→register table, rules
  reference/registers.md        per-register look, subject placement, plan fields, 16:9 swaps
  lib/registers.mjs             register constants, availability, swaps, light/dark set
  lib/plan.mjs                  validatePlan, normalizeForFormat, planToMarkdown, cuesFromPlan
  lib/retention.mjs             checkPlan (static rules), checkRender (measured rules)
  lib/measure.mjs               measureVideo (FFmpeg frame stats)
  scripts/va.mjs                CLI: new, words, matte, build, check, snap, render, finish, selftest
  template/comp/index.html      layers: #stage #subject #glwrap #headline #caps
  template/comp/assets/tokens.css
  template/comp/assets/runtime.js        createRuntime, timeline registration
  template/comp/assets/caption.js        renderCaption
  template/comp/assets/headline.js       renderHeadline (two-tier + signature)
  template/comp/assets/objects3d.js      copy of Graphite/Lightbox v2-models.js
  template/comp/assets/registers/{face,screen,graphite,lightbox,canvas}.js
  template/comp/assets/plan.js           worked example plan
  template/comp/assets/{vendor,fonts}/   gsap, three, PJS, Kaushan, Playfair
  test/*.test.mjs               node:test suites
video-skills/Skills-editing-type/library/canvas/   Canvas skill moved from workspace/references/Canvas/skill/canvas
```

---

### Task 1: Move Canvas into the repo

**Files:**
- Move: `workspace/references/Canvas/skill/canvas/` → `video-skills/Skills-editing-type/library/canvas/` (plain `mv`; the source is git-ignored)
- Modify: `apps/engine/src/routes/studio.ts` (canvas dir), `apps/engine/src/video/scaffold.ts` (`canvasDir`)
- Test: `apps/engine/test/engine.test.ts`

**Interfaces:**
- Produces: `CANVAS_DIR = path.join(EDITING_LIBRARY_ROOT, "library", "canvas")` exported from `apps/engine/src/paths.ts`; Canvas preview videos stay in `workspace/references/Canvas/Example - *.mp4`.

- [ ] **Step 1:** In `engine.test.ts`, add `it("resolves Canvas from the editing library")` asserting `CANVAS_DIR` ends with `video-skills/Skills-editing-type/library/canvas` and that `existsSync(path.join(CANVAS_DIR, "SKILL.md"))` is true when run from the repo root.
- [ ] **Step 2:** Run `npm test --workspace=apps/engine -- -t "Canvas from the editing library"`. Expected: FAIL (`CANVAS_DIR` not exported).
- [ ] **Step 3:** Move the folder (exclude `examples/*.mp4`, which are ignored anyway), add `CANVAS_DIR` to `paths.ts`, replace both `path.join(REFS_DIR, "Canvas", "skill", "canvas")` uses with `CANVAS_DIR`. Check the moved fonts carry their licence files (Inter, Playfair are OFL).
- [ ] **Step 4:** Run `npm test --workspace=apps/engine`. Expected: all pass.
- [ ] **Step 5:** Commit `feat: move Canvas skill into the editing library`.

### Task 2: Register catalogue and plan library

**Files:**
- Create: `video-skills/vour-adaptive/lib/registers.mjs`, `video-skills/vour-adaptive/lib/plan.mjs`
- Test: `video-skills/vour-adaptive/test/plan.test.mjs`

**Interfaces:**
- Produces (`registers.mjs`):
  - `REGISTERS: string[]` = `['face','screen','graphite','lightbox','canvas','storyboard','eclipse','cortex','amethyst']`
  - `AVAILABLE: Set<string>` = phase 1 five; `H_LAYOUTS: Set<string>` = `face, screen, graphite, canvas`
  - `SWAP_H: Record<string,string>` per Global Constraints; `PHASE: Record<string,number>` (`eclipse: 2`, `cortex|amethyst|storyboard: 3`, others 1)
  - `DARK: Set<string>` = `['eclipse']` (used for flip counting)
- Produces (`plan.mjs`), plan shape:
  ```js
  // PLAN = { format:'v'|'h', mode:'talk'|'screen', target:'reel'|'long', accent:'#rrggbb', dur:number, faceX:number,
  //          media:{ take:string, screen:string|null }, beats: Beat[], caps: Cap[], cta:{on,off,text} }
  // Beat = { on, off, register, lead?:[[word,t]], keyword:[[word,t]], obj?:string, asset?:string, sfx?:string|'auto' }
  // Cap  = { on, off, words:[[word,t,'k'?]] }   // 'k' marks the accent keyword
  ```
  - `validatePlan(plan): {errors: string[], warnings: string[]}` — shape, ordering (beats contiguous, sorted, inside `dur`), register known, available, `screen` needs `media.screen` in `talk` mode, `h` format only with `H_LAYOUTS` after normalisation.
  - `normalizeForFormat(plan): {plan, swaps: Array<{index, from, to}>}` — returns a copy; for `format:'h'` replaces registers per `SWAP_H`.
  - `planToMarkdown(plan): string` — table `| Time | Register | Headline | Object / asset | SFX |`, one row per beat, times `0.00–1.40`.
  - `cuesFromPlan(plan, sfxDefaults): {bgm_gain, duck_gain, vo_ranges, cues}` in the `faceless-reel/templates/cues.json` shape; `'auto'` resolves via `sfxDefaults[register]`.

- [ ] **Step 1: Write failing tests** in `plan.test.mjs`:
  - `validatePlan` on the template example plan returns `errors: []`.
  - a beat `{register:'eclipse'}` → error matching `/eclipse.*phase 2.*canvas|graphite/` (message names the phase and a phase-1 replacement).
  - `mode:'talk'`, a `screen` beat, `media.screen:null` → error matching `/screen beat needs media\.screen/`.
  - overlapping beats `[0,2]`,`[1.5,3]` → error matching `/beats overlap at 1\.5/`.
  - `normalizeForFormat({...plan, format:'h'})` with beats `lightbox`, `graphite` → registers `canvas`, `graphite` and `swaps` equals `[{index:0, from:'lightbox', to:'canvas'}]`; input object unchanged.
  - `planToMarkdown` first data row matches `/^\| 0\.00–1\.40 \| graphite \|/m` for a beat `{on:0, off:1.4, register:'graphite'}`.
  - `cuesFromPlan` emits one cue per register change, `at` equal to the beat `on`, file from `sfxDefaults`.
- [ ] **Step 2:** Run `node --test video-skills/vour-adaptive/test/plan.test.mjs`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement `registers.mjs` and `plan.mjs` with the signatures above. The template example plan used by the first test is created here as `template/comp/assets/plan.js` (a 20 s `talk`/`v`/`reel` plan: face hook 0–1.4, graphite, face, lightbox, canvas, face CTA; Indonesian words) and exported as `export const PLAN`.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5:** Commit `feat(vour-adaptive): register catalogue and plan library`.

### Task 3: Retention checker

**Files:**
- Create: `video-skills/vour-adaptive/lib/retention.mjs`, `video-skills/vour-adaptive/lib/measure.mjs`
- Test: `video-skills/vour-adaptive/test/retention.test.mjs`

**Interfaces:**
- Consumes: `REGISTERS`, `DARK` from `registers.mjs`; plan shape from Task 2.
- Produces:
  - `checkPlan(plan): {errors: string[], warnings: string[], stats: {firstCut, cutsPer10s, flips, faceShare, longestRun}}` implementing every hard rule and warning in Global Constraints that can be read from the plan. Words per screen = `lead.length + keyword.length` per beat and `words.length` per cap. First cut = `beats[0].off`. Frame-0 = `beats[0].on === 0` and `keyword.length > 0` and (`register === 'face'` or `obj` or `asset`).
  - `measureVideo(file: string): Promise<{duration, fps, uniformRuns: Array<{start: number, frames: number}>, cuts: number[]}>` — decode at 90×160 gray via FFmpeg rawvideo (pattern of `/private/.../fl/analyze.py`, rewritten in Node): a frame is uniform when its luma standard deviation < 2.0; a cut is a histogram jump > 0.35 with frame difference > 18.
  - `checkRender(measure, plan): {errors, warnings}` — error for any uniform run with `frames > 2` (message `uniform run of N frames at T s`), warning when measured first cut > 1.5 s.

- [ ] **Step 1: Write failing tests:**
  - template plan → `checkPlan(...).errors` is `[]`.
  - first beat `off: 2.0` → error `/first cut 2\.00 s > 1\.5 s/`.
  - beat with 7 headline words → error `/7 words on screen at beat 2/`.
  - register change without `sfx` → error `/no SFX on register change at 3\.10 s/`.
  - `cta.text: 'Follow for more'` → error `/CTA must ask for a specific action/`; `cta` 2 s long → error `/CTA 2\.00 s > 1\.5 s/`.
  - `target:'reel', format:'v', dur: 30` → error `/reel length 30\.0 s outside 18–21 s/`; same plan with `target:'long'` → no length error.
  - zero `eclipse` beats → `warnings` contains `/light\/dark flips 0 < 3/` and no error for it.
  - `measureVideo` on an FFmpeg-generated clip (`testsrc:d=1` + `color=black:d=0.1` (3 frames) + `testsrc2:d=1`, 30 fps, 90×160) → one uniform run with `frames: 3` at 1.00 s; `checkRender` returns error `/uniform run of 3 frames at 1\.00 s/`. The same clip with a 2-frame black gap returns no error.
- [ ] **Step 2:** Run `node --test video-skills/vour-adaptive/test/retention.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement both modules. A uniform run counts only when it is a maximal run of uniform frames with non-uniform frames on both sides (a solid opening or closing frame is not a transition gap).
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(vour-adaptive): retention checker for plan and render`.

### Task 4: CLI scaffold, build and check

**Files:**
- Create: `video-skills/vour-adaptive/scripts/va.mjs`, `video-skills/vour-adaptive/template/comp/index.html` (layers only; runtime in Task 5), `template/comp/hyperframes.json`, `template/comp/package.json`
- Copy into `template/comp/assets/`: `vendor/` (gsap, three, jsm) and fonts `PlusJakartaSans.woff2`, `KaushanScript.woff2` from `Skills-editing-type/library/graphite/template/comp/assets/`; `PlayfairDisplay-Italic-Var-latin.woff2` + licence from `library/canvas/assets/fonts/`
- Test: `video-skills/vour-adaptive/test/cli.test.mjs`

**Interfaces:**
- Consumes: `validatePlan`, `normalizeForFormat`, `planToMarkdown`, `cuesFromPlan` (Task 2), `checkPlan` (Task 3).
- Produces CLI (`node va.mjs <cmd> <dir> [opts]`), exit code 1 on any error:
  - `new <dir> --mode talk|screen --format v|h --take <file> [--screen <file>]` → `<dir>/comp/` from template; `<dir>/work/aroll.mp4` = take at 30 fps, `v`: 1080×1920 crop centred on `--face-x` (default 0.5), `h`: 1920×1080 scale/pad; `<dir>/comp/assets/media/talk.mp4` = same picture, muted; `<dir>/work/voice.wav` 48 kHz mono from the take; optional `comp/assets/media/screen.mp4`; writes plan `format`, `mode`, `media`, `dur` (take duration) into `comp/assets/plan.js`.
  - `build <dir>` → validate + normalise plan (print swaps), write `comp/index.html` `data-width/height/duration`, regenerate `<dir>/PLAN.md`, write `<dir>/work/cues.json`, run `checkPlan` and print errors then warnings.
  - `check <dir>` → `build` without writing, plus `checkRender` on `out/final.mp4` when it exists.

- [ ] **Step 1: Write failing tests** (`cli.test.mjs`, temp dirs, FFmpeg lavfi takes):
  - `new` with a 1920×1080 `testsrc` take, `--format v` → `work/aroll.mp4` probes 1080×1920 @30, `work/voice.wav` exists, `comp/assets/plan.js` contains `format: 'v'` and `mode: 'talk'`.
  - `new` then `build` → exit 0, `comp/index.html` contains `data-width="1080" data-height="1920"`, `PLAN.md` starts with `| Time | Register |`, `work/cues.json` parses with `cues.length ≥ 1`.
  - edit the plan to put `eclipse` in beat 2, `build` → exit 1 and stderr matches `/phase 2/`.
  - `new --format h`, plan containing `lightbox` → `build` prints `lightbox → canvas` and exits 0.
- [ ] **Step 2:** Run `node --test video-skills/vour-adaptive/test/cli.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement `va.mjs` following `library/graphite/scripts/graphite.mjs` conventions (one Node entry, `execFileSync` for FFmpeg/Python, FFmpeg via `/opt/homebrew/bin/ffmpeg` fallback `ffmpeg`). The plan file is ESM; load it with `import(pathToFileURL(file) + '?t=' + Date.now())` and write it back with `JSON.stringify`-based serialisation preserving `export const PLAN =`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(vour-adaptive): CLI scaffold, build and plan check`.

### Task 5: Runtime, tokens, caption, headline, `face` and `screen` registers

**Files:**
- Create: `template/comp/assets/{runtime.js,tokens.css,caption.js,headline.js}`, `template/comp/assets/registers/{face.js,screen.js}`; complete `template/comp/index.html`
- Modify: `scripts/va.mjs` (add `snap` and `selftest`)
- Test: `video-skills/vour-adaptive/test/render.test.mjs` (slow; skipped unless `VA_RENDER=1`)

**Interfaces:**
- Consumes: `PLAN` from `plan.js`.
- Produces:
  - Register module contract (every file in `registers/`):
    ```js
    export default {
      name: 'face',                       // matches register id
      formats: ['v', 'h'],
      init(ctx) {},                       // once, may return a Promise (3D models)
      mount(beat, ctx) { return state },  // when the beat becomes active
      render(beat, state, t, ctx) {},     // every seek inside [beat.on, beat.off)
      unmount(beat, state, ctx) {},       // when it leaves
    }
    // ctx = { root, stage, subject, headline, W, H, vertical, plan, tokens, three: {renderer, scene, camera, OBJ} }
    ```
  - `createRuntime({root, plan, registers}): {renderAt(t: number): void, ready: Promise<void>}` in `runtime.js`; after `ready`, registers `window.__timelines['main']` as a paused GSAP timeline tweening a proxy `time` 0→`plan.dur` (Graphite pattern) and exposes `window.__va = {renderAt, PLAN}`.
  - `renderCaption(el, caps, t, tokens)` — persistent bottom caption: chunk visible on `[on, off)`, words revealed at their `t`, `'k'` words in `var(--accent)`; position from tokens `--cap-y-v` (0.80) / `--cap-y-h` (0.86), same font and size for every register.
  - `renderHeadline(el, beat, t, {signature})` — two-tier: `lead` words small (`--lead-size`), `keyword` 3–4× (`--key-size`), keyword in accent; `signature` sets the keyword font family.
  - `tokens.css` custom properties: `--accent` (from `plan.accent`), `--accent-ink`, `--font` (`'PJS'`), `--sig-graphite` (`'Kaushan'`), `--sig-canvas` (`'Playfair'`), `--lead-size`, `--key-size`, `--cap-size`, `--cap-y-v`, `--cap-y-h`.
  - `face` register: shows `#subject` video (`assets/media/talk.mp4`) full frame, `object-fit: cover`, `object-position: calc(faceX*100%) 50%`; headline optional.
  - `screen` register: shows `assets/media/screen.mp4` (or `talk.mp4` in `screen` mode) full frame, keyword headline top third.
  - `va.mjs snap <dir> <t1,t2,…>` → `npx hyperframes snapshot comp --at … -o work/snap`; `va.mjs selftest` → scaffolds a temp project from a lavfi take, builds the example plan, snapshots at every beat midpoint and fails if any snapshot is uniform (luma std < 2).

- [ ] **Step 1: Write failing test** `render.test.mjs`: `selftest` exits 0 and writes one PNG per beat midpoint; at the CTA midpoint the PNG is not uniform; at a `face` midpoint of a 16:9 source in a `v` project, the left and right 10 % columns are not black (crop, not letterbox).
- [ ] **Step 2:** Run `VA_RENDER=1 node --test video-skills/vour-adaptive/test/render.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement. Registers for not-yet-written modules (`graphite`, `lightbox`, `canvas`) are stubbed as a solid stage with the headline until Tasks 6–8, so the selftest passes now and keeps passing.
- [ ] **Step 4:** Run the test. Expected: PASS. Also run `npx hyperframes check comp` on the selftest project. Expected: no errors.
- [ ] **Step 5:** Commit `feat(vour-adaptive): runtime, caption, headline, face and screen registers`.

### Task 6: `graphite` register

**Files:**
- Create: `template/comp/assets/objects3d.js` (copy of `library/graphite/template/comp/assets/v2-models.js`, identical to Lightbox's), `template/comp/assets/registers/graphite.js`
- Test: extend `render.test.mjs`

**Interfaces:**
- Consumes: module contract and `ctx.three` (Task 5).
- Produces: `graphite` register — pale grey card (`#dcdcdc` + radial `#e8e8e8→#cdcdcd`, graph-paper grid SVG, streaks) ported from `graphite.js` `gridSVG`/`renderCard`; one greyscale 3D object from `beat.obj` (ids from `objects3d.js`; unknown id → validation error added to `validatePlan` via a `knownObjects` list exported from `objects3d.js`); title = `lead`, sub = `keyword` with signature `--sig-graphite` in the accent; card push scale and object animation as in Graphite; face-free (subject hidden). Layout for `h`: grid 60 % of height, title above, subtitle below (Graphite `comp_h` rules).

- [ ] **Step 1:** Add assertions: at a `graphite` beat midpoint, snapshot mean luma is 200–235 (grey card) and the centre 30 % region has higher edge density than the card border (object present); `validatePlan` with `obj:'nope'` → error `/unknown object "nope"/`.
- [ ] **Step 2:** Run render + plan tests. Expected: FAIL.
- [ ] **Step 3:** Implement by porting the Graphite card and 3D code paths, reading accent and fonts only from tokens (replace hard-coded `#ff5145` and font names).
- [ ] **Step 4:** Run tests. Expected: PASS. Compare the snapshot by eye with `library/graphite/examples` frames; record the comparison PNG at `work/compare_graphite.png` in the selftest output.
- [ ] **Step 5:** Commit `feat(vour-adaptive): graphite register`.

### Task 7: `lightbox` register and speaker matte

**Files:**
- Create: `template/comp/assets/registers/lightbox.js`
- Modify: `scripts/va.mjs` (add `matte`), `lib/plan.mjs` (lightbox subject fields)
- Test: extend `render.test.mjs`, `cli.test.mjs`

**Interfaces:**
- Consumes: module contract, `objects3d.js`.
- Produces:
  - `va.mjs matte <dir>` → runs `Skills-editing-type/library/lightbox/scripts/matte.py <dir> <on-off> …` for every `lightbox` beat with `subject: 'cutout'` (default in `talk` mode), reading `work/aroll.mp4`; copies `work/fg_<k>.webm` to `comp/assets/media/` and writes `beat.fg = 'assets/media/fg_<k>.webm'` into the plan. Skipped for `format:'h'` (lightbox is swapped).
  - `lightbox` register — white soft-light stage with diagonal shadow, single hero object from `beat.obj` (Lightbox `objects.js` `hero` motion), optional glass list cards from `beat.list: string[]` (≤ 3 items), speaker cut-out `beat.fg` composited in front when present; accent only on the keyword.

- [ ] **Step 1:** Tests: `matte` on a project with one lightbox beat calls `matte.py` with `"<on>-<off>"` (assert via a `VA_DRY=1` mode that prints the command); render test: at a lightbox midpoint mean luma > 225 and object region present.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement by porting the Lightbox scene ground, `hero` and glass cards; `fg` video is a `<video>` element with unique id per beat, muted, seeked from `t`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(vour-adaptive): lightbox register and speaker matte`.

### Task 8: `canvas` register

**Files:**
- Create: `template/comp/assets/registers/canvas.js`
- Test: extend `render.test.mjs`

**Interfaces:**
- Consumes: module contract; Canvas look from `library/canvas/assets/canvas.css`, `tokens.css`, `reference/style.md`, `reference/devices.md`.
- Produces: `canvas` register — paper ground (`#eeecf0`), ink `#121212`, real proof image/screen from `beat.asset` (path under `comp/assets/media/`) with rounded edge and contact shadow, a guiding line drawn to the keyword (in the project accent, replacing Canvas blue), keyword in `--sig-canvas`; `beat.face: true` alternates face and proof inside the beat (face first half). Layouts for `v` and `h` per Canvas `cv.set_format` rules.

- [ ] **Step 1:** Tests: at a canvas midpoint the background sample at (5 %, 5 %) is within ±6 of `#eeecf0`; the accent colour appears in the frame (guide line) when `accent` is `#ff5145`; `validatePlan` on a canvas beat without `asset` → error `/canvas beat needs an asset/`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement from the Canvas CSS and device descriptions (JS port; no Python build step).
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(vour-adaptive): canvas register`.

### Task 9: Words, render and finish

**Files:**
- Modify: `scripts/va.mjs` (add `words`, `render`, `finish`)
- Test: extend `cli.test.mjs` (dry-run) and `render.test.mjs` (full)

**Interfaces:**
- Consumes: `cuesFromPlan`, `measureVideo`, `checkRender`.
- Produces:
  - `words <dir> [--language id]` → `python3 VourEditor/skill/vour-editor/scripts/transcribe.py <dir> --src work/voice.wav --language ${EDIT_LANG||'id'}` (Python from `VOUR_EDITOR_PY` else `~/.cache/vour-editor/venv/bin/python`), result `work/tx/words.json` `[{w,s,e}]`.
  - `render <dir>` → `npx hyperframes render comp -q delivery -f 30 -o work/picture.mp4`.
  - `finish <dir>` → `build`, `render`, then `python3 faceless-reel/scripts/mix_dual.py --video work/picture.mp4 --vo work/voice.wav --cues work/cues.json --out-dir out`, then `measureVideo(out/final.mp4)` + `checkRender`; writes `work/retention.json` `{plan:{errors,warnings,stats}, render:{errors,warnings}}`; exit 1 on any error. SFX files resolve from `VourEditor/skill/vour-editor/sfx/71 SFX PACK/`.
- `sfxDefaults` (my call): `face`/`screen` → a soft swoosh, `graphite` → camera shutter, `lightbox` → glass tick, `canvas` → paper slide; the implementer picks the closest file names in `71 SFX PACK` and lists them in `reference/registers.md`.

- [ ] **Step 1:** Tests: `VA_DRY=1 va.mjs words` prints the transcribe command with `--language id`; full test (`VA_RENDER=1`): `finish` on the selftest project produces `out/final.mp4` 1080×1920 and `out/final-wa.mp4` 720×1280, `work/retention.json` has `render.errors: []`, integrated loudness of `final.mp4` within −15…−13 LUFS.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(vour-adaptive): words, render and finish with retention report`.

### Task 10: Skill documentation and linking

**Files:**
- Create: `video-skills/vour-adaptive/SKILL.md`, `video-skills/vour-adaptive/reference/registers.md`
- Modify: `scripts/relink-skills.mjs`, `docs/visual-styles.md` (top note pointing to `reference/registers.md`)
- Test: `node scripts/relink-skills.mjs --check`

**Interfaces:**
- Produces: `SKILL.md` frontmatter `name: vour-adaptive`, description naming both modes, "tech content", "register per beat by meaning", and trigger words (`vour adaptive`, `adaptive edit`). Body: pipeline (`new → words → plan → matte → build → snap → finish`), the meaning→register table from the spec (including phase-2/3 registers marked "not yet"), planning rules (contiguous beats on pauses, ≤ 8 s same register, `face` share 30–50 %, screen mode opens/closes on `screen`), retention rules with hard/warning split, plan-file-is-truth rule, 16:9 swap table, and "never trim the take; propose a cut-down when a reel is over 21 s".

- [ ] **Step 1:** Add `targets.set("vour-adaptive", path.join(VCM_ROOT, "video-skills", "vour-adaptive"))` and run `node scripts/relink-skills.mjs --check`. Expected: FAIL (not linked yet).
- [ ] **Step 2:** Write the two docs; run `node scripts/relink-skills.mjs` then `--check`. Expected: `All N skill symlinks verified.`
- [ ] **Step 3:** Commit `docs(vour-adaptive): skill guide and register reference`.

### Task 11: Engine — picker and scaffold

**Files:**
- Modify: `apps/engine/src/routes/studio.ts`, `apps/engine/src/video/scaffold.ts`, `apps/engine/src/routes/edits.ts`, `apps/engine/src/paths.ts`
- Test: `apps/engine/test/engine.test.ts`

**Interfaces:**
- Consumes: `va.mjs new` (Task 4).
- Produces:
  - `GET /api/studio/styles`: `vour-adaptive` first, `group: "Featured"`, `desc` "Talking head or screen + hands; the stage changes with what each line means.", `modes: ["footage","screen"]`; the seven slugs (`graphite`, `lightbox`, `canvas`, `storyboard`, `eclipse`, `cortex`, `amethyst`) are not listed; the dead Tech-styles block is removed. Gym, Vlog, Eyeshine, Skylight, faceless-reel, vour-editor, papercut and custom styles unchanged.
  - `POST /api/edits`: `mode` accepts `"footage" | "faceless" | "screen"`; default style `vour-adaptive` for `footage` and `screen`, `faceless-reel` for `faceless`.
  - `scaffoldProjectFromUpload` for `vour-adaptive`: runs `node <VOUR_ADAPTIVE_ROOT>/scripts/va.mjs new <projectDir> --mode talk|screen --format v --take raw/take.<ext>`; initial prompt tells the agent to read `vour-adaptive/SKILL.md`. Fix the base-CLI path to `path.join(EDITING_LIBRARY_ROOT, "library", baseCli, "scripts", …)`.
  - `VOUR_ADAPTIVE_ROOT` exported from `paths.ts`.

- [ ] **Step 1: Update tests:** replace the Storyboard listing assertion with: styles contain `{slug:"vour-adaptive", group:"Featured"}` and contain none of the seven slugs; keep the Storyboard scaffold test but drive it by posting `styleSlug:"storyboard"` directly (old projects still scaffold). Add: POST `mode:"screen"` with a lavfi take and no `styleSlug` → 201, `styleSlug` `vour-adaptive`, project has `comp/assets/plan.js` containing `mode: 'screen'`.
- [ ] **Step 2:** Run `npm test --workspace=apps/engine`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm run typecheck && npm test --workspace=apps/engine`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(engine): offer Vour Adaptive and screen mode`.

### Task 12: macOS app and review shortcut list

**Files:**
- Modify: `apps/macos/Sources/VourContentApp/Modules/EditsLandingView.swift`, `video-skills/final-phase-lite/lib/styles.mjs`, `video-skills/final-phase-lite/test/styles.test.mjs`
- Test: `apps/macos/Tests/VourContentTests/ModuleSessionTests.swift` (or a new `EditsLandingTests.swift`), `node --test video-skills/final-phase-lite/test/*.test.mjs`

**Interfaces:**
- Consumes: `/api/studio/styles` `modes` field and `mode:"screen"` (Task 11).
- Produces:
  - `EditsLandingView`: mode chips `footage` ("From my footage"), `screen` ("Screen + hands"), `faceless`; default style `vour-adaptive` for `footage`/`screen`, `faceless-reel` for `faceless`; screen mode requires a video file like footage. Extract the mode→default-style rule into a static `EditsLandingView.defaultStyle(for mode: String) -> String` so it is unit-testable.
  - `styles.mjs`: `Favorit: ['vour-adaptive']`, `Lainnya` drops `amethyst`, `cortex`, `eclipse`.

- [ ] **Step 1:** Tests: XCTest `defaultStyle(for: "footage") == "vour-adaptive"`, `"screen"` → `"vour-adaptive"`, `"faceless"` → `"faceless-reel"`; update `styles.test.mjs` to install `vour-adaptive` and expect it in `installedStyles`.
- [ ] **Step 2:** Run `cd apps/macos && swift test` and the node tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm run typecheck && npm test && npm run build`. Expected: all pass, app bundle builds.
- [ ] **Step 5:** Commit `feat(macos): Vour Adaptive default and screen mode`.

---

## Self-review notes

- Spec coverage: registers + meaning table (T2, T10), one accent/type (T5), two modes and inputs (T4, T5, T11, T12), caption (T5), retention hard/warn split (T3, T9), single render dual output (T9), format per project + swaps (T2, T4), Canvas into repo (T1), picker/scaffold/app (T11, T12), plan file as truth + PLAN.md (T2, T4), old projects keep working (T11 test). Phase 2/3 registers only appear as "not yet" errors and docs.
- Calls made here beyond the spec: swap targets for `storyboard`/`eclipse`, default accent `#ff5145`, shared font Plus Jakarta Sans, SFX defaults per register, uniform-frame threshold (luma std < 2.0).

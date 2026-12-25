---
name: faceless-reel
description: Build 9:16 (1080x1920, 30fps) faceless motion-graphics reels for coding tutorials, coding tips, tech news, GitHub repos, open-source projects, and tool launches using HyperFrames, GSAP, real Three.js GLB models, Personal Obviously fonts, and 71 SFX PACK, outputting both final.mp4 and WhatsApp-ready final-wa.mp4 at $0 cost. Use when the user asks to create any 9:16 faceless explainer, coding/tool reel, GitHub showcase, or motion-graphics short.
---

# Faceless Reel Studio (`1080×1920`, `30fps`, `$0` Local Pipeline)

Builds reusable vertical editorial motion-graphics reels for **any topic** (coding tutorials, GitHub launches, CLI tools, tech explainers, or product breakdowns) using real PBR `.glb` models, `Obviously` typography, word timestamps from the voice, and HyperFrames deterministic capture.

## ⛔ Retention rules (mandatory, read `references/retention-rules.md` first)

Measured frame by frame on 11 faceless references against our own 25.4 s reel. Every reel must pass these before render:

1. Hero object (40–60% of frame) + hook keyword on **frame 0**. First cut **≤ 1.5 s**, then a new object or scene every 2–4 s.
2. **18–21 s** total. Feature lists become at most 3 beats of ≤ 1.5 s.
3. **≤ 6 words per screen**, keyword ≥ 120 px, lead-in ≥ 44 px. No unreadable UI or device-screen copy.
4. **Two-tier type:** small italic/serif lead-in + one huge heavy keyword, one accent word per screen, revealed word by word on the voice.
5. **Light/dark flip every 3–5 s** on the lines that must land.
6. **Background always moving** (drifting decoration layer + slow 1.00 → 1.04 push). Near-static frames ≤ 50%.
7. **No empty transition frames:** content visible on the first frame after a wipe; black flashes ≤ 2 frames.
8. **No meta chrome or jargon** (no resolution/FPS pills, no "PBR DEPTH" labels). Plain benefits only.
9. **SFX on every cut and keyword** + ducked music bed, −14 LUFS.
10. **CTA ≤ 1.5 s, only when the script asks for one**, in the script's own words ("Comment X and I'll send it"); never a static "Follow for more" added on your own.
11. **3D models wear the palette and act.** Use `assets/topic-kit.js` (`topic(id, {palette, word})`, `place(model, slot)`) for AI, crypto, tech and self-growth ideas — catalog in `references/topic-assets.md`. Never drop an untinted white GLB on a dark preset; GLBs from `assets/Models/` must be tinted with the preset (`tintModel` accent, metalness ~0.8, roughness ~0.25, like the purple padlock). A keyboard is always the kit `keyboard` (legible legends, keys pressing in the order of the typed word): the keyboard GLBs have no legends.
12. **Visuals, not text slides, for topic ideas.** "3 foundations of AI", "pick a model", "blockchain" get topic models or icon cards (one per item, the speaker's words as labels). Product names are text label cards with a coloured dot; no trademarked logos.
13. **No dead zones.** The headline is on screen within 0.3 s of a beat; the subject sits in a kit slot (`centre`, `lower` under a headline block, `upper` above cards); no area over ~35% of the frame stays empty for more than 1 s.
14. **Icons and light from the asset kit.** For the icon cards of rule 12 and any idea without a topic model, use the creator's animated icons, painted in the preset's ink and accent, and light transitions on the 2–3 hero cuts — `references/asset-kit.md`.

## Pipeline (Follow In Order)

### 1. Intake, Topic Planning & Mode Selection
- Identify the video topic (coding tip, GitHub project, open-source release, tech breakdown), script into 4–7 crisp spoken beats for an **18–21 s** reel following the beat map in `references/retention-rules.md`, and write a **specific CTA** tied to the topic (e.g. `"Comment ANTIGRAVITY and I'll send the workflow"`) shown with the `@muhammad.adhinugroho` avatar, overridable per project.
- Choose one visual edit mode from `references/styles-6modes.md` (`clean` / `cobalt` / `amethyst` / `eclipse` / `popout` / `graphite` / `cyber-purple`) + topic-appropriate `.glb` assets and transparent PNG cutouts from `references/assets-catalog.md`:
  - **Faceless**: `clean`, `amethyst`, `graphite`, or `cyber-purple` (behind-cutout condensed type + frosted glass orbs + eye/screen glow).
  - **Talking-head cutout / PiP**: `eclipse` (`--look raw|bw`), `cobalt` (PiP rounded card), `popout` (head breaking over dark rounded frame + neon red HUD icons).
- Prepare voiceover `assets/media/vo.wav` (`48kHz` mono from user recordings with `0.15–0.30s` beat pauses, or local free TTS if requested), plus optional camera plate `assets/media/cam_raw.mp4`.

### 2. Scaffold From Reusable Template & Optional 9:16 Matting
```bash
bash ~/.claude/skills/faceless-reel/scripts/new-reel.sh "<project_dir>" <duration_sec> <mode_or_bg> "<composition-id>" "<@handle>"
```
This stages the topic kit (`topic-kit.js` + `topic3d.js`) and **empty** starter templates (background plate and voiceover only, no demo scenes, so a fresh project never looks already edited; write every beat yourself — a worked example lives in `templates/example/`), `presets.css`, `motion-kit.js`, `three-kit.js`, offline `three@0.181.2` (`GLTFLoader` + `RoomEnvironment`), `gsap.min.js`, `Obviously` + `Playfair Display` italic fonts, and **one** selected background plate/mode. Copy selected `.glb` files from `/Users/zero/Projects/Vour-Content-Management/assets/Models/` into `<project_dir>/assets/models/`.

For `eclipse`, `popout`, `cobalt`, or statue cutout beats, run the 9:16 matte/key helper (`matte916.py`) locally at `$0`:
```bash
source ~/.claude/skills/vour-editor/scripts/env.sh
# Camera / talking-head RVM matte (raw | bw | halftone | halftone-neon)
"$VOUR_EDITOR_PY" ~/.claude/skills/faceless-reel/scripts/matte916.py \
  --plate assets/media/cam_raw.mp4 --start S --dur D --look raw --out assets/media/matte.webm

# Chroma-key any green-screen statue/person image or clip (e.g. Assets/Cutouts/* or image-generator outputs)
"$VOUR_EDITOR_PY" ~/.claude/skills/faceless-reel/scripts/matte916.py \
  --image assets/media/statue_green.jpg --chromakey green --out assets/media/statue.png
```
When more custom raw green-screen statue/person cutouts are needed (matching Pinterest/Higgsfield editorial style), invoke `image-generator` with a flat `#28a745` chroma-green backdrop and run `matte916.py --chromakey green`.

### 3. Transcribe Word Timestamps (local)
The language is detected: Parakeet for English and other European languages, multilingual whisper for the rest (Indonesian included). Read `work/tx/transcript.txt` against the voice before building; correct misheard tool and repo names in `work/tx/words.json`, keeping their times.
```bash
source ~/.claude/skills/vour-editor/scripts/env.sh
"$VOUR_EDITOR_PY" ~/.claude/skills/vour-editor/scripts/transcribe.py --src assets/media/vo.wav .
```
Align every `blurWordIn`, punch slam, cursor click, workflow sweep, tab switch, scene cut, and SFX transient directly to `work/tx/words.json`. **Anchor cuts and transitions strictly on natural speech pauses** (gaps between sentences/phrases in `words.json`) or strong audio beat transients so scene changes never slice mid-word.

### 4. Customize Composition (`index.html`, `assets/styles.css`, `assets/timeline.js`, `assets/three-stage.js`)
Follow every safeguard in `references/motion-grammar.md`:
- Load `importmap` (`"three"`, `"three/addons/"`) before `<script type="module" src="./assets/three-stage.js">`.
- Start `loadGLB()`, `createSpotlightRig()`, and `createWorkflowRow()` synchronously at module load so `THREE.DefaultLoadingManager` holds capture until GPU upload finishes; drive all 3D states purely on `hf-seek`.
- **Restraint on Scene Transitions (Short Reels Rule)**: Use expressive transition effects (`whipPan`, `irisWipe` / reverse iris, morph continuity) **only at 2–3 key hero moments** across the entire short video (e.g., hook reveal, major dark/light pivot, or finale payoff). Use crisp straight hard cuts (`M.hardCut(...)`) for all other scene switches, cleanly synced to audio beats or speech pauses so pacing feels tight, intentional, and smooth—never throw transitions onto every beat.
- Use `three-kit.js` modular helpers tailored to your topic:
  - `createWorkflowRow(steps)` for 2–4 custom Left->Right steps (`CLONE -> BUILD -> TEST`, `PROMPT -> CODE -> DEPLOY`, etc.) lit by `createSpotlightRig()`.
  - `applyPhoneScreenCanvas` + `drawIOSStatusBar` on stationary `iphone-pro.glb` / `ipad-pro.glb` for UI/feature walkthroughs (or swap `macbook-pro-m3-rigged.glb` / `keyboard-programmer.glb` / `server-rack.glb` / `rocket.glb` for code/infra/launch topics).
- Use `FaceLessMotion` (`hardCut`, `blurWordIn`, `whipPan`, `tiltRackIn`, `irisWipe`, `unfurlPillConnector`, `syncPhaseHeaders`, `kineticChars`, `circleAvatarCTA`) registered to `window.__timelines["<composition-id>"]`.
- Determinism: zero CSS `transform` on GSAP elements, zero CSS `filter` on `<video>`, zero `Math.random()`, unique `id` on `<audio>` (no `crossorigin`), strict `Obviously` typography with zero filler words, informative plain-text headers/progress labels, and pure `#FFFFFF` creator CTA.

### 5. Preflight & Visual Audit
```bash
source ~/.claude/skills/vour-editor/scripts/env.sh
cd "<project_dir>"
hf check .
hf snapshot . --frames 8 -o work/check_snaps --no-end
```
Inspect key snapshots (add `--at <beat-midpoints>` for critical moments) and fix ALL errors/warnings before rendering:
- Verify single clean grid, dead-center hooks, exterior gutter tree lines, click-timed reveals, recognizable Left->Right workflow icons + uncropped collinear spotlight, and synchronized readable device demos.
- Tick every box in the "Checks before render" list of `references/retention-rules.md` (frame-0 hero, first cut ≤ 1.5 s, ≤ 21 s, ≤ 6 words per screen, ≥ 3 light/dark flips, no empty transition frames, SFX cue per cut, specific CTA). Fix and re-snapshot until all pass.

### 6. Render & Dual-Output Audio Mix (`final.mp4` + `final-wa.mp4`)
```bash
source ~/.claude/skills/vour-editor/scripts/env.sh
hf render . -q high -f 30 -o out/render.mp4
python3 ~/.claude/skills/faceless-reel/scripts/mix_dual.py \
  --video out/render.mp4 \
  --vo assets/media/vo.wav \
  --cues work/cues.json \
  --out-dir out
```
Verify both deliverables:
1. Both `out/final.mp4` (`1080×1920`) and `out/final-wa.mp4` (`720×1280` for portrait masters, `1280×720` for landscape; H.264 Main L4.0, AAC `44.1kHz`, `<=3.5 Mbps`) report `faststart_moov_first=True` and `-14 LUFS` audio.
2. Re-transcribe `out/final.mp4` with the same script (`no dropped spans found`) and visually inspect `out/final-sheet.jpg` + `out/final-wa-sheet.jpg`.
3. Preserve CC-BY credits per `Assets/Models/ATTRIBUTION.md`. Never auto-upload/publish.

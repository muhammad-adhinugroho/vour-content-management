# Vour Content Management — Native macOS Studio Design Specification

Date: 2026-12-18
Owner: `@muhammad.adhinugroho`
Target Repository: `https://github.com/muhammad-adhinugroho/vour-content-management.git`
Design Dials (`DESIGN.md`): `ENERGY 2 / RHYTHM 2 / MOTION 1`

---

## 1. Intent and Why

**Vour Content Management** is moving from a browser-hosted localhost web app (`Next.js` in Chrome/Safari) to a **genuine native macOS application (`VourContent.app`)** built with **Swift 6, SwiftUI, AppKit, and AVFoundation** on Apple Silicon.

### Why
1. **Native Desktop Feel & Responsiveness:** Editing video inside a web browser tab introduces DOM latency, browser chrome clutter, and sluggish multi-track scrubbing. Running natively on macOS unlocks hardware-accelerated `AVFoundation` playback, smooth 60-120fps timeline scrubbing, native Finder drag-and-drop, native file panels (`NSOpenPanel` / `NSSavePanel`), and true fullscreen modes.
2. **Richer NLE Video Editing Controls + AI Direction Together:** The creator usually imports pre-cut footage (with voice already recorded and cleaned) or clean voiceover audio, then directs AI composition styles (`Graphite`, `Lightbox`, `Faceless Reel`, `Papercut`, `Vour Editor`) using **AI Chat** and **Circle** frame annotations. However, final framing and polish still required external editors. Adding **Aspect Ratio switching (`16:9`, `9:16`, `1:1`, `4:3`, `Custom`)**, **Fullscreen preview**, **in-app Timeline Cut/Split/Trim**, **Voice track controls (including optional direct mic recording)**, and **Music + 71 SFX Pack mixing with auto-ducking** turns `VourContent.app` into a self-contained macOS production workstation.
3. **Unified Content Workstation & GitHub Source of Truth:** All existing modules (Home Production Desk, Video Edits, Topic Intelligence Bank, Studio Styles & 3D/Cutout Asset Vault, `@vourdev` 32-Mockup Carousel Studio, Reverse Engineer with Pinterest/URL video fetching, Skills, and Setup Diagnostics) live inside one native macOS app, backed by the existing local engine, and pushed cleanly to GitHub.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Standalone Native macOS App (`apps/macos` -> `dist/VourContent.app`):**
   - Double-clickable macOS `.app` bundle (and CLI launch script `npm run macos:open`) that runs without opening any web browser.
   - Automatically manages the local Node/Hono engine (`apps/engine/dist/server.js`) as a child process on startup and terminates it cleanly on quit.
2. **Enriched Native Video Editor Studio (`Edits` Detail Workspace):**
   - **Aspect Ratio Switcher:** `16:9` (`1920x1080`), `9:16` (`1080x1920`), `1:1` (`1080x1080`), `4:3` (`1440x1080`), and `Custom` (arbitrary `Width x Height` pixel inputs), plus `Fill` (center crop) and `Fit` (letterbox/pillarbox) framing modes. Updates both the live preview canvas and final MP4 export dimensions.
   - **Fullscreen Preview:** Stage-only immersive fullscreen (`F` shortcut or toolbar button, `Esc` to exit, minimal floating playback HUD) plus standard macOS window fullscreen (`Ctrl+Cmd+F`).
   - **Multi-Track Native Timeline:**
     - Zero-friction default on import (pre-cut video/voice lands as a single ready-to-edit clip).
     - Non-destructive **Cut / Split (`Cmd+B`)**, **Trim In/Out edge handles**, and **Delete / Ripple Delete (`Delete`)** on `Video`, `Voice`, and `Music` clips.
     - Dedicated lanes: `Video` (filmstrip + split segments), `Scenes` (HyperFrames scene/card blocks), `Captions` (timed spoken word phrases), `Voice` (embedded/imported voice + optional macOS mic recording, gain `0-200%`, mute), `Music & SFX` (imported BGM + searchable `71 SFX Pack` picker, gain, fade in/out, auto-ducking under Voice), and `Notes` (clickable frame-note markers).
   - **AI Chat & Circle Frame Annotation Preserved:**
     - Native transparent `Canvas` overlay (`C` key or `Circle` toggle) drawing `#FF5A36` strokes/auto-circles over the paused frame.
     - Sends frame timestamp, pixel/normalized bounding box, inspected HyperFrames DOM/source lines (in `Live edit`) or annotated JPEG frame capture (in `Rendered video`), and user prompt to local CLI agents: **Claude Code**, **Codex**, **OpenCode**, **Antigravity (`agy`)**, or stages prompt handoff for **Freebuff (TUI)**.
3. **All VCM Modules Native in SwiftUI:**
   - Sidebar navigation (`Home`, `Edits`, `Topics & Scripts`, `Studio`, `Carousels`, `Reverse Engineer`, `Skills`, `Setup`, plus `Dark / White mode` toggle) implemented as native SwiftUI views communicating with the local engine API + SSE stream.
4. **Clean GitHub Push:**
   - Push the complete monorepo cleanly to `https://github.com/muhammad-adhinugroho/vour-content-management.git` on branch `main`.

### Non-Goals
- Multi-camera color-grading wheels, bezier keyframe curve editors, or native 3D mesh modeling (3D PBR `.glb` rendering stays inside Three.js / HyperFrames compositions).
- Paid cloud APIs, user authentication servers, or social media auto-publishing/uploading.
- Cross-platform Windows/Linux/iOS targets.

### Anti-Goals (Failure Conditions Even If It Runs)
- **Fake "native" wrapper:** Putting the old Next.js web app inside a single full-window WebView. All navigation, panels, inspectors, timeline tracks, transport, file dialogs, and Circle drawing MUST be genuine SwiftUI/AppKit components. `WKWebView` is used strictly as an embedded composition canvas inside the video stage (for HyperFrames HTML/Three.js scenes) and inside the Carousel slide preview pane.
- **Breaking existing compositions or carousels:** Existing projects (`Antigravity V1/V2`, `Awareness Duo · Graphite V2`, `Awareness Duo · Lightbox V2`, `Awareness Comparison`) and `@vourdev` 32-mockup carousels must continue to preview and export accurately.
- **UI Slop regressions:** Reintroducing `$0` labels, em-dashes, generic AI gradients/sparkles, or unstyled HTML `<select>` popup menus.
- **Bloated Git push:** Committing SQLite `.db` files, `node_modules`, `.build` artifacts, or media binaries (`>25 MB`) that fail or bloat GitHub push.

---

## 3. Constraints

- **Host & Compiler:** macOS `26.5` (`arm64` Apple Silicon), Xcode `26.1.1`, Apple Swift `6.2.1`; deployment target set to `macOS 15.0+` (`arm64`).
- **Local Toolchain Integration:** Must resolve local binaries deterministically across GUI `.app` launch environments (where `PATH` is minimal `/usr/bin:/bin`): `/opt/homebrew/bin/{node,ffmpeg,ffprobe,claude,freebuff}`, `~/.local/bin/{codex,agy}`, `~/.opencode/bin/opencode`, `~/.cache/vour-editor/venv/bin/python`, `~/.gym-edits/venv/bin/yt-dlp`, and `/Applications/Google Chrome.app`.
- **H.264 Pixel Alignment:** Custom aspect ratio widths and heights must always be rounded/clamped to even integers (`240..3840`) so `libx264` (`yuv420p`) encoding never fails with odd-dimension errors.
- **Non-Destructive Media Handling:** Splitting, trimming, muting, ducking, or changing aspect ratio must write to a sidecar state file (`.final-phase-lite/nle.json`) and never overwrite raw user recordings on disk.

---

## 4. Approaches Considered

### Approach 1: Native SwiftUI + AppKit + AVFoundation (`VourContent.app`) + Managed Local Engine *(Selected)*
- **Structure:** Build the entire macOS workstation UI, NLE multi-track timeline, `AVFoundation` media player/mixer/mic recorder, `Circle` annotation canvas, aspect-ratio stage, and fullscreen modes natively in Swift 6 (`apps/macos`). Embed a frame-locked `WKWebView` strictly inside the composition viewport when previewing live HTML/Three.js HyperFrames scenes or Carousel HTML slides. Manage `apps/engine` (`node dist/server.js`) automatically as a background child process of `VourContent.app`.
- **Pros:** True Apple Silicon macOS native responsiveness, ProMotion scrolling/scrubbing, native `AVComposition` real-time cut/audio preview, native file pickers, and zero loss of the tested TypeScript/Python HyperFrames, Reverse Engineer (Pinterest `yt-dlp`), CLI Agent Bridge, and `@vourdev` 32-mockup Carousel engine.
- **Trade-offs:** Two languages in the repo (Swift for `apps/macos`, TypeScript + Python for `apps/engine` and `packages/carousel-engine`); `apps/web` is retired.

### Approach 2: 100% Swift Monolith (Rewrite Engine & Carousel System in Swift)
- **Structure:** Native SwiftUI frontend plus a complete port of `apps/engine` and `packages/carousel-engine` (all 32 HTML/CSS mockup templates, Zod repair loops, LibSQL schema, and Playwright evidence verification) into Swift.
- **Pros:** Eliminates the Node.js child process.
- **Trade-offs:** High regression risk and heavy duplication porting thousands of lines of working `@vourdev` carousel logic with zero perceptible UI latency improvement over Approach 1.

### Approach 3: Tauri v2 Desktop App (Rust Window + WebKit DOM UI)
- **Structure:** Keep the React/HTML UI and wrap it in a Tauri v2 macOS `.app` window.
- **Pros:** Fastest initial packaging.
- **Trade-offs:** Timeline scrubbing, multi-track waveform mixing, and controls remain HTML DOM inside WebKit rather than native AppKit/SwiftUI + `AVFoundation`, falling short of the native macOS editing feel requested.

*(Electron was discarded upfront because bundling Chromium as the UI shell contradicts the goal of moving away from browser-based UI.)*

**Decision:** User selected **Approach 1**.

---

## 5. Detailed Design

### 5.1 Monorepo Structure & Build Targets
- `apps/macos/` — SwiftPM package (`Package.swift`, `VourContentApp`) + App bundle packager script `scripts/build-macos-app.sh` generating `dist/VourContent.app` (complete `Contents/Info.plist` with `NSMicrophoneUsageDescription`, `NSAppTransportSecurity` localhost allowance, high-DPI `NSHighResolutionCapable`, and compiled release binary).
- `apps/engine/` — Hono local engine (`dist/server.js`), extended with NLE timeline state persistence, audio track upload/SFX catalog routes, and aspect-ratio + NLE-aware FFmpeg export.
- `packages/carousel-engine/` — `@vourdev` 32-mockup carousel generator & Playwright 1080x1350 slide exporter.
- `video-skills/` & `assets/` — Existing 30 editing skills, `71 SFX PACK`, 3D `.glb` models, and audited `.png` cutouts.
- `apps/web/` — Removed (`Builder Call`: retiring the Next.js web frontend avoids maintaining two parallel UIs and honors running natively on macOS rather than in a browser).

Root `package.json` scripts updated to:
- `npm run build` — builds `packages/carousel-engine`, `apps/engine` (`dist/server.js`), and `apps/macos` (`dist/VourContent.app`).
- `npm run macos:open` — builds if needed and launches `dist/VourContent.app`.
- `npm test` — runs Vitest suites (`carousel-engine` + `engine` including new NLE/aspect-ratio tests) and `swift test` for `apps/macos` core state/timeline logic.

### 5.2 Managed Engine Lifecycle (`EngineProcessManager.swift`)
1. On app startup, `EngineProcessManager` probes `http://127.0.0.1:4801/health` (or next available port if occupied by another service).
2. If not running, it locates `VCM_ROOT` (via `VCM_ROOT` env var, bundle configuration, or parent repo discovery) and spawns `/opt/homebrew/bin/node apps/engine/dist/server.js` with full PATH injection (`/opt/homebrew/bin`, `~/.local/bin`, `~/.opencode/bin`, `~/.cache/vour-editor/venv/bin`, `~/.gym-edits/venv/bin`).
3. Subscribes to `GET /api/events` (SSE) to push live `run` (AI agent 6-step progress) and `reverse-engineer` (7-stage progress) updates directly into SwiftUI `@Observable` stores.
4. Terminates the spawned child `Process` cleanly on `NSApplication.willTerminateNotification` so no orphan background processes remain.

### 5.3 Visual System in SwiftUI (`VCMTheme.swift`)
Follows `DESIGN.md`, `antislop-ui`, and `make-interfaces-feel-better`:
- **Theme Toggle:** Persisted Dark Mode (default) and White Mode (`@AppStorage("vcm.theme")`), switching both SwiftUI `preferredColorScheme` and exact surface tokens:
  - Dark: `bg #050505`, `panel #0C0C0C`, `card #131313`, `elevated #1B1B1B`, `line rgba(255,255,255,0.08)`, `lineStrong rgba(255,255,255,0.18)`, `fg #F2F2F2`, `muted #9E9E9E`, `accent #FFFFFF / #090909`.
  - Light: `bg #F5F5F4`, `panel #FFFFFF`, `card #EFEFED`, `elevated #E5E5E2`, `line rgba(0,0,0,0.09)`, `lineStrong rgba(0,0,0,0.24)`, `fg #111111`, `muted #575757`, `accent #111111 / #FFFFFF`.
  - Semantic accents: `mark #FF5A36` (Circle annotation & active mic recording dot only), `ok`, `warn`, `bad`.
- **Concentric Radii & Tactile Controls:** `18pt` outer panels, `10pt` inner cards, `8pt` inline selector chips, `999pt` primary CTAs and mode switches; custom `VCMPressableButtonStyle` with `0.96` active scale and `.monospacedDigit()` on all timecodes/counters.
- **No Slop Copy / Controls:** Zero `$0` mentions, zero em-dashes, inline segmented/chip selectors everywhere.

### 5.4 Enriched Native Video Editor (`VideoStudioView.swift`)

#### A. Top Studio Header Bar
- Back button (`<- Edits`), `BrandMoonMark`, Project Title + active AI agent & relative timestamp, live status pill (`Ready for you` or `Working · 0:12`).
- **Aspect Ratio Control Bar (Inline Segmented Chips):**
  - Presets: `9:16` (`1080x1920`), `16:9` (`1920x1080`), `1:1` (`1080x1080`), `4:3` (`1440x1080`), `Custom`.
  - Selecting `Custom` reveals inline numeric fields `W` × `H` (clamped to even integers `240..3840`, apply on Enter/blur) + `Fill` / `Fit` toggle.
- Version switch (`Raw` / `V1` / `V2`), `Reveal in Finder` (`NSWorkspace.shared.activateFileViewerSelecting`), **Fullscreen (`⛶`)**, **Export**, and **Approve**.

#### B. Center Stage: Aspect-Locked Viewport, Circle Overlay, & Fullscreen
- **Aspect-Locked Container:** GeometryReader fits the active `width : height` aspect box cleanly with `1px` `oklch` media hairline.
- **Dual Synchronized Renderer (Unified Master Audio Clock):**
  1. **Live Edit (`HyperFramesWebStage` via `WKWebView`):** Loads `http://127.0.0.1:4801/preview/:editId/<entry>`. Scales the composition to fit the active aspect ratio box; injects viewport aspect CSS variables (`--vcm-aspect-w`, `--vcm-aspect-h`, `object-fit: cover|contain`) and bridges `seekTo(t_comp)`, `pause()`, `setMuted(true)`, and `inspectElementsAt(normX, normY)` (returns DOM tag/id/class hierarchy under the circled region so the engine maps them to exact HTML/CSS/JS lines).
     - **Real-Time NLE Sync over `Live Edit` (`Builder Call`):** `WKWebView`'s internal `<audio>`/`<video>` elements are muted (`setMuted(true)`), while `AVPlayer` acts as the single master audio clock playing the mixed `AVMutableComposition` (`voiceClips` + `musicClips` + `sfxClips` with gain and ducking) and driving piecewise `t_timeline -> t_comp` seeks (`clip.sourceIn + (t_timeline - clip.timelineStart)`) across `videoClips` split/trim segments. This ensures cuts, trims, voice gain, and music/SFX mix preview live in both `Live Edit` and `Rendered Video` modes.
  2. **Rendered / Footage (`NativeVideoStage` via `AVPlayer`):** Builds a real-time `AVMutableComposition` + `AVMutableAudioMix` from `nle.json` (`videoClips` video-only track + `voiceClips`, `musicClips`, `sfxClips`, gain, and ducking envelopes) and applies live `Fill` (crop) or `Fit` (aspect-fit) framing inside the aspect-ratio stage—so cuts, trims, aspect ratio changes, and music/voice balance play back **instantly at 60fps with zero render wait**.
- **Circle Annotation Overlay (`CircleOverlayView`):**
  - Activated via `Circle` button or keyboard `C` (also active while paused).
  - Dragging draws smooth `#FF5A36` strokes; clicking a point generates a clean proportional circle around that target.
  - Shows `Circled on frame · Clear` pill at bottom of stage and attaches normalized coordinates + DOM/frame snapshot to the next AI Chat message.
- **Fullscreen Modes:**
  - Pressing `F` or clicking the stage `Fullscreen` button presents a borderless black full-screen presentation window (`NSWindow` / `.fullScreenCover`) containing the live stage + auto-hiding transport HUD (`Space` play/pause, scrub bar, `Esc` to exit).
  - Standard macOS traffic-light fullscreen (`Ctrl+Cmd+F`) expands the entire 3-pane studio across a dedicated macOS Space.

#### C. Non-Destructive NLE Timeline & Audio Mixer (`NLETimelineView.swift` + `nle.json`)
Persisted at `<projectDir>/.final-phase-lite/nle.json` via `GET/PUT /api/edits/:id/nle`.

1. **Transport & Edit Action Toolbar:**
   - Frame step back (`←`), Play/Pause (`Space`), Frame step forward (`→`), Timecode `0:04.2 / 0:28.0` (`.monospacedDigit()`).
   - **Cut / Split (`Cmd+B`)**: Splits the selected `Video`, `Voice`, or `Music` clip (or primary `Video` clip if none selected) at the current playhead time into two segments.
   - **Delete Segment (`Delete` / `Backspace`)** + **Ripple Toggle**: Removes the selected segment; when Ripple is ON, shifts subsequent clips on that lane left to close the gap.
   - **Add Voice (`🎙 Voice`)**: Popover with `Import Audio File...` (`NSOpenPanel`), `Record from Mac Mic` (`AVAudioRecorder` writing `work/recordings/voice-<ts>.m4a` with live input meter), and `Transcribe Captions` (runs local Parakeet/faster-whisper to refresh `Captions` lane).
   - **Add Music / SFX (`🎵 Music & SFX`)**:
     - `Import Music...` (`NSOpenPanel` `.mp3/.wav/.m4a`) -> adds to `Music` lane with Gain slider, Fade In/Out (`0..3s`), and **Auto-Duck under Voice** toggle (`-12 dB`).
     - `71 SFX Pack Browser` -> searchable list of the bundled 71 sound effects with 1-click native audio preview and `+ Drop at Playhead` onto the `SFX` lane.
   - `Circle (C)`, Speed (`1x / 1.5x / 2x`), Mute, Stage Fullscreen (`F`), and Timeline Zoom (`-` / `+`, `1x..6x`).

2. **Multi-Track Lanes (Synchronized Horizontal Scroll + Playhead Scrub/Drag):**
   - **Ruler:** Dynamic tick intervals adapting to zoom level.
   - **Video Lane:** Filmstrip thumbnails inside each clip block; draggable left/right **Trim In / Trim Out** handles; visible split seams; click to select clip.
   - **Scenes Lane:** HyperFrames beat/card blocks (`Card 1`, `3D Spotlight`, `Beat 1..N`); clicking jumps playhead to scene start.
   - **Captions Lane:** Grouped spoken-word blocks; clicking jumps playhead.
   - **Voice Lane:** Real waveform bars + inline gain badge + draggable trim handles & split support.
   - **Music & SFX Lane:** BGM clip blocks (showing fade ramps & ducking indicator) + SFX pill markers draggable horizontally along the timeline to fine-tune hit timing.
   - **Notes Lane:** `#FF5A36` pins for every AI Chat frame note; clicking seeks to that timestamp and restores its Circle marks on screen.

#### D. Right Inspector & AI Chat Panel
- **4 Tabs (`Chat`, `Edit`, `Script`, `Checks`):**
  - `Chat`: Collapsible live agent step stream (`Step 1..6`), dual-export download links / `Reveal in Finder`, history of frame notes, inline AI Agent selector chips (`Claude`, `Codex`, `OpenCode`, `Antigravity`, `Freebuff TUI`), timestamp chip (`At 0:04.2`), quick suggestion chips (`Change the title here`, `Cut from here`, `Adapt layout to aspect ratio`), and prompt composer (`Enter` to send, `Stop & send` when an agent is currently running).
    - When the user changes Aspect Ratio (e.g. `9:16` -> `16:9`) on a HyperFrames project, a 1-click action `"Ask AI to reflow composition to 16:9"` pre-fills/sends the exact target dimensions (`1920x1080`) to the selected CLI agent so typography and 3D cards re-layout cleanly, while immediate preview already scales/frames cleanly.
  - `Edit`: Project metadata, active style, target Aspect Ratio & pixel resolution (`width x height`), Fit/Fill mode, and Voice/Music master mixer sliders.
  - `Script`: Interactive transcript word/phrase chips (click to seek).
  - `Checks`: Readiness checklist (HyperFrames entry, active resolution, audio tracks, Master MP4, WhatsApp MP4).

### 5.5 Backend Engine Extensions (`apps/engine`)
1. `GET /api/edits/:id/nle` & `PUT /api/edits/:id/nle`: Loads/saves `.final-phase-lite/nle.json`.
   - **Zero Double-Mix Seeding Rule (`Builder Call`):** On initial creation of `nle.json`, `videoClips` are always treated as **video-only (`-an`)** whenever `voiceClips` is non-empty so embedded video audio is never double-mixed (+6 dB/phasing). Primary `voiceClips[0]` seeds in strict priority order:
     1. Pre-mixed audio stem (`work/final_mix.wav` or `work/mix.wav`) -> `sfxClips` starts empty (baked SFX already in mix; only newly added user SFX layer on top).
     2. Raw dialogue stem (`assets/media/vo.wav` or `work/voice.wav`) -> if `work/cues.json` exists, its cues are imported into `sfxClips` so style SFX remain audible and editable on the `Music & SFX` lane.
     3. Fallback: audio stream extracted/referenced from primary video (`out/final.mp4` or `raw/take.mp4`) -> `sfxClips` starts empty.
2. `GET /api/studio/sfx`: Lists all `.wav`/`.mp3` files in `SFX_PACK_DIR` (`71 SFX PACK`) and streams audio preview via `GET /api/studio/sfx-file/:name`.
3. `POST /api/edits/:id/audio`: Accepts imported or mic-recorded Voice / Music files into `<projectDir>/work/audio/` and returns relative path + probed duration & waveform peaks.
4. `POST /api/edits/:id/transcribe`: Runs local speech transcription (`vour-editor` Parakeet / `faster-whisper` Python script) on the active Voice/Video audio to populate `work/words.json`.
5. **Upgraded `exportDualMp4(rootDir)` (`apps/engine/src/video/project.ts`):**
   - Reads `.final-phase-lite/nle.json`.
   - Renders HyperFrames composition (if active) at target `(width, height)`, then runs FFmpeg filtergraph applying:
     - `videoClips` segment trims & concatenation (`trim=start=...:end=...,setpts=PTS-STARTPTS` + `concat`).
     - Aspect ratio `Fill` (`scale=W:H:force_original_aspect_ratio=increase,crop=W:H`) or `Fit` (`scale=W:H:force_original_aspect_ratio=decrease,pad=W:H:(ow-iw)/2:(oh-ih)/2`).
     - Multi-track audio mix: `voiceClips` (trimmed + gain) + `musicClips` (trimmed + gain + `afade` + ducking volume envelope / `sidechaincompress` when `autoDuckMusic` is true) + `sfxClips` (`adelay` + gain) -> `amix`.
   - Produces:
     - `out/final.mp4` at exact target `W x H` (`crf 18`, `yuv420p`, `+faststart`, `aac 192k`).
     - `out/final-wa.mp4` preserving the exact aspect ratio with long edge capped at `1280px` (even width/height, `main@4.0`, `crf 23`, `maxrate 2800k`, `+faststart`) so `16:9`, `9:16`, `1:1`, `4:3`, and `Custom` videos all share fast on WhatsApp without distortion.

### 5.6 Remaining Native Modules in `VourContent.app`
1. **Home (`HomeView.swift`):** Production Desk counters (Videos, Carousels, Queued Topics, Custom Styles), unified stock list, native `DatePicker` WIB scheduler, and 1-click navigation to New Video, New Carousel, or Learn Style.
2. **Edits Landing (`EditsLandingView.swift`):** `From my footage` / `Faceless` mode switch, `Try it on a sample`, inline AI Agent & Editing Style chip selectors, native drag-and-drop / `NSOpenPanel` file dropzone, faceless script box, and `Your edits` grid (including `Antigravity V1/V2`, `Graphite V2`, `Lightbox V2`, `Awareness Comparison`).
3. **Reverse Engineer (`ReverseEngineerView.swift`):** 7-step live progress pipeline, Pinterest / TikTok / YouTube URL input (`fetch.py` with `yt-dlp` + Pinterest fallback), native `NSOpenPanel` **Browse video file** button (no `workspace/references` dropdown), inline Base Editor & AI Agent chips, cut-sheet image viewer, Checkpoint approval CTA, and quantitative Scorecard.
4. **Carousels (`CarouselsView.swift` & `CarouselStudioView.swift`):** Deck list + inline AI Provider chips + 3-pane Carousel Wizard (5 steps, embedded `WKWebView` live 1080x1350 slide canvas, Markdown brief editor, Web Evidence Gate with native `NSOpenPanel` screenshot upload, scoped revision chat, caption/hashtag copy, and `1080x1350` JPEG export + `Reveal in Finder`).
5. **Topics & Scripts (`TopicsView.swift`):** Topic bank filter chips, quick topic creator with inline Category & Format chips, raw notes research extractor, and 1-click launch to Video Edit or Carousel Deck.
6. **Studio (`StudioVaultView.swift`), Skills (`SkillsView.swift`), & Setup (`SetupView.swift`):** Native grids for Styles, transparent Cutouts, 3D `.glb` models (with QuickLook / Finder reveal), Backgrounds, registered skill paths, and live toolchain/agent diagnostics + `Relink Global Skills`.

### 5.7 Git & GitHub Push Plan (Owner Decision: Option B — Full Backup Minus Heavy Media & Licensed Personal Fonts)
1. **Included in Git:**
   - Core source code & documentation: `apps/macos/`, `apps/engine/`, `packages/carousel-engine/`, `scripts/`, `docs/`, `DESIGN.md`, `package.json`, `package-lock.json`.
   - `video-skills/` skill definitions, scripts, templates, and the bundled **`71 SFX PACK`** (`!video-skills/**/71 SFX PACK/**` explicitly whitelisted over audio extension ignores).
   - `assets/Cutouts/*.png` and static image backgrounds (`assets/Background/*.{png,jpg,jpeg,svg}`).
   - Clean `workspace/` directory skeleton (`!workspace/*/.gitkeep`).
2. **Excluded via `.gitignore`:**
   - Build & dependency outputs: `node_modules/`, `dist/`, `.build/`, `apps/macos/.build/`, `*.app/`, `.next/`.
   - Local personal workspace data & databases: `workspace/*` (except `.gitkeep`), keeping personal `workspace/edits/`, `workspace/audit/`, `workspace/references/`, `workspace/carousels/`, `workspace/reverse-engineered/`, and `workspace/data/*.db*` safely on local disk without deleting them.
   - Licensed personal fonts: `**/Personal Fonts/**` and `**/fonts/obviously/**`.
   - Heavy binary media & 3D meshes (>10-25 MB): `*.mp4`, `*.mov`, `*.webm`, `*.m4v`, `*.glb`, and `*.wav`/`*.mp3`/`*.m4a` outside `71 SFX PACK`.
3. **Pre-Push Verification & Push:**
   - Audit staged tree to ensure zero tracked files exceed `25 MB` and zero credentials/`.env` files are staged.
   - Commit cleanly on `main`, set `origin` -> `https://github.com/muhammad-adhinugroho/vour-content-management.git`, and push `git push -u origin main`.

---

## 6. Builder Calls & Open Details Left to Implementation

The following decisions were made as **Builder Calls** (the owner can override any of these before approval):
1. **Retiring `apps/web`:** Deleting `apps/web` once `apps/macos` is built so the repository ships a single native macOS UI instead of maintaining duplicate web + macOS frontends.
2. **Deployment Target `macOS 15.0` (`arm64`):** Enables modern SwiftUI `@Observable`, native `Canvas`, and `AVFoundation` APIs cleanly on the host's Apple Silicon macOS `26.5` / Xcode `26.1` toolchain.
3. **CLI-Buildable `.app` Bundle (`dist/VourContent.app`):** Using SwiftPM (`Package.swift`) + a deterministic bundle script (`scripts/build-macos-app.sh`) so builds, tests, and `.app` packaging run completely reproducibly from CLI and CI without requiring manual Xcode project clicks.
4. **Sidecar `.final-phase-lite/nle.json`:** Storing cuts, trims, aspect ratio, voice/music clips, and ducking settings non-destructively per project.
5. **Aspect-Preserving WhatsApp Export:** Updating `final-wa.mp4` generation to scale proportionally within a `1280px` bounding box (even dimensions) rather than hardcoding vertical `720x1280`, so `16:9`, `1:1`, `4:3`, and `Custom` exports never stretch or letterbox unexpectedly.
6. **Unified `AVPlayer` Master Audio Clock + Piecewise `Live Edit` Mapping:** Muting `WKWebView` internal media and driving `Live Edit` seeks from `AVPlayer` across `videoClips` segments so cuts, voice gain, and music/SFX mix preview live even before rendering MP4.
7. **Zero Double-Mix Audio Seeding:** Treating `videoClips` as video-only whenever `voiceClips` is seeded, and importing `work/cues.json` into `sfxClips` only when seeding from raw `vo.wav`/`voice.wav` (not pre-mixed `mix.wav`).

### Left to Builder During Implementation
- Exact SwiftUI file decomposition inside `apps/macos/Sources/VourContent/` (views, view models, `AVComposition` builder, `WKWebView` coordinator).
- Keyboard shortcut bindings beyond `Space` (Play/Pause), `C` (Circle), `Cmd+B` (Cut/Split), `Delete` (Delete segment), `F` (Stage Fullscreen), and `Cmd++`/`Cmd+-` (Timeline Zoom).
- Exact FFmpeg filtergraph construction and unit test fixtures for multi-segment trim + sidechain/envelope audio ducking.

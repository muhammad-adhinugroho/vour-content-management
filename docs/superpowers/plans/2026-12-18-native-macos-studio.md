# Native macOS Studio (`VourContent.app`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the browser frontend of Vour Content Management with a standalone Apple Silicon native macOS application (`dist/VourContent.app`) featuring an enriched multi-track NLE video editor (Aspect Ratios `16:9`/`9:16`/`1:1`/`4:3`/`Custom`, Fullscreen, Cut/Split/Trim, Voice mic/import, Music + 71 SFX auto-ducking, Circle frame annotation + AI Chat), full native workspace modules, and push the clean repository to GitHub (`origin/main`).

**Architecture:** A Swift 6 (`SwiftUI` + `AppKit` + `AVFoundation`) macOS app (`apps/macos`) renders all navigation, inspectors, `AVMutableComposition` real-time cut/audio playback, `Circle` annotation canvas, and multi-track timeline natively, embedding `WKWebView` strictly inside the composition viewport for live HTML/Three.js HyperFrames scenes and `@vourdev` 32-mockup Carousel slide previews. On launch, `VourContent.app` spawns and supervises the bundled local Node/Hono engine (`apps/engine/dist/server.js`) over `127.0.0.1:4801` (REST + SSE), storing non-destructive edits in `.final-phase-lite/nle.json` and rendering aspect-accurate dual MP4 exports via FFmpeg.

**Tech Stack:** Swift 6.2 (`SwiftUI`, `AppKit`, `AVFoundation`, `WebKit`, `XCTest` / Swift Testing, macOS 15.0+ `arm64`), TypeScript 5.8, Node.js 22, Hono v4, Zod v4, LibSQL, Vitest 3, FFmpeg 9.1, Python 3.15 (`yt-dlp`, Parakeet/Whisper), HyperFrames `0.8.181`.

**Spec:** [docs/superpowers/specs/2026-12-18-native-macos-studio-design.md](file:///Users/zero/Projects/Vour-Content-Management/docs/superpowers/specs/2026-12-18-native-macos-studio-design.md)

## Global Constraints

- Target platform: Apple Silicon `arm64`, `macOS 15.0+` compiled with Xcode `26.1.1` / Swift `6.2.1` into `dist/VourContent.app`.
- Aspect Ratio presets: `9:16` (`1080x1920`), `16:9` (`1920x1080`), `1:1` (`1080x1080`), `4:3` (`1440x1080`), and `Custom (width x height)` clamped to even integers in `240..3840` with `fill` or `fit` framing.
- Non-destructive NLE persistence: `.final-phase-lite/nle.json` per edit project; never overwrite raw user media on disk.
- Monochrome visual tokens (`DESIGN.md` `ENERGY 2 / RHYTHM 2 / MOTION 1`): Dark (`#050505` bg, `#0C0C0C` panel, `#131313` card, `#F2F2F2` fg, `#FFFFFF` accent) and Light (`#F5F5F4` bg, `#FFFFFF` panel, `#EFEFED` card, `#111111` fg, `#111111` accent), `#FF5A36` strictly for Circle marks and active mic recording dot.
- Copy & control rules (`antislop-ui`): zero `$0` strings, zero em-dashes, zero generic `Sparkles` icons, inline segmented/chip controls (`18pt` panel / `10pt` card / `8pt` chip / `999pt` primary CTA radii), `0.96` press scale, and `.monospacedDigit()` on all dynamic numbers/timecodes.
- GitHub push policy (Option B): push `apps/`, `packages/`, `scripts/`, `docs/`, `DESIGN.md`, `video-skills/` (including `!video-skills/**/71 SFX PACK/**`), and `assets/Cutouts/*.png` to `https://github.com/muhammad-adhinugroho/vour-content-management.git` (`main`); exclude `workspace/*` (except `.gitkeep`), `**/Personal Fonts/**`, `**/fonts/obviously/**`, `.db*`, `dist/`, `.build/`, `*.app/`, and media `>25 MB` (`*.mp4`, `*.mov`, `*.webm`, `*.glb`).

## Review Focus

1. **Odd or out-of-range Custom Aspect Ratio dimensions (`1081x1919`, `50x9000`):** Must clamp to `[240, 3840]` and round to even integers (`1082x1920`, `240x3840`) so `libx264` (`yuv420p`) never crashes on odd pixel sizes (pinned in Task 1 & Task 3).
2. **Double-mixed dialogue (+6 dB/phasing) or lost style SFX on existing projects:** When `voiceClips` is seeded in `nle.json`, `videoClips` must be treated as video-only (`-an`), and `work/cues.json` must auto-import into `sfxClips` only when seeding raw dialogue (`vo.wav`/`voice.wav`), never when seeding pre-mixed `mix.wav`/`final_mix.wav` (pinned in Task 1).
3. **Blade/Split (`Cmd+B`) at clip edges or outside clip bounds (`t <= start + 0.05` or `t >= end - 0.05`):** Must reject splits that would create `<0.10s` zero/micro-fragments that crash `AVMutableComposition` and FFmpeg `trim` (pinned in Task 3).
4. **Non-9:16 WhatsApp export distortion (`16:9`, `1:1`, `4:3`, `Custom`):** `out/final-wa.mp4` must preserve the active aspect ratio with long edge `<= 1280` and even dimensions (`1920x1080 -> 1280x720`, `1080x1080 -> 1080x1080`) instead of stretching to vertical `720x1280` (pinned in Task 2).
5. **Finder-launched `.app` minimal `PATH` (`/usr/bin:/bin`) & public Git staging leak:** `EngineProcessManager` must inject `/opt/homebrew/bin`, `~/.local/bin`, `~/.opencode/bin`, and Python venvs explicitly (pinned in Task 4), and `scripts/verify-git-tree.mjs` must fail before push if any staged file exceeds `25 MB`, leaks `Personal Fonts` / `workspace/edits`, or drops `71 SFX PACK` (pinned in Task 9).

---

## File Structure Overview

- **Backend NLE & Audio Extensions (`apps/engine`):**
  - `apps/engine/src/video/nle.ts` — `NLEState` Zod schema, even-pixel aspect helpers, zero-double-mix seeding, sidecar read/write, FFmpeg filtergraph builder.
  - `apps/engine/src/video/project.ts` — Delegates `exportDualMp4` to NLE-aware aspect ratio + multi-track FFmpeg pipeline.
  - `apps/engine/src/routes/edits.ts` — Adds `GET/PUT /:id/nle`, `POST /:id/audio`, `POST /:id/transcribe`.
  - `apps/engine/src/routes/studio.ts` — Adds `GET /sfx` and `GET /sfx-file/:name`.
  - `apps/engine/test/nle.test.ts` & `apps/engine/test/nle-export.test.ts` — Unit & integration tests.
- **Native macOS Application (`apps/macos`):**
  - `apps/macos/Package.swift` — `VourContentCore` library, `VourContentApp` executable, `VourContentTests` test suite.
  - `apps/macos/Sources/VourContentCore/Theme/VCMTheme.swift` — Dark/White monochrome palette, concentric radii, pressable button style, `BrandMoonMark`.
  - `apps/macos/Sources/VourContentCore/Models/APIModels.swift` — Shared REST/SSE Codable models.
  - `apps/macos/Sources/VourContentCore/Models/NLEModels.swift` — `NLEState`, aspect presets, piecewise time mapping, split/trim/ripple-delete, circle bounding box math.
  - `apps/macos/Sources/VourContentCore/Engine/EngineProcessManager.swift` — Child `node` lifecycle, GUI `PATH` injection, health probe, SSE event stream.
  - `apps/macos/Sources/VourContentCore/Engine/EngineAPIClient.swift` — Async HTTP + multipart upload client.
  - `apps/macos/Sources/VourContentCore/Media/NativeAVBuilder.swift` — Real-time `AVMutableComposition` + `AVMutableAudioMix` (ducking & fades) + `MicRecorderService`.
  - `apps/macos/Sources/VourContentApp/VourContentApp.swift` & `AppShellView.swift` — `@main` window, keyboard shortcuts, sidebar & theme switch.
  - `apps/macos/Sources/VourContentApp/VideoStudio/{HyperFramesWebStage,NativeVideoStage,CircleOverlayView,StageFullscreenWindow,NLETimelineView,VideoStudioView}.swift` — Enriched native video editor.
  - `apps/macos/Sources/VourContentApp/Modules/{HomeView,EditsLandingView,ReverseEngineerView,CarouselsView,CarouselStudioView,TopicsView,StudioVaultView,SkillsAndSetupView}.swift` — Native workstation modules.
  - `apps/macos/Tests/VourContentTests/{NLEModelsTests,EngineAndAVTests}.swift` — Native unit & composition tests.
- **Packaging, Web Retirement & Git Verification:**
  - `scripts/build-macos-app.sh` — Builds engine + release Swift binary into `dist/VourContent.app`.
  - `scripts/verify-git-tree.mjs` & `.gitignore` — Enforces Option B repository hygiene before pushing to GitHub.

---

### Task 1: Engine NLE State Schema, Zero-Double-Mix Seeding & 71 SFX Pack API

**Files:**
- Create: `apps/engine/src/video/nle.ts`
- Modify: `apps/engine/src/routes/edits.ts`
- Modify: `apps/engine/src/routes/studio.ts`
- Test: `apps/engine/test/nle.test.ts`

**Interfaces:**
- Produces in `apps/engine/src/video/nle.ts`:
  - `AspectPresetSchema = z.enum(["9:16", "16:9", "1:1", "4:3", "custom"])`
  - `FitModeSchema = z.enum(["fill", "fit"])`
  - `NLEState` (`aspectRatio: { preset, width, height, fitMode }`, `videoClips: NLEVideoClip[]`, `voiceClips: NLEAudioClip[]`, `musicClips: NLEMusicClip[]`, `sfxClips: NLESfxClip[]`, `autoDuckMusic: boolean`, `duckAmountDb: number`)
  - `clampEvenDimension(val: number): number`
  - `resolveAspectDimensions(preset: AspectPreset, customW?: number, customH?: number): { width: number; height: number }`
  - `loadOrInitNLEState(projectDir: string, fallback: { duration: number; width: number; height: number }): NLEState`
  - `saveNLEState(projectDir: string, input: unknown): NLEState`
- Produces HTTP endpoints:
  - `GET /api/edits/:id/nle` -> `{ nle: NLEState }`
  - `PUT /api/edits/:id/nle` -> `{ ok: true, nle: NLEState }`
  - `GET /api/studio/sfx` -> `{ sfx: Array<{ name: string; filename: string; url: string; bytes: number }> }`
  - `GET /api/studio/sfx-file/:name` -> audio binary response (`200` / `206`)

- [ ] **Step 1: Write failing tests in `apps/engine/test/nle.test.ts`**

```ts
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { clampEvenDimension, resolveAspectDimensions, loadOrInitNLEState, saveNLEState } from "../src/video/nle";

const tmp = mkdtempSync(path.join(os.tmpdir(), "vcm-nle-"));
process.env.VCM_DB_PATH = path.join(tmp, "test.db");

import { app, bootEngine } from "../src/server";

describe("NLE state, zero-double-mix seeding, and 71 SFX API", () => {
  beforeAll(async () => { await bootEngine(); });
  afterAll(() => { rmSync(tmp, { recursive: true, force: true }); });

  it("clamps custom aspect dimensions to even integers in 240..3840", () => {
    expect(clampEvenDimension(1081)).toBe(1082);
    expect(clampEvenDimension(50)).toBe(240);
    expect(clampEvenDimension(9000)).toBe(3840);
    expect(resolveAspectDimensions("16:9")).toEqual({ width: 1920, height: 1080 });
    expect(resolveAspectDimensions("4:3")).toEqual({ width: 1440, height: 1080 });
    expect(resolveAspectDimensions("custom", 1081, 1351)).toEqual({ width: 1082, height: 1352 });
  });

  it("seeds cues.json into sfxClips for raw vo.wav projects but NOT for pre-mixed mix.wav projects", () => {
    const rawProj = path.join(tmp, "proj-raw");
    mkdirSync(path.join(rawProj, "assets", "media"), { recursive: true });
    mkdirSync(path.join(rawProj, "work"), { recursive: true });
    mkdirSync(path.join(rawProj, "out"), { recursive: true });
    writeFileSync(path.join(rawProj, "out", "final.mp4"), "stub");
    writeFileSync(path.join(rawProj, "assets", "media", "vo.wav"), "stub");
    writeFileSync(path.join(rawProj, "work", "cues.json"), JSON.stringify([{ file: "Whoosh.wav", at: 1.25 }]));

    const s1 = loadOrInitNLEState(rawProj, { duration: 12, width: 1080, height: 1920 });
    expect(s1.voiceClips[0]?.source).toBe("assets/media/vo.wav");
    expect(s1.sfxClips).toHaveLength(1);
    expect(s1.sfxClips[0]?.timelineStart).toBe(1.25);

    const mixProj = path.join(tmp, "proj-mix");
    mkdirSync(path.join(mixProj, "work"), { recursive: true });
    writeFileSync(path.join(mixProj, "work", "mix.wav"), "stub");
    writeFileSync(path.join(mixProj, "work", "cues.json"), JSON.stringify([{ file: "Pop.wav", at: 2.0 }]));

    const s2 = loadOrInitNLEState(mixProj, { duration: 16.7, width: 1080, height: 1920 });
    expect(s2.voiceClips[0]?.source).toBe("work/mix.wav");
    expect(s2.sfxClips).toHaveLength(0);
  });

  it("serves GET/PUT /api/edits/:id/nle and GET /api/studio/sfx", async () => {
    const getRes = await app.request("/api/edits/awareness-graphite/nle");
    expect(getRes.status).toBe(200);
    const { nle } = await getRes.json();
    expect(nle.aspectRatio.width).toBe(1080);

    const putRes = await app.request("/api/edits/awareness-graphite/nle", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...nle, aspectRatio: { preset: "16:9", width: 1920, height: 1080, fitMode: "fit" } }),
    });
    expect(putRes.status).toBe(200);
    const updated = await putRes.json();
    expect(updated.nle.aspectRatio).toEqual({ preset: "16:9", width: 1920, height: 1080, fitMode: "fit" });

    const sfxRes = await app.request("/api/studio/sfx");
    expect(sfxRes.status).toBe(200);
    const sfxBody = await sfxRes.json();
    expect(sfxBody.sfx.length).toBeGreaterThanOrEqual(50);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /Users/zero/Projects/Vour-Content-Management && npx vitest run apps/engine/test/nle.test.ts`
Expected: FAIL with `Cannot find module '../src/video/nle'`.

- [ ] **Step 3: Implement `apps/engine/src/video/nle.ts` and mount routes in `edits.ts` & `studio.ts`**

Implement `NLEStateSchema` (Zod v4), `clampEvenDimension` (`Math.min(3840, Math.max(240, Math.round(val / 2) * 2))`), `resolveAspectDimensions`, `loadOrInitNLEState` following Spec Section 5.5.1 zero-double-mix priority (`work/final_mix.wav` -> `work/mix.wav` -> `assets/media/vo.wav` -> `work/voice.wav` -> primary video), and `saveNLEState` writing `<projectDir>/.final-phase-lite/nle.json`. Add `GET /:id/nle` and `PUT /:id/nle` to `apps/engine/src/routes/edits.ts`, and `GET /sfx` + `GET /sfx-file/:name` (reading `SFX_PACK_DIR` safely via `path.basename`) to `apps/engine/src/routes/studio.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /Users/zero/Projects/Vour-Content-Management && npx vitest run apps/engine/test/nle.test.ts`
Expected: PASS (all 3 test cases green).

- [ ] **Step 5: Commit**

```bash
cd /Users/zero/Projects/Vour-Content-Management
git add apps/engine/src/video/nle.ts apps/engine/src/routes/edits.ts apps/engine/src/routes/studio.ts apps/engine/test/nle.test.ts
git commit -m "feat(engine): add non-destructive NLE state schema, audio seeding, and 71 SFX API"
```

---

### Task 2: Aspect-Ratio, Multi-Clip Trim & Auto-Ducked Audio FFmpeg Export

**Files:**
- Modify: `apps/engine/src/video/nle.ts`
- Modify: `apps/engine/src/video/project.ts`
- Modify: `apps/engine/src/routes/edits.ts`
- Test: `apps/engine/test/nle-export.test.ts`

**Interfaces:**
- Consumes: `NLEState`, `loadOrInitNLEState` from Task 1.
- Produces in `apps/engine/src/video/nle.ts`:
  - `computeWhatsAppDimensions(width: number, height: number, maxEdge?: number): { width: number; height: number }`
  - `renderNLEMasterAndWhatsApp(opts: { projectDir: string; sourceVideoPath: string; nle: NLEState; outFinalPath: string; outWaPath: string }): Promise<{ finalPath: string; waPath: string; width: number; height: number; waWidth: number; waHeight: number }>`
- Produces HTTP endpoints in `apps/engine/src/routes/edits.ts`:
  - `POST /api/edits/:id/audio` (multipart `file` + `kind: "voice" | "music"`) -> `{ ok: true, relPath: string, duration: number, waveform: number[] }`
  - `POST /api/edits/:id/transcribe` -> `{ ok: true, wordCount: number }`

- [ ] **Step 1: Write failing tests in `apps/engine/test/nle-export.test.ts`**

```ts
import { describe, expect, it, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { computeWhatsAppDimensions, renderNLEMasterAndWhatsApp, type NLEState } from "../src/video/nle";
import { probeVideoMeta } from "../src/video/project";
import { resolveFfmpegBin } from "../src/paths";

const tmp = mkdtempSync(path.join(os.tmpdir(), "vcm-exp-"));

describe("Aspect-ratio multi-clip NLE FFmpeg export & proportional WhatsApp scaling", () => {
  afterAll(() => { rmSync(tmp, { recursive: true, force: true }); });

  it("computes aspect-preserving even WhatsApp dimensions capped at 1280px", () => {
    expect(computeWhatsAppDimensions(1080, 1920)).toEqual({ width: 720, height: 1280 });
    expect(computeWhatsAppDimensions(1920, 1080)).toEqual({ width: 1280, height: 720 });
    expect(computeWhatsAppDimensions(1080, 1080)).toEqual({ width: 1080, height: 1080 });
    expect(computeWhatsAppDimensions(1440, 1080)).toEqual({ width: 1280, height: 960 });
  });

  it("renders trimmed multi-clip 16:9 master + proportional 1280x720 WhatsApp MP4 with ducked BGM", async () => {
    const proj = path.join(tmp, "p1");
    mkdirSync(path.join(proj, "raw"), { recursive: true });
    mkdirSync(path.join(proj, "work"), { recursive: true });
    mkdirSync(path.join(proj, "out"), { recursive: true });
    const ff = resolveFfmpegBin();

    const rawVid = path.join(proj, "raw", "take.mp4");
    const voWav = path.join(proj, "work", "voice.wav");
    const bgmWav = path.join(proj, "work", "bgm.wav");
    execFileSync(ff, ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=navy:s=1080x1920:d=3", "-c:v", "libx264", "-pix_fmt", "yuv420p", rawVid]);
    execFileSync(ff, ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=2", voWav]);
    execFileSync(ff, ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=220:duration=3", bgmWav]);

    const nle: NLEState = {
      aspectRatio: { preset: "16:9", width: 1920, height: 1080, fitMode: "fit" },
      videoClips: [
        { id: "v1", source: "raw/take.mp4", sourceIn: 0, sourceOut: 1.0, timelineStart: 0 },
        { id: "v2", source: "raw/take.mp4", sourceIn: 1.5, sourceOut: 2.5, timelineStart: 1.0 },
      ],
      voiceClips: [{ id: "vo1", source: "work/voice.wav", sourceIn: 0, sourceOut: 2.0, timelineStart: 0, gain: 1.0, muted: false }],
      musicClips: [{ id: "m1", source: "work/bgm.wav", sourceIn: 0, sourceOut: 2.0, timelineStart: 0, gain: 0.4, fadeIn: 0.2, fadeOut: 0.2 }],
      sfxClips: [],
      autoDuckMusic: true,
      duckAmountDb: -12,
    };

    const res = await renderNLEMasterAndWhatsApp({
      projectDir: proj,
      sourceVideoPath: rawVid,
      nle,
      outFinalPath: path.join(proj, "out", "final.mp4"),
      outWaPath: path.join(proj, "out", "final-wa.mp4"),
    });

    expect(existsSync(path.join(proj, res.finalPath))).toBe(true);
    expect(existsSync(path.join(proj, res.waPath))).toBe(true);
    const masterMeta = await probeVideoMeta(path.join(proj, res.finalPath));
    const waMeta = await probeVideoMeta(path.join(proj, res.waPath));
    expect(masterMeta.width).toBe(1920);
    expect(masterMeta.height).toBe(1080);
    expect(Math.round(masterMeta.duration)).toBe(2);
    expect(waMeta.width).toBe(1280);
    expect(waMeta.height).toBe(720);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /Users/zero/Projects/Vour-Content-Management && npx vitest run apps/engine/test/nle-export.test.ts`
Expected: FAIL with `computeWhatsAppDimensions is not exported`.

- [ ] **Step 3: Implement `computeWhatsAppDimensions`, `renderNLEMasterAndWhatsApp`, `/audio`, `/transcribe`, and update `exportDualMp4`**

In `apps/engine/src/video/nle.ts`, implement proportional even-integer `computeWhatsAppDimensions` and FFmpeg filtergraph execution in `renderNLEMasterAndWhatsApp` (`trim` + `setpts=PTS-STARTPTS` + `concat` for `videoClips` with `-an` when audio stems exist; `scale`/`crop` for `fill` or `scale`/`pad` for `fit`; `atrim` + `volume` + `adelay` + `afade` + ducking volume expression when `autoDuckMusic` is active, falling back to `anullsrc` if no audio clips exist). Update `exportDualMp4` in `apps/engine/src/video/project.ts` to read `loadOrInitNLEState` and invoke `renderNLEMasterAndWhatsApp`. Add `POST /:id/audio` (saving to `<projectDir>/work/audio/` and probing duration + 120-bar waveform) and `POST /:id/transcribe` in `apps/engine/src/routes/edits.ts`.

- [ ] **Step 4: Run all engine & carousel tests to verify green**

Run: `cd /Users/zero/Projects/Vour-Content-Management && npm run test --workspace=packages/carousel-engine && npm run test --workspace=apps/engine`
Expected: PASS (all existing + new NLE tests pass).

- [ ] **Step 5: Commit**

```bash
cd /Users/zero/Projects/Vour-Content-Management
git add apps/engine/src/video/nle.ts apps/engine/src/video/project.ts apps/engine/src/routes/edits.ts apps/engine/test/nle-export.test.ts
git commit -m "feat(engine): add multi-clip trim, aspect-ratio reframe, and auto-ducked audio export"
```

---

### Task 3: Swift Package `apps/macos` Core Models, Theme & Non-Destructive Timeline Math

**Files:**
- Create: `apps/macos/Package.swift`
- Create: `apps/macos/Sources/VourContentCore/Theme/VCMTheme.swift`
- Create: `apps/macos/Sources/VourContentCore/Models/APIModels.swift`
- Create: `apps/macos/Sources/VourContentCore/Models/NLEModels.swift`
- Test: `apps/macos/Tests/VourContentTests/NLEModelsTests.swift`

**Interfaces:**
- Consumes: JSON wire shapes from `apps/engine` (`/api/edits`, `/api/edits/:id/nle`, `/api/studio/*`, `/api/topics`, `/api/carousels`, `/api/reverse-engineer`).
- Produces in `VourContentCore`:
  - `VCMTheme` (`dark`, `light`, surface/border/text/semantic `Color` tokens, `BrandMoonMark`, `VCMPressableButtonStyle`)
  - `APIModels.swift` (`EditSummary`, `EditDetailResponse`, `AgentCatalogItem`, `StyleItem`, `SFXItem`, `HomePayload`, `TopicItem`, `CarouselSummary`, `CarouselDetail`, `ReverseJob`, `SetupPayload`)
  - `NLEModels.swift`:
    - `enum AspectPreset: String, Codable, CaseIterable` (`case vertical9x16 = "9:16"`, `case landscape16x9 = "16:9"`, `case square1x1 = "1:1"`, `case classic4x3 = "4:3"`, `case custom = "custom"`)
    - `enum FitMode: String, Codable, CaseIterable` (`case fill = "fill"`, `case fit = "fit"`)
    - `struct NLEState: Codable, Equatable` (exact JSON key parity with Task 1 `nle.ts`)
    - `NLEState.clampEven(_ value: Int) -> Int`
    - `NLEState.applyAspectPreset(_ preset: AspectPreset, customWidth: Int?, customHeight: Int?)`
    - `NLEState.totalDuration: Double`
    - `NLEState.timelineToSourceTime(_ timelineTime: Double) -> (clip: NLEVideoClip, sourceTime: Double)?`
    - `NLEState.splitVideoClip(at timelineTime: Double) -> Bool` (enforces `>= 0.10s` on each side)
    - `NLEState.trimVideoClip(id: String, inDelta: Double, outDelta: Double, maxSourceDuration: Double)`
    - `NLEState.deleteVideoClip(id: String, ripple: Bool)`
    - `CircleGeometry.boundingRegion(strokes: [[[Double]]], compWidth: Int, compHeight: Int) -> FrameRegion?`

- [ ] **Step 1: Scaffold `apps/macos/Package.swift` and write failing `NLEModelsTests.swift`**

Create `apps/macos/Package.swift` (`swift-tools-version: 6.0`, `platforms: [.macOS(.v15)]`, targets `VourContentCore` and `VourContentTests`) and `NLEModelsTests.swift`:

```swift
import XCTest
@testable import VourContentCore

final class NLEModelsTests: XCTestCase {
    func testAspectPresetsAndEvenDimensionClamping() {
        XCTAssertEqual(NLEState.clampEven(1081), 1082)
        XCTAssertEqual(NLEState.clampEven(12), 240)
        XCTAssertEqual(NLEState.clampEven(9999), 3840)

        var state = NLEState.singleClipDefault(source: "out/final.mp4", duration: 10, width: 1080, height: 1920)
        state.applyAspectPreset(.landscape16x9, customWidth: nil, customHeight: nil)
        XCTAssertEqual(state.aspectRatio.width, 1920)
        XCTAssertEqual(state.aspectRatio.height, 1080)

        state.applyAspectPreset(.custom, customWidth: 1081, customHeight: 1351)
        XCTAssertEqual(state.aspectRatio.width, 1082)
        XCTAssertEqual(state.aspectRatio.height, 1352)
    }

    func testSplitRejectsEdgeMicroFragmentsAndRippleDeletesMiddleSegment() {
        var state = NLEState.singleClipDefault(source: "out/final.mp4", duration: 10.0, width: 1080, height: 1920)
        XCTAssertFalse(state.splitVideoClip(at: 0.04))
        XCTAssertFalse(state.splitVideoClip(at: 9.96))

        XCTAssertTrue(state.splitVideoClip(at: 3.0))
        XCTAssertTrue(state.splitVideoClip(at: 7.0))
        XCTAssertEqual(state.videoClips.count, 3)

        let middleId = state.videoClips[1].id
        state.deleteVideoClip(id: middleId, ripple: true)
        XCTAssertEqual(state.videoClips.count, 2)
        XCTAssertEqual(state.videoClips[1].timelineStart, 3.0, accuracy: 0.001)
        XCTAssertEqual(state.totalDuration, 6.0, accuracy: 0.001)

        let mapped = state.timelineToSourceTime(3.5)
        XCTAssertEqual(mapped?.sourceTime ?? -1, 7.5, accuracy: 0.001)
    }
}
```

- [ ] **Step 2: Run `swift test` to verify it fails**

Run: `cd /Users/zero/Projects/Vour-Content-Management/apps/macos && swift test`
Expected: FAIL (`cannot find 'NLEState' in scope`).

- [ ] **Step 3: Implement `VCMTheme.swift`, `APIModels.swift`, and `NLEModels.swift`**

Implement exact `DESIGN.md` Dark/Light hex tokens, `BrandMoonMark` half-moon vector `Shape`, `VCMPressableButtonStyle` (`scaleEffect(configuration.isPressed ? 0.96 : 1.0)`), full `Codable` DTOs in `APIModels.swift`, and `NLEState` operations + `CircleGeometry` in `NLEModels.swift`.

- [ ] **Step 4: Run `swift test` to verify it passes**

Run: `cd /Users/zero/Projects/Vour-Content-Management/apps/macos && swift test`
Expected: PASS (`Executed 2 tests, with 0 failures`).

- [ ] **Step 5: Commit**

```bash
cd /Users/zero/Projects/Vour-Content-Management
git add apps/macos/Package.swift apps/macos/Sources/VourContentCore apps/macos/Tests/VourContentTests/NLEModelsTests.swift
git commit -m "feat(macos): add Swift core models, monochrome theme tokens, and NLE timeline math"
```

---

### Task 4: Managed Engine Child Process, REST/SSE Client & Real-Time `AVMutableComposition` / Mic Recorder

**Files:**
- Create: `apps/macos/Sources/VourContentCore/Engine/EngineProcessManager.swift`
- Create: `apps/macos/Sources/VourContentCore/Engine/EngineAPIClient.swift`
- Create: `apps/macos/Sources/VourContentCore/Media/NativeAVBuilder.swift`
- Test: `apps/macos/Tests/VourContentTests/EngineAndAVTests.swift`

**Interfaces:**
- Consumes: `APIModels.swift`, `NLEModels.swift` from Task 3.
- Produces in `VourContentCore`:
  - `@MainActor @Observable public final class EngineProcessManager`
    - `public static func buildDaemonEnvironment(vcmRoot: URL, port: Int) -> [String: String]`
    - `public func ensureRunning() async throws`
    - `public func stop()`
    - `public var baseURL: URL`, `public var isHealthy: Bool`, `public var recentLogs: [String]`
    - `public var onSSEEvent: ((String, Data) -> Void)?`
  - `public actor EngineAPIClient`
    - Typed methods for `fetchHome()`, `fetchEdits()`, `fetchEditDetail(id:)`, `createSampleEdit()`, `createEdit(...)`, `fetchNLE(id:)`, `saveNLE(id:state:)`, `sendFrameNote(...)`, `stopRun(id:)`, `exportEdit(id:)`, `uploadEditAudio(id:kind:fileURL:)`, `transcribeEdit(id:)`, `fetchSFXCatalog()`, `fetchStyles()`, `fetchAssets()`, `fetchTopics()`, `createTopic(...)`, `extractNotes(...)`, `launchTopic(...)`, `fetchCarousels()`, `createCarousel(...)`, `fetchCarouselDetail(id:)`, `runCarouselStep(...)`, `fetchReverseEngineer()`, `startReverseJob(...)`, `approveReverseJob(id:)`, `fetchSetup()`, `relinkSkills()`.
  - `public enum NativeAVBuilder`
    - `public static func buildPlayerItem(projectDir: URL, nle: NLEState, includeVideoTrack: Bool) async throws -> AVPlayerItem`
  - `@MainActor @Observable public final class MicRecorderService`
    - `public func startRecording(in directory: URL) throws -> URL`
    - `public func stopRecording() -> URL?`

- [ ] **Step 1: Write failing tests in `apps/macos/Tests/VourContentTests/EngineAndAVTests.swift`**

```swift
import XCTest
import AVFoundation
@testable import VourContentCore

final class EngineAndAVTests: XCTestCase {
    func testBuildDaemonEnvironmentInjectsToolchainPathsForFinderLaunch() {
        let env = EngineProcessManager.buildDaemonEnvironment(
            vcmRoot: URL(fileURLWithPath: "/Users/zero/Projects/Vour-Content-Management"),
            port: 4801,
            baseEnv: ["PATH": "/usr/bin:/bin", "HOME": "/Users/zero"]
        )
        let path = env["PATH"] ?? ""
        XCTAssertTrue(path.contains("/opt/homebrew/bin"))
        XCTAssertTrue(path.contains("/Users/zero/.local/bin"))
        XCTAssertTrue(path.contains("/Users/zero/.opencode/bin"))
        XCTAssertTrue(path.contains("/Users/zero/.cache/vour-editor/venv/bin"))
        XCTAssertEqual(env["VCM_ENGINE_PORT"], "4801")
    }

    func testNativeAVBuilderCreatesAudioOnlyAndVideoAudioPlayerItemsFromSynthesizedClips() async throws {
        let tmp = FileManager.default.temporaryDirectory.appendingPathComponent("vcm-av-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: tmp, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: tmp) }

        let vid = tmp.appendingPathComponent("clip.mp4")
        let vo = tmp.appendingPathComponent("vo.wav")
        let bgm = tmp.appendingPathComponent("bgm.wav")

        let ff = Process()
        ff.executableURL = URL(fileURLWithPath: "/opt/homebrew/bin/ffmpeg")
        ff.arguments = ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=black:s=640x360:d=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", vid.path]
        try ff.run(); ff.waitUntilExit()

        for wav in [vo, bgm] {
            let p = Process()
            p.executableURL = URL(fileURLWithPath: "/opt/homebrew/bin/ffmpeg")
            p.arguments = ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=330:duration=2", wav.path]
            try p.run(); p.waitUntilExit()
        }

        var nle = NLEState.singleClipDefault(source: "clip.mp4", duration: 2.0, width: 640, height: 360)
        _ = nle.splitVideoClip(at: 1.0)
        nle.voiceClips = [NLEAudioClip(id: "vo", source: "vo.wav", sourceIn: 0, sourceOut: 1.5, timelineStart: 0, gain: 1.0, muted: false)]
        nle.musicClips = [NLEMusicClip(id: "bgm", source: "bgm.wav", sourceIn: 0, sourceOut: 2.0, timelineStart: 0, gain: 0.5, fadeIn: 0.2, fadeOut: 0.2)]

        let item = try await NativeAVBuilder.buildPlayerItem(projectDir: tmp, nle: nle, includeVideoTrack: true)
        XCTAssertNotNil(item.audioMix)
        XCTAssertEqual(CMTimeGetSeconds(item.asset.duration), 2.0, accuracy: 0.15)
    }
}
```

- [ ] **Step 2: Run `swift test` to verify it fails**

Run: `cd /Users/zero/Projects/Vour-Content-Management/apps/macos && swift test`
Expected: FAIL (`cannot find 'EngineProcessManager' in scope`).

- [ ] **Step 3: Implement `EngineProcessManager.swift`, `EngineAPIClient.swift`, and `NativeAVBuilder.swift`**

Implement `EngineProcessManager` (probes `/health`, spawns `/opt/homebrew/bin/node apps/engine/dist/server.js` when offline, opens long-lived `URLSession.bytes(for:)` SSE reader on `/api/events`, kills child on `stop()`), `EngineAPIClient` (JSON + multipart form-data upload helpers), and `NativeAVBuilder` (`AVMutableComposition` inserting video-only `videoClips` segments when `includeVideoTrack == true`, `voiceClips` track, `musicClips` track with `AVMutableAudioMixInputParameters` fade ramps + `-12 dB` ducking ramps across active `voiceClips` intervals, and `sfxClips` track) plus `MicRecorderService` (`AVAudioRecorder` `.mpeg4AAC` 44.1kHz).

- [ ] **Step 4: Run `swift test` to verify it passes**

Run: `cd /Users/zero/Projects/Vour-Content-Management/apps/macos && swift test`
Expected: PASS (`Executed 4 tests, with 0 failures`).

- [ ] **Step 5: Commit**

```bash
cd /Users/zero/Projects/Vour-Content-Management
git add apps/macos/Sources/VourContentCore/Engine apps/macos/Sources/VourContentCore/Media apps/macos/Tests/VourContentTests/EngineAndAVTests.swift
git commit -m "feat(macos): add managed engine daemon, API/SSE client, and live AVComposition builder"
```

---

### Task 5: Hybrid Aspect-Ratio Stage, `WKWebView` Bridge, Native Circle Canvas & Fullscreen Presentation

**Files:**
- Modify: `apps/macos/Package.swift` (add executable target `VourContentApp` depending on `VourContentCore`)
- Create: `apps/macos/Sources/VourContentApp/VideoStudio/HyperFramesWebStage.swift`
- Create: `apps/macos/Sources/VourContentApp/VideoStudio/NativeVideoStage.swift`
- Create: `apps/macos/Sources/VourContentApp/VideoStudio/CircleOverlayView.swift`
- Create: `apps/macos/Sources/VourContentApp/VideoStudio/StageFullscreenWindow.swift`

**Interfaces:**
- Consumes: `VCMTheme`, `NLEModels`, `NativeAVBuilder` from Tasks 3 & 4.
- Produces in `VourContentApp`:
  - `HyperFramesWebStage: NSViewRepresentable` (loads `/preview/:editId/<entry>`, mutes WebView media, scales root composition to active `aspectRatio` box with `fill`/`fit`, seeks piecewise `t_comp`, and evaluates `inspectElementsAt(normX, normY)` returning `[String]` DOM selectors)
  - `NativeVideoStage: NSViewRepresentable` (`AVPlayerView` / `AVPlayerLayer` with `.resizeAspectFill` for `fill` and `.resizeAspect` for `fit`, zero default browser/QuickTime chrome)
  - `CircleOverlayView: View` (high-DPI `#FF5A36` stroke & single-click proportional circle generator over normalized `0..1` coordinates)
  - `StageFullscreenController` (`@MainActor` AppKit borderless black fullscreen `NSWindow` toggled via `F` or button, `Esc` to dismiss, floating minimal Play/Pause + Timecode + Scrub HUD)

- [ ] **Step 1: Add `VourContentApp` target to `Package.swift` and implement stage components**

Add `.executableTarget(name: "VourContentApp", dependencies: ["VourContentCore"])` to `apps/macos/Package.swift` along with a minimal placeholder `@main` entry if needed to compile, then create `HyperFramesWebStage.swift`, `NativeVideoStage.swift`, `CircleOverlayView.swift`, and `StageFullscreenWindow.swift`.

- [ ] **Step 2: Verify `swift build` compiles cleanly with zero warnings/errors under Swift 6 strict concurrency**

Run: `cd /Users/zero/Projects/Vour-Content-Management/apps/macos && swift build`
Expected: `Build complete!` with exit code `0`.

- [ ] **Step 3: Run `swift test` to ensure core tests still pass**

Run: `cd /Users/zero/Projects/Vour-Content-Management/apps/macos && swift test`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
cd /Users/zero/Projects/Vour-Content-Management
git add apps/macos/Package.swift apps/macos/Sources/VourContentApp
git commit -m "feat(macos): add aspect-ratio stage, HyperFrames WKWebView bridge, Circle canvas, and fullscreen HUD"
```

---

### Task 6: Multi-Track Native NLE Timeline, Voice/Music/71-SFX Mixer & 3-Pane `VideoStudioView`

**Files:**
- Create: `apps/macos/Sources/VourContentApp/VideoStudio/VideoStudioViewModel.swift`
- Create: `apps/macos/Sources/VourContentApp/VideoStudio/NLETimelineView.swift`
- Create: `apps/macos/Sources/VourContentApp/VideoStudio/VideoStudioView.swift`

**Interfaces:**
- Consumes: `EngineAPIClient`, `EngineProcessManager`, `NativeAVBuilder`, `MicRecorderService`, `HyperFramesWebStage`, `NativeVideoStage`, `CircleOverlayView`, `StageFullscreenController` from Tasks 3-5.
- Produces:
  - `@MainActor @Observable final class VideoStudioViewModel` (owns `AVPlayer` master clock `addPeriodicTimeObserver` at `1/30s`, synchronizes `HyperFramesWebStage` piecewise seeks in `Live edit` mode, auto-saves `NLEState` debounced via `PUT /api/edits/:id/nle`, handles `splitAtPlayhead()`, `deleteSelectedClip()`, `recordOrStopMic()`, `importAudioFile(kind:)`, `previewAndDropSFX(_:)`, `sendNote(stopAndSend:)`, `exportDual()`, `approveEdit()`)
  - `VideoStudioView: View` (Top header with inline `9:16 | 16:9 | 1:1 | 4:3 | Custom` + `W x H` + `Fill/Fit` + `Fullscreen` + `Export` + `Approve`; Left 6-step Progress pane; Center Aspect-Locked Stage + `NLETimelineView` 6 lanes; Right `Chat | Edit | Script | Checks` inspector with inline 5-agent selector & `"Ask AI to reflow composition"` quick action)

- [ ] **Step 1: Implement `VideoStudioViewModel.swift` and `NLETimelineView.swift`**

Build the master `AVPlayer` periodic observer (`30 Hz`), piecewise `timelineToSourceTime` sync for `Live edit`, transport toolbar (`←`, `Play/Pause`, `→`, `.monospacedDigit()` clock, `Cut Cmd+B`, `Delete`, `Ripple`, `Voice` popover with Mac Mic recording meter & file import & Parakeet transcribe, `Music & SFX` popover with BGM import + auto-ducking toggle + searchable `71 SFX Pack` preview/drop, `Circle`, speed `1x/1.5x/2x`, mute, fullscreen `F`, zoom `1x..6x`), and the 6 synchronized horizontally scrollable lanes (`Video` filmstrip + draggable trim handles, `Scenes`, `Captions`, `Voice` waveform + gain, `Music & SFX` draggable pills, `Notes` pins).

- [ ] **Step 2: Implement `VideoStudioView.swift` 3-pane layout**

Assemble the header bar (including inline Aspect Ratio chips & Custom even-clamped `W × H` fields), Left Progress column, Center Stage + `NLETimelineView`, and Right 4-tab Inspector (`Chat`, `Edit` master mixer sliders, `Script` clickable word chips, `Checks`). Ensure zero `$0` strings, zero em-dashes, and zero `<select>` / unstyled OS dropdowns.

- [ ] **Step 3: Compile and run tests**

Run: `cd /Users/zero/Projects/Vour-Content-Management/apps/macos && swift build && swift test`
Expected: `Build complete!` and all tests PASS.

- [ ] **Step 4: Commit**

```bash
cd /Users/zero/Projects/Vour-Content-Management
git add apps/macos/Sources/VourContentApp/VideoStudio
git commit -m "feat(macos): add multi-track NLE timeline, voice/music/SFX mixer, and 3-pane VideoStudioView"
```

---

### Task 7: Native Workstation Shell & All Remaining VCM Modules

**Files:**
- Create: `apps/macos/Sources/VourContentApp/VourContentApp.swift`
- Create: `apps/macos/Sources/VourContentApp/AppShellView.swift`
- Create: `apps/macos/Sources/VourContentApp/Modules/HomeView.swift`
- Create: `apps/macos/Sources/VourContentApp/Modules/EditsLandingView.swift`
- Create: `apps/macos/Sources/VourContentApp/Modules/ReverseEngineerView.swift`
- Create: `apps/macos/Sources/VourContentApp/Modules/CarouselsView.swift`
- Create: `apps/macos/Sources/VourContentApp/Modules/CarouselStudioView.swift`
- Create: `apps/macos/Sources/VourContentApp/Modules/TopicsView.swift`
- Create: `apps/macos/Sources/VourContentApp/Modules/StudioVaultView.swift`
- Create: `apps/macos/Sources/VourContentApp/Modules/SkillsAndSetupView.swift`

**Interfaces:**
- Consumes: `EngineProcessManager`, `EngineAPIClient`, `VCMTheme`, `VideoStudioView` from Tasks 3-6.
- Produces: Complete multi-module macOS workstation application (`VourContentApp`) with keyboard menu commands (`Space`, `C`, `Cmd+B`, `Delete`, `F`, `Cmd+=`, `Cmd+-`) and Dark / White mode persistence.

- [ ] **Step 1: Implement `VourContentApp.swift`, `AppShellView.swift`, `HomeView.swift`, and `EditsLandingView.swift`**

Boot `EngineProcessManager` on launch, terminate cleanly on `NSApplication.willTerminateNotification`, render the `228pt` monochrome sidebar (collapsing automatically when entering dedicated 3-pane `VideoStudioView` or `CarouselStudioView`), Dark/White mode toggle, `HomeView` (stock counters + native `DatePicker` WIB scheduler), and `EditsLandingView` (Finder drag-and-drop + `NSOpenPanel` video/audio picker, `Try it on a sample`, `From my footage` / `Faceless` toggle, inline AI Agent & Style chips, project grid showing `Antigravity V1/V2`, `Graphite V2`, `Lightbox V2`, `Awareness Comparison`).

- [ ] **Step 2: Implement `ReverseEngineerView.swift`, `CarouselsView.swift`, `CarouselStudioView.swift`, `TopicsView.swift`, `StudioVaultView.swift`, and `SkillsAndSetupView.swift`**

Implement:
- `ReverseEngineerView`: 7-step live SSE progress, Pinterest / TikTok / YouTube URL box, `NSOpenPanel` **Browse video file** button (no `workspace/references` dropdown), inline Base Editor & 5-Agent chips, cut-sheet image preview, Checkpoint approval, and Scorecard.
- `CarouselsView` & `CarouselStudioView`: inline AI Provider chips, 5-step `@vourdev` wizard, embedded `WKWebView` rendering live `previewHtml` (`1080x1350`), Markdown brief editor, Web Evidence Gate with `NSOpenPanel` upload, scoped revision chat, caption/hashtag copy, and `Export 1080x1350` + `Reveal in Finder`.
- `TopicsView`, `StudioVaultView` (Styles, Cutouts grid, 3D `.glb` QuickLook/Finder reveal, Backgrounds), and `SkillsAndSetupView` (registered skills + local toolchain/CLI agent doctor + `Relink Global Skills`).

- [ ] **Step 3: Audit Swift sources for `antislop-ui` compliance and compile release binary**

Run: `cd /Users/zero/Projects/Vour-Content-Management && (! grep -rn "\$0\|—" apps/macos/Sources) && cd apps/macos && swift build -c release && swift test`
Expected: Zero forbidden strings, release `Build complete!`, and all tests PASS.

- [ ] **Step 4: Commit**

```bash
cd /Users/zero/Projects/Vour-Content-Management
git add apps/macos/Sources/VourContentApp
git commit -m "feat(macos): implement full native SwiftUI workstation modules and app shell"
```

---

### Task 8: Retire `apps/web`, Package `dist/VourContent.app` & End-to-End Native Launch Verification

**Files:**
- Create: `scripts/build-macos-app.sh`
- Delete: `apps/web/`
- Modify: `package.json`
- Modify: `scripts/dev.mjs`

**Interfaces:**
- Consumes: `apps/engine/dist/server.js` (Task 2) and `apps/macos/.build/release/VourContentApp` (Task 7).
- Produces:
  - `dist/VourContent.app` (signed ad-hoc via `codesign --force --deep --sign -` for clean local macOS execution & mic permission prompt)
  - Root `npm run build`, `npm run macos:open`, `npm test`, `npm run typecheck`, `npm run doctor`.

- [ ] **Step 1: Remove `apps/web` and update root `package.json` & `scripts/dev.mjs`**

Delete `apps/web/`, remove `"apps/web"` from `package.json` `workspaces`, and update root scripts:
- `"build"`: `"npm run build --workspace=packages/carousel-engine && npm run build --workspace=apps/engine && bash scripts/build-macos-app.sh"`
- `"typecheck"`: `"npm run typecheck --workspace=packages/carousel-engine && npm run typecheck --workspace=apps/engine && (cd apps/macos && swift build)"`
- `"test"`: `"npm run test --workspace=packages/carousel-engine && npm run test --workspace=apps/engine && (cd apps/macos && swift test)"`
- `"macos:open"`: `"bash scripts/build-macos-app.sh && open dist/VourContent.app"`
- `"dev"`: launches engine + opens `dist/VourContent.app` (no Next.js browser server).

- [ ] **Step 2: Write `scripts/build-macos-app.sh`**

Create `scripts/build-macos-app.sh` (`chmod +x`) that builds `apps/macos` in release mode, assembles `dist/VourContent.app/Contents/{Info.plist,MacOS/VourContentApp,Resources/vcm-root.txt}` (storing the resolved repository root path so `VourContent.app` finds `apps/engine/dist/server.js` and `workspace/` even when launched directly from Finder), sets `CFBundleIdentifier` (`com.vour.content-management`), `LSMinimumSystemVersion` (`15.0`), `NSHighResolutionCapable` (`true`), `NSMicrophoneUsageDescription`, and runs ad-hoc `codesign --force --deep --sign - dist/VourContent.app`.

- [ ] **Step 3: Run full `typecheck`, `build`, `test`, `doctor`, and live `.app` launch smoke check**

Run:
```bash
cd /Users/zero/Projects/Vour-Content-Management
npm run typecheck
npm run build
npm test
npm run doctor
open -gj dist/VourContent.app
sleep 3
curl -sf http://127.0.0.1:4801/health
curl -sf http://127.0.0.1:4801/api/edits/awareness-graphite/nle | head -c 300
osascript -e 'quit app "VourContent"' || pkill -f VourContentApp || true
```
Expected: All builds/tests exit `0`, `dist/VourContent.app` launches cleanly, auto-starts the embedded `:4801` engine, serves `/health` and `/api/edits/awareness-graphite/nle`, and quits cleanly terminating its child engine process.

- [ ] **Step 4: Commit**

```bash
cd /Users/zero/Projects/Vour-Content-Management
git rm -rf --ignore-unmatch apps/web
git add package.json package-lock.json scripts/
git commit -m "build(macos): package dist/VourContent.app and retire browser apps/web frontend"
```

---

### Task 9: Option B `.gitignore`, Pre-Push Tree Audit & Push to GitHub `origin/main`

**Files:**
- Modify: `.gitignore`
- Create: `scripts/verify-git-tree.mjs`
- Create: `workspace/.gitkeep` (and `.gitkeep` placeholders for `workspace/{edits,carousels,reverse-engineered,references,data}`)

**Interfaces:**
- Produces: Clean verified Git commit history pushed to `https://github.com/muhammad-adhinugroho/vour-content-management.git` (`main`).

- [ ] **Step 1: Update `.gitignore` for Option B and create `scripts/verify-git-tree.mjs`**

Update `.gitignore` to ignore `node_modules/`, `dist/`, `.build/`, `apps/macos/.build/`, `*.app/`, `.next/`, `workspace/*` (whitelisting `!workspace/.gitkeep` and `!workspace/*/.gitkeep`), `**/Personal Fonts/**`, `**/fonts/obviously/**`, `**/venv/**`, `**/__pycache__/**`, `*.mp4`, `*.mov`, `*.webm`, `*.m4v`, `*.glb`, and `*.wav`/`*.mp3`/`*.m4a` while explicitly whitelisting `!video-skills/**/71 SFX PACK/**` and `!assets/Cutouts/*.png`.

Write `scripts/verify-git-tree.mjs` that runs `git status --porcelain` / `git ls-files` after staging and asserts:
1. Zero staged/tracked files exceed `25 * 1024 * 1024` bytes (`25 MB`).
2. Zero staged/tracked paths match `Personal Fonts`, `fonts/obviously`, `workspace/edits/`, `workspace/audit/`, `.db`, or `.env`.
3. At least `50` files from `71 SFX PACK` and `10` files from `assets/Cutouts/` plus `apps/macos/Package.swift` are tracked.

- [ ] **Step 2: Stage repository, run `node scripts/verify-git-tree.mjs`, and verify local workspace files remain intact on disk**

Run:
```bash
cd /Users/zero/Projects/Vour-Content-Management
git add -A
node scripts/verify-git-tree.mjs
ls -la "workspace/edits/Comparisons/Awareness-Duo/Graphite" "workspace/edits/Topic"
```
Expected: `VERIFY_GIT_TREE_PASSED` with max file size `< 25 MB`, and local `workspace/edits/...` projects untouched on disk.

- [ ] **Step 3: Commit final repository state and push to `https://github.com/muhammad-adhinugroho/vour-content-management.git`**

Run:
```bash
cd /Users/zero/Projects/Vour-Content-Management
git commit -m "chore(repo): configure Option B gitignore and pre-push tree audit" || true
git remote remove origin 2>/dev/null || true
git remote add origin https://github.com/muhammad-adhinugroho/vour-content-management.git
git push -u origin main
```
Expected: Push succeeds (`main -> main`) with exit code `0`.

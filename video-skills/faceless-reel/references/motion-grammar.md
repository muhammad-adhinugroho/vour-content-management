# Motion Grammar & Visual Safeguards (9:16 30fps Faceless Reels)

Reusable frame-by-frame motion design rules for any topic (coding tutorials, GitHub launches, CLI tool teardowns, AI workflows, tech news, or explainers).

## 1. Frame-Accurate Timing Recipes (`assets/motion-kit.js`)
| Helper | Frames @ 30fps | Seconds | Easing & Notes |
| --- | --- | --- | --- |
| `hardCut` | `0f` cut (+`4f` settle) | `0.00s` (+`0.14s`) | Default straight cut between scenes on a speech pause or audio beat; zero cross-fade collision |
| `blurWordIn` | `5–7f` | `0.17–0.23s` | `blur(8px) scale(0.92) -> blur(0px) scale(1)`, `power3.out`, triggered on spoken word onset |
| `whipPan` | `14f` | `0.47s` | Horizontal lateral slide (`±55%`) with subtle mid-pan blur (`<=6px` on DOM wrapper, NEVER on `<video>`); use sparingly |
| `tiltRackIn` | `14f` | `0.47s` | `rotation: -8° -> 0°`, `blur(10px) -> 0px`, `scale: 0.94 -> 1`, `power3.out` |
| `irisWipe` | `5–6f` | `0.20s` | Circular `clipPath` (`circle(0%) -> circle(85%)`), `power2.inOut`, snaps cleanly at hero dark/light pivots |
| `unfurlPillConnector` | `10f` card | `0.34s` | Angled card unfurl + optional trunk/branch SVG `strokeDashoffset` + click-gated `rippleEl` & full-width `strikeEl` |
| `syncPhaseHeaders` | `7f` swap | `0.24s` | Cross-fades stacked top headlines, explainer pills, and bottom captions cleanly across render workers |
| `kineticChars` | `10f` / char | `0.34s`, `0.024s` stagger | `y: 58 -> 0`, `scale: 0.82 -> 1`, `back.out(1.7)` |

## 2. Transition Discipline & Audio-Pause Sync (Short Reels)
- **Max 2–3 Transition Effects per Short Video**: Place full transition effects (`irisWipe` / reverse iris, `whipPan`, or shared-element morph continuity) **only at 2–3 key structural pivots** (e.g., opening payoff, light-to-dark shift, or final summary).
- **Straight Cuts Everywhere Else (`hardCut`)**: Use crisp hard cuts for all remaining scene transitions so the pacing stays clean, punchy, and distraction-free.
- **Cut / Transition Timing Sync**: Anchor every transition and hard cut cleanly inside natural **speech pauses** (inter-sentence gaps in `work/tx/words.json`, `>= 120–250ms` silence) or exact **audio beat hits**, pairing transition effects with matching whoosh/impact SFX in `work/cues.json`.
- **Zero Mid-Transition Collisions**: On hard cuts, hide outgoing DOM + Three.js groups at exact `t_cut` before showing incoming elements. On `irisWipe` transitions, clear outgoing text just ahead of the wipe and hold 3D stages until the iris completely covers them.

## 3. Reusable Visual Safeguards (Apply to Every Topic)
1. **One Background Grid Only**: Select ONE light background plate (`bg-grid.jpg` = `grid-clean-upscaled.jpg` by default). NEVER stack clean grids, window shadows, and dotted corner videos over each other.
2. **Concentric Center Hooks**: Shared brand badges and hero hook figures (pricing, benchmark stats, star counts, speed multipliers) must land dead-center `(540px, 960px)` over the grid with matching shock rings; shift preceding intro copy cleanly out of the center first, and never flash dark translucent overlays behind dark ink.
3. **Click-Gated Actions & Proper Rounded Directory Tree Connectors**:
   - Trigger strikes, checks, branch color shifts, or reveals **strictly at `clickAt`** alongside pointer click press + ripple, never early; keep counter pill cross-swaps strictly sequential (old out before new in, inside `overflow: hidden`) so digits never ghost on top of each other.
   - Keep counters strictly sequential (old out before new in, inside `overflow: hidden`) so digits never ghost on top of each other, and keep `.stack-tag` / status badges solid opaque (never translucent over grids). Only draw an exterior directory tree (`tree-root` -> `trunk` -> `conn-N`) when hierarchical lineage adds meaning; otherwise keep pill stacks cleanly centered with full-width strikethroughs (`left: 20px; right: 20px`) that cover the whole item.
4. **Meaningful 3D Workflows & Natural Left->Right Lighting**:
   - Use `three-kit.js` `createWorkflowRow(steps)` with recognizable icons (`waveform`, `code`, `gear`, `server`, `play`) + directional `──▶` arrows tailored to the video's actual topic (e.g., `CLONE -> CONFIG -> SHIP`, `INPUT -> PARSE -> OUTPUT`)—never abstract geometric placeholders or unrequested floating orbs.
   - Use `createSpotlightRig()` so lamp housing, dual feathered volumetric cones (`outerBeam` + warm `coreBeam`), lens bloom, and `SpotLight` share one collinear optical axis sweeping **Left -> Right**, re-tinted to neutral studio metal with full fixture visible inside top margin and `>=45px` clearance above text.
5. **Stationary Device Mockups & Synchronized In-Screen Demos**:
   - Keep `iphone-pro.glb` / `ipad-pro.glb` **rock-steady and upright** (`rotation(0,0,0)`) during UI/feature explanations; animate inside the screen rather than spinning the device shell.
   - Render authentic status bars via `drawIOSStatusBar()` flanking the `DynamicIsland`.
   - Synchronize top headlines, explainer pills, bottom status descriptions, and inside-screen tabs (`syncPhaseHeaders`) 1:1 with the narration—never keep a stale headline across different concepts or show opaque file paths (`*.mp4`) instead of human-readable status labels. Always `ctx.clip()` morphing cards to prevent text spill.
6. **Typography, Contrast & Creator CTA**:
   - Use the `Obviously` font family exclusively with zero decorative filler words (`"only with"`, etc.).
   - Adapt HUD ink across light (`#555861`) and dark (`#C2C6D2`) scenes for WCAG AA contrast; mark intentional overlaps (`data-layout-allow-overlap`), strikethroughs (`data-layout-allow-occlusion`), and slide-outs (`data-layout-allow-overflow`).
   - End on a pure `#FFFFFF` creator CTA with circular headshot (`290px`, `center 22%`), italic CTA phrase, and `@handle`.

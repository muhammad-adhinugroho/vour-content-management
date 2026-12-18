# Shared Assets Catalog & Topic Routing

Root asset vault: `/Users/zero/Projects/Vour-Content-Management/assets/`

## 1. Backgrounds (`Assets/Background/`)
Select **one** plate per video (`new-reel.sh <dir> <dur> [clean|shadow|silver-peel]`):
| File | Dimensions | Use |
| --- | --- | --- |
| `grid-clean-upscaled.jpg` | `2944×5232` | Default pure clean editorial graph grid (razor-sharp on camera zooms) |
| `grid-window-shadow.jpg` | `736×1308` | Soft daylight window-shadow editorial grid |
| `grid-silver-corner-peel.mp4` | `714×1260` `48fps` -> `30fps` | Animated silver corner-peel grid (`new-reel.sh` crops border seam & converts to `1080×1920 30fps`) |

## 2. 3D GLB Library (`Assets/Models/`)
Copy only needed `.glb` files into `<project>/assets/models/` and load via `three-kit.js`. Preserve CC-BY credits per `Assets/Models/ATTRIBUTION.md`.

### Topic-to-Model Routing
- **Mobile, Tablet & Laptop Screen Demos**: `macbook-pro-m3-rigged.glb` (CC-BY/MIT Space Black M3 16" with animatable `LidPivot` & `Screen` via `rigMacbookPro`), `ipad-pro.glb` (MIT 11" `1668×2420` `Screen`), `iphone-pro.glb` (MIT `1206×2622` `Screen` + `DynamicIsland`).
- **Coding Tutorials, Hardware & Dev Workflows**: `motherboard-cpu.glb` (CC0 14.4k-tri PBR CPU/RAM/PCB motherboard), `keyboard-programmer.glb` (64k tris mechanical), `laptop-macbook.glb`, `monitor-dual.glb`, `magnifying.glb`, `wrench.glb`.
- **Studio Lighting & Optical Props**: `lamp-industrial-hanging.glb` (CC0 PBR caged hanging studio dome lamp — natural `-Y` hang), `lamp-modern-globe.glb` (CC0 PBR), `desk-lamp-arm.glb` (CC0 PBR 24k tris), `studio-spotlight.glb` (CC0 PBR), `camera-lens.glb` (CC0 PBR 27k-tri camera & lens).
- **GitHub Repos, Cloud Infra & AI**: `rocket.glb`, `gear-cog.glb`, `padlock.glb`, `server-rack.glb`, `brain.glb`, plus `three-kit.js` `createWorkflowRow()`.
- **Time, Cost & Editorial Metaphors**: `watch-chronograph.glb` (CC0 PBR 15.6k-tri chronograph with separate `pocket_watch_hand_*` nodes), `clock-wall.glb` (CC0 PBR moving hands), `coin-dollar.glb`, `lightbulb.glb`, `headphones.glb`, `mask-anon.glb`.
- **Classical Statues, Chess & Sculptures (`.glb`)**: `statue-marble-bust.glb` (CC0 PBR classical bust), `statue-gothic.glb` (CC0 PBR full stone statue), `statue-angel.glb`, `column-greek.glb`, `chess-set.glb` (CC0 PBR 33 separate piece/board nodes), `chess-king.glb`, `chess-knight.glb`.
- **Transparent RGBA Cutout Vault (`Assets/Cutouts/*.png`, 37 ready cutouts)**:
  - **Greek Statues & Tech Philosophy**: `statue-philosopher-laptop.png`, `statue-coding-desk.png`, `statue-thinker-laptop.png`, `statue-greek-vr.png`, `statue-marble-phone.png`, `statue-david-cracked-light.png`, `statue-david-cracked-dark.png`, `statue-blindfolded-dark.png`, `statue-half-face-marble.png`, `statue-sliced-collage.png`, `statue-thumbs-up.png`.
  - **Sci-Fi & AI Heroes**: `hero-astronaut-laptop.png`, `hero-astronaut-flower.png`, `hero-astronaut-sitting.png`, `hero-cyborg-thinker-blue.png`.
  - **Ripped-Paper Halftone Stickers (White Torn Border)**: `sticker-clock-halftone.png`, `sticker-megaphone-halftone.png`, `sticker-brain-halftone.png`, `sticker-hourglass-halftone.png`, `sticker-dove-halftone.png`, `sticker-apollo-bust-halftone.png`, `sticker-bible-halftone.png`.
  - **Chess Pieces**: `chess-king-black.png`, `chess-king-gold.png`, `chess-king-chrome.png`, `chess-king-blue-glass.png`, `chess-pieces-floating.png`.
  - **Chrome Y2K & Dark Shapes**: `shape-star4-chrome.png`, `shape-star4-black.png`, `shape-bolt-chrome.png`, `prop-crown-chrome.png`, `prop-crown-ring-chrome.png`.
  - **Time, Thought & Hook Props**: `prop-hourglass-wood.png`, `prop-hourglass-obsidian.png`, `prop-hourglass-halftone.png`, `prop-brain-realistic.png`, `prop-question-mark-black.png`.
  - *(Note: Raw originals are archived in `Assets/Cutouts/_raw_sources/`. To extract additional green-screen or Pinterest/checkerboard images, run `matte916.py --chromakey green` or `extract_cutouts.py --src <img.jpg> --out <out.png> --mode <auto|checker|checker_statue|checker_grid|checker_soft|sticker_dark|white|white_statue|dark_statue>`.)*
- **Overlays**: `overlay-star-corners.mp4`.

## 3. Fonts (`VourEditor/skill/vour-editor/assets/fonts/Personal Fonts/`)
`Obviously` family (`Black`, `Bold`, `Semibold`, `Medium`, `Regular`, `RegularItalic`, plus `Cond` / `Comp` / `Wide` / `Extd` / `Narrow`).

## 4. SFX & BGM (`VourEditor/skill/vour-editor/sfx/71 SFX PACK/`)
- **Transitions**: `mixkit-cinematic-wind-swoosh-1471.wav`, `clean-fast-swooshaiff-14784.mp3`, `ES_Jump Swish - SFX Producer.mp3`, `Fast Whoosh Sound Effect.mp3`, `swipes.mp3`.
- **Impacts**: `boom-geomorphism-cinematic-trailer-sound-effects-123876.mp3`, `Heavy object Hit and body thud sound effect.mp3`, `onlymp3.to - bass drop sound effect-H9CWQaMYXiI-192k-1688370057.mp3`.
- **UI & Clicks**: `mouse click.mp3`, `Click - Sound Effect (HD).mp3`, `mixkit-hard-pop-click-2364.wav`, `pop.mp3`, `ES_Suction Pop 5 - SFX Producer.mp3`, `UI Data Loading Sound Effect.mp3`, `correct sfx.mp3`, `wrong answer.mp3`.
- **Tech / Dev**: `keyboard press.mp3`, `keyboard-typing-5997.mp3`, `Clock ticking fast.mp3`, `Display Digits 1.wav`, `camera-shutter-6305.mp3`.
- **Bed**: `Podcast Background Music While Talking Interview - Free Music to use, No Copyright - TALK#1.mp3`.

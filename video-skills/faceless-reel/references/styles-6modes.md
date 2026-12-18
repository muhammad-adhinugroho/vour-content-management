# Six Signature Edit Modes (`9:16 · 1080×1920 · 30fps · $0`)

Load `./assets/presets.css` in `index.html` and pass `--mode` (or class `.mode-<name>`) to style any reel using these six production presets:

| Mode | Canvas Ground | Typography Pairing | Visual Signature | Cutout / Camera |
| --- | --- | --- | --- | --- |
| **`amethyst`** | Lavender-violet studio gradient (`#ffffff → #c4b5fd`) | `Obviously` small caption + `Playfair Display` Bold Italic (`#6d28d9`) | Soft blurred bokeh corners + `three-kit.js` glossy violet glass tiles (`createGlossyIconTile(..., "amethyst")`) | 100% Faceless (or optional subtle badge) |
| **`eclipse`** | Warm editorial stone vignette (`#f2f1ed → #b9b7b0`) | Minimal corner micro-type + lower-third onset words | Giant crimson `#dc2626` eclipse circle + rotating dotted orbital ring **behind** cutout subject | `matte916.py --look raw` (camera) or `--look bw` (subject still) |
| **`cobalt`** | Bright sunlit editorial grid (`grid-window-shadow.jpg`) | `Obviously` + inline `.serif-italic` (`#111216`) | `#2563eb` Cobalt 3D hero logo/object + dark label pill over bottom PiP speaker card | `<video>` inside `.pip-card-shell` (optionally topped by RVM head layer) |
| **`cortex`** | Deep forest green gradient (`#2f5438 → #112115`) | Gritty neon green `#86efac` display glow | Halftone B&W square webcam card + `brain.glb` / `lightbulb.glb` neon-green brainstorm collage behind cutout head | `matte916.py --look halftone` + neon green glow overlays |
| **`popout`** | Pitch obsidian void (`#14151b → #020203`) | Bold sans + `.red-box-tag` (`#dc2626`) + `.serif-italic` | Dual neon-red glowing vector HUD icons (`Works offline`, etc.) above breakout bottom speaker plate | `.popout-cam-stage` (rounded dark frame + `matte916.py --look raw` breaking above top edge) |
| **`graphite`** | Cool metallic silver gradient (`#f3f4f6 → #c9cdd4`) | Clean neutral `#111216` `Obviously` Semibold/Bold | Sweeping silver ribbon curve + `.localized-grid-patch` fade + monochrome beveled 3D icon tiles (`"graphite"`) | 100% Faceless |
| **`cyber-purple`** | Obsidian dark grid + radial electric violet glow (`#07060b` + `#7c3aed`) | Small white label + `.giant-back-purple` ultra-condensed type behind subject | `.frosted-glass-orb` / `.frosted-glass-tile` blur cards + `.cyber-badge-pill` + `.screen-glow-purple` & `.cyber-eye-glow` | `Assets/Cutouts/*.png` (`statue-philosopher-laptop`, `chess-king-*`, `statue-greek-vr`) |

## Quick Matting Commands (9:16 Vertical)
```bash
source ~/.claude/skills/vour-editor/scripts/env.sh
# Eclipse / Popout raw subject cutout (VP9 alpha webm)
"$VOUR_EDITOR_PY" ~/.claude/skills/faceless-reel/scripts/matte916.py \
  --plate assets/media/cam_raw.mp4 --start 2.0 --dur 6.0 --look raw --out assets/media/matte_raw.webm

# Cortex halftone B&W cutout
"$VOUR_EDITOR_PY" ~/.claude/skills/faceless-reel/scripts/matte916.py \
  --plate assets/media/cam_raw.mp4 --start 2.0 --dur 6.0 --look halftone --out assets/media/matte_halftone.webm

# Static B&W cutout for Eclipse editorial stills
"$VOUR_EDITOR_PY" ~/.claude/skills/faceless-reel/scripts/matte916.py \
  --image assets/media/subject.jpg --look bw --out assets/media/subject_bw.png
```

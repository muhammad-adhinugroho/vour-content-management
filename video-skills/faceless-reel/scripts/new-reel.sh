#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: new-reel.sh <project_dir> [duration_sec] [mode_or_bg: clean|shadow|silver-peel|amethyst|eclipse|cobalt|cortex|popout|graphite|cyber-purple] [comp_id] [handle] [cta_title]"
  exit 1
fi

PROJ="$1"
DUR="${2:-25.0}"
BG="${3:-clean}"
COMP_ID="${4:-faceless-reel}"
HANDLE="${5:-@muhammad.adhinugroho}"
CTA_TITLE="${6:-Follow for more}"

SKILL_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ROOT_ASSETS="/Users/zero/Projects/Vour-Content-Management/assets"
FONT_SRC="/Users/zero/Projects/Vour-Content-Management/video-skills/VourEditor/skill/vour-editor/assets/fonts/Personal Fonts"

mkdir -p "$PROJ/assets/fonts/obviously" "$PROJ/assets/fonts/serif" "$PROJ/assets/media" "$PROJ/assets/models" "$PROJ/assets/vendor/three" "$PROJ/work" "$PROJ/out"

# Copy shared skill kits + presets + fonts + Three.js vendor + GSAP
cp -f "$SKILL_DIR/assets/motion-kit.js" "$PROJ/assets/motion-kit.js"
cp -f "$SKILL_DIR/assets/three-kit.js" "$PROJ/assets/three-kit.js"
# Topic kit: acting 3D models for AI / crypto / tech / self-growth in the preset palette (shared with vour-adaptive)
cp -f "$SKILL_DIR/assets/topic-kit.js" "$PROJ/assets/topic-kit.js"
cp -f "$SKILL_DIR/../vour-adaptive/template/comp/assets/topic3d.js" "$PROJ/assets/topic3d.js"
cp -f "$SKILL_DIR/assets/presets.css" "$PROJ/assets/presets.css"
cp -R "$SKILL_DIR/assets/vendor/three/." "$PROJ/assets/vendor/three/"
cp -f "$SKILL_DIR/assets/vendor/gsap.min.js" "$PROJ/assets/vendor/gsap.min.js"
cp -f "$SKILL_DIR/assets/fonts/serif/"* "$PROJ/assets/fonts/serif/" 2>/dev/null || true

# Copy core Obviously Personal Fonts
for f in Obviously-Regular.otf Obviously-RegularItalic.otf Obviously-Medium.otf Obviously-MediumItalic.otf Obviously-Semibold.otf Obviously-SemiboldIt.otf Obviously-Bold.otf Obviously-Black.otf; do
  if [ -f "$FONT_SRC/$f" ]; then
    cp -f "$FONT_SRC/$f" "$PROJ/assets/fonts/obviously/$f"
  fi
done

# Stamp starter composition templates if destination files do not exist yet
for tpl in index.html assets/styles.css assets/timeline.js assets/three-stage.js work/cues.json; do
  base="$(basename "$tpl")"
  dest="$PROJ/$tpl"
  if [ ! -e "$dest" ] && [ -f "$SKILL_DIR/templates/$base" ]; then
    python3 - "$SKILL_DIR/templates/$base" "$dest" "$COMP_ID" "$DUR" "$HANDLE" "$CTA_TITLE" <<'PY'
import sys
src, dst, cid, dur, handle, cta = sys.argv[1:7]
txt = open(src).read()
txt = (
    txt.replace("__COMP_ID__", cid)
       .replace("__DURATION__", str(dur))
       .replace("__HANDLE__", handle)
       .replace("__CTA_TITLE__", cta)
)
open(dst, "w").write(txt)
PY
  fi
done

# Stage strictly ONE clean background plate or mode preset per reel so textures never clash
case "$BG" in
  shadow|cobalt)
    cp -f "$ROOT_ASSETS/Background/grid-window-shadow.jpg" "$PROJ/assets/media/bg-grid.jpg"
    if [ "$BG" = "cobalt" ]; then
      python3 - "$PROJ/index.html" <<'PY'
import sys
p = sys.argv[1]
txt = open(p).read()
with open(p, "w") as f:
    f.write(txt.replace('class="bg-plate"', 'class="bg-plate mode-cobalt"', 1))
PY
    fi
    ;;
  amethyst|eclipse|cortex|popout|graphite|cyber-purple)
    cp -f "$ROOT_ASSETS/Background/grid-clean-upscaled.jpg" "$PROJ/assets/media/bg-grid.jpg"
    python3 - "$PROJ/index.html" "$BG" <<'PY'
import sys
p, mode = sys.argv[1:3]
txt = open(p).read()
with open(p, "w") as f:
    f.write(txt.replace('class="bg-plate"', f'class="bg-plate mode-{mode}"', 1))
PY
    ;;
  silver-peel)
    ffmpeg -y -stream_loop -1 -i "$ROOT_ASSETS/Background/grid-silver-corner-peel.mp4" -t "$DUR" -vf "fps=30,crop=700:1244:7:8,scale=1080:1920:flags=bicubic,setsar=1" -an -c:v libx264 -pix_fmt yuv420p -crf 19 -g 30 "$PROJ/assets/media/bg-silver-peel.mp4" 2>/dev/null || true
    python3 - "$PROJ/index.html" "$DUR" <<'PY'
import sys
p, dur = sys.argv[1:3]
txt = open(p).read()
with open(p, "w") as f:
    f.write(txt.replace(
        '<div id="bg-grid" class="bg-plate"></div>',
        f'<video id="bg-silver-peel" class="bg-plate" style="object-fit:cover" src="./assets/media/bg-silver-peel.mp4" data-start="0" data-duration="{dur}" muted playsinline preload="auto"></video>',
    ))
PY
    ;;
  *)
    cp -f "$ROOT_ASSETS/Background/grid-clean-upscaled.jpg" "$PROJ/assets/media/bg-grid.jpg"
    ;;
esac

echo "Scaffolded reusable faceless-reel project at: $PROJ (id=$COMP_ID, duration=${DUR}s, bg=$BG)"

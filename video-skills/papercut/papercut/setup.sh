#!/bin/bash
# Papercut setup: copies the skill into Claude Code, makes its Python environment and checks the tools it needs.
# Safe to run again. Nothing outside ~/.claude/skills/papercut is changed.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
DEST="$HOME/.claude/skills/papercut"
miss=0

echo "Papercut setup"
if [ -d "$DEST" ] && [ ! -f "$DEST/scripts/make_sfx.py" ]; then
  mv "$DEST" "$DEST.backup-$(date +%Y%m%d-%H%M%S)"
  echo "  an older papercut skill was moved aside (papercut.backup-...)"
fi
mkdir -p "$DEST"
rsync -a --exclude .venv "$HERE/skill/papercut/" "$DEST/"
echo "  ✓ skill installed in $DEST"

PY=""
for c in python3.12 python3.11 python3.13 python3.10 python3; do
  if command -v "$c" >/dev/null 2>&1 && "$c" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)' 2>/dev/null; then PY="$c"; break; fi
done
if [ -z "$PY" ]; then
  echo "  ✗ Python 3.10+ not found. Fix: brew install python@3.12  (or https://www.python.org/downloads/)"; miss=1
else
  if [ ! -x "$DEST/.venv/bin/python" ]; then "$PY" -m venv "$DEST/.venv"; fi
  "$DEST/.venv/bin/python" -m pip install -q --upgrade pip
  "$DEST/.venv/bin/python" -m pip install -q numpy scipy pillow soundfile faster-whisper
  echo "  ✓ Python environment ready ($DEST/.venv)"
fi

if command -v ffmpeg >/dev/null 2>&1; then echo "  ✓ ffmpeg"; else echo "  ✗ ffmpeg missing. Fix: brew install ffmpeg"; miss=1; fi
if command -v npx >/dev/null 2>&1; then echo "  ✓ Node / npx (HyperFrames renders with npx hyperframes)"; else echo "  ✗ Node.js missing. Fix: brew install node  (or https://nodejs.org)"; miss=1; fi
if [ "$(uname)" != "Darwin" ]; then echo "  ! Papercut is made on a Mac (its main font is Helvetica Neue). Other systems fall back to another font."; fi

if [ $miss -eq 0 ]; then
  echo "All set. In Claude Code, in the folder with your video, say: \"edit this in Papercut\"."
else
  echo "Almost: install what's missing above, then run this again."
fi

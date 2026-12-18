#!/bin/bash
# Run one skill or all, keeping isolated environment and installation logs.
set -eu
cd "$(dirname "$0")/.."
export HF_HUB_DISABLE_TELEMETRY=1 HF_HUB_DISABLE_XET=1 HF_HUB_DOWNLOAD_TIMEOUT=180
export npm_config_audit=false npm_config_fund=false PYTHONUNBUFFERED=1
mkdir -p analysis/setup
if [ "$#" = 0 ]; then set -- gym-edits vlog-edits skylight graphite eclipse amethyst cortex lightbox eyeshine; fi
failed=0
for name in "$@"; do
  cli=$(awk -F'|' -v n="$name" '$1==n {print $2}' profiles/styles.txt)
  test -n "$cli" || { echo "Gaya tidak ditemukan $name"; exit 1; }
  log="analysis/setup/$name.log"
  if pgrep -f "library/$name/scripts/$cli.mjs setup" >/dev/null; then echo "$name masih berjalan";continue;fi
  if [ "$name" = eyeshine ]; then
    export BLENDER_USER_RESOURCES="$HOME/.cache/eyeshine/blender-user"
    export UV_CACHE_DIR="$HOME/.cache/eyeshine/uv"
    mkdir -p "$BLENDER_USER_RESOURCES"
  fi
  echo "$name"
  if node "library/$name/scripts/$cli.mjs" setup >"$log" 2>&1 && grep -q 'All set' "$log" && ! grep -q ' MISSING ' "$log";then echo OK;else failed=1;fi
  tail -5 "$log"
done
exit "$failed"

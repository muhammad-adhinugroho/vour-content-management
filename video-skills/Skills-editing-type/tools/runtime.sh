#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
for n in gym-edits vlog-edits graphite eclipse lightbox cortex amethyst skylight eyeshine;do
 d="$HOME/.$n"
 case "$n" in skylight|eyeshine) d="$HOME/.cache/$n";; esac
 if [ ! -x "$d/venv/bin/python" ]; then uv venv --python 3.12 --seed "$d/venv"; fi
 deps=(numpy soundfile pillow scipy)
 case "$n" in
 gym-edits|vlog-edits) deps+=(onnxruntime yt-dlp imageio-ffmpeg);;
 *) deps+=(faster-whisper 'av>=11,<17');; esac
 case "$n" in eclipse|amethyst|eyeshine) deps+=(kokoro-onnx);; esac
 if [ "$n" != eyeshine ];then deps+=('opencv-python-headless>=4.8,<5');fi
 uv pip install --python "$d/venv/bin/python" --quiet "${deps[@]}"
 echo "$n OK"
 if [ "$n" = skylight ];then mkdir -p "$d/bin";test -e "$d/bin/yt-dlp" || ln -s "$HOME/.gym-edits/venv/bin/yt-dlp" "$d/bin/yt-dlp"; fi
done

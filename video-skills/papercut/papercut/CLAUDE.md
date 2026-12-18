# Papercut: notes for Claude Code

This folder is Papercut, a free video editing style (a Claude Code skill) for podcast clips and talking-head videos.
Someone downloaded it and opened it here, most likely to install it.

## When the user asks to install it ("install this for me", "set this up")

1. Run `bash setup.sh` in this folder. It copies `skill/papercut` to `~/.claude/skills/papercut`, makes a Python
   environment there (numpy, scipy, Pillow, soundfile, faster-whisper) and checks for ffmpeg and Node. It changes nothing else.
2. Tell the user what it found, in plain words. If something is missing, give the exact fix it printed, then run it again
   until it prints "All set".
3. Tell them how to use it: open Claude Code in the folder with their video (a talking take or a podcast clip) and say
   "edit this in Papercut". It makes a 9:16 and a 16:9 version on their computer, for $0.

## To remove it

Delete `~/.claude/skills/papercut`.

## What's inside

- `skill/papercut/SKILL.md`: the style, step by step (what Claude follows).
- `skill/papercut/scripts/`: the runtime (`papercut.js`), the builders, the mix, word timing, the picture search.
- `skill/papercut/sfx/`: 22 sound effects made in code (`scripts/make_sfx.py`), free to use.
- `skill/papercut/examples/`: two finished videos' code to copy from (a talking take and a Hormozi podcast clip).

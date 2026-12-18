# Graphite

A free Claude Code skill that edits a talking-head video like the viral After Effects **"grey card" reels edit**:

- **You talking**, with white bold captions that grow in word by word and **one red glowing word** per line (big red numbers for money).
- Every couple of seconds a hard cut to a **pale grey graph-paper card**: the line spelled out on your words, above **one greyscale
  3D object** that moves (a swinging price tag, a tear-off calendar, a phone with a view counter, app tiles, an alarm clock that
  rings, a metal card, a glowing-eyes icon).
- Small dry sounds made in code: click bursts, pops, a shimmer under the red words. No stock sounds.
- **9:16 and 16:9 from one plan.** It can also cut your mistakes and restarts out of the take.

Every 3D object is built in code with three.js: no stock footage, no image generator, no credits. It runs on your computer with
your Claude Code subscription: **$0 per video**.

## Install

Paste the install prompt (`INSTALL PROMPT (paste into Claude Code).txt`, next to this zip in the Drive folder) into Claude Code.
Or by hand:
1. Copy this `graphite` folder to `~/.claude/skills/graphite` (Windows: `C:\Users\<you>\.claude\skills\graphite`).
2. Run `node ~/.claude/skills/graphite/scripts/graphite.mjs setup` until it prints "All set".
3. Run `node ~/.claude/skills/graphite/scripts/graphite.mjs selftest` once: it makes a 6-second test video and prints SELFTEST OK.

You need Node 18+, Python 3.9-3.13 and ffmpeg. Setup tells you the exact command for anything that's missing:
- Windows: `winget install Gyan.FFmpeg OpenJS.NodeJS.LTS Python.Python.3.12` (then open a new terminal)
- Mac: `brew install ffmpeg node python@3.12`

The first setup downloads about 1 GB of free tools: Python packages, the speech model (faster-whisper) and the renderer's Chrome.
Works on Windows, Mac and Linux: one Node entry point, no shell scripts.

## Use it

Start a new Claude Code session and say:

> make me a Graphite edit of this video: <path to your video>

Tell it which part (or let it pick the best 20-60 seconds), and say "cut my mistakes" if you restarted lines. Add
"use <my music file> as the music" if you want a bed under your voice; without one it's your voice and the sounds only.
You get `~/Graphite/<name>/out/<name>_9x16.mp4` and `_16x9.mp4`.

## Credits

The look was learned frame by frame from the reel "Viral reels Edit | After Effects" by Mahabur Rahman (Pinterest), then rebuilt
from scratch. None of the reel's footage, sounds, music or words are in here.
- Fonts: Plus Jakarta Sans, Kaushan Script and Caveat Brush (SIL Open Font License).
- three.js (MIT), GSAP (GreenSock standard license, free).
- Renders with [HyperFrames](https://github.com/heygen-com/hyperframes); words with faster-whisper (MIT).

## License

MIT, see `LICENSE`. The fonts and libraries keep their own licences.

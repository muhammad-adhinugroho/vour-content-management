# Cortex

A free Claude Code skill that turns a talking video into a vertical short (Shorts, Reels, TikTok) where **your head cracks open while you talk**.

- **The head-open:** the frame shrinks into a black-and-white halftone card over a blurred green copy of itself, a zigzag crack opens
  your forehead, the top of your head flies off like an eggshell lid and lands at the edge, a brain fills the skull and glowing green
  objects (a light bulb, a film camera, a TV, a film reel, a watch... or your own pictures) grow out of it on stems under a mint neon
  word. Then the lid flies back on, you sink out of the card and the next picture rises in.
- **Mint neon type** in three voices (small white, light italic, bold with a wavy baseline) that types in letter by letter with a glow.
- **Curved CRT screens** on a dark mesh: a logo popping out of a starfield with its name typing in, an object flipping in warm light,
  you in black-and-white halftone.
- **Warm halftone photos**, you full frame in real colour with condensed captions and punch-ins, a **collage** pouring out of your
  head, glitches, green light leaks, a white flash and a green end card.
- Sound effects made in code (crack, whooshes, pops, glitches, booms), mixed with your voice to -14 LUFS. Your own music if you give it.

Everything is built in code on your computer with your Claude Code subscription: **$0 per video**, no API keys, no image or video generator.

## Install

Paste the install prompt (`INSTALL PROMPT (paste into Claude Code).txt`, next to this zip in the Drive folder) into Claude Code.
Or by hand:
1. Copy this `cortex` folder to `~/.claude/skills/cortex` (Windows: `C:\Users\<you>\.claude\skills\cortex`).
2. Run `node ~/.claude/skills/cortex/scripts/cortex.mjs setup` until it prints "All set".
3. Run `node ~/.claude/skills/cortex/scripts/cortex.mjs selftest` once: it makes a 7-second test short and prints SELFTEST OK.

You need Node 20+, Python 3.10-3.13, ffmpeg and about 3 GB of free disk. Setup tells you the exact command for anything that's missing:
- Windows: `winget install Gyan.FFmpeg OpenJS.NodeJS.LTS Python.Python.3.12` (then open a new terminal)
- Mac: `brew install ffmpeg node python@3.12`

The first setup downloads about 1 GB of free tools: Python packages, the speech model and the cut-out model.
One Node command for everything, no shell scripts. Renders use 2 workers so your computer stays usable (`--workers 4` on a big machine).
Tested on a Mac; written for Windows and Linux too.

## Use it

Film yourself talking, facing the camera, with room above your head. Start a new Claude Code session and say:

> make me a Cortex short from this video: <path to your video>

Tell it which part if you care, or let it pick the best 15-40 seconds. Add "use <my music file> as the music" for your own bed.
You get `~/Cortex/<name>/out/<name>_9x16.mp4`.

## Credits

The look was learned frame by frame from a Pinterest talking-head reel by **Hermes | Editor de Vídeos**
(https://ca.pinterest.com/pin/1107533733413693894/), then rebuilt from scratch in code. None of its footage, pictures, sounds, music
or words are in here.
- Objects in `art/`: cut-outs of CC0 / public-domain photos from Wikimedia Commons (sources in `art/CREDITS.txt`); glass objects rendered in Blender for this skill.
- Brain: "Brain Lateral", NIH BioArt (public domain). Test bust: CC0. Sources in `assets/CREDITS.txt`.
- Fonts: Montserrat and Barlow Condensed (SIL Open Font License, `assets/fonts/`).
- Face detector: YuNet (MIT). Cut-outs: HyperFrames remove-background (downloaded by setup). Words: faster-whisper (MIT).

## License

MIT, see `LICENSE`. The fonts, pictures, models and libraries keep their own licences.

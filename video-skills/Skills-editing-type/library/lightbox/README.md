# Lightbox

A free Claude Code skill that turns you talking into a premium 9:16 short.

- **You, in your real colour**, with two-word captions under your chin, on screen most of the time.
- **Things behind your head:** one huge word, a row of your own videos playing, a light bulb that switches on.
- **Full-screen scenes** that open with a white circle: a light grey spotlight with window shadows, one real object that acts on your word (a receipt that prints, a
  stopwatch that runs), an italic line, a bold line, and one red label.
- A **giant word made of your own clips**, dark glass cards with a light running round the edge, split screens, pen strokes.
- **Sound design made in code**: clicks, paper, whooshes, hits, each one on a move.
- It listens to your take first, cuts the mistakes and tightens the pauses.

Everything is built in code on your computer with your Claude Code subscription: **$0 per video**, no API keys, no stock, no image generator.

## Install

Paste the install prompt (`INSTALL PROMPT (paste into Claude Code).txt`, next to this zip in the Drive folder) into Claude Code.
Or by hand:
1. Copy this `lightbox` folder to `~/.claude/skills/lightbox` (Windows: `C:\Users\<you>\.claude\skills\lightbox`).
2. Run `node ~/.claude/skills/lightbox/scripts/lb.mjs setup` until it prints "All set".
3. Run `node ~/.claude/skills/lightbox/scripts/lb.mjs selftest` once: it makes a 5-second test short and prints SELFTEST OK.

You need Node 22+, Python 3.10-3.13, ffmpeg and about 4 GB of free disk. Setup tells you the exact command for anything that's missing:
- Windows: `winget install Gyan.FFmpeg OpenJS.NodeJS.LTS Python.Python.3.12` (then open a new terminal)
- Mac: `brew install ffmpeg node python@3.12`

The first setup downloads about 1.5 GB of free tools: Python packages, the speech model, the person cut-out model and the renderer's Chrome.
One Node command for everything, no shell scripts. Tested on a Mac; written for Windows and Linux too.

## Use it

Start a new Claude Code session and say:

> make me a Lightbox short from this video: <path to your video>

Tell it which part if you care, or let it pick the best 40-55 seconds. Add "use these videos of mine: <folder>" for the tiles, "use <my music file> as the music", "my colour
is #1e6bff", or "no sound effects". You get `~/Lightbox/<name>/out/<name>.mp4`.

## Credits

The look was learned by studying a short by [Koussay Alabed](https://www.youtube.com/watch?v=GKk_LBuHvHs), then rebuilt from scratch in our own code with our own objects. It isn't their kit and
they aren't involved: none of their code, sounds, footage, objects or words are in here.
- Fonts: Inter, Inter Tight, Instrument Serif, Playfair Display (SIL Open Font License, see `assets/fonts`).
- three.js (MIT), GSAP (its standard licence, free). Face detector: YuNet (MIT). Words: faster-whisper (MIT).
- The marble bust in the selftest: Bust of Germanicus, Getty Museum, CC0.
- Renders with [HyperFrames](https://github.com/heygen-com/hyperframes).

## License

MIT, see `LICENSE`. The fonts, models and libraries keep their own licences.

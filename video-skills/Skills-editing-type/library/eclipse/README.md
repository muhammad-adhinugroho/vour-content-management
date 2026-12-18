# Eclipse

A free Claude Code skill that turns you talking into a short made of **moving posters**: black, white and one red.

- **You, in your real colour, talking**, with the captions under your chin.
- **Things behind your head:** a giant red disc, a switchboard, a pocket watch, a light bulb that switches on when you say "idea", a jet, a word that scrolls the whole width.
- **A poster for every other phrase:** one surreal black-and-white picture of the line, one red shape, tiny poster type, words that land on your voice.
- A camera that throws you from one poster into the next, sound made in code, and a **red eclipse** around you on the last word.
- It listens to your take first and cuts the mistakes and the long pauses.

Everything is built in code on your computer with your Claude Code subscription: **$0 per video**, no API keys, no stock site, no image generator.
It also works without a face: a voice note, or just a topic (a free local voice reads it).

## Install

Paste the install prompt (`INSTALL PROMPT (paste into Claude Code).txt`, next to this zip in the Drive folder) into Claude Code.
Or by hand:
1. Copy this `eclipse` folder to `~/.claude/skills/eclipse` (Windows: `C:\Users\<you>\.claude\skills\eclipse`).
2. Run `node ~/.claude/skills/eclipse/scripts/eclipse.mjs setup` until it prints "All set".
3. Run `node ~/.claude/skills/eclipse/scripts/eclipse.mjs selftest` once: it makes a 6-second test short and prints SELFTEST OK.

You need Node 22+, Python 3.10-3.13, ffmpeg and about 4 GB of free disk. Setup tells you the exact command for anything that's missing:
- Windows: `winget install Gyan.FFmpeg OpenJS.NodeJS.LTS Python.Python.3.12` (then open a new terminal)
- Mac: `brew install ffmpeg node python@3.12`

The first setup downloads about 2 GB of free tools: Python packages, the speech model, two cut-out models and the renderer's Chrome.
One Node command for everything, no shell scripts. Tested on a Mac; written for Windows and Linux too.

## Use it

Start a new Claude Code session and say:

> make me an Eclipse short from this video: <path to your video>

Tell it which part if you care, or let it pick the best 20-50 seconds. Add "use <my music file> as the music" if you want your own bed.
You get `~/Eclipse/<name>/out/<name>_9x16.mp4`.

## Credits

The poster look was learned frame by frame from a Pinterest pin, "GETTING GOOD AR EDITING" (https://www.pinterest.com/pin/1092967403345787904/), then rebuilt
from scratch. None of its footage, pictures, sounds, music or words are in here.
- Pictures in `art/`: CC0 and public domain, sources in `art/CREDITS.txt`.
- Font: Inter Tight (SIL Open Font License, `template/comp/assets/fonts/OFL.txt`). GSAP (its standard licence, free).
- Face detector: YuNet (MIT). Photo cut-outs: BiRefNet lite (MIT) or IS-Net (Apache 2.0), downloaded by setup. Words: faster-whisper (MIT). Voice: Kokoro (Apache 2.0).
- Renders with [HyperFrames](https://github.com/heygen-com/hyperframes).

## License

MIT, see `LICENSE`. The fonts, pictures, models and libraries keep their own licences.

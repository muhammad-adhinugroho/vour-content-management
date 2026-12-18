# Amethyst

A free Claude Code skill that turns your voice into a vertical short made of **lavender motion posters**, no face needed.

- **Every line gets its own poster:** a lavender page with a faint dashed grid, one huge italic word in a violet gradient that wipes in
  letter by letter out of a blur, and small words that land on your voice.
- **Glass 3D objects in violet** rise into every poster with motion blur: a gem and a $0 that turn, a crystal, a chain link, a credit
  card, a play button, a cursor that clicks, a timeline. Light glints off them.
- **Bigger moments:** a violet stage that opens for the big word, a row of people with one in violet, a crowd walking away into the
  distance, an exploded view where a poster comes apart into its layers, phones playing your own videos.
- **The cuts:** every cut washes through soft white and comes out of it, the camera pulls back and drifts, blurred violet petals turn
  in the corners.
- Your talking take is cut on its silences first. Want yourself in it? Ask for **face mode**: you in your real colour with the glass
  behind your head.

Everything is built in code on your computer with your Claude Code subscription: **$0 per video**, no API keys, no stock site, no image generator.
A talking take, a voice note, or just a topic (a free local voice reads it) all work.

## Install

Paste the install prompt (`INSTALL PROMPT (paste into Claude Code).txt`, next to this zip in the Drive folder) into Claude Code.
Or by hand:
1. Copy this `amethyst` folder to `~/.claude/skills/amethyst` (Windows: `C:\Users\<you>\.claude\skills\amethyst`).
2. Run `node ~/.claude/skills/amethyst/scripts/amethyst.mjs setup` until it prints "All set".
3. Run `node ~/.claude/skills/amethyst/scripts/amethyst.mjs selftest` once: it makes two short test videos and prints SELFTEST OK.

You need Node 22+, Python 3.10-3.13, ffmpeg and about 4 GB of free disk. Setup tells you the exact command for anything that's missing:
- Windows: `winget install Gyan.FFmpeg OpenJS.NodeJS.LTS Python.Python.3.12` (then open a new terminal)
- Mac: `brew install ffmpeg node python@3.12`

The first setup downloads about 2 GB of free tools: Python packages, the speech model, the cut-out models and the renderer's Chrome.
One Node command for everything, no shell scripts. Renders use 2 workers so your computer stays usable (`--workers 4` on a big machine).
Tested on a Mac; written for Windows and Linux too.

## Use it

Start a new Claude Code session and say:

> make me an Amethyst short from this video: <path to your video>

Tell it which part if you care, or let it pick the best 20-50 seconds. Add "use <my music file> as the music" for your own bed,
or "with my face" for face mode. You get `~/Amethyst/<name>/out/<name>_9x16.mp4`.

## Credits

The look was learned frame by frame from a Pinterest pin, "2-D Motion Reel" by Art_of_Elite
(https://ca.pinterest.com/pin/598838081746649743/), then rebuilt from scratch. None of its footage, pictures, sounds, music or words are in here.
- Glass objects in `art/`: made for this skill in Blender (`scripts/glass.py`). People silhouettes in `art/people/`: CC0 photos, sources in `art/CREDITS.txt`.
- Fonts: Bodoni Moda and Inter (SIL Open Font License, `template/comp/assets/fonts/`). GSAP (its standard licence, free).
- Face detector: YuNet (MIT). Cut-outs: BiRefNet lite (MIT) or IS-Net (Apache 2.0), downloaded by setup. Words: faster-whisper (MIT). Voice: Kokoro (Apache 2.0).
- Renders with [HyperFrames](https://github.com/heygen-com/hyperframes).

## License

MIT, see `LICENSE`. The fonts, pictures, models and libraries keep their own licences.

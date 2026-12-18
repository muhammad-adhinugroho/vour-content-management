# Papercut

A free video editing style for Claude Code, built for **podcast clips and talking-head videos**.

Your clip gets cut like an editor's portfolio reel: every second or so it cuts away from the face to graph-paper and black
grid cards that spell the line one word at a time, right on the spoken word, packed with archive pictures from the web.
Words pop on, prints get dealt in, pictures flicker through a pixel portal, film strips roll, a red keyword lands on each
card, and every move has its own sound. It makes a **9:16** version (for Shorts, Reels and TikTok) and a **16:9** one.

- Runs on your computer with your Claude Code subscription: **$0 per video**, no API keys, no credits.
- Pictures come from Wikimedia Commons (public domain and Creative Commons only), with a credits list for your description.
- The 22 sound effects are made in code, so they're yours to use anywhere.

## Install

Download `Papercut.zip`, open Claude Code in a new session and paste the prompt from `INSTALL PROMPT (paste into Claude Code).txt`, or this:

> Install the Papercut skill from the zip file Papercut.zip in my Downloads folder: unzip it, then run
> `bash setup.sh` inside the papercut folder until it prints "All set" (install anything it says is missing the free,
> official way, like `brew install ffmpeg node`). Then tell me how to use it.

`setup.sh` adds the `papercut` skill to Claude Code and checks your computer (Python 3.10+, ffmpeg, Node).

## Use it

Open Claude Code in the folder with your video and say **"edit this in Papercut"**. Give it a talking take or a podcast
clip (15-60 s works best). Claude finds the words, plans every cut, gets the pictures, renders with HyperFrames and mixes
the sound. You get `out/…_9x16.mp4` and `out/…_16x9.mp4`.

Watch it before you post it, and put the picture credits (from `work/dl/credits.json`) in your description: Creative
Commons BY and BY-SA pictures need them. If you clip someone else's podcast, make sure you're allowed to.

## Good to know

- Made and tested on a Mac. The main font is Helvetica Neue (built into macOS).
- No music by default, just the effects. To add your own bed: `PAPERCUT_MUSIC=/path/to/bed.wav`.
- The style was learned frame by frame from an editor's reel ("POV: I fixed your podcast" by joshrenders), then pushed
  further. None of that reel's footage, pictures or sounds are in here.

## Credits

Fonts: Patrick Hand and Barlow Condensed (SIL Open Font License, see `skill/papercut/assets/fonts/`).
Renders with [HyperFrames](https://github.com/heygen-com/hyperframes).

## License

MIT, see [LICENSE](LICENSE). The fonts keep their own licence (OFL).

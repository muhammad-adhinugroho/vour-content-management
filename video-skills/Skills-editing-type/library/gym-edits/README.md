# Gym Edits

**Install in one line** (after unzipping): `node gym-edits/scripts/gym.mjs install --app claude`
(or `--app codex`, `antigravity`, `gemini`, `opencode`, `cursor`, `agents`): it copies the skill into that app's skills folder.

A free AI-agent skill that turns your workout footage and the song you pick into a **20-30 second gym edit** in the
"discipline gym motivation" look:

- you (or your lifter) **cut out, in colour, in front**, with one huge red word (DISCIPLINE, or a word you choose) in a band behind you;
- **black-and-white gym footage flickering behind you** on the beat;
- the **white glowing silhouette flash** as the main transition;
- vertical strips, diagonal bands, side panels, the **rise / clone** effect, stepped wipes, a motion-blur whip;
- a **teal-green grade** with crushed blacks and warm skin;
- real camera shutters and flickers on the cuts (no whooshes), every cut on a beat of your song.

It runs on your own computer for **$0**: no API keys, no paid video tools, no GPU needed. It works with Claude Code, Codex,
Antigravity, Gemini CLI, OpenCode, Cursor or a local model: the skill is plain steps plus one command line tool.

## Two ways to use it

- **On a computer (Mac, Windows, Linux):** install it (above), then in a new session say:
  > make me a gym edit from this video: <your video file or YouTube link>, song: <your song file or link>
- **From your phone:** upload `gym-edits-skill.zip` as a skill in your AI app (for example claude.ai -> Skills), start a cloud coding
  session (network access on), and send a **YouTube or Google Drive link** to your workout video ("Share -> Anyone with the
  link") plus a song link. You get the finished video back (and a small 720p copy).

You get `~/GymEdits/<name>/out/final.mp4` (1920x1080, 30 fps; vertical 9:16 on request) and a guardrails report.

## Setup by hand

1. Copy this `gym-edits` folder into your agent's skills folder, or use the `install` line at the top.
2. `node <skills folder>/gym-edits/scripts/gym.mjs setup` until it prints "All set" (its own Python in `~/.gym-edits`, about 200 MB once).
3. `node <skills folder>/gym-edits/scripts/gym.mjs selftest` once: it makes a short test edit from made-up footage and prints SELFTEST OK.

You need Node 18+, Python 3.10-3.13 and ffmpeg. Setup prints the exact command for anything missing:
- Windows: `winget install Gyan.FFmpeg OpenJS.NodeJS.LTS Python.Python.3.12` (then open a new terminal)
- Mac: `brew install ffmpeg node python@3.12`
- Linux: `sudo apt-get install -y ffmpeg nodejs python3 python3-venv`
No ffmpeg and no way to install it (some cloud boxes)? Setup falls back to a private ffmpeg from the imageio-ffmpeg package.

## Music

Bring your own song. For YouTube-safe music use **NoCopyrightSounds** (https://ncs.io): free for your videos as long as you put
their credit line in the description. Give the skill an ncs.io song page link (like https://ncs.io/pullup) and it downloads the
track and writes the credit for you (`MUSIC_CREDIT.txt`):

    Song: ARTIST - TITLE [NCS Release]
    Music provided by NoCopyrightSounds
    Free Download/Stream: https://ncs.io/...

No songs ship with this skill.

## Credits

The look was learned frame by frame from a TikTok edit by **@quincy.visuals** ("Discipline gym motivation"); the rise / clone
effect from a **ruben.palafox** Premiere Pro tutorial; the white flash transition from a **Filiano** CapCut tutorial; the sound
placement from **Jay Bendon**'s sound-design breakdown. They are inspiration only: none of their footage, frames, music or sounds
are in here. Everything was rebuilt from scratch in code.
- Font: Anton by the Anton Project Authors, SIL Open Font License 1.1 (`assets/fonts/OFL.txt`).
- Sound effects in `assets/sfx`: recorded and made by the author of this skill (real camera shutters, flash, static, glitch, tick),
  free to use in your own videos.
- Cut-outs: Robust Video Matting (GPL-3.0, Peter Lin et al., downloaded by setup, not included), optional BiRefNet lite (MIT).
- Python packages: NumPy, OpenCV, Pillow, ONNX Runtime, soundfile, yt-dlp (their own licences, installed by setup).

## License

MIT, see `LICENSE`. The font, the models and the libraries keep their own licences.

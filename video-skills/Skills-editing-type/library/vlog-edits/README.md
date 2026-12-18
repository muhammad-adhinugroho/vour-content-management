# Vlog Edits

**Install:** unzip, then run `node vlog-edits/scripts/vlog.mjs install --app claude` (or `codex`, `antigravity`, `gemini`,
`opencode`, `cursor`, `agents`): it copies the skill to the right skills folder for your AI app (any old copy is moved to
`~/skill-backups`). Then `node <that folder>/scripts/vlog.mjs setup` until it prints "All set".

A free AI-agent skill that turns your vlog, day-in-my-life or travel video and your song into a **10-25 second cinematic vlog
hook**: a small typed title in the top left, a REC camcorder overlay, the **white glowing silhouette flash**, picture-in-picture
windows sliding in, one **big tall gold place name** on the drop, quick whips, a warm film grade, every cut on the beat.

Everything runs on your computer (or a cloud session) for **$0**: numpy, OpenCV, ffmpeg and a small 15 MB cut-out model.
Works with Claude Code, Codex, Antigravity, Gemini CLI, OpenCode, Cursor and local models: the skill is plain steps plus one
Node command, `node scripts/vlog.mjs <command>`, the same on Windows, macOS and Linux.

## Two ways to use it

- **On your computer:** install as above, start a new session in your AI app and say
  > make me a vlog edit from this video: <path to your video> with this song: <path or link>
- **From your phone:** upload the zip at claude.ai -> Skills, start a Claude Code session on the web (network access: Full),
  and send a **YouTube link or a Google Drive link** (shared as "Anyone with the link") for the video, plus the song (a link or
  an ncs.io page). You get the final video and a small 720p copy for your phone.

You need Node 18+, Python 3.10-3.13 and ffmpeg (setup uses a bundled ffmpeg if you don't have one). Setup prints the exact
install command for anything missing:
- Windows: `winget install Gyan.FFmpeg OpenJS.NodeJS.LTS Python.Python.3.12` (then open a new terminal)
- Mac: `brew install ffmpeg node python@3.12`
- Linux: `sudo apt-get install -y ffmpeg nodejs python3 python3-venv`

Run `node <skill>/scripts/vlog.mjs selftest` once: it makes an 8-second test edit from footage drawn in code and prints SELFTEST OK.

## Music

Bring your own song, or use a free **NoCopyrightSounds** track (https://ncs.io) so YouTube doesn't claim your video. Give the
skill the track's ncs.io page (for example https://ncs.io/pullup): it downloads the song and writes the credit block to
`MUSIC_CREDIT.txt`. Paste it in your description, for example:

    Song: ANGELPLAYA - PULL UP [NCS Release]
    Music provided by NoCopyrightSounds
    Free Download/Stream: https://ncs.io/pullup

## Credits

- The look is inspired by Cedric Reiter's Instagram reel "The next station is" (inspiration only). It was studied frame by
  frame and rebuilt from scratch: none of its footage, frames, sound, music or words are in here.
- Fonts (SIL Open Font License 1.1, licences in `assets/fonts/`): Bodoni Moda (the place name), Inter Tight (the title and REC),
  Space Mono (the timecode).
- Sound effects in `assets/sfx/`: the skill author's own recordings (camera shutters, flash, tick, beep, whip, glitch, sub),
  free to use in your videos.
- Person cut-outs: Robust Video Matting (GPL-3.0, downloaded by setup from its GitHub release, not bundled), IS-Net (Apache 2.0)
  as a fallback. yt-dlp (Unlicense), ffmpeg, OpenCV, numpy, Pillow, onnxruntime, soundfile, imageio-ffmpeg.

## License

MIT, see `LICENSE`. The fonts, models and libraries keep their own licences.

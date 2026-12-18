# Eyeshine (free Claude Code skill)

Narrated faceless horror shorts, 9:16, rendered in Blender on your own computer: a foggy moonlit pine forest, people
only as silhouettes, the creature only as two glowing eyes in the fog. Claude writes the story, the narration is made
on your computer, Blender renders every frame, and the sound design and captions are made in code. $0, no API keys,
no credits.

## Install
Paste the install prompt (in the Drive folder, or `INSTALL PROMPT (paste into Claude Code).txt`) into Claude Code.
It copies this folder to `~/.claude/skills/eyeshine/` and runs:

    node ~/.claude/skills/eyeshine/scripts/es.mjs setup

until it prints `All set`. You need **Blender 5.x** (free, blender.org, tested on 5.2 LTS), **ffmpeg** and **Node**.
The first setup downloads about 3.5 GB into `~/.cache/eyeshine` (forest assets, MakeHuman people, a private
Python 3.12, the voice and the word-timing model) and adds the free MPFB extension to Blender.

## Use
Start a new Claude Code session and say:

    make me an Eyeshine story about <your idea>

Claude shows you the script first, then builds the scene, checks test frames, renders (hours, not minutes: 20-45 s a
frame on a 16 GB Apple-silicon Mac, so a 60 s story renders overnight) and assembles the video. The worked example
is MILE NINE (`template/`).

## Credits and licences
- Code in this folder: MIT (see `LICENSE`).
- Inspired by Danny Why's tutorial "Claude + Blender Is The Best Way To Make AI Videos" (the bear in the forest). This
  skill is its own code: no MCP, no paid 3D generation.
- Poly Haven assets (trees, ground, bark, rocks, ferns, logs, the covered car, the night sky): CC0, polyhaven.com.
  Downloaded by the setup.
- "Sculpture of an old angry bear" and "Toyota Land Cruiser 200": free BlenderKit models under BlenderKit's
  royalty-free licence. The setup downloads them from BlenderKit for you; they are not included in this zip, and you
  may use them in your renders but not pass the files on. Author credits land in `~/.cache/eyeshine/assets/blenderkit/*/SOURCE.json`.
- MakeHuman system assets (skins, hair, clothes): CC0, makehumancommunity.org. MPFB (the MakeHuman add-on for Blender):
  GPL, installed from extensions.blender.org.
- Voice: Kokoro-82M (Apache-2.0) through kokoro-onnx (MIT). Word timings: faster-whisper (MIT) with Whisper small.en (MIT).
- Fonts: Barlow Condensed and Arimo, SIL Open Font License 1.1 (`assets/fonts/OFL-*.txt`).
- Python packages (numpy, scipy, soundfile, Pillow) are installed from PyPI under their own licences; uv (Apache-2.0/MIT)
  gets the private Python.

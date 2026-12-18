---
name: eyeshine
description: "Faceless narrated forest horror short with Blender and MakeHuman. Cerita horor tanpa wajah, vertikal."
---

# Eyeshine

## Panduan proyek Vour Content Management

Tidak ada kecocokan langsung. Pertahankan kamera, kedalaman dan pencahayaan Blender. Gunakan properti GLB hanya jika sesuai naskah. Sebelum menjalankan es.mjs ekspor BLENDER_USER_RESOURCES="$HOME/.cache/eyeshine/blender-user" dan UV_CACHE_DIR="$HOME/.cache/eyeshine/uv" untuk isolasi.

Baca [LOCAL.md](LOCAL.md) di direktori skill untuk memilih aset dan acuan frame. Gunakan saat sesuai brief. Ikuti bahasa rekaman, pilih model multibahasa untuk bahasa Indonesia. Simpan adaptasi di proyek keluaran. Jangan menyertakan watermark atau media referensi sebagai bahan render.

Faceless horror stories in a dark 3D forest, built entirely in code with Blender (headless). The user never opens
Blender. Eyeshine is the real glow of an animal's eyes in the dark, and it is the only part of the creature we ever see
clearly. The worked example is **MILE NINE** (`template/`): a man camps alone at the end of a logging road, a covered
car is already there, two white eyes watch him from the trees.

Everything runs through one command: `node <this skill>/scripts/es.mjs <command> <project>` (macOS and Windows).
Below, `ES` means that command. Read `reference/style.md` (the look) and `reference/build-guide.md` (how the template's
build.py is organised) before you write a new story.

## The rules
- **Never show a face.** People are dark silhouettes: from behind, in profile against fog or fire, a hand, a flashlight
  beam. Their materials are forced near-black in build.py (search "Eyeshine rule"), and no camera aims at a face. A face
  looks fake and takes the viewer's imagination away. Check every still for a readable face before a full render.
- **The creature is only implied:** two glowing white eyes, a dark shape between trunks, its breathing. Never a full,
  clear, well-lit view.
- Fog, moonlight shafts, and one warm practical light (campfire, flashlight, headlights) for the silhouettes to stand
  against. Everything else is dark blue.
- The story is fiction and the post caption says so. The text on screen is only the narration's own words, place/time
  stamps and the title.
- Free and local: Poly Haven (CC0) assets, two free BlenderKit models the setup downloads for the user, MakeHuman (CC0)
  people through MPFB, Kokoro voice, Whisper word timings, sound made in code. No API keys, no credits.

## Commands
| command | does | time (16 GB Apple-silicon Mac) |
|---|---|---|
| `ES setup` | checks / installs everything; ends with "All set" | ~15 min the first time (~3.5 GB of downloads) |
| `ES new <p>` | a new story folder from the template | instant |
| `ES voice <p>` | `script.json` → `data/narration.wav` + sentence times | ~1 min |
| `ES words <p>` | → `data/words.json` (every word's time) | ~1 min |
| `ES build <p> [--draft]` | `build.py` in Blender → `scene.blend` + `data/shots.json` | 1-3 min |
| `ES stills <p> 430,530,650` | half-size test frames + a contact sheet (`review/`) | ~30 s a frame |
| `ES render <p> [--start N --end N]` | the whole film as ONE Blender job → `renders/frames/` | **20-45 s a frame** |
| `ES progress <p>` | frames done, seconds a frame, hours left | instant |
| `ES sound <p>` | `make_audio.py` → `data/mix.wav` | ~30 s |
| `ES text <p>` | `overlay.py` → `renders/overlay/` (hook, captions, stamps, title) | ~20 s |
| `ES final <p> --name x` | grade + grain + text + sound → `out/x.mp4` and `out/x_share.mp4` | ~2 min |
| `ES final <p> --name x_preview --dur 43.4 --fadeout 0.8 --hold` | a preview from a partial render | ~2 min |
| `ES sheet <p> renders/frames 150,300,470` | a contact sheet of chosen frames | instant |

**Be honest about render time.** A 60 s story is 1,440 frames: about 8-15 hours on a 16 GB Apple-silicon Mac (the aerial
shot over the whole forest is the slowest, close shots are faster). Say so before starting, suggest 30-45 s stories for a
first video, and run the render in the background. It is resume-safe: frames already on disk are skipped, so the user
can stop it any time (`ES final … --hold` makes a preview from what is done) and start it again later.

## A new story, step by step
1. **The story.** 30-60 s, 15-25 short sentences, one per line in `script.json` (`"gap"` = the silence after a line;
   voice `am_michael`, speed ~0.98; `"length"` = the video's length in seconds). Structure: a one-line hook that
   promises a threat ("He drove nine miles into the pines to be alone. He wasn't."), a calm setup with one odd detail,
   the silence ("the forest went quiet"), the eyes, one rule of the world that breaks ("animal eyes only shine when light
   hits them… the eyes stayed lit"), the creature closer, a cold ending that loops back to the odd detail. Show the user
   the script first; it is the cheapest place to change their mind.
2. `ES new <p>`, write `script.json`, then `ES voice <p>` and `ES words <p>`.
3. **Shots.** In `build.py`, map one camera to each sentence or key word in `SHOTS` (`s(i)` = sentence i starts,
   `w(i, "word")` = that word starts; cut 0.2-0.35 s before). Reuse the template's cameras and props where the story
   allows; change the layout constants (where the man, the creature, the cars and the fire stand) and the `CAM()` keys.
   `reference/build-guide.md` explains every section.
4. `ES build <p> --draft`, then `ES stills <p> <one frame per shot>`. LOOK at `review/stills_sheet.jpg`: no face anywhere,
   the person inside the frame (portrait lenses are narrow: a person more than ~10° off the aim is cut off at 50 mm),
   the eyes readable, nothing blocking the lens. Fix and repeat. Then `ES build <p>` (full quality).
5. `ES render <p>` in the background; `ES progress <p>` when the user asks. Look at a `ES sheet` of new frames now and then.
6. Adapt `make_audio.py` (its cue list is at the top: engine, crickets, silence, snap, heartbeat, breathing, the final
   hit) and `overlay.py` (the hook words, the boxed word, the place/time stamps, the end title) to the new story, then
   `ES sound <p>`, `ES text <p>`, `ES final <p> --name <slug>`. Check a contact sheet of the final video before
   showing it.

## Before any render
- **One Blender at a time.** Two renders at once can run a 16 GB computer out of memory. Check that no other Blender
  is running first (Activity Monitor / Task Manager).
- Free disk: 60 s of 1080x1920 PNG frames is ~4 GB (`--jpeg` on `render` makes them ~4x smaller).
- What costs time: the moon's shadows (~40 % of each frame) make the light shafts through the trees, so keep them.
  Fog quality and resolution barely change the speed. Hair (the bear's fur) is cheap.

## Pitfalls (each one cost a render)
| what went wrong | the rule now |
|---|---|
| a face showed in a "silhouette" shot: the MakeHuman skin is a node group, so recolouring its BSDF did nothing | the "Eyeshine rule" block replaces any non-Principled surface with a dark matte BSDF; check stills |
| the man was out of frame in an over-the-shoulder shot | keep him within ~10° of the aim at 50 mm (half the 9:16 width is 11°) |
| the render was 5x slower than a test suggested | estimate from `ES progress` after ~20 frames, not from stills |
| two Blender renders at once ran the computer out of memory | one render at a time |
| a stopped render left an empty frame that a resume skipped | `ES render` deletes empty frames before it starts; delete a broken (half-written) frame by hand |

Credits and licences: `README.md`.

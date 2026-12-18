# How the template's build.py is organised (and what to change for a new story)

`template/build.py` builds MILE NINE: about 1,100 lines that Blender runs headless. Nothing in it is hidden: every
position, camera and light is a line of Python. For a new story, copy it (`ES new`) and change what the story needs;
keep the world, the atmosphere and the "Eyeshine rule" block as they are.

## 1. Timing (top of the file)
- `SEN`, `WORDS`: the narration's sentence and word times (`ES voice` + `ES words` write them).
- `s(i)` / `e(i)`: sentence i starts / ends (seconds, 0-based). `w(i, "word")`: when that word starts in sentence i.
  `F(t)`: seconds → frame (24 fps).
- `SHOTS = [("A1", 0.0), ("A2", s(2) - 0.2), …]`: one camera per line, cutting 0.2-0.35 s before the line it shows.
  `SF[name]` is the shot's first frame, `nxt(name)` the next shot's first frame. `END`: the last rendered frame
  (the edit holds black after it to the story's `length`).
- `--draft` (`ES build <p> --draft`): fewer samples, for stills.

## 2. Layout (metres, seen from above: +y = into the woods)
`M` the man · `B` where the creature stands ("forty yards out") · `B2` closer · `CAR` the old covered car · `CAR2`
where he parks · `FIRE`, `TENT`. `FWD`/`RGT` and `MF(dx, dy, z)` give positions relative to the man (right, forward,
height): cameras around him are written in MF() so they move with him. `KEEP` = spots the forest keeps clear.
`xc(y)` and `WP` / `DRIVE` / `drive_at(f)`: the logging road and the car driving in (it stops at `STOP`).

## 3. Cameras
`CAM(name, lens, [(frame, position, aim), …], fstop=, shake=, lens_keys=)`: each camera moves between its keys, looks
at its aim, and is cut to at its shot's first frame. Depth of field focuses on the aim. Lenses that work:
- aerial descent 24 mm (A1) · wide establishing 24-30 mm · over the shoulder 36-50 mm · his silhouette against the fire 35 mm
- the eyes in the fog: long lens 110-170 mm from beside him (A10, A12), the lens slowly creeping longer
- POV towards the eyes 34 mm (A15) · dawn wides 20-32 mm (A16-A18)
Cameras that need the creature's real eye position (A10-A13, A15) are defined after `characters()` (they use `eye_c`).
Portrait frames are narrow: at 50 mm, anything more than ~10° off the aim leaves the frame.

## 4. The world (keep)
- `ground()`: terrain with the road, mud/leaf texture (Poly Haven `brown_mud_leaves_01`, `forest_leaves_02`).
- `forest()`: instanced Poly Haven pines and firs (`pine_tree_01`, `fir_tree_01`), far copies decimated, trees kept off
  the camera paths (`cam_pts`) and sight lines (`SIGHTS`: man → creature, etc.).
- `clutter()`: saplings, roots, ferns, moss, rocks, logs, stumps, branches.
- `cull(cams)`: hides what no camera ever sees (big speed win: keep it last).
- `atmosphere()`: the night HDRI (`satara_night_no_lamps`), the moon (sun lamp with shadows: the light shafts), a fog
  volume + drifting ground mist, a weak bounce light, the grey dawn (`DAWN`) for the ending.
- `compositor()`: bloom on the eyes and the flames.

## 5. Props (change per story)
- `covered(loc, yaw, name)`: the Poly Haven covered car, dusty, with pine needles in the folds.
- `suv()`: his car (free BlenderKit model the setup downloads), headlights and tail lights as real lights.
- `camp()`: the campfire (flames, logs, firelight), the dome tent, the lantern.
- `UNDER`: objects not in a shot wait 40 m underground; `hold(obj, "location", frame, before, after)` swaps them in.

## 6. Characters
- `characters()`: the man (`lib.make_man`, MakeHuman via MPFB) and the creature (`lib.make_bear`: the BlenderKit bear
  sculpture with a neck/head rig, fur, a torn flank with ribs, two emissive eyes).
  - his head turns (`head(frame, yaw, tilt)` keys), his right arm comes up with the flashlight, the flashlight's spot
    light sweeps an aim empty through the trees and switches off;
  - the creature appears (underground until its shot), its eye glow is keyed (`em` "Emission Strength"), it blinks
    (eye scale), its head lowers and breathes (`bear_pose`), it moves closer (`B2`) and finally stands behind the cars.
- **The "Eyeshine rule" block** (after `characters()`): every material on the man goes near-black matte; the skin's node
  group is replaced. Never remove it, and never add a camera that aims at his face.

## 7. What a new story usually changes
1. `SHOTS` and the `CAM()` keys (one per line of the new script).
2. The layout constants, and which props exist (no SUV? delete `suv()` and its lines; a cabin? a Poly Haven model with
   `bs.prop("<id>")`, after adding the id to `scripts/get_assets.py`).
3. The man's actions (head turns, the flashlight's on/off frames) and the creature's beats (when the eyes light,
   blink, move closer, vanish).
4. `make_audio.py`: the cue times (they read the same sentence/word times), and `overlay.py`: the hook words, the boxed
   word, the stamps (`stamp("MILE 9", …)`, `stamp("11:52 P.M.", …)`), the end title.

Then `ES build --draft` → `ES stills` → look → fix, until every shot is right, before the long render.

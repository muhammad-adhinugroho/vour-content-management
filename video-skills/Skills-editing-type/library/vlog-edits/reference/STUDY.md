# The look, measured

Reference: Cedric Reiter's Instagram reel "The next station is" (about 10.1 s, 302 frames at 30 fps, 16:9). It was decoded
frame by frame and measured with a cut detector, a brightness/region tracker and an onset detector, then every number was
checked by eye. No frame, sound or word of it is in this skill: this file only describes what it does.

## Structure (a 10 s hook)

| Time | What happens |
|---|---|
| 0-2.67 s | **Build.** The title types on top left. Each new place arrives in pieces: rectangles of the next shot (the same area of a full-size moving shot) pop in around the frame, every two frames, until the new shot fills the screen. A white glowing figure of the person in the incoming shot bridges each change (at about 0.63, 1.20, 1.73 and 2.57 s). |
| 2.67 s | **The drop.** The music's first big hit. The title leaves, a white figure with open arms resolves, and the place name appears: tall, thin, gold, across almost the whole width, *behind* the person and in front of the buildings. It blinks on (on / off / on / off / on) then holds. |
| 3.3-4.2 s | A car passes in front and **wipes the name away** (it darkens and blurs off from one side); the camera tracks with a long motion smear. |
| 4.2-7.3 s | Whole moving shots on the beat: low-angle church, tilt down a hotel to a sports car, grille, red car on a bend. Straight cuts, one more white figure (6.23 s) that alternates with a small square window in negative black-and-white. |
| 7.3-10.1 s | Arms wide on a wider road, a fast whip up a corner building, then the picture breaks back into pieces (a mosaic of sky and road around the walker) and the last white outline resolves into a sunset walk. It loops into the opening. |

## Devices

- **Typed title:** two short lines, white, a tight bold grotesque, unboxed, upper case. Small line on top (stretched wide,
  about 17 % of the width, 3 % of the height), a bigger line under it (about 22 % wide, 6 % high). Block at about x 8.5 %,
  y 23 %. On screen from frame 2 to the drop (26 % of the time). Here it types on letter by letter with a cursor.
- **Camcorder overlay, the whole time:** faint rule-of-thirds lines, small plus marks at the left and right middle, thin
  corner marks, a white "REC" low left of centre (x 34 %, y 61 %, 170 x 43 px on 1920) with a pulsing red square next to
  it, a tiny extra line of words above it from about 3.8 s. It flickers on over the first 10 frames and fades in the last
  half second. Here a running timecode is added next to the dot.
- **White silhouette flash:** 7 events in 10 s, 3-5 frames each, 29 white frames in all (9.6 %). The person of the
  incoming shot becomes a solid white shape with a wide soft glow; never a full white screen. Gaps 0.53-2.8 s.
- **Windows:** the opening cascade (0-2.67 s), a square stutter (6.2 s) and the closing mosaic (8.1-9.2 s): 39 % of the
  time. Pieces are 8-40 % of the width, square corners, no border or shadow, and change every 1-2 frames.
- **Place name:** gold about #f6b808, a hairline Didone squeezed very tall (about 1680 x 580 px on 1920 x 1080: 88 % wide,
  54 % high), one per sequence, about 1 s including the exit.
- **Motion:** two big whips (the car pass, the building) plus a continuous tilt: about 2.5 per 10 s, with heavy
  directional motion blur.
- **Shots:** wide-angle, moving, the person small to medium near the middle (often from behind, arms out), 0.37-0.90 s each,
  median 0.53 s. 16 story changes in 10.07 s (1.6 per second).
- **Grade:** warm and saturated. Blacks lifted toward violet / navy, peach walls, cyan sky, orange to magenta sunset, soft
  dark corners. Mean luma about 84, saturation about 0.42, red above blue by about 11.
- **Sound:** music with a regular bright attack about every 0.24 s after the drop (63 / 126 BPM). About 5.6 attacks per
  second, -14 LUFS. 58 % of the cuts sit within 40 ms of an attack; after the drop the cuts follow the drum grid.

## What carried over in testing

Two AI editors rebuilt this look on a 12-minute Singapore day-in-my-life vlog (10-25 s edits) and one was re-timed to a
new song; the version the creator liked kept: the opening tile build into the ride, the gold city name behind the rider on
the first drum hit, wiped by a passing car, coffee details, three title sections in longer cuts, the REC overlay all the
way through, and a cool-shadow / warm-highlight grade. Those choices are the defaults of `plan`.

# The Graphite look

Measured frame by frame on one 11.6 s reference reel (9:16, 30 fps, -11.5 LUFS), then rebuilt from scratch in code. Treat every
number as one sample, not a law.

## The idea in one line

A creator talks with white captions and one red glowing script word per line, and every couple of seconds the edit cuts hard to a
pale grey graph-paper card where the line is spelled out above a single greyscale 3D object.

## Share of screen time

| What | Share |
|---|---:|
| Talking shot, captions on | 50-57% |
| Graph-paper cards: title + one 3D object + subtitle | 43-50% |
| Black, white, flashes, B-roll | 0% |

Cards hold 1.1 to 2.7 s; talking shots up to ~3.8 s. Nothing else: no B-roll, no transitions but the hard cut. The user's
own screen recording may be the object of a card.

## Home base

The talking shot is locked off, the person centred. No punch-ins, no zooms on the face. The captions sit on the chest, below the face.
Keep the user's camera as it is (bright or dark); the captions carry a soft shadow so they read on anything.

## Colours

| Where | Colour | Notes |
|---|---|---|
| Card paper | `#dddddd` | lighter in the centre (radial), soft diagonal light bands at ~118° |
| Card swoosh | `#a6a6a6` | one fat grey stroke (≈13% of the width) curving from the bottom edge up past the grid's top corner, drawn in over ~0.5 s |
| Grid lines | `#5f5f5f` / `#a6a6a6` | 4x4 major cells, 5 minor lines in each, major lines run past the edge as `+` crosses, a dot in each major cell |
| Card titles | `#4d4d4d` | dark grey, never black |
| Accent | `#ff2a24` | red, only on the talking shot, always glowing |

Cards are monochrome: every object is greyscale with a soft drop shadow down and to the right. Colour lives in the talking shot, the red
word, and (since 2026-12-25) a product's logo or the user's own screenshot on a card. Paper, grid, titles and windows stay grey.

## Type

- **Captions (talking shot):** geometric bold sans (Plus Jakarta Sans 800), white, sentence case, tight tracking, ~5.9% of the frame
  height, centred at 67-75% from the top (80% on 16:9). 1 to 3 words a line, 1 to 3 lines, lines staggered left/right. Each word comes
  on alone on its spoken word: small (≈60%), lower, blurred, then grows into place in ~5 frames. A whole group is replaced at once by
  the next group.
- **The accent word:** a brush script (Kaushan Script) under the sans line, overlapping it slightly, 1.2 to 1.35x the sans size, red
  with a red bloom (a white glowing script is the second accent). Money is a big red glowing sans (~12% tall). One accent per group.
- **Card titles:** the same sans at 700, `#4d4d4d`, ~5.5% tall, centred just above the grid; 1 or 2 lines; each word fades in light
  grey and darkens on its spoken word.
- **Card subtitles:** below the grid, either the sans in dark grey or a grey hand-written marker (Caveat Brush) that writes on.

## Transitions

- **Talk to card:** hard cut. The card is complete (paper, grid, object) on its first frame with no title yet; the first title word
  fades in light grey on the next frame and is dark two frames later.
- **Card to card:** hard cut, the object already in place, the title fades in on the next frame.
- **Card to talk:** hard cut; the caption group starts on the next word.

## Motion

- Objects arrive in place or slide up a little (~4% of the frame) and keep drifting: nothing is ever still on a card.
- The swoosh draws in from its bottom end over ~0.5 s.
- Talking shot: locked off. No zooms.

## Pacing

- About 0.52 cuts a second, median shot 1.6 s, 10th to 90th percentile 0.3 to 3.3 s, longest 3.4 s.
- A slightly slower hook (first 5 s ~0.4 cuts a second).
- Cuts land on word starts about two thirds of the time. ~5 words a shot.

## Sound

- -12 LUFS, ≤ -1 dBTP. Music (if any) ~21 dB under the voice, dropping out on punch words (~10 dropouts a minute).
- Effects ~2.5 hits a second, all small: bursts of 3-4 short clicks ~70 ms apart when a card title or a caption group lands, tonal
  pops under objects, a thin high sine shimmer under the red glow words. No booms, no whooshes, no risers.

## Into 16:9

The reference is 9:16. Carries over one to one: the two worlds and the hard cut, the card build (paper, streaks, swoosh, grid, title,
object, subtitle), type and colours, word-by-word timing, the sound. Recomposed for 16:9: the grid ~56-60% of the height, title above
and subtitle below at smaller sizes, captions at 80% height on the wide shot. Never crop the vertical into 16:9: both shapes come from
the same plan.

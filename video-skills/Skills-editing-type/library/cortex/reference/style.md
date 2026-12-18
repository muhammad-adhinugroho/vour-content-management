# Cortex: the style, frame by frame

Learned from a Pinterest talking-head reel by "Hermes | Editor de Vídeos" (pin 1107533733413693894, 720x1280, 30 fps, 48 s),
measured frame by frame and rebuilt from scratch. Nothing from it (footage, pictures, sounds, music, words) is in this skill.

## In one sentence
A talking head that keeps breaking into motion design: the frame shrinks into a black-and-white halftone card over a green copy of
itself, the head cracks open and ideas grow out of it, and everything else plays on curved CRT screens, warm halftone photos and a
collage that pours out of a head, tied together by mint-green neon type and digital glitches.

## Numbers (measured on the reference)
- 45 cuts in 48 s (0.93/s); median shot 0.17 s counting glitch frames, longest 4.3 s. Speaker on screen 72%, face 23% of the height.
- Soft transitions 12/min (light leaks, the card growing). No black frames. Something moves 71% of the time.
- -14.4 LUFS; music + effects ~13 dB under the voice; high hits 3.6/s (glitch crackle, whooshes), 2.5 booms/min.
- Palette: dark mesh #1b1d1d 41%, green-grey #495048 22%, mint #18bf5f / #128446 12%.

## Colours
| what | colour |
|---|---|
| green copy behind the card | #4c6e57 top -> #2c4f37 bottom, halftone |
| neon core / glow | #02db8a (#12e594 here), glow #00c46f |
| brain | #73453d -> #a57a6e, halftone |
| objects | #496b4f -> #6b8d68, bright tips, halftone + soft green glow |
| CRT mesh | #18181a with a 9 px weave |
| starfield | #1a253f |
| end card | #18b56d top -> #106e4b bottom, diagonal lines |

## The head-open, frame by frame (30 fps, from the scene's start)
| frames | what happens | here (cortex.py T_open) |
|---|---|---|
| 0-3 | full colour, full frame | |
| 3-10 | the frame mask shrinks to a rounded card (x .107-.893, y .233-.694, radius ~5% of width); a blurred green halftone copy fills behind | shrink .10-.33 s |
| 4 | a zigzag crack (about 4 big teeth) opens a dark-teal gap across the forehead | crack .12 |
| 5 | the lid lifts | pop .16 |
| 6-8 | it swings left turning ~110 degrees, its skin-coloured inside showing like an eggshell, lands high at the card's left edge, then slides down and bobs | LID_KF |
| 6-9 | a red-brown halftone brain fills the skull; the room shows above it | brain .20 |
| 7-10 | the card turns black-and-white with a dot screen | bw .20-.33 |
| 11-18 | green halftone objects grow out of the brain on stems, a tall dense crown with one soft bloom; a mint word arcs across the forehead | objects .34 + |
| 20-25 | glitch burst: the crown swells and echoes | glitch .68-.88 |
| -34..-30 | objects fade to light, the brain fades | fade0 = end - 1.14 |
| -30..-26 | the lid flies back on (same path backwards); a light zigzag scar stays | back0 = end - .99 |
| -26..-20 | the speaker sinks out of the card, the empty room stays | sink = end - .79 |
| -20..-12 | the next picture rises in its own inset card | rise = end - .57 |
| -12..0 | the card grows to the full frame | grow = end - .34 |

## Other moves
- **Neon type:** Montserrat in three voices on one line: small white regular (`w`), mint light italic (`gi`), mint bold with a wavy
  baseline (`gb`). Letters type in left to right with a bright flash; lines carry across cuts.
- **Plain captions** on talking heads and screens: white condensed bold (Barlow), 2-4 words, key word bigger, small shadow.
- **CRT screens** on a dark woven mesh: the picture bulges top and bottom, halftone + RGB split + scanlines. Logos on a starfield grow
  from a dot with a coloured glow and a wordmark types in under them; an object turns in warm light; the speaker in black and white.
- **Warm halftone photos** with an RGB split and a slow push.
- **Collage burst:** the speaker in black and white on paper, the head cracked at the forehead, groups of objects, cards and stickers pour
  out and push the older ones up.
- **Glitches** (3-6 frames of slices, blocks, smears, RGB split), **green-white light leaks**, one **white flash**.
- **End** on a green gradient card with diagonal lines and a white title, leaking out.

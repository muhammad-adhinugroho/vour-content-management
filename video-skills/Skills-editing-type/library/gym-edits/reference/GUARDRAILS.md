# Guardrails: how much is shown, and what is too much

Every limit is per second, per 10 seconds or a share of screen time, so it scales from the 14.8 s reference to a 20-30 s edit.
The centre of each range is measured on the reference (see STUDY.md); the width is an editorial tolerance for another tempo,
other lifting speeds and rounding to frames. `check` reads the same numbers from `guardrails.json` and marks each line PASS, FAIL
or WARN (WARN = depends on your song or footage; fix it when the contact sheet agrees).

| Rule | Reference (measured / seen) | Allowed |
|---|---|---|
| Length | 14.8 s | 20-30 s, never over 30 |
| Black lead | 3 frames | 2-4 frames |
| Hook shot | one rep held 92 frames under the title | 78-103 frames (about 3 s) |
| Lead shots after the hook | shortest 12, median 20, longest 54 frames | shortest 10-16, median 15-24, longest 30-56 |
| Real cuts a second | 5 in the first 5 s (with the reveal), 1.13/s after | hook 0.6-1.2/s, body 1.0-1.6/s |
| White flashes | 8 previews + 2 accents in 14.8 s | 4.7-6.9 per 10 s, 3-7 frames each, starts 15+ frames apart, 11+ frames of no white between two |
| Effect on screen | 277 of 443 frames | 50-69% of the frames; 30-50% clean graded footage |
| B&W footage on screen | 208 of 443 frames, always behind the lifter | 30-53% of the frames; whole frame B&W at most 2.5% |
| The red word | once, 73 frames, 16.5% of the piece, 71% of the width, up to half the height | once, 60-85 frames, ending before the first white flash |
| Vertical window | 4.87 s, 33 frames | 0.45-1.15 per 10 s, 24-36 frames |
| Diagonal band | 6.33 + 7.03 (21 + 22 frames), pivot 11.03 (22) | 1.0-2.4 per 10 s, 17-26 frames |
| Panels | 7.93 s, 15 frames | 0.45-1.2 per 10 s, 12-23 frames |
| Rise / clone | 8.43 s, 10 frames (the tutorial's move is about 21) | 0.4-1.1 per 10 s, 10-21 frames |
| Stepped wipe | 10.33 s, 10 frames, 4 steps | 0.3-1.2 per 10 s, 8-14 frames |
| Whip | 5.97 and 10.00 s, 2 and 1 soft frames + landing | 0.45-1.6 per 10 s, 2-6 frames |
| Border punch | not in the reference as a full border (it is the stepped wipe) | optional, up to 1.2 per 10 s, 2-6 frames |
| Closing band | 14.00 s, 23 frames | once, 18-29 frames |
| B&W plate length | 2-4 frames (mostly 3) | 2-4 frames |
| Stacking | at most two at once (title + band, self-flash + diagonal) | at most 2; 3 plain frames or a new shot between independent effects |
| Beat sync | cuts land on bass hits within a frame | every cut and device start within 1.5 frames of a beat or half beat |
| Placed sounds | about 1.5 a second in the sound breakdown | 1.0-2.2 a second |
| Treble hits, music included | 5.8 a second, densest second 12 | 4.0-7.5 a second, at most 12 in any second |
| Loudness | (reference -18.5 LUFS) | -14 LUFS (-15 to -13) for YouTube / TikTok, true peak under -1 dBTP |
| Grade | luma 68, contrast 59, saturation .37, R-B +0.8 | luma 55-80, contrast 45-67, saturation .25-.45, R-B -8 to +10 |

## What must sit between effects

- A flash is its own event: no other device on its frames.
- Title + band, a diagonal and its reversal, a plate arriving with a flash, a whip out of a shot: these may touch.
- Anything else: 3 plain frames or a new shot between two effects.

## Picking footage

- Only training. No talking-to-camera shots, no frames with burned-in titles, captions, set labels, logos or screenshots: crop
  them out with zoom + centre, or skip the moment.
- The lifter must be clearly visible and reasonably big for every shot that carries a flash or a device behind him (the cut-out
  needs a person). Detail shots (a plate, a grip, a dumbbell) are good clean shots and good B&W plates.
- Rear and side angles of big compound moves make the strongest hook; a locked-off camera makes the best rise / clone.

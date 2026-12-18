# Guardrails

Limits per second or as a share of screen time, so they scale from 10 to 25 s. The numbers are in `guardrails.json`;
`vlog check` scores an edit against them. Each range is the reference value with room for about one event either way and a
different song.

| Measure | Range | Evidence |
|---|---|---|
| Story cuts | 1.45-1.9 per second | 16 changes in 10.07 s counted by eye (a detector finds 19 because it also counts tiles) |
| Shot length | 0.29-1.07 s, median 0.43-0.64 s | 17 story shots 0.37-0.90 s, median 0.53 s |
| White flashes | 5.9-8.1 per 10 s, 3-5 frames each, gaps 0.40-3.15 s, 6-11.5 % of frames | 7 groups, 29 white frames of 302, gaps 0.53-2.8 s (0.40 = one beat at 150 BPM) |
| Window runs | 2.8-4.2 per 10 s, 0.16-2.85 s each, 22-46 % of the time | cascade 0-79, stutter 186-191, mosaic 243-274 (frames) = 39 % |
| Window size | 17-40 % of the width | pieces 8.5-40 %; slide windows read best at 25-33 % |
| Title | 1.8-3.2 s per section, x 7.5-10 %, y 20-25 % | 78 frames, block at 164-596 x 250-349 on 1916 x 1078 |
| Place name | 1 per title section, 0.8-1.2 s, 50-57 % high, max 88-92 % wide, on the drop within 1 frame | 29 lit frames incl. the exit, 1682 x 579 px, first frame on the drum hit |
| Whips | 1.8-3.2 per 10 s | car pass, building whip, plus a tilt |
| Effect time | 40-62 % with an effect (flash, window, type-on, place name, whip) | 161 of 302 frames = 53 % |
| Beat | at least 60 % of cuts within 50 ms of a beat or half beat | 10/16 story cuts on the 0.24 s grid within 50 ms |
| Sound hits | 3-7.5 per second (music attacks + effects) | 56 attacks in 10 s = 5.6 / s |
| Loudness | -14 LUFS +-1, true peak under -1 dBTP | the reference measures -14 LUFS |

## Longer edits

Rates stay fixed; counts scale. At 18 s that is 26-34 cuts, 11-15 flashes, 5-8 window runs, 3-6 whips. Chain sections:
each new section gets its own title on a strong bar (and, over ~20 s, its own place name or a reprise of the first on a
new street). Everything else (sizes, spacing, sound) stays the same.

## What is too much

- Flashes closer than 0.4 s or longer than 5 frames read as strobing; never a full white frame.
- More than half the time in windows hides the footage: keep 40 % or more of the time clean.
- A loud whoosh on every whip: whips stay short and quiet (-26 dB), shutters carry the rhythm.
- Captions, subtitles or watermarks from the source on screen: crop or skip.

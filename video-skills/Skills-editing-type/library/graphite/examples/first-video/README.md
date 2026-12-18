# first-video: the first Graphite video (29.2 s, 9:16 + 16:9)

A 27 s stretch of a talking take that was already cut ("a year ago, something like this meant hiring a 3D artist ... free in my
Skool."), with the word times checked on the waveform.

```
node graphite.mjs new   "$V"
node graphite.mjs prep  "$V" --take take.mp4 --from 15.12 --to 42.47 --face-x 0.47
node graphite.mjs words "$V"            # then every start checked on work/wave_words.png
node graphite.mjs build "$V" both
node graphite.mjs render "$V" both
node graphite.mjs mix "$V"
node graphite.mjs finish "$V" both --name Graphite-Demo
```

Plan (`plan.js`): 8 cards (tag, calendar, phone, tiles, clock, metal card, eyes icon, FREE tag) and 6 face stretches, 13 cuts
(0.45 a second), face 45%.

Lessons
- faster-whisper small.en put words up to 0.3 s early at pauses. Check the sheet and move each word to the onset you see.
- An object that enters from outside the 3D layer's square is clipped by its edge: drops start inside it.
- A calendar page that flips over the top covers the title: tear-off pages that fall and fade stay inside the grid.
- Click bursts right on the cut sound like an effect on every cut; they belong ~0.17 s later, on the first title word.

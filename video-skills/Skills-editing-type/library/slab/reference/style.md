# The style, measured

From 14 reference videos about AI tools (48 s to 104 s, 397 scenes), frame by frame, in 1080x1920 at 30 fps. The runtime already does all of this; read it to judge an edit or to change the engine.

## The page
Canvas `#F2F2F2`, ink `#252525`. In the references colour comes from logos, screens and things (a yellow folder, a green shield, a blue globe); here the objects and what is drawn use the seven colours of `template/colours.js`. Dotted lines, huge pale logos and turning corner signs belong to the opening, bare text and the close.
The whole composition is balanced round y 880 and keeps y 130-1560 clear for the platform's own buttons.

## One light
From the top left. Every solid thing has a white edge, a thin grey line on its right and lower side, and one long shadow: it starts at the object, runs along 45 degrees, softens and fades within
about 115 px (60% black at the object, falling with the power 2.3).

## One curve
Share of the way still to go, per frame: 1, .86, .74, .65, .57, .50, .45, .40, .35, .31, .27 ... 0 at frame 26. Words, letters, labels, lines and badges all use it.
- A word under a picture rises 72 px; over a picture it falls 72 px; in lists and bare text it slides in 99 px from the right. Ink goes from 30% to 100% on the way. It shows 0.14 s before it is heard.
- A chapter name: every letter grows in its own place from a quarter of its size.
- A label opens from the left in 24 frames over words that are already there.
- A badge: 0 to 118% in 8 frames, 96%, at rest in frame 20.
- A secret clears up in 12 frames with a small jump.

## Type
Inter Tight (the references use SF Pro, which may not be shipped in videos made for others). 104 px for two lines, 98 for three, 92 for four, 88 in lists, 82 and less when it has to.
Heavy words are 13% larger. Column 850 px. Median 9 words on a screen, 16 at the most.

## Cuts
397 changes: 103 keep the picture and only change the text; of the 294 real cuts 71% slide, 17% go through blur, 10% zoom, 2% are plain.
- **Slide:** the old scene speeds up for 16 frames (0.2 to 32 px a frame) and is cut at its fastest; the new one comes in 312 px off, already moving the same way (73 px in the first frame), and rests
  after 28 frames. No motion blur. Up 39%, left 33%, down 18%, right 10%.
- **Zoom:** out at 1.09, in from 0.84; or out at 0.92, in from 1.29. In to diagrams that grow, out to slabs.
- **Blur:** 4 frames out, 5 in, the edges greyed to `#BFBFBF`. Round bare text and before the close.
- The cut falls just before the first word of the new phrase.

## Screen time
Screens on slabs 40%, diagrams and logos 17%, objects and cards 14%, the close 14%, bare text 10%, chapter names 5%. A picture stays 3.5 s (median; four out of five between 1.7 and 6 s), the words on it change every 2.5 s.
Screens never stand still: they scroll, play or are moved in on. Code and terminals are filled from the first frame and go on being typed; what is said is selected in them, dark text on white.

## The three the creator likes best
Chosen on 26 December 2026: "a repo that ends your API bill" (`r1`, 86 s), "three Claude Code commands" (`r2`, 86 s), "five free plugins" (`r3`, 92 s); their closing scenes left out.
Of their time: things that act 36%, screens 40%, plates with words 6%, only text 11%, chapters 7%. Two plates never follow each other.
What acts in them: the mascot types and lines of code grow above it; a wheel of tiles turns round it; a magnifier runs over code, really enlarges it and finds a warning; a shield cracks; icons fall into a folder;
documents slide down a wire from a turning globe; a dashed way runs from a logo to a label to the mascot; notifications pile up while their bar runs out; a price rolls to zero; a mascot takes pictures that fly out of its camera.
Nearly every picture moves from its first frame to its last.

Measured the same way (mean difference between two frames at 180 px wide, and mean saturation):

| | movement | frames that nearly stand still | colour |
|---|---|---|---|
| the three references | 2.59 | 11% | 1.1 |
| this style before the acts, five videos | 1.76 | 14% | 0.3 |
| the same five voices with the acts | 2.76 | 6% | 3.4 |
| the same five with live 3D models in the place of pictures | 2.43 | 10% | 2.9 |

## The acts (`template/acts.js`)
A thing is there from the cut, blurred until it is named, and turns on its word. What happens on the word: a jump of 13% or a swing that dies out in a second, a ring that runs out in 0.6 s, bits of colour that fly up for 0.95 s.
Something goes on before and after it: typing at 12 keys a second, a belt that stops for every stamp, things that travel in 1.05 s and leave every 0.5 to 0.6 s, a clock that turns 1.7 times a second.

## What the pictures say
Of the 60 scenes with an object or figure none shows two things side by side. The mascot or a logo does what the sentence says: it holds the book, types, winces at a question mark, has three labels stuck on it,
stands above a list. What it is about is written on plates and cards in real words: prices, notices, file types, answers. Several things stand round their subject on lines, on square tiles that lean a few degrees.

## The things (`template/world.js`, `models*.js`)
Real materials under one studio: a large soft window from the upper left, a strip at the right, dark strips that draw the edges of metal. A thing sways about 12 degrees to each side, turns in from the side when it comes, swings on its word, and one part of it does what the word says within half a second.
Measured in Safari's engine: 5 ms a frame. A video of 26 s renders in about 40 s.

## Sound
Speech at 187 words a minute with the pauses taken out. Then the effects, each as loud beside the voice as the creator sets them in their own edits: a swoosh on every cut (-4 dB, three of one family take turns, its loudest moment on the cut), a pop for what lands (-7, higher each time when several land in a row), the sound of the thing itself on its word (-6 to -10), typing and pen strokes for as long as the hand moves (-11). Never two at once: within 0.15 s only the more important one is heard. Every one dies away by itself. Where a word is said, every one of them goes down to 10 dB under that word, faint words too, so while somebody speaks they lie about 17 dB under the voice. Nothing where nothing moves. -14 LUFS (the references are
louder and clip; do not follow them there).

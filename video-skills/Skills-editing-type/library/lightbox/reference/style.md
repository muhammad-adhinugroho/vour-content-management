# The style, measured (30 fps, 1080x1920)

## What fills the screen
The user 75-80% of the time (face with captions, or the face with something on it or behind it), 2-3 full-screen scenes of 4-5 s, the rest split screens and glass cards.
Something new every 1-2 s. Never more than ~3.5 s of plain face. About 3.1 words a second.

## An order that works (45-55 s)
hook stacked under the chin -> one huge word, then their clips, behind the head -> full-screen object (the myth or the cost) -> face -> dark glass card with three rows -> face,
a clip flies behind the head -> a giant word made of their clips -> split screen with the face below -> face + an object on the head -> full-screen object (the turn) ->
glass card -> face -> one big word behind the head for each key word of the close.

## The four layers of a full-screen scene
1. Ground: light grey with a spotlight in the middle + cast shadow + grain + a few halftone dots. Or near-white with a blurred dark leaf in a corner, or hand-drawn
   loops and corner brackets.
2. One main object, big, centred, that shows what is said. It acts on the word.
3. Text: a small italic serif line, a big bold sans line under it. A few words only.
4. One accent colour: a label, a pen circle, an underline, one word.

## Timings
- Line reveal: 7 frames, opacity 0-1 + blur + slide up, ease out. A whole line at a time.
- Caption: 2 words, under the chin, no punctuation, on the word. Off when an animation shows the same words.
- Circle wipe into a full screen: 12 frames, centre 50% / 52%, slow-fast-slow; the first line is already fading in inside it.
- Blur hand-back to the face: ~8 frames, the scene blurs out while the face pulls into focus.
- Word made of clips: grey first (0.25 s), then the clips rise inside it bottom to top (~0.6 s).
- Label: sweeps left to right in ~10 frames. On the key word of every full-screen scene.
- Highlighter over text in a window: 11 frames a line, see-through accent, ink stays dark, the next line starts 7 frames later. Pen circle ~13 frames, overshoots the start.
- Selection box: ghost words first, then the box drags across and the words turn black (~14 frames); I-beam handles with dots.
- Split: the white panel's bottom edge rises (~16 frames) and the face comes in under it; it leaves upwards with motion blur.
- Word behind the head: letters rise one after another out of a mask, slightly tilted (~14 frames).
- Glass card: near-black to grey diagonal gradient, a light running round the edge, rows: italic number (accent while active) + bold line; older rows go grey.

## Layout
face: hair ~17%, chin ~56%; captions 63-64%; full-screen text 17-30%, object centre ~50%, label 68-80%; glass card 80% wide, 60-85% high; split panel 50%;
word behind the head ~90% wide, its foot under the hair.

## Tutorials
Logo behind the head on its name -> the page or repo, highlighted on the words -> face -> terminal or code (split, face below) -> the recording of the result -> face.
Windows are white with a grey bar, like the timeline window of the reference. The page moves in until the words being read are ~54 px high.

## Sound
Sound follows motion: nothing moves, nothing plays. Whooshes (moves, transitions) sit low, textures (clicks, pops, UI) higher, risers and hits highest but short.
One impact per scene. Diegetic first (a cursor gets a click, a printer gets paper). Music about -23 dB. Nothing covers the voice.

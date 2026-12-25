# Retention rules (faceless reference study, 2026-12-18)

Measured frame by frame on 11 faceless references in `workspace/references/Faceless`
(R01–R11, 12.8–54 s, 720×1280) against our own "This Video is Build Only With Antigravity"
V1/V2 (25.4 s). Every number below comes from that pass: cut detection on every frame, mean
absolute frame difference at 90×160, EBU R128 loudness, plus contact sheets every 0.5 s and
30 fps strips across the key transitions.

| Metric | Ours V1/V2 | All refs | Kinetic refs (R01, R02, R09, R11) |
|---|---|---|---|
| Duration | 25.4 s | 19.7 s mean (excl. R10) | 17.5–21 s |
| First cut | 9.7 s | — | 1.4–6 s |
| Cuts / 10 s | 1.6–2.0 | — | 2.3–6.2 |
| Near-static frames | 72–77% | 49% | 19–52% |
| Mean motion | 1.7–2.0 | 3.4 | 4.2–6.9 |
| Seconds with ~zero motion (of 25) | 12–14 | — | 0–3 |
| Integrated loudness | −14.6 LUFS | −14 LUFS | keep |

Our failures in one line: tiny text on an empty grid for the first 2.5 s, UI cards and device
mockups nobody can read on a phone, jargon labels, a static background, 3–4 pure-black frames
after the iris wipe, a generic 2.4 s "Follow for more", and only one audio layer.

## The rules

Each rule is a gate. `hf snapshot` + the checks at the bottom must pass before rendering.

1. **Hero object on frame 0.** One large 3D model or cutout (40–60% of the frame) is visible
   on the very first frame, with the hook keyword. No typing-on-empty-grid openings.
   Refs: padlock R01, statue R02, clock R03, light bulb R11.
2. **First cut by 1.5 s.** Then change the hero object or the scene every 2–4 s, on a speech
   pause. Target 2.5–6 cuts per 10 s for kinetic topics.
3. **18–21 s total.** Cut feature lists into at most 3 fast beats (≤1.5 s each). Anything
   that does not move the viewer emotionally goes.
4. **Six words max per screen.** Every on-screen string must be readable on a phone: the
   keyword ≥ 120 px at 1080×1920, lead-in text ≥ 44 px. No paragraph of small UI text, no
   unreadable device-screen copy. A device mockup is a backdrop with one big label on top.
5. **Two-tier typography.** Small lead-in (italic serif / script / light) + one keyword 3–4×
   bigger in heavy weight, with one accent colour on exactly one word per screen.
   Ref R02: *"Every piece of content should"* small, **either attract new eyes** full width.
6. **Words in on the voice.** Reveal word by word with a short motion blur (`blurWordIn`,
   `kineticChars`), timed to `work/tx/words.json`.
7. **Light/dark flips every 3–5 s.** Flip to a black scene on the line you want to land
   ("$0", "All free", the payoff). Refs flip at R09 4.4/11.5/19 s, R11 1.5/3/6/13/16.5 s.
8. **The background never stops.** Keep a decoration layer drifting at all times (corner
   star/blob shapes, brush strokes, ink splats in the mode palette) plus a slow camera push
   (scale 1.00 → 1.04 per scene). Target near-static frames ≤ 50%.
9. **No empty transition frames.** The next scene's content is on screen on the first frame
   after a wipe. A flash to black lasts at most 2 frames, then content. Expressive transitions
   stay limited to 2–3 hero moments (see `motion-grammar.md`); everything else is a hard cut.
10. **No meta chrome or jargon.** No "9:16 · 1080×1920 · 30 FPS · CODE-DRIVEN" pills, no
    "STAGGERED / SHARED MORPH / PBR DEPTH / Bezier" labels. Say the benefit in plain words:
    "Smooth moving text", "Real 3D objects", "Rendered on my laptop".
11. **Sound on every change.** A whoosh/pop/click from `71 SFX PACK` on every cut and every
    keyword slam, plus a quiet music bed ducked under the VO. Keep −14 LUFS integrated.
12. **Specific CTA ≤ 1.5 s.** Ask for one action tied to the video: *"Comment ANTIGRAVITY and
    I'll send the workflow"*, "Link in bio", "DM me X". Animate the pill/button. Never a static
    "Follow for more" hold.
13. **A/B by what matters.** Variants must differ in hook, length or typography, not in
    which mockup is shown.

## Proven beat map (18 s)

| Time | Beat |
|---|---|
| 0–1.5 | Hero object + hook keyword full width |
| 1.5–3 | Black flip: the core claim in one word ("$0") |
| 3–7 | White: up to 3 items, one per ~1.2 s, big, each with a hit |
| 7–10 | Black: the "how" moment (spotlight rig, workflow row) + accent word |
| 10–14 | 3 benefit beats, one object + one big word each |
| 14–16 | Black: payoff line |
| 16–18 | Specific CTA + avatar |

## Checks before render

Run on `out/render.mp4` (or a draft render) with the study script, or by eye on
`hf snapshot . --frames 36`:

- [ ] frame 0 shows a hero object and a keyword ≥ 120 px
- [ ] first cut ≤ 1.5 s, cuts/10 s ≥ 2.5, duration ≤ 21 s
- [ ] near-static frames ≤ 50%, no second of the video without motion
- [ ] no run of > 2 uniform black/white frames at any transition
- [ ] every screen ≤ 6 words, nothing unreadable at phone size
- [ ] at least 3 light/dark flips
- [ ] SFX cue on every cut in `work/cues.json`, music bed present, −14 LUFS
- [ ] CTA is specific and ≤ 1.5 s

## Models and layout (added after the opencode reel review)

- Models take the preset palette (`topic-kit.js paletteMaterials`); no plain white models on dark stages.
- Every model acts out what it is (keys press, ticks land, coins spin, candles grow, neural lines light).
- Headline within 0.3 s of each beat; no frame region over ~35% empty for more than 1 s; subjects in kit slots.
- Topic ideas (AI, crypto, tech) are shown with topic models or icon cards, never as plain text.

# Slab: the faceless style for AI topics, replacing Faceless Reel

Date: 2026-12-25 · Status: approved by the creator's replies below

## Intent

The creator put 14 reference videos in `~/Downloads/Faceless/AI` and said this is the look they want for AI
topics. The frame-by-frame study is in `workspace/references/FacelessLifeAI/` (local only). They then chose
"the AI style first" and asked that it **replace the current faceless style**, not sit next to it.

Their videos: AI news, tools, open-source repos and short tutorials, mostly spoken in Indonesian with English
tool names (see `video-skills/speech-terms.txt`).

## Goals

- One new editing style. Folder and slug `slab`, title **AI** in the Studio picker (titles there name the topic:
  Podcast, Horor, Olahraga, Vlog).
- It takes over the faceless slot: default for faceless edits in the app, in `POST /api/edits` and in the
  Topics flow. Faceless Reel leaves the picker and the skill links.
- The look matches the references closely enough to pass a side-by-side at phone size.
- Weak or free models can use it: they write words and name a picture; timing, layout, cuts and sounds are the
  engine's job.

## Not goals

- The Life style. It is a separate style, later.
- 16:9, a speaker on camera, generated voices, choosing music.
- Copying anything from the reference channel: its watermark, crown logo, e-book outro, or the crab mascot.

## Rules that already exist and apply

One video, one style. On-screen text is the speaker's words, verbatim, in their language. A call to action only
when the voice says one. Logos only for products that are named, original shape and colours, from
`asset-kit/brands`. No invented numbers or screens. Everything local. No upload. Reference frames never enter a
render.

## Approaches considered

1. **A new mode inside Faceless Reel.** Cheapest, but its mandatory rules contradict the references (18 to 21 s,
   at most 6 words a screen, light and dark flips, 2 to 3 transitions, no logos, the Obviously font), and it would
   mix two looks in one style.
2. **Build on Lightbox.** Its pipeline is close, but it stages a filmed face, and styles never share scenes.
3. **Its own style in the managed library** (chosen). `profiles/styles.txt` already feeds the picker, the guide
   and the links, and `eyeshine` shows a faceless style works there.

## The look, in numbers

Measured on the references, in 1080x1920 at 30 fps.

- Canvas `#F2F2F2`, ink `#252525`. Colour comes only from logos and the screens shown.
- **One curve moves everything.** Words, letters, badges and labels cover 14% of the way in the first frame, half in
  5 frames, and settle in 26. Words rise 72 px (from above when the text is above the picture), or slide in 99 px
  from the right in lists and text-only scenes. Ink goes from 30% to 100% on the way.
- **The momentum cut** (71% of the hard cuts): the whole scene speeds up for 16 frames and is cut at its fastest;
  the next one comes in 312 px off, already moving the same way, and settles in 28 frames. No motion blur.
- Other cuts: zoom (out at 1.09, in from 0.84), blur with the edges dimmed to `#BFBFBF` around text-only scenes
  (4 frames out, 5 in), and rarely a plain cut.
- **Slab**: 864 px wide, a white edge, and a shadow that starts at its right and bottom edges, runs along 45 degrees
  and fades within about 115 px. Every solid object has the same light.
- Chapter names: each letter grows in place from a quarter of its size.
- The new text page fades the old one out over 8 frames while the picture stays.

## How an edit is written

`comp/scenes.js` is a list of scenes. A scene has the words it covers and what it shows. No seconds anywhere.

```js
export const scenes = [
  { id: 'providers', say: `seluruh **provider AI** serentak,`, show: ring(['claude', 'openai', 'gemini']) },
  { id: 'check', say: `(Nah, kalian coba) cek pada **Claude** kalian`, show: slab('usage.png', { focus: [['Resets', 'cek']] }) },
];
```

- `say` holds the transcript in order. `**bold**`, `_italic_`, `[[black label]]`, `__underline__`, `(spoken, not
  shown)`, `# chapter name`, `* bullet`, `---` for a new text page. The build matches it to `work/words.json` word
  by word and stops with a clear message when the text is not what was said. That is what keeps the text verbatim.
- Every moment is a **word**: `['claude', 'Claude']` pops the logo when that word is said. A new recording retimes
  the whole edit without touching the scenes.
- `cut` is optional. The build picks cuts in the measured proportions and never repeats one direction three times.
- Logos, pictures and recordings are found in the scenes and staged by the build. There is no second list.

Pictures: `slab` (screenshot, recording, code, terminal, repo), `hub`, `ring`, `cluster`, `fan`, `flow`, `pendant`,
`swap`, `phones`, `notes`, `calendar`, `meter`, `price`, `prompt`, `files`, `bars`, `object`, `tile`, and `draw` for
one-off things. `object` shows one of 40 matte white and graphite things (gift, rocket, robot, padlock ...) that belong to
this style. They were generated with ChatGPT, with the creator's permission, as ten sheets in one conversation so they
share one look; `scripts/objects.py` cuts them out and gives them the slab's shadow.

## Parts

| File in `library/slab/` | Job | Runs in |
| --- | --- | --- |
| `template/motion.js` | the curves, as pure functions of time | Node and page |
| `template/plan.js` | reads `say`, matches it to the transcript, gives every scene its times, cuts and sounds | Node and page |
| `template/slab.js` | the helpers a scene uses; they only describe | Node and page |
| `template/visuals.js`, `stage.js`, `slab.css` | draw the scenes and move them | page |
| `scripts/slab.mjs` | the one command: doctor, new, voice, draft, build, look, sheet, final, selftest, kit | Node |
| `scripts/voice.py`, `mix.py` | tighten and time the voice; mix voice, effects and an optional bed | Python |

Shared tools it calls, all allowed by `AGENTS.md`: `VourEditor/.../transcribe.py`, `asset-kit`, the renderer version
the Studio exports with, the 71 SFX PACK as fallback for the asset kit's sounds.

- **No voice yet** (a script or a topic only): `voice --script` times the words at a natural pace, so the edit can be
  built and watched silently. When the recording arrives, `voice` runs again and everything follows it. No generated
  voice.
- **Studio**: the build writes `work/scenes.json` for the timeline and an inline `const caps` list, which is what the
  timeline's caption editor reads and changes. The next build keeps those edits.

## Replacing Faceless Reel

- Defaults move to `slab` in `routes/edits.ts`, `routes/topics.ts`, `db/schema.ts` and `EditsLandingView.swift`.
- `faceless-reel` joins the retired styles: not in the picker, not linked in `~/.claude/skills`, `~/.agents/skills` or
  the repo's own skill folders. `relink-skills.mjs` removes those links, and only links that point into this repo.
- Its folder stays for the two old Antigravity projects, which the app still opens and edits with their own guide.
  Deleting it is the creator's call.

## Checks

- Node tests for matching, timing, cuts and sounds; engine tests for the picker, defaults, scaffold and timeline;
  Swift tests for the default style; the project's own typecheck, tests, doctor and Git audit.
- `selftest` builds and renders a short sample through the whole pipeline.
- A finished example, from the creator's own "Free reset AI" recording, compared with the references: the momentum cut
  stays within 0.6 px of the measured curve on every frame, the slab's shadow within 3 points of darkness along its
  whole length, text sizes and positions side by side.
- Trials: another agent makes a whole edit from the app's prompt and the guide alone, and reports every place where it
  had to guess. What it stumbles over is fixed in the engine first (a window that is never empty, advice that names the
  problem), and only then in the guide.

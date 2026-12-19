# Registers: look, beat fields, limits

A register is one way to stage a beat. The plan (`comp/assets/plan.js`, see `SKILL.md`) gives each beat a `register`
plus the fields that register reads. Fields a register does not read are ignored. Times are seconds on the take's
timeline; `lead` and `keyword` are `[[word, startTime], ...]` and together hold at most 6 words.

Common to every beat: `on`, `off`, `register`, `lead?`, `keyword`, `sfx?` (`'auto'` or a file from the 71 SFX PACK).
All on-screen words (`lead`, `keyword`, caption words, list cards, the CTA) are in the speaker's language (`plan.lang`,
detected by `va words`), and `lead`, `keyword` and captions are the speaker's own words from `work/tx/words.json`;
`build` warns about any that are not in the transcript.
Every register inherits the project accent and the shared font family. The caption shows only on talking registers
(`face`, `screen`, the speaker half of a `canvas` `face: true` beat): Graphite's talking-head caption, white heavy sans
on the chest (0.60 H in 9:16, 0.80 H in 16:9, 1 or 2 lines, no box, soft shadow), the `'k'` word in Kaushan Script and
the accent with a glow. Stage registers (`graphite`, `lightbox`, `canvas`) show no caption: their headline carries the
words, the title (`lead`) on from the stage's first frame and the keyword on its spoken word. The CTA pill shows on
every register at the bottom (0.80 H / 0.86 H).

| Register | Status | 9:16 | 16:9 | Needs |
|---|---|---|---|---|
| `face` | ready | yes | yes | nothing |
| `screen` | ready | yes | yes | `media.screen` (talk mode) |
| `graphite` | ready | yes | yes | `obj` |
| `lightbox` | ready | yes | swapped to `canvas` | `obj` |
| `canvas` | ready | yes | yes | `asset` |
| `storyboard` | phase 3, not yet | - | `canvas` | use `canvas` for now |
| `eclipse` | phase 2, not yet | - | `canvas` | use `canvas` for now |
| `cortex` | phase 3, not yet | - | `graphite` | use `graphite` for now |
| `amethyst` | phase 3, not yet | - | `graphite` | use `graphite` for now |

A not-yet register in a plan fails `build` ("register "eclipse" arrives in phase 2; use "canvas" or "graphite" for now").

## `face`

- **Use when** the speaker carries the line alone: the hook on frame 0, an opinion, a handoff, and the speaker's own CTA when they say one.
- **Look**: the take full frame (cut for the format on `plan.faceX` by `va new`; after changing `faceX` or
  `format`, run `va reframe`), `object-fit: cover`, black ground. No headline: the caption carries the words, its `'k'`
  word in the red glowing script on the chest (as in Graphite's talking frames), so the face stays clear.
- **Fields**: `lead?`, `keyword`, `sfx?` (`lead` and `keyword` are not drawn on `face`; the checker still counts them,
  and `keyword` still marks the frame-0 hook).
- **Example**: `{"on": 0, "off": 1.3, "register": "face", "keyword": [["Berhenti", 0.1], ["scroll", 0.5]]}`
- **Subject**: the speaker is the picture. Counts toward face share.
- **Limits**: none. In `screen` mode there is no face; use `screen` there.

## `screen`

- **Use when** the line is about the real thing on the real screen, with hands visible (screen mode), or a supplied
  screen recording (talk mode).
- **Look**: in `screen` mode the camera file (desk, monitor, hands) full frame, `cover` (framed on `faceX` like `face`). In `talk`
  mode `media.screen` full frame with `contain`, so every UI pixel stays readable. Dark ground. Only the `keyword`
  shows as headline (the `lead` is dropped), in the top third, because a recording needs the label; the caption shows
  too.
- **Fields**: `keyword`, `sfx?`.
- **Example**: `{"on": 4, "off": 7.5, "register": "screen", "keyword": [["MCP", 4.2]], "sfx": "auto"}`
- **Subject**: none; the footage is the picture. Does not count toward face share.
- **Limits**: a `talk` plan with a `screen` beat and no `media.screen` fails (`screen beat needs media.screen in talk
  mode`). In `screen` mode open and close on this register (a warning otherwise; a `screen` opener counts as the frame-0
  hero). A screen file with a different
  aspect ratio is contained with black bars in 16:9 and 9:16.

## `graphite`

- **Use when** the line is steps, structure, "ada 3 hal", relations.
- **Look**: pale grey graph-paper card on a `#dcdcdc` ground, a grey swoosh, one greyscale 3D object with a contact
  shadow over the grid. 9:16 is the Graphite awareness reel's card (measured on its frames): the grid centred on the
  frame, 0.79 W square at 0.50 H; `lead` the title above it, large (0.05 H) and dark grey, on from the card's first frame
  (0.2 s fade), on two balanced lines (0.192 / 0.237 H) when one would not fit; `keyword` under the grid (0.765 H) on
  its spoken word, in the signature face (Kaushan Script) and `--accent-key-light`. No caption. Slow push-in over the beat.
- **Fields**: `obj` (required: an id or alias from the object table below), `lead?`, `keyword`, `sfx?`.
- **Example**: `{"on": 1.3, "off": 5, "register": "graphite", "obj": "clock", "sfx": "auto", "lead": [["Kamu", 1.4], ["buang", 1.7]], "keyword": [["waktu", 2.1]]}`
- **Subject**: face-free; the speaker is hidden. Does not count toward face share.
- **16:9**: yes, grid at 60 % of the height, title above, subtitle below.
- **Limits**: needs WebGL (headless Chrome through HyperFrames has it; without it the object is skipped and the card
  stays flat). Pick the object by what the speaker means (`circle` for people or the mind, `lock` for security, `globe`
  for reach; `va objects <word>` ranks them); an unknown id fails `build` and names the closest objects, and `build`
  warns when another object fits the beat's words clearly better.

## `lightbox`

- **Use when** the line is a product, a feature, a UI demo.
- **Look**: white soft-light stage (plaster mottling, diagonal band shadow, dot grid), one 3D hero object that enters
  0.1 s after a 0.4 s circle wipe from the take, optional dark glass list cards, `lead` in dark ink (on from the first frame) and `keyword`
  large in `--accent-key-light` (shared family) on its spoken word. No caption.
- **Fields**: `obj` (required; the first 12 objects of the table below, ids or aliases), `list?` (at most 3 strings, shown as glass cards 01 to 03), `subject?` (`"cutout"` or
  `"none"`), `fg?` (path written by `va matte`), `lead?`, `keyword`, `sfx?`.
- **Example**: `{"on": 9, "off": 13, "register": "lightbox", "obj": "terminal", "subject": "cutout", "list": ["Baca file", "Jalankan tes", "Buka PR"], "sfx": "auto", "lead": [["Agen", 9.1], ["jalan", 9.4]], "keyword": [["sendiri", 9.9]]}`
- **Subject**: `subject: "cutout"` (default in `talk` mode) puts the speaker cut out in front of the object; `"none"`
  leaves the stage clean. Face share counts the beat when `va matte` cuts it out: `subject: "cutout"`, or no
  `subject` in `talk` mode.
- **16:9**: not available; `build` swaps to `canvas` (the beat then needs an `asset`, otherwise it gets the grey
  placeholder proof). Run `matte` only in `v` projects.
- **Limits**: the cut-out needs `va matte` (it writes `fg`, `assets/media/fg_<k>.webm`); without `fg` the stage shows no
  speaker. `matte` is skipped in `screen` mode. The keyword shade reads at large sizes only, so keep the keyword short.
  With a `list` the object shrinks and moves up to make room.

## `canvas`

- **Use when** the line is a story, proof, a quote, data, or a real photo or screenshot.
- **Look**: cool off-white paper (`#eeecf0`, mottling, grain, faint dot grid), the proof image in a rounded window with
  a contact shadow that drops onto the paper, and a thick rounded guide line in the accent that runs in from the frame
  edge and ends at the keyword within 0.6 s. `lead` in ink (on from the moment the proof is on), `keyword` in Playfair Display Italic
  and `--accent-key-light` on its spoken word (the guide line keeps the pure accent). No caption on the proof; the
  speaker half of a `face: true` beat is the `face` register, caption included. Slow push-in.
- **Fields**: `asset` (required, a path under `assets/media/`, e.g. `assets/media/proof.png`), `face?` (`true`: the
  speaker holds the first half of the beat, the proof arrives at the midpoint), `lead?`, `keyword`, `sfx?`.
- **Example**: `{"on": 13, "off": 17, "register": "canvas", "asset": "assets/media/proof.png", "face": true, "sfx": "auto", "lead": [["Hasilnya", 13.1]], "keyword": [["terbukti", 13.6]]}`
- **Subject**: alternates face and proof through `face: true`; otherwise face-free. Half of a `face: true` beat
  counts toward the checker's face share (the speaker half).
- **16:9**: yes, proof window on the left, headline right.
- **Limits**: the proof window takes the image's own aspect, clamped to 4:5 to 16:10 in 9:16 (always 0.52 W wide, its
  bottom just above the headline) and 1:1 to 16:10 in 16:9 (inside 0.4 W x 4:3, left half). Inside that range nothing is
  cropped; a taller or wider image is cropped by `object-fit: cover` anchored at the top, so keep the key part there.
  `va new` installs a grey `assets/media/proof.png` stand-in; replace it. A missing image is a warning at `build`
  and an error at `finish`/`render`. The path must be inside `assets/media/` with no `..`.

## 3D objects

What each `obj` looks like and what it can mean (English and Indonesian), generated from `lib/object-catalog.mjs`
(`va objects` prints it; `va objects <word...>` ranks it for a line). Aliases are accepted in the plan; `build`
resolves them to the id (`people` → `circle`).

<!-- objects:catalog full, generated: do not edit by hand -->
| obj | looks like | aliases | means (first words; `va objects` lists all) | registers |
|---|---|---|---|---|
| `terminal` | a terminal window slab with three window dots, a > prompt chevron and a sliding cursor bar | cli, console, shell | terminal, command, cli, code, coding, script, developer, programmer | graphite, lightbox |
| `browser` | a browser window with an address bar, a hero banner holding a small 3D gem and three tiles popping up | web, website, page | browser, website, web, site, page, landing, internet, online | graphite, lightbox |
| `chip` | a square CPU chip with pins on all four sides and a raised die split into four squares | cpu, processor, gpu | chip, cpu, processor, gpu, hardware, compute, computing, semiconductor | graphite, lightbox |
| `server` | three stacked rack server units with vent slots and status lights, sliding in one by one | servers | server, servers, hosting, host, datacenter, rack, deploy, backend | graphite, lightbox |
| `database` | three stacked database cylinders that spread apart | db, data, storage | database, data, storage, records, memory, store, saved, penyimpanan | graphite, lightbox |
| `lock` | a padlock whose chrome shackle drops shut over a body with a keyhole | padlock | lock, security, secure, safe, privacy, private, password, protect | graphite, lightbox |
| `chain` | two interlocked chain links | link, links | chain, link, links, connect, connection, integration, together, bond | graphite, lightbox |
| `mic` | a studio microphone capsule with a grille, tilting on a U-shaped stand | microphone, podcast | mic, microphone, podcast, voice, audio, talk, speak, record | graphite, lightbox |
| `habits` | a round ratchet dial with seven buttons that lock in one by one, then a check-mark tick | dial, knob | dial, knob, ring, ratchet, tune, adjust, level, setting | graphite, lightbox |
| `circle` | three people figures (head and shoulders, the front one dark) with an orbit ring and a dot circling them | people, group, team, community, orang | people, person, relationships, relationship, social, friends, friend, team | graphite, lightbox |
| `globe` | a dark desk globe with white latitude and longitude lines, spinning on a chrome stand | world, earth, dunia | globe, world, global, earth, international, everywhere, worldwide, country | graphite, lightbox |
| `lens` | a black camera lens with a ridged focus ring and an iris aperture that opens | camera, kamera | lens, camera, photo, photography, film, filming, shoot, shooting | graphite, lightbox |
| `tag` | a paper price tag on a string, swinging; it reads "$$$ PRICE" unless beat.label sets [big, small] | price, pricetag | price, cost, expensive, cheap, money, pay, sale, deal | graphite |
| `calendar` | a flip calendar whose pages run from JAN to DEC, faster and faster | months, schedule | calendar, month, months, year, years, week, weeks, date | graphite |
| `phone` | a smartphone showing a video thumbnail and a view counter climbing to 4.8 million | views, viewcount | phone, views, viral, video, content, social, tiktok, reels | graphite |
| `folders` | four file folders in grey and white that merge into one stack | folder, files | folders, folder, files, file, organize, organise, documents, projects | graphite |
| `tiles` | three app icon tiles: a white spark, a "3D" tile and a play button | apps, icons, tools | apps, app, tools, tool, icons, software, platform, stack | graphite |
| `clock` | a chrome twin-bell alarm clock whose hands run through the night, then it rings | alarm, time, jam | clock, time, hour, hours, minutes, alarm, wake, morning | graphite |
| `card` | a dark metal payment card ("MONTHLY PLAN", •••• 4092) turning toward the camera | creditcard, subscription, payment | card, subscription, payment, pay, credit, bank, billing, monthly | graphite |
| `eyes` | a black glossy app icon with two glowing eyes in a pine forest that blink once | eyeshine | eyes, creepy, horror, spooky, forest, scary, mystery, seram | graphite |
| `free` | a paper price tag on a string reading "FREE NEW SKILL" (beat.label sets [big, small]) | gratis, freebie | free, gratis, bonus, gift, giveaway, new, skill, hadiah | graphite |
| `checklist` | a weekly tracker card titled MY HABITS with day boxes M T W T F S S that get ticked one by one and a progress bar | habit, tracker, todo, streak | habit, habits, routine, routines, daily, discipline, consistency, consistent | graphite, lightbox |
| `aware` | a head-and-shoulders bust with a chrome halo ring, a light orbiting the head and rings expanding outward | awareness, self, mindful | aware, awareness, conscious, consciousness, mindful, mindfulness, self, reflect | graphite, lightbox |
| `brain` | a pale lobed brain with two hemispheres and small pulses running across it | mind, mental, otak | brain, mind, mental, mentally, think, thinking, thought, thoughts | graphite, lightbox |
| `eye` | a single eye with an iris that looks around, then blinks | vision, see | eye, see, seeing, vision, visual, watch, watching, look | graphite, lightbox |
| `neural` | three layers of nodes joined by lines that light up layer by layer | ai, network, model, llm | ai, neural, network, model, models, llm, deep, learning | graphite, lightbox |
| `robot` | a friendly robot head with a screen face, two blinking eyes and an antenna | bot, agent, assistant | agen, robot, bot, agent, agents, assistant, automation, automate | graphite, lightbox |
| `chat` | a question bubble, then a reply bubble whose three dots type | chatbot, message, messages | chat, chatbot, ask, asking, question, answer, reply, message | graphite, lightbox |
| `sparkle` | a large chrome four-point sparkle star with two small ones twinkling | magic, star, generate | magic, generate, generative, new, spark, sparkle, create, creative | graphite, lightbox |
| `coin` | a thick chrome coin with a ₿ glyph on its face, spinning to face the camera | bitcoin, btc, crypto, token | bitcoin, btc, crypto, cryptocurrency, coin, coins, token, tokens | graphite, lightbox |
| `diamond` | a chrome octahedron crystal with a dark core, floating and turning | ethereum, eth, gem | ethereum, eth, nft, nfts, gem, diamond, asset, assets | graphite, lightbox |
| `wallet` | a dark wallet whose flap opens while a ₿ coin slides in | purse, savings | wallet, wallets, savings, save, saving, hold, hodl, store | graphite, lightbox |
| `blocks` | four cubes appearing left to right, joined by short chain links | blockchain, ledger | blockchain, block, blocks, ledger, decentralized, decentralised, chain, onchain | graphite, lightbox |
| `candles` | a candlestick chart whose candles grow one by one, trending up to an arrow | chart, trading, market | chart, charts, trading, trade, trader, price, prices, market | graphite, lightbox |
| `key` | a chrome key with a round bow and teeth that turns | privatekey, password | key, keys, private, seed, password, passwords, access, unlock | graphite, lightbox |
| `exchange` | two curved arrows chasing each other in a circle | swap, convert, sync | exchange, swap, trade, convert, conversion, transfer, sync, cycle | graphite, lightbox |
| `keyboard` | a keyboard with letter legends whose keys press one by one, typing the beat keyword | typing, keys | keyboard, type, typing, typed, write, writing, keys, input | graphite, lightbox |
| `laptop` | a laptop that opens to a dark screen where lines of code are written | computer, pc, notebook | laptop, computer, pc, work, working, develop, development, build | graphite, lightbox |
| `cloud` | a puffy white cloud with an arrow rising into it | upload, online | cloud, upload, uploading, sync, online, storage, backup, saas | graphite, lightbox |
| `codewin` | a dark code editor window with a </> mark and code lines appearing | code, editor, api | code, coding, coder, script, scripts, programming, program, developer | graphite, lightbox |
| `gear` | two meshing gears turning against each other | settings, system, workflow | gear, gears, settings, setting, system, process, mechanism, engineering | graphite, lightbox |
| `shield` | a dark shield on which a white check mark lands | security, protect | security, secure, safe, safety, protect, protection, protected, privacy | graphite, lightbox |
| `rocket` | a white rocket with fins lifting off over a flickering flame | launch, startup, growth | rocket, launch, launching, growth, grow, fast, faster, speed | graphite, lightbox |
| `plug` | a plug sliding into a wall socket | plugin, connector, mcp | plug, plugin, plugins, integrate, integration, connect, connector, power | graphite, lightbox |
| `mobile` | a smartphone with an app icon grid and a tap ripple on one icon | iphone, handphone | mobile, phone, smartphone, app, apps, android, iphone, tap | graphite, lightbox |
| `rack` | a dark server rack whose status lights blink row by row | datacentre, cluster | datacenter, rack, racks, infrastructure, compute, gpu, gpus, cluster | graphite, lightbox |
<!-- /objects:catalog -->

## SFX defaults

`sfx: 'auto'` resolves per register to the file below (`lib/sfx.mjs`, `SFX_DEFAULTS`), cued at the beat's `on` with
gain 0.42, max 0.8 s. A beat with an explicit filename uses that instead. Files live in
`video-skills/VourEditor/skill/vour-editor/sfx/71 SFX PACK/`. Every register change needs an `sfx` (hard error otherwise).
`build` also writes each cue into `comp/index.html` as an `<audio>` clip (copied to `comp/assets/sfx/`, the clip as
long as the file up to 0.8 s, volume 0.42) beside the voice track, so the HyperFrames preview and render play them;
`finish` mixes the delivery from `work/cues.json` with the same cues.

| Register | File | Sound |
|---|---|---|
| `face` | `clean-fast-swooshaiff-14784.mp3` | soft swoosh, 0.98 s |
| `screen` | `clean-fast-swooshaiff-14784.mp3` | soft swoosh |
| `graphite` | `camera-shutter-6305.mp3` | camera shutter, 0.34 s |
| `lightbox` | `Click - Sound Effect (HD).mp3` | glass tick, 0.91 s |
| `canvas` | `Paper Slide 03.wav` | paper slide, 1.07 s |

Not-yet registers have no default; add one with the register.

## 16:9 swaps

`build` applies these when `plan.format` is `h` and reports each swap; `plan.js` keeps the original register.

| Register | In 16:9 becomes |
|---|---|
| `lightbox` | `canvas` (placeholder proof unless the beat has an `asset`) |
| `cortex` | `graphite` |
| `amethyst` | `graphite` |
| `storyboard` | `canvas` |
| `eclipse` | `canvas` |

Registers with a 16:9 layout in phase 1: `face`, `screen`, `graphite`, `canvas`.

## Adding a register

The page imports each register as an ES module from `comp/assets/registers/<name>.js`.

Browser module contract (default export):

```js
export default {
  name: 'eclipse',
  formats: ['v', 'h'],        // layouts it has; the runtime throws on a beat whose format is missing
  uses3D: false,               // true loads three.js/WebGL for the page
  showsCaption: false,         // true on talking registers, or (beat, t) => boolean; stage registers leave it out
  async init(ctx) {},          // once, before the first frame: load fonts, images, models
  mount(beat, ctx) { return state; },          // on entering the beat: build DOM into ctx.stage
  render(beat, state, t, ctx) {},              // every seek: set every style as a pure function of t
  unmount(beat, state, ctx) {},                // on leaving: undo what leaks (3D layer, masks)
};
```

`ctx` carries `root, W, H, vertical, plan, stage, subject, headline, caps, glwrap, talk, screen, tokens, three`.
Rules: deterministic only (no `Math.random`, no CSS transform on GSAP targets, all motion a function of `t`); read
accent and type only from `ctx.tokens` / CSS tokens; headline through `renderHeadline` (pass `signature` for a keyword
face; stage registers pass `leadFromStart: true` so the title is on from the first frame); the caption is drawn by the
runtime, never by the register, and only where `showsCaption` says so; `render` may run for any `t` in any order after
`mount`, so never depend on the previously rendered frame.

Node side, all in `lib/`:

1. `registers.mjs`: add the name to `REGISTERS`, `AVAILABLE`, `PHASE`; add to `H_LAYOUTS` if it has a 16:9 layout,
   to `SWAP_H` if it has none; add to `DARK` for a dark stage (counts light/dark flips).
2. `plan.mjs`: add a `check<Name>` function for the fields it needs and put it in `BEAT_CHECKS`.
3. `sfx.mjs`: add a `SFX_DEFAULTS` entry (a file in the 71 SFX PACK, 1.2 s or shorter).
4. `template/comp/assets/runtime.js`: import the module and add it to the `registers` object in `boot()`.
5. Docs and tests: a section here, a row in the SKILL.md table (drop the "not yet" note), a check in
   `test/plan.test.mjs`, and a `snap` of a beat in the new register with `va selftest`. Run
   `node --test video-skills/vour-adaptive/test/*.test.mjs`.

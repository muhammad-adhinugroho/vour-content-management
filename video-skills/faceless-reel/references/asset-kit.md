# Asset kit: animated icons, light transitions, sounds

The creator's own packs, in `video-skills/asset-kit` (catalog: `catalog.mjs`). The media is local in `assets/EditKit`, not in git.

```bash
KIT="node ../asset-kit/kit.mjs"                     # from this skill's folder
$KIT icons hacker password                          # icons ranked for the words of a line (English or Indonesian)
$KIT list                                       # transitions and sounds, and what each is for
$KIT stage "<project_dir>" --icons hacker,password-1 --transitions glitch --sfx success
```

`stage` writes `assets/kit/` (run it once with everything the reel uses: it replaces the folder) and prints each sound's
path and how long before its moment it must start. Put that path and time in `work/cues.json`.

```html
<canvas data-kit-icon="hacker" data-at="3.2" data-off="5.8" class="card-icon"></canvas>   <!-- place and size it in CSS -->
<canvas data-kit-light="glitch" data-at="5.8"></canvas>                                   <!-- brightest at the cut, 5.8 s -->
<script type="module">
  import { mountKit } from "./assets/kit/kit.js";
  import { KIT } from "./assets/kit/kit-data.js";
  await mountKit(KIT, { accent: "#ff5a36", ink: "#121212" });   // both #rrggbb; ink "#f2f2f2" on dark presets
</script>
```

- An icon shows what the voice says at that moment. Move the wrapper with GSAP, never the canvas itself.
- Lights go on the 2 or 3 hero cuts only, as last children of `#root`. They brighten: put them where one side of the cut is dark.
- `accent` is the preset's accent, so icon, light and type share one colour.

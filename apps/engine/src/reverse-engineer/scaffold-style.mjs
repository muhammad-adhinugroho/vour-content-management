#!/usr/bin/env node
/**
 * Stage 6 (Build the style): scaffolds a reusable skill inside
 * video-skills/Skills-editing-type/library/<slug>/ backed by the chosen base engine,
 * registers it in profiles/custom-styles.json, and symlinks it into ~/.claude/skills & ~/.agents/skills.
 */
import { existsSync, mkdirSync, readFileSync, symlinkSync, unlinkSync, writeFileSync, lstatSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VCM_ROOT = process.env.VCM_ROOT || path.resolve(HERE, "../../../../..");
const LIB_ROOT = path.join(VCM_ROOT, "video-skills", "Skills-editing-type", "library");
const PROFILES_DIR = path.join(VCM_ROOT, "video-skills", "Skills-editing-type", "profiles");

function parseArgs() {
  const args = process.argv.slice(2);
  const out = {};
  for (let i = 0; i < args.length; i += 2) {
    out[args[i].replace(/^--/, "")] = args[i + 1];
  }
  return out;
}

const { slug, name, base = "graphite", workDir } = parseArgs();
if (!slug || !name || !workDir) {
  console.error("Usage: scaffold-style.mjs --slug <slug> --name <name> --base <base> --workDir <dir>");
  process.exit(1);
}

const studyFile = path.join(workDir, "STUDY.md");
const metricsFile = path.join(workDir, "metrics.json");
const studyMd = existsSync(studyFile) ? readFileSync(studyFile, "utf8") : "";
const metrics = existsSync(metricsFile) ? JSON.parse(readFileSync(metricsFile, "utf8")) : { aggregate: {} };

const skillDir = path.join(LIB_ROOT, slug);
mkdirSync(path.join(skillDir, "scripts"), { recursive: true });
mkdirSync(path.join(skillDir, "assets"), { recursive: true });

const baseDir = path.join(LIB_ROOT, base);
const baseSkillMd = existsSync(path.join(baseDir, "SKILL.md"))
  ? readFileSync(path.join(baseDir, "SKILL.md"), "utf8")
  : "";

const palette = metrics.aggregate?.palette || ["#0c0c0c", "#f2f2f2"];
const shotMedian = metrics.aggregate?.median_shot_s ?? 1.2;

writeFileSync(
  path.join(skillDir, "SKILL.md"),
  `---
name: ${slug}
description: ${JSON.stringify(`Custom reverse-engineered editing style "${name}" built on ${base} (${shotMedian}s median pacing).`)}
---

# ${name}

Reverse-engineered style built on \`${base}\` for **Vour Content Management** (` + "`9:16` / `30fps` / local pipeline" + `).

## Style Measurements & Rhythm
- **Base engine**: \`${base}\`
- **Median shot length**: \`${shotMedian}s\` (${metrics.aggregate?.cuts_per_min ?? 30} cuts/min)
- **Measured palette**: ${palette.map((c) => `\`${c}\``).join(", ")}
- **Luminance profile**: mean ${metrics.aggregate?.mean_brightness ?? 128} (dark ${metrics.aggregate?.dark_ratio ?? 0}, light ${metrics.aggregate?.light_ratio ?? 0})

## Study Notes
${studyMd || "Follow the measured pacing and tonal contrast above; render dual MP4 outputs (`final.mp4` and `final-wa.mp4`)."}

## Base Engine Instructions (${base})
${baseSkillMd ? baseSkillMd.split("---\n").slice(2).join("---\n").trim().slice(0, 6000) : `Delegate execution to base engine \`${base}\`.`}
`
);

writeFileSync(
  path.join(skillDir, "LOCAL.md"),
  `# ${name} (My Styles)\n\nBuilt by Vour Content Management Reverse Engineer on \`${new Date().toISOString()}\`.\n`
);
if (studyMd) writeFileSync(path.join(skillDir, "STUDY.md"), studyMd);

writeFileSync(
  path.join(skillDir, "assets", "preset.json"),
  JSON.stringify({ slug, name, base, metrics: metrics.aggregate, palette, createdAt: Date.now() }, null, 2)
);

const baseCli = base === "lightbox" ? "lb" : base === "skylight" ? "pc" : base === "gym-edits" ? "gym" : base === "vlog-edits" ? "vlog" : base;
writeFileSync(
  path.join(skillDir, "scripts", `${slug}.mjs`),
  `#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
const target = path.resolve(${JSON.stringify(path.join(baseDir, "scripts", `${baseCli}.mjs`))});
const r = spawnSync(process.execPath, [target, ...process.argv.slice(2)], { stdio: "inherit" });
process.exit(r.status ?? 0);
`
);

// Update profiles/custom-styles.json
mkdirSync(PROFILES_DIR, { recursive: true });
const customFile = path.join(PROFILES_DIR, "custom-styles.json");
const custom = existsSync(customFile) ? JSON.parse(readFileSync(customFile, "utf8")) : { styles: [] };
custom.styles = [
  ...(custom.styles || []).filter((s) => s.slug !== slug),
  {
    slug,
    name,
    base,
    palette,
    medianShotS: shotMedian,
    skillDir: path.relative(VCM_ROOT, skillDir),
    createdAt: Date.now(),
  },
];
writeFileSync(customFile, JSON.stringify(custom, null, 2));

// Symlink into ~/.claude/skills and ~/.agents/skills so it is immediately usable
for (const app of [".claude", ".agents"]) {
  const link = path.join(os.homedir(), app, "skills", slug);
  mkdirSync(path.dirname(link), { recursive: true });
  try {
    if (lstatSync(link)) unlinkSync(link);
  } catch {}
  symlinkSync(skillDir, link, "dir");
}

console.log(JSON.stringify({ ok: true, slug, skillDir }));

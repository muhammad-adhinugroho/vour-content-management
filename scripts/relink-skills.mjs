#!/usr/bin/env node
import { lstatSync, readlinkSync, symlinkSync, unlinkSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VCM_ROOT = path.resolve(HERE, "..");
const HOME = os.homedir();
const CHECK_ONLY = process.argv.includes("--check");

const BASE_STYLES = [
  "amethyst",
  "cortex",
  "eclipse",
  "eyeshine",
  "graphite",
  "gym-edits",
  "lightbox",
  "skylight",
  "vlog-edits",
];

const targets = new Map();
for (const s of BASE_STYLES) {
  targets.set(s, path.join(VCM_ROOT, "video-skills", "Skills-editing-type", "library", s));
}

// Standalone editors shipped in video-skills/
targets.set("vour-editor", path.join(VCM_ROOT, "video-skills", "VourEditor", "skill", "vour-editor"));
targets.set("vour-adaptive", path.join(VCM_ROOT, "video-skills", "vour-adaptive"));
targets.set("faceless-reel", path.join(VCM_ROOT, "video-skills", "faceless-reel"));

// Check custom reverse-engineered styles inside library if any exist
const customFile = path.join(VCM_ROOT, "video-skills", "Skills-editing-type", "profiles", "custom-styles.json");
if (existsSync(customFile)) {
  try {
    const custom = JSON.parse((await import("node:fs")).readFileSync(customFile, "utf8"));
    for (const item of custom.styles || []) {
      if (item.slug && item.skillDir) targets.set(item.slug, path.resolve(VCM_ROOT, item.skillDir));
    }
  } catch {}
}

const roots = [path.join(HOME, ".claude", "skills"), path.join(HOME, ".agents", "skills")];

let issues = 0;
for (const rootDir of roots) {
  if (!existsSync(rootDir)) mkdirSync(rootDir, { recursive: true });
  for (const [name, target] of targets.entries()) {
    if (!existsSync(target)) {
      console.error(`MISSING TARGET: ${target}`);
      issues++;
      continue;
    }
    const linkPath = path.join(rootDir, name);
    let current = null;
    try {
      const st = lstatSync(linkPath);
      if (st.isSymbolicLink()) current = path.resolve(path.dirname(linkPath), readlinkSync(linkPath));
    } catch {}

    if (current === target) continue;

    if (CHECK_ONLY) {
      console.error(`OUT OF SYNC: ${linkPath} -> ${current ?? "(not a symlink)"} (expected ${target})`);
      issues++;
    } else {
      if (current !== null) unlinkSync(linkPath);
      else if (existsSync(linkPath)) {
        console.error(`SKIPPING NON-SYMLINK: ${linkPath}`);
        issues++;
        continue;
      }
      symlinkSync(target, linkPath, "dir");
      console.log(`LINKED: ${linkPath} -> ${target}`);
    }
  }
}

if (issues > 0) {
  console.error(`Relink verification finished with ${issues} issue(s).`);
  process.exit(1);
}
console.log(`All ${targets.size * roots.length} skill symlinks verified.`);

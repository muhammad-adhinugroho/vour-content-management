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
  "eclipse",
  "eyeshine",
  "graphite",
  "gym-edits",
  "life",
  "lightbox",
  "skylight",
  "slab",
  "vlog-edits",
];

/** Styles another one replaced. Their folders stay for old projects, but no agent should find them by itself. */
const REPLACED = { "faceless-reel": "slab" };

const targets = new Map();
for (const s of BASE_STYLES) {
  targets.set(s, path.join(VCM_ROOT, "video-skills", "Skills-editing-type", "library", s));
}

// Standalone editors shipped in video-skills/
targets.set("vour-editor", path.join(VCM_ROOT, "video-skills", "VourEditor", "skill", "vour-editor"));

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
  // Only a link into this repository is taken away; a folder or a link of the user's own stays.
  for (const [name, successor] of Object.entries(REPLACED)) {
    const linkPath = path.join(rootDir, name);
    let old = null;
    try {
      if (lstatSync(linkPath).isSymbolicLink()) old = path.resolve(path.dirname(linkPath), readlinkSync(linkPath));
    } catch {}
    if (!old?.startsWith(VCM_ROOT + path.sep)) continue;
    if (CHECK_ONLY) {
      console.error(`REPLACED BY ${successor}: ${linkPath}`);
      issues++;
    } else {
      unlinkSync(linkPath);
      console.log(`UNLINKED: ${linkPath} (replaced by ${successor})`);
    }
  }
}

if (issues > 0) {
  console.error(`Relink verification finished with ${issues} issue(s).`);
  process.exit(1);
}
console.log(`All ${targets.size * roots.length} skill symlinks verified.`);

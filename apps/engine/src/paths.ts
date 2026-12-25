import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const VCM_ROOT = process.env.VCM_ROOT || path.resolve(HERE, "../../..");
export const ASSETS_DIR = path.join(VCM_ROOT, "assets");
export const SKILLS_ROOT = path.join(VCM_ROOT, "video-skills");
export const EDITING_LIBRARY_ROOT = path.join(SKILLS_ROOT, "Skills-editing-type");
export const CANVAS_DIR = path.join(EDITING_LIBRARY_ROOT, "library", "canvas");
export const VOUR_EDITOR_ROOT = path.join(SKILLS_ROOT, "VourEditor", "skill", "vour-editor");
export const FPL_ROOT = path.join(SKILLS_ROOT, "final-phase-lite");
export const FACELESS_REEL_ROOT = path.join(SKILLS_ROOT, "faceless-reel");
export const PAPERCUT_ROOT = path.join(SKILLS_ROOT, "papercut", "papercut", "skill", "papercut");
export const SFX_PACK_DIR = path.join(VOUR_EDITOR_ROOT, "sfx", "71 SFX PACK");

/** Skills shipped in video-skills/ outside the editing library, by slug. `slab` replaced `faceless-reel`: it is only
 *  here for the projects that were made with it, and no longer offered or linked. */
export const STANDALONE_SKILLS: Record<string, string> = {
  "faceless-reel": FACELESS_REEL_ROOT,
  "vour-editor": VOUR_EDITOR_ROOT,
  papercut: PAPERCUT_ROOT,
};

/** Finds a skill in this repo first, then among the user's own skills. */
export function resolveSkillDir(slug: string): string | null {
  const candidates = [
    Object.hasOwn(STANDALONE_SKILLS, slug) ? STANDALONE_SKILLS[slug] : "",
    path.join(EDITING_LIBRARY_ROOT, "library", slug),
    path.join(os.homedir(), ".claude", "skills", slug),
  ];
  return candidates.find((dir) => dir && existsSync(path.join(dir, "SKILL.md"))) ?? null;
}

export const WORKSPACE_DIR = path.join(VCM_ROOT, "workspace");
export const EDITS_DIR = path.join(WORKSPACE_DIR, "edits");
export const CAROUSELS_DIR = path.join(WORKSPACE_DIR, "carousels");
export const REVENG_DIR = path.join(WORKSPACE_DIR, "reverse-engineered");
export const REFS_DIR = path.join(WORKSPACE_DIR, "references");

export function resolvePythonBin(): string {
  const home = os.homedir();
  const candidates = [
    process.env.VOUR_EDITOR_PY,
    path.join(home, ".cache", "vour-editor", "venv", "bin", "python"),
    path.join(home, ".gym-edits", "venv", "bin", "python"),
    "/opt/homebrew/opt/python@3.14/bin/python3.14",
    "/opt/homebrew/bin/python3",
    "python3",
  ].filter(Boolean) as string[];
  return candidates.find((p) => p === "python3" || existsSync(p)) || "python3";
}

export function resolveYtDlpBin(): string | null {
  const home = os.homedir();
  const candidates = [
    path.join(home, ".gym-edits", "venv", "bin", "yt-dlp"),
    path.join(home, ".cache", "skylight", "bin", "yt-dlp"),
    "/opt/homebrew/bin/yt-dlp",
    "/usr/local/bin/yt-dlp",
  ];
  return candidates.find((p) => existsSync(p)) ?? null;
}

export function resolveFfmpegBin(): string {
  const candidates = ["/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/usr/bin/ffmpeg"];
  return candidates.find((p) => existsSync(p)) || "ffmpeg";
}

export function resolveFfprobeBin(): string {
  const candidates = ["/opt/homebrew/bin/ffprobe", "/usr/local/bin/ffprobe", "/usr/bin/ffprobe"];
  return candidates.find((p) => existsSync(p)) || "ffprobe";
}

export function buildToolEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const home = os.homedir();
  const pathAdditions = [
    "/opt/homebrew/bin",
    "/usr/local/bin",
    path.join(home, ".local", "bin"),
    path.join(home, ".gym-edits", "venv", "bin"),
    path.join(home, ".cache", "vour-editor", "venv", "bin"),
  ];
  return {
    ...process.env,
    PATH: [...pathAdditions, process.env.PATH || ""].filter(Boolean).join(path.delimiter),
    VCM_ROOT,
    VCM_DB_PATH: path.join(WORKSPACE_DIR, "data", "vcm.db"),
    HF_VERSION: process.env.HF_VERSION || "0.8.181",
    VOUR_EDITOR_PY: resolvePythonBin(),
    PYTHONUTF8: "1",
    ...extra,
  };
}

import { cpSync, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/** Where deleted projects go. VCM_TRASH_DIR exists so tests never touch the real Trash. */
export function trashDir(): string {
  return process.env.VCM_TRASH_DIR || path.join(os.homedir(), ".Trash");
}

/** True when `target` is strictly inside `root` (never root itself). */
export function isInside(root: string, target: string): boolean {
  const rel = path.relative(path.resolve(root), path.resolve(target));
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

/**
 * Moves a project folder into the macOS Trash so a delete can be undone from Finder.
 * Returns the new location. Falls back to copy + remove when the project sits on another volume.
 */
export function moveToTrash(dir: string, into = trashDir()): string {
  mkdirSync(into, { recursive: true });
  const base = path.basename(dir) || "project";
  let dest = path.join(into, base);
  if (existsSync(dest)) dest = path.join(into, `${base} ${new Date().toISOString().replace(/[:.]/g, "-")}`);
  try {
    renameSync(dir, dest);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EXDEV") throw error;
    cpSync(dir, dest, { recursive: true });
    rmSync(dir, { recursive: true, force: true });
  }
  return dest;
}

import { spawn, execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { audioInfo, discardSeed, loadOrInitNLEState, primaryStem, projectPath, renderNLEMasterAndWhatsApp, saveNLEState, seedIsStale } from "./nle";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { buildToolEnv, resolveFfmpegBin, resolveFfprobeBin } from "../paths";
import { extractCaptionBlocks } from "./captions";

const execFileAsync = promisify(execFile);

export interface CompositionMeta {
  entry: string;
  compositionId: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
}

export interface VideoFileMeta {
  path: string;
  label: string;
  kind: "raw" | "render" | "final" | "final-wa";
  mtime: number;
  size: number;
}

export interface TimelineBlock {
  id: string;
  label: string;
  start: number;
  duration: number;
  meta?: string;
}

export interface FrameNote {
  id: string;
  text: string;
  time: number | null;
  source: string | null;
  entry: string | null;
  region?: { x: number; y: number; w: number; h: number; fw: number; fh: number };
  marks?: number[][][];
  inside?: string[];
  code?: Array<{ file: string; line: number; text: string }>;
  picture?: string | null;
  status: "queued" | "sent" | "done" | "failed";
  createdAt: number;
}

export interface EditTimelinePayload {
  duration: number;
  fps: number;
  width: number;
  height: number;
  scenes: TimelineBlock[];
  captions: TimelineBlock[];
  captionsOnTimeline?: boolean;
  sfx: TimelineBlock[];
  waveform: number[];
  filmstrip: string[];
  notes: FrameNote[];
}

export function safeJoin(root: string, rel: string): string | null {
  try { return projectPath(root, rel); } catch { return null; }
}

function parseCompositionHtml(html: string, entryRel: string): CompositionMeta | null {
  const match = html.match(/<[^>]*data-composition-id\s*=[^>]*>/i);
  if (!match) return null;
  const tag = match[0];
  const attr = (name: string) =>
    tag.match(new RegExp(`data-${name}\\s*=\\s*["']([^"']+)["']`, "i"))?.[1] ?? "";
  return {
    entry: entryRel,
    compositionId: attr("composition-id") || "main",
    width: Number(attr("width")) || 1080,
    height: Number(attr("height")) || 1920,
    fps: Number(attr("fps")) || 30,
    duration: Number(attr("duration")) || 0,
  };
}

export function scanEditDirectory(rootDir: string): {
  entries: CompositionMeta[];
  videos: VideoFileMeta[];
  versions: string[];
} {
  const entries: CompositionMeta[] = [];
  const videos: VideoFileMeta[] = [];
  const SKIP = new Set(["node_modules", ".git", ".hyperframes", ".final-phase-lite", "vendor", ".next"]);

  function walk(dir: string, depth: number) {
    if (depth > 3 || !existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || SKIP.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, depth + 1);
      } else if (entry.name === "index.html") {
        try {
          const head = readFileSync(full, "utf8").slice(0, 12000);
          const rel = path.relative(rootDir, full).split(path.sep).join("/");
          const meta = parseCompositionHtml(head, rel);
          if (meta) entries.push(meta);
        } catch {}
      } else if (/\.(mp4|mov|webm|m4v)$/i.test(entry.name)) {
        try {
          const st = statSync(full);
          if (st.size === 0) continue;
          const rel = path.relative(rootDir, full).split(path.sep).join("/");
          const kind: VideoFileMeta["kind"] = rel.includes("final-wa")
            ? "final-wa"
            : rel.includes("final")
              ? "final"
              : rel.startsWith("raw/")
                ? "raw"
                : "render";
          videos.push({ path: rel, label: path.basename(rel), kind, mtime: st.mtimeMs, size: st.size });
        } catch {}
      }
    }
  }

  walk(rootDir, 0);
  entries.sort((a, b) => a.entry.length - b.entry.length);
  videos.sort((a, b) => b.mtime - a.mtime);

  const versions: string[] = [];
  if (videos.some((v) => v.kind === "raw")) versions.push("Raw");
  if (entries.length || videos.some((v) => v.kind !== "raw")) versions.push("V1");
  if (existsSync(path.join(path.dirname(rootDir), "video-v2"))) versions.push("V2");
  if (!versions.length) versions.push("V1");

  return { entries, videos, versions };
}

export async function probeVideoMeta(filePath: string): Promise<{ duration: number; width: number; height: number; fps: number }> {
  try {
    const { stdout } = await execFileAsync(resolveFfprobeBin(), [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height,r_frame_rate:format=duration",
      "-of",
      "json",
      filePath,
    ]);
    const parsed = JSON.parse(stdout);
    const stream = parsed.streams?.[0] ?? {};
    const format = parsed.format ?? {};
    const [num, den] = String(stream.r_frame_rate || "30/1").split("/").map(Number);
    return {
      duration: Math.round((Number(format.duration) || 0) * 100) / 100,
      width: Number(stream.width) || 1080,
      height: Number(stream.height) || 1920,
      fps: den ? Math.round((num / den) * 100) / 100 : 30,
    };
  } catch {
    return { duration: 0, width: 1080, height: 1920, fps: 30 };
  }
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!existsSync(filePath)) return fallback;
    return JSON.parse(readFileSync(filePath, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function extractWordsBlocks(rootDir: string): TimelineBlock[] {
  const candidates = [
    path.join(rootDir, "work", "words.json"),
    path.join(rootDir, "work", "tx", "words.json"),
  ];
  for (const file of candidates) {
    const data = readJsonSafe<{ words?: Array<{ w?: string; word?: string; s?: number; start?: number; t?: number; e?: number; end?: number }> }>(file, {});
    const list = Array.isArray(data) ? data : Array.isArray(data.words) ? data.words : [];
    if (!list.length) continue;

    // Group words into concise caption phrases (~0.8-1.8s or 3-4 words) for clean lane visibility
    const blocks: TimelineBlock[] = [];
    let current: { words: string[]; start: number; end: number } | null = null;
    for (const w of list) {
      const txt = (w.w ?? w.word ?? "").trim();
      const s = Number(w.s ?? w.start ?? w.t ?? 0); // Graphite writes t
      const e = Number(w.e ?? w.end ?? s + 0.25);
      if (!txt) continue;
      if (!current) {
        current = { words: [txt], start: s, end: e };
      } else if (s - current.end > 0.35 || current.words.length >= 3) {
        blocks.push({
          id: `cap-${blocks.length}`,
          label: current.words.join(" "),
          start: current.start,
          duration: Math.max(0.2, current.end - current.start),
        });
        current = { words: [txt], start: s, end: e };
      } else {
        current.words.push(txt);
        current.end = Math.max(current.end, e);
      }
    }
    if (current) {
      blocks.push({
        id: `cap-${blocks.length}`,
        label: current.words.join(" "),
        start: current.start,
        duration: Math.max(0.2, current.end - current.start),
      });
    }
    return blocks;
  }

  // Fallback: extract inline `const caps = [...]` from Lightbox comp/index.html or Graphite comp/assets/plan.js
  const compHtml = path.join(rootDir, "comp", "index.html");
  if (existsSync(compHtml)) {
    const html = readFileSync(compHtml, "utf8");
    const m = /const\s+caps\s*=\s*(\[\{[\s\S]*?\}\]);/.exec(html);
    if (m) {
      try {
        const list = JSON.parse(m[1]) as Array<{ s?: number; e?: number; w?: string }>;
        return list
          .filter((c) => c.w)
          .map((c, idx) => ({
            id: `cap-inline-${idx}`,
            label: String(c.w).trim(),
            start: Number(c.s || 0),
            duration: Math.max(0.25, Number(c.e || 0) - Number(c.s || 0)),
          }));
      } catch {}
    }
  }

  const planJs = path.join(rootDir, "comp", "assets", "plan.js");
  if (existsSync(planJs)) {
    const src = readFileSync(planJs, "utf8");
    const phraseRe = /\[\s*['"]([^'"]+)['"]\s*,\s*([\d.]+)\s*,\s*([\d.]+)/g;
    const blocks: TimelineBlock[] = [];
    let pm: RegExpExecArray | null;
    while ((pm = phraseRe.exec(src))) {
      blocks.push({
        id: `cap-plan-${blocks.length}`,
        label: pm[1],
        start: Number(pm[2]),
        duration: Math.max(0.2, Number(pm[3]) - Number(pm[2])),
      });
    }
    if (blocks.length) return blocks.slice(0, 48);
  }
  return [];
}

function extractSfxBlocks(rootDir: string): TimelineBlock[] {
  const cuesFile = path.join(rootDir, "work", "cues.json");
  const raw = readJsonSafe<any>(cuesFile, null);
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : Array.isArray(raw.cues) ? raw.cues : [];
  return items.map((c: any, i: number) => ({
    id: `sfx-${i}`,
    label: path.basename(String(c.file ?? c.sfx ?? c.k ?? "sfx"), path.extname(String(c.file ?? ""))).slice(0, 20),
    start: Number(c.at ?? c.t ?? c.start ?? 0),
    duration: Number(c.max_dur ?? c.dur ?? 0.45),
  }));
}

function extractScenesBlocks(rootDir: string, entries: CompositionMeta[], totalDur: number): TimelineBlock[] {
  // The builds of Slab and Life write their scenes out: they are tied to words, so their times are not in scenes.js.
  const built = readJsonSafe<Array<{ id?: unknown; label?: unknown; start?: unknown; end?: unknown }>>(path.join(rootDir, "work", "scenes.json"), []);
  if (Array.isArray(built) && built.length) {
    return built.map((s, i) => ({
      id: `slab-${i}`,
      label: String(s.label || s.id || "Scene"),
      start: Number(s.start) || 0,
      duration: Math.max(0.3, (Number(s.end) || 0) - (Number(s.start) || 0)),
    }));
  }

  // 1. Graphite PLAN.cards
  const planFile = [
    path.join(rootDir, "comp", "assets", "plan.js"),
    path.join(rootDir, "assets", "plan.js"),
  ].find((p) => existsSync(p));
  if (planFile) {
    const src = readFileSync(planFile, "utf8");
    const blocks: TimelineBlock[] = [];
    const cardRe = /\{\s*on\s*:\s*([\d.]+)\s*,\s*off\s*:\s*([\d.]+)[^}]*?(?:obj|kind)\s*:\s*['"]([^'"]+)['"](?:\s*,\s*prop\s*:\s*\{\s*id\s*:\s*['"]([^'"]+)['"])?/g;
    let m: RegExpExecArray | null;
    while ((m = cardRe.exec(src))) {
      blocks.push({
        id: `sc-${blocks.length}`,
        label: m[4] ?? m[3],
        start: Number(m[1]),
        duration: Math.max(0.3, Number(m[2]) - Number(m[1])),
      });
    }
    if (blocks.length) return blocks;
  }

  // 2. Lightbox scenes.js: full-screen scenes, glass cards, and the big words and logos behind the head
  const scenesJs = path.join(rootDir, "comp", "scenes.js");
  if (existsSync(scenesJs)) {
    const src = readFileSync(scenesJs, "utf8");
    const blocks: TimelineBlock[] = [];
    const add = (label: string, start: string, end: string) =>
      blocks.push({ id: `lb-${blocks.length}`, label, start: Number(start), duration: Math.max(0.3, Number(end) - Number(start)) });
    // `const s = 3, e = 5.1, g = scene({ s, e, ...` or `scene({ s: 3, e: 5.1, ...`
    const scene = /\bs\s*=\s*([\d.]+)\s*,\s*e\s*=\s*([\d.]+)[^;]{0,160}?\bscene\(\{\s*s\s*,|\bscene\(\{\s*s:\s*([\d.]+)\s*,\s*e:\s*([\d.]+)/g;
    for (const m of src.matchAll(scene)) {
      const body = src.slice(m.index + m[0].length).split(/\bscene\(/)[0];
      add(body.match(/\btext\(g,\s*'([^'<]+)'/)?.[1] ?? "Scene", m[1] ?? m[3], m[2] ?? m[4]);
    }
    for (const m of src.matchAll(/\bglass\(\{\s*s:\s*([\d.]+)\s*,\s*e:\s*([\d.]+)/g)) add("Glass card", m[1], m[2]);
    for (const m of src.matchAll(/\bbigWord\('([^']+)',\s*\{\s*s:\s*([\d.]+)\s*,\s*e:\s*([\d.]+)/g)) add(m[1], m[2], m[3]);
    // logosBehind([['claude', 6.45], ['openai', 7.03]], { e: 8.88 }): from the first logo until e
    for (const m of src.matchAll(/\blogosBehind\(\[(\[.*?\])\],\s*\{[^}]*?\be:\s*([\d.]+)/g)) {
      const logos = [...m[1].matchAll(/\['([^']+)',\s*([\d.]+)/g)];
      if (logos.length) add(logos.map((l) => l[1]).join(", "), logos[0][2], m[2]);
    }
    if (blocks.length) return blocks.sort((a, b) => a.start - b.start);
  }

  // 3. Beat divs inside HyperFrames index.html or timeline.js
  const entryPath = entries[0] ? path.join(rootDir, entries[0].entry) : path.join(rootDir, "index.html");
  if (existsSync(entryPath)) {
    const html = readFileSync(entryPath, "utf8");
    const beatMatches = [...html.matchAll(/id=["'](b\d+-wrap|scene-\d+)["']/g)].map((m) => m[1]);
    if (beatMatches.length && totalDur > 0) {
      const seg = totalDur / beatMatches.length;
      return beatMatches.map((id, idx) => ({
        id,
        label: `Beat ${idx + 1}`,
        start: Math.round(idx * seg * 100) / 100,
        duration: Math.round(seg * 100) / 100,
      }));
    }
  }

  return totalDur > 0
    ? [{ id: "main-scene", label: entries[0]?.compositionId || "Main Sequence", start: 0, duration: totalDur }]
    : [];
}

/** Whether what was made from a file is still its picture or sound: an agent renders an edit again after every revision. */
const isCurrent = (made: string, source: string | undefined) => !source || statSync(made).mtimeMs >= statSync(source).mtimeMs;

async function computeWaveform(rootDir: string, bars = 220): Promise<number[]> {
  const cacheFile = path.join(rootDir, ".final-phase-lite", "waveform.json");
  const audioCandidates = [
    path.join(rootDir, "work", "final_mix.wav"),
    path.join(rootDir, "work", "mix.wav"),
    path.join(rootDir, "assets", "media", "vo.wav"),
    path.join(rootDir, "work", "voice.wav"),
    path.join(rootDir, "out", "final.mp4"),
    path.join(rootDir, "raw", "take.mp4"),
  ];
  const src = audioCandidates.find((p) => existsSync(p));
  if (existsSync(cacheFile) && isCurrent(cacheFile, src)) {
    const cached = readJsonSafe<number[] | null>(cacheFile, null);
    if (Array.isArray(cached) && cached.length > 0) return cached;
  }
  if (!src) return [];

  try {
    const { stdout } = await execFileAsync(
      resolveFfmpegBin(),
      ["-v", "error", "-i", src, "-vn", "-ac", "1", "-ar", "400", "-f", "f32le", "-"],
      { encoding: "buffer", maxBuffer: 10 * 1024 * 1024 } as any
    );
    const buf = stdout as unknown as Buffer;
    const samples = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 4));
    if (!samples.length) return [];
    const chunk = Math.max(1, Math.floor(samples.length / bars));
    const peaks: number[] = [];
    let maxPeak = 0.001;
    for (let i = 0; i < bars; i++) {
      const start = i * chunk;
      const end = Math.min(samples.length, start + chunk);
      let peak = 0;
      for (let j = start; j < end; j++) {
        const v = Math.abs(samples[j]);
        if (v > peak) peak = v;
      }
      if (peak > maxPeak) maxPeak = peak;
      peaks.push(peak);
    }
    const normalized = peaks.map((p) => Math.round((p / maxPeak) * 1000) / 1000);
    mkdirSync(path.dirname(cacheFile), { recursive: true });
    writeFileSync(cacheFile, JSON.stringify(normalized));
    return normalized;
  } catch {
    return [];
  }
}

async function ensureFilmstrip(rootDir: string, videos: VideoFileMeta[], duration: number): Promise<string[]> {
  const stripDir = path.join(rootDir, ".final-phase-lite", "strip");
  // Prefer existing rendered mp4 or raw footage for fast ffmpeg strip
  const videoSrc =
    videos.find((v) => v.kind === "final")?.path ||
    videos.find((v) => v.kind === "render")?.path ||
    videos.find((v) => v.kind === "raw")?.path ||
    videos[0]?.path;

  if (existsSync(stripDir)) {
    const files = readdirSync(stripDir)
      .filter((f) => /^frame-\d{3}\.jpg$/.test(f))
      .sort();
    if (files.length >= 4 && isCurrent(path.join(stripDir, files[0]), videoSrc && path.join(rootDir, videoSrc))) {
      return files.map((f) => `.final-phase-lite/strip/${f}`);
    }
  }

  if (!videoSrc || duration <= 0) {
    // Fallback to existing contact sheets if available
    const sheetCandidates = [path.join(rootDir, "out", "final-sheet.jpg"), path.join(rootDir, "work", "look.jpg")];
    const sheet = sheetCandidates.find((p) => existsSync(p));
    if (sheet) return [path.relative(rootDir, sheet).split(path.sep).join("/")];
    return [];
  }

  try {
    mkdirSync(stripDir, { recursive: true });
    for (const stale of readdirSync(stripDir)) {
      if (stale.endsWith(".jpg")) rmSync(path.join(stripDir, stale), { force: true });
    }
    const count = Math.min(90, Math.max(20, Math.ceil(duration)));
    const fps = Math.max(0.1, count / Math.max(1, duration));
    await execFileAsync(resolveFfmpegBin(), [
      "-v",
      "error",
      "-y",
      "-i",
      path.join(rootDir, videoSrc),
      "-vf",
      `fps=${fps.toFixed(4)},scale=-2:160`,
      "-vframes",
      String(count),
      "-q:v",
      "5",
      path.join(stripDir, "frame-%03d.jpg"),
    ]);
    return readdirSync(stripDir)
      .filter((f) => /^frame-\d{3}\.jpg$/.test(f))
      .sort()
      .map((f) => `.final-phase-lite/strip/${f}`);
  } catch {
    return [];
  }
}

export function loadNotes(rootDir: string): FrameNote[] {
  return readJsonSafe<FrameNote[]>(path.join(rootDir, ".final-phase-lite", "notes.json"), []);
}

export function saveNotes(rootDir: string, notes: FrameNote[]): void {
  const dir = path.join(rootDir, ".final-phase-lite");
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, ".gitignore"), "*\n");
  writeFileSync(path.join(dir, "notes.json"), JSON.stringify(notes.slice(-300), null, 2));
}

export async function buildTimelineData(rootDir: string): Promise<EditTimelinePayload> {
  const { entries, videos } = scanEditDirectory(rootDir);
  let duration = entries[0]?.duration || 0;
  let width = entries[0]?.width || 1080;
  let height = entries[0]?.height || 1920;
  let fps = entries[0]?.fps || 30;

  if (!duration && videos[0]) {
    const probed = await probeVideoMeta(path.join(rootDir, videos[0].path));
    duration = probed.duration;
    width = probed.width;
    height = probed.height;
    fps = probed.fps;
  }

  const [waveform, filmstrip] = await Promise.all([
    computeWaveform(rootDir),
    ensureFilmstrip(rootDir, videos, duration),
  ]);

  return {
    duration,
    fps,
    width,
    height,
    scenes: extractScenesBlocks(rootDir, entries, duration),
    captions: extractCaptionBlocks(rootDir),
    captionsOnTimeline: readJsonSafe<{timebase?:string}>(path.join(rootDir,"work","words.json"), {})?.timebase === "timeline",
    sfx: extractSfxBlocks(rootDir),
    waveform,
    filmstrip,
    notes: loadNotes(rootDir),
  };
}

export function saveAnnotatedFrame(rootDir: string, noteId: string, dataUrl: string): string | null {
  const m = /^data:image\/(png|jpeg);base64,(.+)$/.exec(dataUrl);
  if (!m) return null;
  const dir = path.join(rootDir, ".final-phase-lite", "frames");
  mkdirSync(dir, { recursive: true });
  const filename = `${noteId}.${m[1] === "jpeg" ? "jpg" : "png"}`;
  writeFileSync(path.join(dir, filename), Buffer.from(m[2], "base64"));
  return `.final-phase-lite/frames/${filename}`;
}

export function locateElementLines(
  rootDir: string,
  entryRel: string,
  insideSelectors: string[],
  max = 8
): Array<{ file: string; line: number; text: string }> {
  const entryDir = path.join(rootDir, path.dirname(entryRel));
  if (!existsSync(entryDir)) return [];

  const codeFiles: string[] = [];
  const collect = (dir: string, depth: number) => {
    if (depth > 2) return;
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      if (["node_modules", ".git", ".hyperframes", ".final-phase-lite", "vendor"].includes(item.name)) continue;
      const full = path.join(dir, item.name);
      if (item.isDirectory()) collect(full, depth + 1);
      else if (/\.(html?|css|m?js)$/i.test(item.name)) codeFiles.push(full);
    }
  };
  collect(entryDir, 0);

  const out: Array<{ file: string; line: number; text: string }> = [];
  const seen = new Set<string>();

  for (const rawDesc of insideSelectors) {
    const m = /^<([a-z0-9-]+)(#[^.\s>]+)?((?:\.[^.\s>]+)*)>/i.exec(rawDesc);
    if (!m) continue;
    const id = m[2]?.slice(1);
    const cls = (m[3] || "").split(".").filter((c) => c && c !== "clip")[0];
    const token = id || cls;
    if (!token) continue;

    for (const file of codeFiles) {
      const lines = readFileSync(file, "utf8").split("\n");
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes(token)) {
          const key = `${file}:${i}`;
          if (!seen.has(key)) {
            seen.add(key);
            out.push({
              file: path.relative(rootDir, file).split(path.sep).join("/"),
              line: i + 1,
              text: lines[i].trim().slice(0, 140),
            });
            if (out.length >= max) return out;
          }
        }
      }
    }
  }
  return out;
}

export async function projectNLE(root: string) {
  // An untouched automatic timeline follows the agent: rebuild it once a render, voice stem or SFX cues appear.
  if (seedIsStale(root)) discardSeed(root);
  if (existsSync(projectPath(root, ".final-phase-lite/nle.json"))) {
    return loadOrInitNLEState(root, { duration: 0, width: 1080, height: 1920 });
  }
  const { entries, videos } = scanEditDirectory(root);
  let source =
    videos.find((v) => v.path === "out/final.mp4")?.path ??
    videos.find((v) => v.kind === "raw")?.path ??
    videos.find((v) => v.path === "out/render.mp4")?.path ??
    videos.find((v) => !v.path.includes("/"))?.path;
  const voice = primaryStem(root);
  const meta =
    entries[0] ??
    (source
      ? await probeVideoMeta(projectPath(root, source))
      : {
          duration: voice ? await audioInfo(projectPath(root, voice)) : 0,
          width: 1080,
          height: 1920,
        });
  const hasAudio = !!source && !voice && (await audioInfo(projectPath(root, source))) > 0;
  if (!source && meta.duration > 0) {
    // A composition without a render still needs a seekable native clock.
    source = ".final-phase-lite/clock.mp4";
    const file = projectPath(root, source);
    mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + randomUUID() + ".mp4";
    await execFileAsync(resolveFfmpegBin(), [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=s=32x32:r=30:d=" + meta.duration,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      tmp,
    ]);
    renameSync(tmp, file);
  }
  return loadOrInitNLEState(root, { ...meta, source, hasAudio });
}

export async function exportDualMp4(rootDir: string) {
  const nle = await projectNLE(rootDir);
  const { entries } = scanEditDirectory(rootDir);
  const outDir = projectPath(rootDir, "out");
  mkdirSync(outDir, { recursive: true });
  const renderMp4 = projectPath(rootDir, "out/render.mp4");
  if (entries[0]) {
    const env = buildToolEnv();
    const tmp = path.join(outDir, ".render-" + randomUUID() + ".mp4");
    try {
      await new Promise<void>((resolve, reject) => {
        const child = spawn(
          "npx",
          ["-y", `hyperframes@${env.HF_VERSION}`, "render", ".", "-q", "high", "-f", "30", "-o", tmp],
          {
            cwd: path.dirname(projectPath(rootDir, entries[0].entry)),
            env,
            stdio: "inherit",
          },
        );
        child.on("error", reject);
        child.on("close", (code) =>
          code === 0 ? resolve() : reject(Error("HyperFrames render failed (" + code + ")")),
        );
      });
      renameSync(tmp, renderMp4);
      // Replace the temporary clock only, preserving any edits saved during the render.
      const latest = await projectNLE(rootDir);
      if (latest.videoClips.some((c) => c.source === ".final-phase-lite/clock.mp4")) {
        for (const clip of latest.videoClips) {
          if (clip.source === ".final-phase-lite/clock.mp4") clip.source = "out/render.mp4";
        }
        saveNLEState(rootDir, latest);
      }
    } finally {
      rmSync(tmp, { force: true });
    }
  }
  return renderNLEMasterAndWhatsApp({
    projectDir: rootDir,
    nle,
    composition: !!entries[0],
    sourceVideoPath: renderMp4,
    outFinalPath: path.join(outDir, "final.mp4"),
    outWaPath: path.join(outDir, "final-wa.mp4"),
  });
}

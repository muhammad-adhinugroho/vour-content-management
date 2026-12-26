import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { TimelineBlock } from "./project";

export interface CaptionPatch {
  label: string;
  start?: number;
  duration?: number;
}

export interface CaptionCreateInput {
  label: string;
  start: number;
  duration: number;
  templateId?: string;
}

export interface CaptionSnapshot {
  kind: "inline-caps" | "plan-caps" | "words";
  raw: string;
}

interface InlineCapItem {
  i?: number;
  s: number;
  w: string;
  last?: number;
  e: number;
}

interface PlanCapEntry {
  on: number;
  off: number;
  lines: Array<Array<[string, number, ...unknown[]]>>;
  [key: string]: unknown;
}

interface WordEntry {
  w?: string;
  word?: string;
  s?: number;
  start?: number;
  t?: number;
  e?: number;
  end?: number;
  [key: string]: unknown;
}

const INLINE_CAPS_RE = /(const\s+caps\s*=\s*)(\[\s*(?:\{[\s\S]*?\})?\s*\])(\s*;)/;

function roundMs(n: number): number {
  return Math.round(Math.max(0, n) * 1000) / 1000;
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!existsSync(filePath)) return fallback;
    return JSON.parse(readFileSync(filePath, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function findPlanJsPath(rootDir: string): string | null {
  for (const p of [path.join(rootDir, "comp", "assets", "plan.js"), path.join(rootDir, "assets", "plan.js")]) {
    if (existsSync(p)) return p;
  }
  return null;
}

function findWordsJsonPath(rootDir: string): string | null {
  for (const p of [path.join(rootDir, "work", "words.json"), path.join(rootDir, "work", "tx", "words.json")]) {
    if (existsSync(p)) return p;
  }
  return null;
}

/** Locate the balanced `[ ... ]` slice of `caps:` inside a Graphite `plan.js` file. */
function locatePlanCapsRange(src: string): { start: number; end: number; arrayLiteral: string } | null {
  const m = /\bcaps\s*:\s*\[/.exec(src);
  if (!m) return null;
  const openIdx = m.index + m[0].length - 1;
  let depth = 0;
  let quote: string | null = null;
  let escaped = false;

  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
    } else if (ch === "[") {
      depth++;
    } else if (ch === "]") {
      depth--;
      if (depth === 0) {
        return { start: openIdx, end: i + 1, arrayLiteral: src.slice(openIdx, i + 1) };
      }
    }
  }
  return null;
}

function parsePlanCaps(planPath: string): { src: string; range: { start: number; end: number }; caps: PlanCapEntry[] } | null {
  const src = readFileSync(planPath, "utf8");
  const range = locatePlanCapsRange(src);
  if (!range) return null;
  try {
    const parsed = new Function(`"use strict"; return (${range.arrayLiteral});`)() as unknown;
    if (!Array.isArray(parsed)) return null;
    return { src, range, caps: parsed as PlanCapEntry[] };
  } catch {
    return null;
  }
}

function jsString(s: string): string {
  return `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
}

function serializePlanCapEntry(entry: PlanCapEntry): string {
  const linesStr = (entry.lines ?? [])
    .map(
      (line) =>
        `[${line
          .map((tok) => {
            const parts = [jsString(String(tok[0])), Number(tok[1]).toFixed(3).replace(/0$/, "")];
            for (let i = 2; i < tok.length; i++) {
              parts.push(typeof tok[i] === "string" ? jsString(String(tok[i])) : JSON.stringify(tok[i]));
            }
            return `[${parts.join(", ")}]`;
          })
          .join(", ")}]`
    )
    .join(", ");

  const extra = Object.entries(entry)
    .filter(([k]) => !["on", "off", "lines"].includes(k))
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join(", ");

  return `    { on: ${roundMs(entry.on).toFixed(3).replace(/0$/, "")}, off: ${roundMs(entry.off).toFixed(3).replace(/0$/, "")}, lines: [${linesStr}]${extra ? `, ${extra}` : ""} }`;
}

function groupWords(list: WordEntry[]): Array<{ words: string[]; start: number; end: number; firstIdx: number; lastIdx: number }> {
  const groups: Array<{ words: string[]; start: number; end: number; firstIdx: number; lastIdx: number }> = [];
  let current: { words: string[]; start: number; end: number; firstIdx: number; lastIdx: number } | null = null;

  for (let i = 0; i < list.length; i++) {
    const w = list[i];
    const txt = String(w.w ?? w.word ?? "").trim();
    const s = Number(w.s ?? w.start ?? w.t ?? 0);
    const e = Number(w.e ?? w.end ?? s + 0.25);
    if (!txt) continue;

    if (!current) {
      current = { words: [txt], start: s, end: e, firstIdx: i, lastIdx: i };
    } else if (s - current.end > 0.35 || current.words.length >= 3) {
      groups.push(current);
      current = { words: [txt], start: s, end: e, firstIdx: i, lastIdx: i };
    } else {
      current.words.push(txt);
      current.end = Math.max(current.end, e);
      current.lastIdx = i;
    }
  }
  if (current) groups.push(current);
  return groups;
}

/**
 * Extracts timeline caption blocks from the authoritative source rendered by Live Edit:
 * 1. Inline `const caps = [...]` inside `comp/index.html` (Lightbox)
 * 2. `PLAN.caps` inside `comp/assets/plan.js` (Graphite)
 * 3. `work/words.json` or `work/tx/words.json` (Faceless / Storyboard / general transcript)
 */
export function extractCaptionBlocks(rootDir: string): TimelineBlock[] {
  const compHtml = path.join(rootDir, "comp", "index.html");
  if (existsSync(compHtml)) {
    const html = readFileSync(compHtml, "utf8");
    const m = INLINE_CAPS_RE.exec(html);
    if (m) {
      try {
        const list = JSON.parse(m[2]) as InlineCapItem[];
        if (Array.isArray(list) && list.length > 0) {
          return list
            .map((c, idx) => ({
              id: `cap-inline-${idx}`,
              label: String(c.w ?? "").trim(),
              start: roundMs(Number(c.s || 0)),
              duration: roundMs(Math.max(0.05, Number(c.e || 0) - Number(c.s || 0))),
              meta: "inline-caps",
            }))
            .filter((b) => b.label.length > 0);
        }
      } catch {}
    }
  }

  const planPath = findPlanJsPath(rootDir);
  if (planPath) {
    const parsed = parsePlanCaps(planPath);
    if (parsed && parsed.caps.length > 0) {
      return parsed.caps.map((entry, idx) => {
        const text = (entry.lines ?? [])
          .flat()
          .map((tok) => String(tok[0] ?? "").trim())
          .filter(Boolean)
          .join(" ");
        const on = roundMs(Number(entry.on || 0));
        const off = roundMs(Number(entry.off || on + 0.3));
        return {
          id: `cap-plan-${idx}`,
          label: text,
          start: on,
          duration: roundMs(Math.max(0.05, off - on)),
          meta: "plan-caps",
        };
      });
    }
  }

  const wordsPath = findWordsJsonPath(rootDir);
  if (wordsPath) {
    const raw = readJsonSafe<{ words?: WordEntry[] } | WordEntry[]>(wordsPath, {});
    const list = Array.isArray(raw) ? raw : Array.isArray(raw.words) ? raw.words : [];
    if (list.length > 0) {
      return groupWords(list).map((g, idx) => ({
        id: `cap-words-${idx}`,
        label: g.words.join(" "),
        start: roundMs(g.start),
        duration: roundMs(Math.max(0.05, g.end - g.start)),
        meta: `words:${g.firstIdx}:${g.lastIdx}`,
      }));
    }
  }

  return [];
}

function patchPlainCompositionText(rootDir: string, oldText: string, newText: string): void {
  if (!oldText || oldText === newText) return;
  for (const rel of ["comp/index.html", "index.html", "comp/scenes.js"]) {
    const full = path.join(rootDir, rel);
    if (!existsSync(full)) continue;
    const src = readFileSync(full, "utf8");
    if (src.includes(oldText)) {
      writeFileSync(full, src.replace(oldText, newText));
      return;
    }
  }
}

export function updateCaptionBlock(rootDir: string, captionId: string, patch: CaptionPatch): TimelineBlock {
  const nextLabel = String(patch.label ?? "").trim();
  if (!nextLabel) throw new Error("Caption text cannot be empty");
  if (nextLabel.length > 300) throw new Error("Caption text must be 300 characters or fewer");

  // 1. Inline Lightbox `const caps = [...]` in comp/index.html
  if (captionId.startsWith("cap-inline-")) {
    const idx = Number(captionId.slice("cap-inline-".length));
    const compHtml = path.join(rootDir, "comp", "index.html");
    if (!existsSync(compHtml)) throw new Error("Composition HTML not found");
    const html = readFileSync(compHtml, "utf8");
    const m = INLINE_CAPS_RE.exec(html);
    if (!m) throw new Error("Inline captions array not found");
    const list = JSON.parse(m[2]) as InlineCapItem[];
    if (!Number.isInteger(idx) || idx < 0 || idx >= list.length) throw new Error("Caption not found");

    const cur = list[idx];
    const start = patch.start !== undefined ? roundMs(patch.start) : roundMs(Number(cur.s || 0));
    const dur =
      patch.duration !== undefined
        ? roundMs(Math.max(0.05, patch.duration))
        : roundMs(Math.max(0.05, Number(cur.e || start + 0.25) - Number(cur.s || 0)));
    const end = roundMs(start + dur);
    list[idx] = { ...cur, w: nextLabel, s: start, e: end, last: end };

    const updatedHtml = html.replace(INLINE_CAPS_RE, `$1${JSON.stringify(list)}$3`);
    writeFileSync(compHtml, updatedHtml);
    return { id: captionId, label: nextLabel, start, duration: dur, meta: "inline-caps" };
  }

  // 2. Graphite `PLAN.caps` in comp/assets/plan.js
  if (captionId.startsWith("cap-plan-")) {
    const idx = Number(captionId.slice("cap-plan-".length));
    const planPath = findPlanJsPath(rootDir);
    if (!planPath) throw new Error("Graphite plan.js not found");
    const parsed = parsePlanCaps(planPath);
    if (!parsed || !Number.isInteger(idx) || idx < 0 || idx >= parsed.caps.length) {
      throw new Error("Caption not found");
    }

    const cur = parsed.caps[idx];
    const oldStart = Number(cur.on || 0);
    const start = patch.start !== undefined ? roundMs(patch.start) : roundMs(oldStart);
    const dur =
      patch.duration !== undefined
        ? roundMs(Math.max(0.05, patch.duration))
        : roundMs(Math.max(0.05, Number(cur.off || start + 0.4) - oldStart));
    const end = roundMs(start + dur);
    const shift = start - oldStart;

    const oldLines = cur.lines ?? [];
    const oldFlat = oldLines.flat();
    const newWords = nextLabel.split(/\s+/).filter(Boolean);

    let nextLines: PlanCapEntry["lines"];
    if (newWords.length === oldFlat.length && oldLines.length > 0) {
      // Preserve exact line breaks, per-word styles ('w', 'r', 'R'), and relative timing
      let cursor = 0;
      nextLines = oldLines.map((line) =>
        line.map((tok) => {
          const w = newWords[cursor++];
          const t = roundMs(Math.min(end, Math.max(start, Number(tok[1] ?? start) + shift)));
          return [w, t, ...tok.slice(2)];
        })
      );
    } else {
      // Re-distribute words evenly across [start, end], preserving line count (1..2 lines) & styles by index
      const lineCount = Math.min(Math.max(1, oldLines.length), newWords.length);
      const step = dur / Math.max(1, newWords.length);
      const flatTokens = newWords.map((w, i) => {
        const extra = oldFlat[i]?.slice(2) ?? [];
        return [w, roundMs(start + i * step), ...extra] as [string, number, ...unknown[]];
      });
      nextLines = [];
      const perLine = Math.ceil(flatTokens.length / lineCount);
      for (let l = 0; l < flatTokens.length; l += perLine) {
        nextLines.push(flatTokens.slice(l, l + perLine));
      }
    }

    parsed.caps[idx] = { ...cur, on: start, off: end, lines: nextLines };
    const replacement = `[\n${parsed.caps.map(serializePlanCapEntry).join(",\n")},\n  ]`;
    const nextSrc = parsed.src.slice(0, parsed.range.start) + replacement + parsed.src.slice(parsed.range.end);
    writeFileSync(planPath, nextSrc);
    return { id: captionId, label: nextLabel, start, duration: dur, meta: "plan-caps" };
  }

  // 3. `work/words.json` / `work/tx/words.json`
  const wordsPath = findWordsJsonPath(rootDir);
  if (!wordsPath) throw new Error("No caption source found for this edit");
  const raw = readJsonSafe<{ words?: WordEntry[] } | WordEntry[]>(wordsPath, {});
  const isBareArray = Array.isArray(raw);
  const list: WordEntry[] = isBareArray ? [...raw] : Array.isArray(raw.words) ? [...raw.words] : [];
  const groups = groupWords(list);

  const idx = captionId.startsWith("cap-words-")
    ? Number(captionId.slice("cap-words-".length))
    : captionId.startsWith("cap-")
      ? Number(captionId.slice("cap-".length))
      : -1;
  if (!Number.isInteger(idx) || idx < 0 || idx >= groups.length) throw new Error("Caption not found");

  const grp = groups[idx];
  const oldLabel = grp.words.join(" ");
  const start = patch.start !== undefined ? roundMs(patch.start) : roundMs(grp.start);
  const dur =
    patch.duration !== undefined
      ? roundMs(Math.max(0.05, patch.duration))
      : roundMs(Math.max(0.05, grp.end - grp.start));

  const sample = list[grp.firstIdx] ?? {};
  const startKey = "t" in sample && !("s" in sample) ? "t" : "s";
  const wordKey = "word" in sample && !("w" in sample) ? "word" : "w";
  const tokens = nextLabel.split(/\s+/).filter(Boolean);
  const step = dur / Math.max(1, tokens.length);

  const replacementWords: WordEntry[] = tokens.map((tok, i) => ({
    [wordKey]: tok,
    [startKey]: roundMs(start + i * step),
    e: roundMs(start + (i + 1) * step),
  }));

  list.splice(grp.firstIdx, grp.lastIdx - grp.firstIdx + 1, ...replacementWords);
  writeFileSync(wordsPath, JSON.stringify(isBareArray ? list : { ...raw, words: list }, null, 2));
  patchPlainCompositionText(rootDir, oldLabel, nextLabel);

  return { id: captionId, label: nextLabel, start, duration: dur, meta: `words:${grp.firstIdx}:${grp.firstIdx + replacementWords.length - 1}` };
}

export function deleteCaptionBlock(rootDir: string, captionId: string): boolean {
  if (captionId.startsWith("cap-inline-")) {
    const idx = Number(captionId.slice("cap-inline-".length));
    const compHtml = path.join(rootDir, "comp", "index.html");
    if (!existsSync(compHtml)) return false;
    const html = readFileSync(compHtml, "utf8");
    const m = INLINE_CAPS_RE.exec(html);
    if (!m) return false;
    const list = JSON.parse(m[2]) as InlineCapItem[];
    if (!Number.isInteger(idx) || idx < 0 || idx >= list.length) return false;
    list.splice(idx, 1);
    writeFileSync(compHtml, html.replace(INLINE_CAPS_RE, `$1${JSON.stringify(list)}$3`));
    return true;
  }

  if (captionId.startsWith("cap-plan-")) {
    const idx = Number(captionId.slice("cap-plan-".length));
    const planPath = findPlanJsPath(rootDir);
    if (!planPath) return false;
    const parsed = parsePlanCaps(planPath);
    if (!parsed || !Number.isInteger(idx) || idx < 0 || idx >= parsed.caps.length) return false;
    parsed.caps.splice(idx, 1);
    const replacement = `[\n${parsed.caps.map(serializePlanCapEntry).join(",\n")},\n  ]`;
    writeFileSync(planPath, parsed.src.slice(0, parsed.range.start) + replacement + parsed.src.slice(parsed.range.end));
    return true;
  }

  const wordsPath = findWordsJsonPath(rootDir);
  if (!wordsPath) return false;
  const raw = readJsonSafe<{ words?: WordEntry[] } | WordEntry[]>(wordsPath, {});
  const isBareArray = Array.isArray(raw);
  const list: WordEntry[] = isBareArray ? [...raw] : Array.isArray(raw.words) ? [...raw.words] : [];
  const groups = groupWords(list);
  const idx = captionId.startsWith("cap-words-")
    ? Number(captionId.slice("cap-words-".length))
    : captionId.startsWith("cap-")
      ? Number(captionId.slice("cap-".length))
      : -1;
  if (!Number.isInteger(idx) || idx < 0 || idx >= groups.length) return false;
  const grp = groups[idx];
  list.splice(grp.firstIdx, grp.lastIdx - grp.firstIdx + 1);
  writeFileSync(wordsPath, JSON.stringify(isBareArray ? list : { ...raw, words: list }, null, 2));
  return true;
}

export function readCaptionSnapshot(rootDir: string): CaptionSnapshot | null {
  const compHtml = path.join(rootDir, "comp", "index.html");
  if (existsSync(compHtml)) {
    const html = readFileSync(compHtml, "utf8");
    const m = INLINE_CAPS_RE.exec(html);
    if (m) return { kind: "inline-caps", raw: m[2] };
  }

  const planPath = findPlanJsPath(rootDir);
  if (planPath) {
    const parsed = parsePlanCaps(planPath);
    if (parsed) return { kind: "plan-caps", raw: parsed.src.slice(parsed.range.start, parsed.range.end) };
  }

  const wordsPath = findWordsJsonPath(rootDir);
  if (wordsPath && existsSync(wordsPath)) {
    return { kind: "words", raw: readFileSync(wordsPath, "utf8") };
  }

  return null;
}

export function restoreCaptionSnapshot(rootDir: string, snapshot: CaptionSnapshot): boolean {
  if (!snapshot || typeof snapshot.raw !== "string") return false;

  if (snapshot.kind === "inline-caps") {
    const compHtml = path.join(rootDir, "comp", "index.html");
    if (!existsSync(compHtml)) return false;
    const html = readFileSync(compHtml, "utf8");
    if (!INLINE_CAPS_RE.test(html)) return false;
    JSON.parse(snapshot.raw);
    writeFileSync(compHtml, html.replace(INLINE_CAPS_RE, (_, p1, _p2, p3) => `${p1}${snapshot.raw}${p3}`));
    return true;
  }

  if (snapshot.kind === "plan-caps") {
    const planPath = findPlanJsPath(rootDir);
    if (!planPath) return false;
    const src = readFileSync(planPath, "utf8");
    const range = locatePlanCapsRange(src);
    if (!range) return false;
    const trimmed = snapshot.raw.trim();
    if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) return false;
    writeFileSync(planPath, src.slice(0, range.start) + snapshot.raw + src.slice(range.end));
    return true;
  }

  if (snapshot.kind === "words") {
    const wordsPath = findWordsJsonPath(rootDir);
    if (!wordsPath) return false;
    JSON.parse(snapshot.raw);
    writeFileSync(wordsPath, snapshot.raw);
    return true;
  }

  return false;
}

export function createCaptionBlock(rootDir: string, input: CaptionCreateInput): TimelineBlock {
  const label = String(input.label ?? "").trim();
  if (!label) throw new Error("Caption text cannot be empty");
  if (label.length > 300) throw new Error("Caption text must be 300 characters or fewer");
  const start = roundMs(Number(input.start || 0));
  const dur = roundMs(Math.max(0.05, Number(input.duration || 0.8)));
  const end = roundMs(start + dur);

  // 1. Inline `const caps = [...]` in comp/index.html
  const compHtml = path.join(rootDir, "comp", "index.html");
  if (existsSync(compHtml)) {
    const html = readFileSync(compHtml, "utf8");
    const m = INLINE_CAPS_RE.exec(html);
    if (m) {
      const list = JSON.parse(m[2]) as InlineCapItem[];
      if (Array.isArray(list)) {
        const hasIndex = list.some((c) => typeof c.i === "number");
        const nextIndex = hasIndex ? Math.max(-1, ...list.map((c) => (typeof c.i === "number" ? c.i : -1))) + 1 : undefined;
        const entry: InlineCapItem = hasIndex
          ? { i: nextIndex, s: start, w: label, last: end, e: end }
          : { s: start, w: label, last: end, e: end };
        let insertAt = list.findIndex((c) => Number(c.s || 0) > start);
        if (insertAt === -1) insertAt = list.length;
        list.splice(insertAt, 0, entry);
        writeFileSync(compHtml, html.replace(INLINE_CAPS_RE, (_, p1, _p2, p3) => `${p1}${JSON.stringify(list)}${p3}`));
        return { id: `cap-inline-${insertAt}`, label, start, duration: dur, meta: "inline-caps" };
      }
    }
  }

  // 2. Graphite `PLAN.caps` in comp/assets/plan.js
  const planPath = findPlanJsPath(rootDir);
  if (planPath) {
    const parsed = parsePlanCaps(planPath);
    if (parsed) {
      const templateIdx =
        typeof input.templateId === "string" && input.templateId.startsWith("cap-plan-")
          ? Number(input.templateId.slice("cap-plan-".length))
          : -1;
      const template =
        Number.isInteger(templateIdx) && templateIdx >= 0 && templateIdx < parsed.caps.length
          ? parsed.caps[templateIdx]
          : null;

      let nextEntry: PlanCapEntry;
      if (template && Array.isArray(template.lines) && template.lines.length > 0) {
        const oldOn = Number(template.on || 0);
        const oldSpan = Math.max(0.05, Number(template.off || oldOn + dur) - oldOn);
        const scale = dur / oldSpan;
        const lines = template.lines.map((line) =>
          line.map((tok) => {
            const rel = Number(tok[1] ?? oldOn) - oldOn;
            const t = roundMs(Math.min(end, Math.max(start, start + rel * scale)));
            return [String(tok[0]), t, ...tok.slice(2)] as [string, number, ...unknown[]];
          })
        );
        nextEntry = { ...template, on: start, off: end, lines };
      } else {
        const tokens = label.split(/\s+/).filter(Boolean);
        const step = dur / Math.max(1, tokens.length);
        const flat = tokens.map((w, i) => [w, roundMs(start + i * step)] as [string, number, ...unknown[]]);
        const lineCount = tokens.length >= 3 ? 2 : 1;
        const perLine = Math.ceil(flat.length / lineCount);
        const lines: PlanCapEntry["lines"] = [];
        for (let i = 0; i < flat.length; i += perLine) lines.push(flat.slice(i, i + perLine));
        nextEntry = { on: start, off: end, lines, dx: lineCount === 2 ? [-0.25, 0.35] : [0] };
      }

      let insertAt = parsed.caps.findIndex((c) => Number(c.on || 0) > start);
      if (insertAt === -1) insertAt = parsed.caps.length;
      parsed.caps.splice(insertAt, 0, nextEntry);
      const replacement = `[\n${parsed.caps.map(serializePlanCapEntry).join(",\n")},\n  ]`;
      writeFileSync(planPath, parsed.src.slice(0, parsed.range.start) + replacement + parsed.src.slice(parsed.range.end));
      return { id: `cap-plan-${insertAt}`, label, start, duration: dur, meta: "plan-caps" };
    }
  }

  // 3. `work/words.json` / `work/tx/words.json`
  const wordsPath = findWordsJsonPath(rootDir);
  if (!wordsPath) throw new Error("No caption source found for this edit");
  const raw = readJsonSafe<{ words?: WordEntry[] } | WordEntry[]>(wordsPath, {});
  const isBareArray = Array.isArray(raw);
  const list: WordEntry[] = isBareArray ? [...raw] : Array.isArray(raw.words) ? [...raw.words] : [];
  const sample = list[0] ?? {};
  const startKey = "t" in sample && !("s" in sample) ? "t" : "s";
  const wordKey = "word" in sample && !("w" in sample) ? "word" : "w";
  const tokens = label.split(/\s+/).filter(Boolean);
  const step = dur / Math.max(1, tokens.length);
  const added: WordEntry[] = tokens.map((tok, i) => ({
    [wordKey]: tok,
    [startKey]: roundMs(start + i * step),
    e: roundMs(start + (i + 1) * step),
  }));
  let insertAt = list.findIndex((w) => Number(w.s ?? w.start ?? w.t ?? 0) > start);
  if (insertAt === -1) insertAt = list.length;
  list.splice(insertAt, 0, ...added);
  writeFileSync(wordsPath, JSON.stringify(isBareArray ? list : { ...raw, words: list }, null, 2));
  const groups = groupWords(list);
  const groupIdx = Math.max(0, groups.findIndex((g) => g.firstIdx <= insertAt && g.lastIdx >= insertAt));
  return { id: `cap-words-${groupIdx}`, label, start, duration: dur, meta: `words:${insertAt}:${insertAt + added.length - 1}` };
}

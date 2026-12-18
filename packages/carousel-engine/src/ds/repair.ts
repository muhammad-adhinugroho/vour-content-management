import type { z } from "zod";
import {
  mockupSchema,
  slidePlanSchema,
  slideSchema,
  coverHookSchema,
  COVER_LAYOUTS,
  POINT_LAYOUTS,
  PROP_KINDS,
  type SlidePlan,
} from "../ds/schema";
import { hoistAccentMarkdown } from "../ds/accent";
import { FALLBACK_ILLUSTRATION } from "../ds/illustrations";

/**
 * Best-effort repair of a raw LLM slide-plan object BEFORE strict validation.
 *
 * The model occasionally violates recoverable constraints — a `concept` hub with
 * one child, an over-long headline, a missing `hashtags` key. Left alone, Zod
 * rejects the ENTIRE plan and the whole generation dies (see the
 * `slides[n].mockup.children too_small` crash). This pass coerces the common,
 * recoverable violations so a single bad field never nukes an 8-slide deck:
 *
 *  - array fields clamped to their max;
 *  - a mockup that still fails `mockupSchema` is DROPPED (the point slide then
 *    falls back to its auto-card in resolveMockup — never flat, never crashing);
 *  - well-known long strings truncated to their schema max;
 *  - required top-level keys defaulted.
 *
 * Anything genuinely unrecoverable (e.g. a slide with no headline) still throws
 * from the final `slidePlanSchema.parse` — that is a real error, not slop.
 */

/**
 * Clean a copy string: strip em/en-dashes (banned in v1.0 slide copy — DESIGN.md
 * voice rules) then truncate to `max`. Non-strings pass through untouched.
 *  - " — " (em-dash as clause separator) → ", "
 *  - bare "—" → ", " ; en-dash "–" → "-" (ranges)
 */
function clampStr<T>(v: T, max: number): T {
  if (typeof v !== "string") return v;
  let s = v.replace(/\s*—\s*/g, ", ").replace(/–/g, "-");
  if (s.length > max) s = s.slice(0, max);
  return s as unknown as T;
}

const MOCKUP_ARRAY_MAX: Record<string, { key: string; max: number }> = {
  terminal: { key: "lines", max: 8 },
  steps: { key: "items", max: 4 },
  flow: { key: "steps", max: 5 },
  concept: { key: "children", max: 4 },
  hub: { key: "tools", max: 4 },
  checklist: { key: "items", max: 6 },
  browser: { key: "cards", max: 4 },
  datatable: { key: "rows", max: 4 },
  commandlist: { key: "rows", max: 6 },
  foldertree: { key: "lines", max: 8 },
  commandpalette: { key: "rows", max: 5 },
  database: { key: "tables", max: 2 },
  gitbranch: { key: "main", max: 6 },
  apirequest: { key: "headers", max: 3 },
  eventqueue: { key: "events", max: 4 },
  latencycomp: { key: "items", max: 3 },
  config: { key: "lines", max: 6 },
  statemachine: { key: "states", max: 4 },
  architecture: { key: "nodes", max: 3 },
  decision: { key: "options", max: 3 },
  pitfalls: { key: "items", max: 5 },
  chips: { key: "items", max: 4 },
};

/** Recursively strip banned dashes from every string leaf (v1.0 voice rule). */
function stripDashesDeep(v: any): void {
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) {
      if (typeof v[i] === "string") v[i] = v[i].replace(/\s*—\s*/g, ", ").replace(/–/g, "-");
      else stripDashesDeep(v[i]);
    }
  } else if (v && typeof v === "object") {
    for (const k of Object.keys(v)) {
      if (typeof v[k] === "string") v[k] = v[k].replace(/\s*—\s*/g, ", ").replace(/–/g, "-");
      else stripDashesDeep(v[k]);
    }
  }
}

/**
 * Mockups that are a dark device by design and stay dark on any surface (a
 * terminal window, a Cmd+K palette). Everything else either follows the surface
 * tokens or deliberately inverts against them (callout), so only these two
 * collide with a full-Ink slide.
 */
const ALWAYS_DARK_MOCKUPS = new Set(["terminal", "commandpalette"]);

/**
 * Shorten copy at a word boundary rather than mid-word. Used for the art layer, where a
 * note cut to "ini yang bikin lam" reads as a typo, while "ini yang bikin" reads as a
 * shorter note.
 */
function clampWords(v: unknown, max: number): string | undefined {
  if (typeof v !== "string") return undefined;
  let s = v.replace(/\s*—\s*/g, ", ").replace(/–/g, "-").trim();
  if (s.length <= max) return s || undefined;
  s = s.slice(0, max + 1);
  const cut = s.lastIndexOf(" ");
  return (cut > max * 0.5 ? s.slice(0, cut) : s.slice(0, max)).replace(/[,;:.\s]+$/, "");
}

/** A placeholder for an array entry removed mid-round; filtered out before the next parse. */
const DROPPED = Symbol("dropped");

function walk(root: any, path: readonly PropertyKey[]): { parent: any; key: PropertyKey } | undefined {
  if (!path.length) return undefined;
  let parent = root;
  for (const k of path.slice(0, -1)) {
    if (parent == null || typeof parent !== "object") return undefined;
    parent = parent[k as any];
  }
  if (parent == null || typeof parent !== "object") return undefined;
  return { parent, key: path[path.length - 1] };
}

function purgeDropped(v: any): any {
  if (Array.isArray(v)) return v.filter((x) => x !== DROPPED).map(purgeDropped);
  if (v && typeof v === "object") {
    for (const k of Object.keys(v)) v[k] = purgeDropped(v[k]);
  }
  return v;
}

/**
 * Bring a value inside a schema by fixing what the schema itself says is wrong, instead
 * of throwing the value away.
 *
 * The issues zod reports carry the path and the limit, so the repair needs no copy of the
 * schema's caps: a string over its maximum is shortened at a word boundary to exactly
 * that maximum, an array over its maximum is cut, and a field of the wrong type or an
 * unknown enum value is removed — which an optional field survives, and a required one
 * reports again, ending the loop. Before this a mockup with one row two characters too
 * long was dropped whole, and the slide lost its visual over a typo-sized overrun: the
 * failure a less careful model produces most.
 */
export function repairWithSchema<T>(schema: z.ZodType<T>, value: unknown, rounds = 6): T | undefined {
  let v: any = value;
  for (let round = 0; round < rounds; round++) {
    const r = schema.safeParse(v);
    if (r.success) return r.data;
    let changed = false;
    for (const issue of r.error.issues) {
      const at = walk(v, issue.path);
      if (!at) continue;
      const cur = at.parent[at.key as any];
      const i = issue as any;
      if (i.code === "too_big" && typeof cur === "string" && typeof i.maximum === "number") {
        at.parent[at.key as any] = clampWords(cur, Number(i.maximum)) ?? "";
        changed = true;
      } else if (i.code === "too_big" && Array.isArray(cur) && typeof i.maximum === "number") {
        at.parent[at.key as any] = cur.slice(0, Number(i.maximum));
        changed = true;
      } else if (
        (i.code === "invalid_type" || i.code === "invalid_value" || i.code === "too_small" || i.code === "invalid_format") &&
        cur !== undefined
      ) {
        if (Array.isArray(at.parent)) at.parent[at.key as any] = DROPPED;
        else delete at.parent[at.key as any];
        changed = true;
      }
    }
    if (!changed) break;
    v = purgeDropped(v);
  }
  return undefined;
}

/** Copy that has no accent channel: a stray `**` would print, so it goes. */
function stripMarkdown(v: unknown): unknown {
  return typeof v === "string" ? v.replace(/\*\*/g, "") : v;
}

/** "handwritten", "catatan", "label", "sticker" … → the two styles the renderer draws. */
function annotationStyle(v: unknown): "hand" | "tag" {
  const s = String(v ?? "").toLowerCase();
  return /tag|label|chip|stick|stiker|badge|dimension|ukuran/.test(s) ? "tag" : "hand";
}

/** "top right", "kanan atas", "topRight", "tr" … → one of the four corners. */
function annotationCorner(v: unknown): string {
  const s = String(v ?? "").toLowerCase();
  const top = /top|atas|^t/.test(s) || !/bottom|bawah|^b/.test(s);
  const left = /left|kiri|l$/.test(s);
  return `${top ? "top" : "bottom"}-${left ? "left" : "right"}`;
}

/** "tooltip", "review", "terminal", "hex" … → one of the kinds a scatter cover draws. */
function propKind(v: unknown): string {
  const s = String(v ?? "").toLowerCase().trim();
  if ((PROP_KINDS as readonly string[]).includes(s)) return s;
  if (/comment|review|chat|bubble|komentar|pesan|message/.test(s)) return "comment";
  if (/code|command|cmd|terminal|shell|cli|perintah/.test(s)) return "code";
  if (/file|tab|berkas/.test(s)) return "file";
  if (/status|state|toast|badge|deploy/.test(s)) return "status";
  if (/colou?r|swatch|hex|warna/.test(s)) return "swatch";
  if (/icon|ikon|app|tile|logo/.test(s)) return "icon";
  return "tag";
}

/** "focus", "langkah", "website", "browser" … → the composition names the renderer knows. */
function pointLayoutName(v: unknown): string | undefined {
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  if ((POINT_LAYOUTS as readonly string[]).includes(s)) return s;
  if (/^(step|steps|langkah|focus|fokus|definition|definisi)$/.test(s)) return "step";
  if (/^(showcase|website|site|browser|resource|tool|tools|link)$/.test(s)) return "showcase";
  return undefined;
}

function coverLayoutName(v: unknown): string | undefined {
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  if ((COVER_LAYOUTS as readonly string[]).includes(s)) return s;
  if (/^(selection|selected|highlight|sorot)$/.test(s)) return "select";
  if (/^(scattered|floating|orbit|workspace|canvas)$/.test(s)) return "scatter";
  return undefined;
}

/**
 * Bring the art layer inside its caps instead of letting the schema drop it.
 *
 * Every art field is tolerant (`.catch`), so a note two characters over its cap does not
 * fail the deck — it silently loses the whole annotations array, which is the part of the
 * slide this style depends on. Clamping here keeps the note, a little shorter.
 */
function repairArt(s: any): void {
  if (s.art === undefined) return;
  if (!s.art || typeof s.art !== "object" || Array.isArray(s.art)) {
    delete s.art;
    return;
  }
  const a = s.art;
  if (Array.isArray(a.annotations)) {
    a.annotations = a.annotations
      .filter((n: any) => n && typeof n === "object" && typeof n.text === "string" && n.text.trim())
      .slice(0, 2)
      .map((n: any) => ({ text: clampWords(n.text, 60), style: annotationStyle(n.style), at: annotationCorner(n.at) }));
  } else if (a.annotations !== undefined) {
    delete a.annotations;
  }
  if (a.overlay && typeof a.overlay === "object" && typeof a.overlay.title === "string") {
    const o = a.overlay;
    a.overlay = {
      kicker: clampWords(o.kicker, 48),
      title: clampWords(o.title, 40),
      body: clampWords(o.body, 110),
      chips: Array.isArray(o.chips)
        ? o.chips.map((c: unknown) => clampWords(c, 24)).filter(Boolean).slice(0, 3)
        : undefined,
    };
  } else if (a.overlay !== undefined) {
    delete a.overlay;
  }
  a.statement = clampWords(a.statement, 100);
  a.tag = clampWords(stripMarkdown(a.tag), 40);
  if (Array.isArray(a.labels)) {
    a.labels = a.labels.map((l: unknown) => clampWords(stripMarkdown(l), 20)).filter(Boolean).slice(0, 5);
  } else if (typeof a.labels === "string") {
    a.labels = a.labels.split(/[,;|]/).map((l: string) => clampWords(l, 20)).filter(Boolean).slice(0, 5);
  } else if (a.labels !== undefined) delete a.labels;
  a.footnote = clampWords(stripMarkdown(a.footnote), 60)?.replace(/^\*+\s*/, "");
  a.link = clampWords(a.link, 48);
  if (Array.isArray(a.props)) {
    a.props = a.props
      .map((pr: any) => {
        if (typeof pr === "string") return { kind: "tag", text: pr };
        if (!pr || typeof pr !== "object") return undefined;
        const text = clampWords(stripMarkdown(pr.text ?? pr.label ?? pr.title ?? pr.value), 60);
        if (!text) return undefined;
        return { kind: propKind(pr.kind ?? pr.type), text, by: clampWords(pr.by ?? pr.author ?? pr.caption, 20), icon: typeof pr.icon === "string" ? pr.icon : undefined };
      })
      .filter(Boolean)
      .slice(0, 6);
  } else if (a.props !== undefined) delete a.props;
  if (typeof a.ghost === "string") a.ghost = a.ghost.trim().slice(0, 5);
  else if (typeof a.ghost === "number") a.ghost = String(a.ghost).slice(0, 5);
  if (typeof a.ribbon === "string") a.ribbon = /^(true|yes|ya)$/i.test(a.ribbon);
}

/* ── Mockup shape ─────────────────────────────────────────────────────────────────
 * A model writes the right content in the wrong shape more often than it writes the wrong
 * content: the brief's own notation leaks in ("chips:" for a chips mockup's items, "DataTable"
 * for the type), a list of objects arrives as a list of strings, a checklist item arrives as
 * { text }. Each of those failed the schema and cost the slide its visual — in a scoped
 * revision silently, the old mockup kept and the request reported as done. These tables
 * bring the common variants to the schema's shape before validation. */

/** "DataTable", "command-list", "Latency Comparison" → the schema's type names. */
const TYPE_ALIASES: Record<string, string> = {
  latencycomparison: "latencycomp",
  latency: "latencycomp",
  benchmark: "latencycomp",
  mythvsfact: "mythfact",
  mitosfakta: "mythfact",
  table: "datatable",
  dodont: "datatable",
  example: "chips",
  examples: "chips",
  tokens: "chips",
  tags: "chips",
  website: "site",
  landingpage: "site",
  mistakes: "pitfalls",
  kesalahan: "pitfalls",
  tree: "foldertree",
  filetree: "foldertree",
  code: "terminal",
  codeblock: "terminal",
  prompt: "promptcard",
  stat: "bigstat",
  number: "bigstat",
};

function mockupTypeName(v: unknown): unknown {
  if (typeof v !== "string") return v;
  const k = v.toLowerCase().replace(/[^a-z]/g, "");
  return TYPE_ALIASES[k] ?? k;
}

const textOf = (v: unknown, keys = ["text", "label", "title", "name", "value", "item"]): string | undefined => {
  if (typeof v === "string") return v;
  if (v && typeof v === "object") {
    for (const k of keys) if (typeof (v as any)[k] === "string") return (v as any)[k];
  }
  return undefined;
};

interface ListShape {
  key: string;
  aliases: string[];
  /** The items are plain strings. */
  strings?: boolean;
  /** A bare string, when the items are objects. */
  fromString?: (s: string) => Record<string, unknown>;
  /** Canonical item field ← the names a model uses for it. */
  fields?: Record<string, string[]>;
}

const LIST_SHAPES: Record<string, ListShape[]> = {
  chips: [{ key: "items", aliases: ["chips", "tokens", "examples", "tags", "list"], fromString: (t) => ({ text: t }), fields: { text: ["label", "name", "title", "value", "token"] } }],
  pitfalls: [{ key: "items", aliases: ["mistakes", "pitfalls", "errors", "list"], fromString: (t) => ({ text: t }), fields: { text: ["label", "title", "mistake"], level: ["severity", "priority"] } }],
  checklist: [{ key: "items", aliases: ["list", "points", "checks"], strings: true }],
  steps: [{ key: "items", aliases: ["steps", "list"], fromString: (t) => ({ title: t, body: "" }), fields: { title: ["name", "label", "step"], body: ["description", "desc", "text", "detail"] } }],
  flow: [{ key: "steps", aliases: ["nodes", "items"], fromString: (t) => ({ label: t }), fields: { label: ["text", "name", "title"] } }],
  concept: [{ key: "children", aliases: ["items", "nodes", "parts"], strings: true }],
  hub: [{ key: "tools", aliases: ["items", "nodes"], fromString: (t) => ({ icon: "sparkles", label: t }), fields: { label: ["text", "name", "title"] } }],
  browser: [{ key: "cards", aliases: ["stats", "metrics", "items"], fields: { label: ["name", "title"], value: ["text", "stat"] } }],
  datatable: [{ key: "rows", aliases: ["items"], fields: { no: ["bad", "dont", "jangan", "wrong", "myth", "before"], ok: ["good", "do", "lakukan", "right", "fact", "after"] } }],
  commandlist: [{ key: "rows", aliases: ["commands", "items"], fields: { cmd: ["command", "name"], desc: ["description", "text", "label"] } }],
  eventqueue: [{ key: "events", aliases: ["messages", "items"], strings: true }],
  gitbranch: [{ key: "main", aliases: ["commits"], strings: true }],
  architecture: [{ key: "nodes", aliases: ["servers", "items"], strings: true }],
  statemachine: [
    { key: "states", aliases: ["items"], fromString: (t) => ({ name: t }), fields: { name: ["label", "text", "title"] } },
    { key: "transitions", aliases: ["edges"], strings: true },
  ],
  decision: [{ key: "options", aliases: ["choices", "items"], fields: { name: ["title", "label", "option"], when: ["description", "condition", "text", "desc"] } }],
  latencycomp: [{ key: "items", aliases: ["bars", "rows"], fields: { label: ["name", "title"], value: ["time", "latency"] } }],
  terminal: [{ key: "lines", aliases: ["code"], fromString: (t) => ({ text: t }) }],
  foldertree: [{ key: "lines", aliases: ["files", "tree"], fromString: (t) => ({ text: t }) }],
  config: [{ key: "lines", aliases: ["entries", "items"], fields: { key: ["name"], val: ["value"] } }],
  commandpalette: [{ key: "rows", aliases: ["items", "actions"], fromString: (t) => ({ icon: "sparkles", label: t }), fields: { label: ["text", "name", "title"] } }],
  site: [
    { key: "nav", aliases: ["links", "menu"], strings: true },
    { key: "cards", aliases: ["features"], fromString: (t) => ({ title: t }), fields: { title: ["name", "label"], body: ["description", "text", "desc"] } },
  ],
};

/** Scalar fields a model names differently: canonical ← aliases. */
const FIELD_ALIASES: Record<string, Record<string, string[]>> = {
  site: { name: ["title", "brand"], tagline: ["description", "subtitle", "hero"], cta: ["button"] },
  chips: { label: ["title", "heading"] },
};

const LEVELS: Record<string, "low" | "mid" | "high"> = {
  high: "high", tinggi: "high", kritis: "high", critical: "high", severe: "high", berat: "high",
  mid: "mid", medium: "mid", sedang: "mid", moderate: "mid",
  low: "low", rendah: "low", minor: "low", ringan: "low",
};

export function normalizeMockupShape(m: any): void {
  if (!m || typeof m !== "object") return;
  m.type = mockupTypeName(m.type);
  for (const [canonical, aliases] of Object.entries(FIELD_ALIASES[m.type] ?? {})) {
    if (m[canonical] !== undefined) continue;
    const from = aliases.find((a) => typeof m[a] === "string");
    if (from) m[canonical] = m[from];
  }
  for (const shape of LIST_SHAPES[m.type] ?? []) {
    if (!Array.isArray(m[shape.key])) {
      const from = shape.aliases.find((a) => Array.isArray(m[a]));
      if (from) m[shape.key] = m[from];
    }
    if (!Array.isArray(m[shape.key])) continue;
    m[shape.key] = m[shape.key].map((item: any) => {
      if (shape.strings) return textOf(item) ?? item;
      if (typeof item === "string") return shape.fromString ? shape.fromString(item) : item;
      if (item && typeof item === "object" && shape.fields) {
        for (const [canonical, aliases] of Object.entries(shape.fields)) {
          if (item[canonical] !== undefined) continue;
          const from = aliases.find((a) => item[a] !== undefined);
          if (from) item[canonical] = item[from];
        }
      }
      return item;
    });
  }
  if (m.type === "pitfalls" && Array.isArray(m.items)) {
    for (const it of m.items) {
      if (it && typeof it === "object" && typeof it.level === "string") {
        const lv = LEVELS[it.level.toLowerCase().trim()];
        if (lv) it.level = lv;
        else delete it.level;
      }
    }
  }
}

/** Return a schema-valid mockup, or `undefined` to drop it (falls back to card). */
function repairMockup(m: any): any | undefined {
  if (!m || typeof m !== "object") return undefined;
  stripDashesDeep(m);
  normalizeMockupShape(m);
  const spec = MOCKUP_ARRAY_MAX[m.type];
  if (spec && Array.isArray(m[spec.key]) && m[spec.key].length > spec.max) {
    m[spec.key] = m[spec.key].slice(0, spec.max);
  }
  const before = structuredClone(m);
  const fixed = repairWithSchema(mockupSchema, m);
  if (!fixed) {
    // Say what was wrong: a dropped mockup used to leave only "unusable" in the log.
    const issues = mockupSchema.safeParse(before).error?.issues.slice(0, 3).map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
    console.warn(`[repair] dropped a "${String(m.type)}" mockup — ${issues?.join("; ") ?? "unknown"}`);
  }
  return fixed;
}

/**
 * Recover a cover anchor the model meant but could not express.
 *
 * Two shapes turn up whenever someone asks for an illustration on the cover, and both
 * used to end as an empty box. A cover carries `hook` and has no `mockup` field at all,
 * so a model reaching for the vocabulary it knows from point slides puts the illustration
 * under `mockup`, where zod strips it silently. And an illustration hook with no slugs
 * fails `.min(1)`, which drops the hook entirely and discards the request.
 *
 * Both are repaired towards what was asked rather than away from it: the mockup is folded
 * into a hook, and an empty slug list is filled with the fallback. The user sees an
 * illustration — the fallback one if the model named nothing usable, but an illustration.
 */
function repairCoverHook(s: any): void {
  // Illustration written as a point-slide mockup: the right intent, the wrong field.
  if (!s.hook && s.mockup?.type === "illustration") {
    s.hook = { kind: "illustration", ...s.mockup };
    delete s.hook.type;
  }
  // A cover has no mockup field; leaving it would only confuse the next reader.
  if (s.mockup !== undefined) delete s.mockup;

  if (!s.hook || s.hook.kind !== "illustration") return;

  const h = s.hook;
  const named: string[] = [
    ...(Array.isArray(h.illustrationSlugs) ? h.illustrationSlugs : []),
    h.illustrationSlug,
    h.slug,
  ].filter((v: unknown): v is string => typeof v === "string" && v.trim() !== "");

  delete h.illustrationSlug;
  delete h.slug;
  h.illustrationSlugs = named.length ? named.slice(0, 2) : [FALLBACK_ILLUSTRATION];
  if (!named.length) {
    console.warn("[cover-hook] illustration asked for with no slug — using the fallback.");
  }
}

/** Fixed shape from the prompt: "fyp" first, "vourdev" last, five in total. */
const HASHTAG_FLOOR = ["fyp", "backend", "coding", "developer", "vourdev"];

/**
 * Bring title/caption/hashtags up to something the schema will accept.
 *
 * These three leave the app verbatim — they are the Instagram and TikTok post
 * itself — so the schema requires them non-empty and requires exactly five tags.
 * Defaulting a missing one to "" or [] (which this used to do) now fails that
 * check, which would turn the salvage path into a second way to lose the deck.
 * Derive from the slides instead: a title taken from the cover is a worse title
 * than the model should have written, but it is a real one, and the deck ships.
 */
function repairPostFields(raw: any): void {
  const slides: any[] = Array.isArray(raw.slides) ? raw.slides : [];
  const cover = slides.find((s) => s?.role === "cover") ?? slides[0];

  if (typeof raw.title !== "string" || !raw.title.trim()) {
    raw.title = clampStr(cover?.headline || cover?.eyebrow || "Carousel @vourdev", 90);
  } else if (raw.title.length > 90) {
    // An over-long title used to fail the final parse and with it the whole deck.
    raw.title = clampWords(raw.title, 90) ?? clampStr(raw.title, 90);
  }
  if (typeof raw.caption === "string" && raw.caption.length > 2200) {
    raw.caption = raw.caption.slice(0, 2200).replace(/\s+\S*$/, "");
  }

  if (typeof raw.caption !== "string" || !raw.caption.trim()) {
    const hook = cover?.lede || cover?.headline || raw.title;
    raw.caption = `${hook}\n\nSimpan biar nggak keulang di project lu.`;
  }

  const tags: string[] = Array.isArray(raw.hashtags)
    ? raw.hashtags.filter((h: unknown): h is string => typeof h === "string" && h.trim() !== "")
    : [];
  // Keep what the model gave (deduped, "#"-stripped), then pad and trim to five.
  const seen = new Set<string>();
  const cleaned = tags
    .map((h) => h.trim().replace(/^#+/, "").replace(/\s+/g, "").toLowerCase().slice(0, 30))
    .filter((h) => h && !seen.has(h) && seen.add(h));
  for (const filler of HASHTAG_FLOOR) {
    if (cleaned.length >= 5) break;
    if (!seen.has(filler)) {
      cleaned.push(filler);
      seen.add(filler);
    }
  }
  raw.hashtags = cleaned.slice(0, 5);
}

/**
 * The per-slide half of `repairSlidePlan`, on its own so the scoped revision path can
 * use it too.
 *
 * It could not before, and that asymmetry was a real failure: generation and whole-plan
 * revision both parse through `repairSlidePlan`, while a scoped revision — the path every
 * chat revision takes — went straight to `slidePatchSchema.parse`. So a mockup that came
 * back one field short threw and lost the whole turn, where the same output would have
 * been salvaged on any other path. Measured against the live model on 25 Aug 2026: a
 * revision to a typed mockup died with `expected string, received undefined`.
 */
export function repairSlide(s: any): void {
  if (!s || typeof s !== "object") return;
  if (typeof s.headline === "string") {
    const fixed = hoistAccentMarkdown(s.headline, s.accentWord);
    s.headline = fixed.headline;
    if (fixed.accentWord !== undefined) s.accentWord = fixed.accentWord;
  }
  // Cut at a word boundary: a headline clipped to "…bikin lam" reads as a typo on a slide
  // whose type is 120px tall. Copy with no accent channel loses any stray `**`.
  s.headline = typeof s.headline === "string" ? clampWords(s.headline, 90) ?? s.headline : s.headline;
  s.eyebrow = typeof s.eyebrow === "string" ? clampWords(stripMarkdown(s.eyebrow), 40) ?? "" : s.eyebrow;
  s.lede = typeof s.lede === "string" ? clampWords(stripMarkdown(s.lede), 140) : s.lede;
  s.body = typeof s.body === "string" ? clampWords(stripMarkdown(s.body), 160) ?? "" : s.body;
  if (s.role === "point" && s.mockup !== undefined) {
    const fixed = repairMockup(s.mockup);
    if (fixed) s.mockup = fixed;
    else delete s.mockup; // fall back to auto-card in resolveMockup
  }
  // Drop an invented layout name rather than pinning it to "standard": an absent
  // layout is a signal the renderer acts on (it rotates one in), whereas writing
  // "standard" here is an instruction to stay flat. Coercing every miss to
  // "standard" made the model's silence indistinguishable from a real choice.
  if (s.role === "point" && s.layout !== undefined) {
    const named = pointLayoutName(s.layout);
    if (named) s.layout = named;
    else delete s.layout;
  }
  if (s.role === "cover" && s.layout !== undefined) {
    const named = coverLayoutName(s.layout);
    if (named) s.layout = named;
    else delete s.layout;
  }
  repairArt(s);
  // Surface/mockup collision. The prompt asks the model to keep a dark
  // device off a dark slide, but asking is not enforcing: a terminal on an
  // Ink slide is a near-black panel on a near-black canvas. Flip the slide
  // to Paper rather than dropping a mockup the deck needs — the surface is
  // rhythm, the mockup is content.
  if (
    s.role === "point" &&
    s.surface === "ink" &&
    s.mockup &&
    ALWAYS_DARK_MOCKUPS.has(s.mockup.type)
  ) {
    s.surface = "paper";
  }
  if (s.role === "outro" && s.cta && typeof s.cta === "object") {
    s.cta.strong = typeof s.cta.strong === "string" ? clampWords(stripMarkdown(s.cta.strong), 60) ?? "" : s.cta.strong;
    s.cta.sub = typeof s.cta.sub === "string" ? clampWords(stripMarkdown(s.cta.sub), 90) : s.cta.sub;
  }
  if (s.role === "cover") {
    repairCoverHook(s);
    if (s.hook !== undefined) {
      const fixed = repairWithSchema(coverHookSchema, s.hook);
      if (fixed) s.hook = fixed;
      else delete s.hook; // fall back to the hero cover template
    }
  }
}

/**
 * The deck's spine: one cover, first; one outro, last. A model that loses count writes a
 * second closing slide ("UI Bagus Itu Punya Rasa" after "Jangan Biarkan Web Lu Kaku") or
 * opens with a point and puts the cover third; the renderer would draw both outros and a
 * cover mid-deck. The last outro and the first cover are kept, in place; when anything
 * moved, the point counters are renumbered so "04 / 08" still means slide four of eight.
 */
export function repairSpine(slides: any[]): any[] {
  let out = slides.filter((x) => x && typeof x === "object");
  const before = out.map((x) => x.role).join(",");
  const coverAt = out.findIndex((x) => x.role === "cover");
  if (coverAt > 0) out.unshift(...out.splice(coverAt, 1));
  out = out.filter((x, i) => x.role !== "cover" || i === 0);
  const lastOutro = out.map((x) => x.role).lastIndexOf("outro");
  if (lastOutro >= 0) {
    const outro = out[lastOutro];
    out = [...out.filter((x) => x.role !== "outro"), outro];
  }
  const moved = out.map((x) => x.role).join(",") !== before;
  out.forEach((x, i) => {
    const counterLike = typeof x.counter === "string" && /^\s*\d+\s*\/\s*\d+\s*$/.test(x.counter);
    if (x.role === "point" && (typeof x.counter !== "string" || (moved && counterLike))) {
      x.counter = `${String(i + 1).padStart(2, "0")} / ${String(out.length).padStart(2, "0")}`;
    }
  });
  return out;
}

export function repairSlidePlan(raw: any): SlidePlan {
  if (raw && typeof raw === "object") {
    repairPostFields(raw);

    if (Array.isArray(raw.slides)) {
      raw.slides = repairSpine(raw.slides).map((s: any) => {
        repairSlide(s);
        // Whatever the targeted repairs did not reach, the schema's own issues can: a
        // slide that still fails is brought inside its limits field by field here, and
        // only one that cannot be is left for the final parse to report.
        if (slideSchema.safeParse(s).success) return s;
        return repairWithSchema(slideSchema, s) ?? s;
      });
    }
  }
  // Whatever is still outside the schema is brought inside it by the schema's own issues
  // before the final parse; genuinely unrecoverable input still throws there.
  if (!slidePlanSchema.safeParse(raw).success) {
    const fixed = repairWithSchema(slidePlanSchema, raw);
    if (fixed) return fixed;
  }
  return slidePlanSchema.parse(raw);
}

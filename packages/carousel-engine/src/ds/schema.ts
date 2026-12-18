import { z } from "zod";
import { normalizeIcon } from "../ds/icons";
import { normalizeIllustration } from "../ds/illustrations";

const cardTone = z.enum(["peach", "stone", "mint", "sky", "pink", "amber"]);

/** Any incoming icon string is coerced to a valid allowlist slug (fallback: sparkles). */
const iconField = z.string().transform(normalizeIcon);

/**
 * Cut copy to `max` characters at a word boundary. The interface layer's fields clamp
 * rather than reject: inside a lenient array a rejected item is dropped, so a chip two
 * words too long would vanish instead of reaching the repair pass that shortens it — and
 * a row of four long chips would leave the slide with no visual at all.
 */
export function clampText(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1);
  const at = cut.lastIndexOf(" ");
  return (at > max * 0.5 ? cut.slice(0, at) : s.slice(0, max)).replace(/[,;:.\s]+$/, "");
}

/** Required copy, trimmed and clamped to `max`. */
const capped = (max: number) => z.string().trim().min(1).transform((v) => clampText(v, max));
/** Optional copy, trimmed and clamped to `max`; anything that is not a string is dropped. */
const cappedOpt = (max: number) => z.string().trim().transform((v) => clampText(v, max)).optional().catch(undefined);

/**
 * An array whose items are validated one at a time: an item that fails is dropped on its
 * own instead of failing the array, and the array is cut to `max` instead of rejected.
 *
 * The shape a weaker model gets wrong is rarely the whole list — it is one entry with a
 * missing field or a string too long. With a plain `z.array(item).max(n)` that one entry
 * costs every other entry too, which on the art layer means the slide silently loses the
 * part of its design it was built around.
 */
function lenientArray<T extends z.ZodTypeAny>(item: T, max: number) {
  return z
    .array(z.unknown())
    .transform((xs) =>
      xs.flatMap((x) => {
        const r = item.safeParse(x);
        return r.success ? [r.data as z.output<T>] : [];
      }).slice(0, max)
    );
}

/* ── Mockup types ─────────────────────────────────────────────── */

/** Classic InfoCard — icon + title + body on a colored card */
const mockupCard = z.object({
  type: z.literal("card"),
  icon: iconField,
  title: z.string().max(50),
  body: z.string().max(120),
  tone: cardTone,
});

/** Mac-style terminal window with syntax-highlighted lines */
const mockupTerminal = z.object({
  type: z.literal("terminal"),
  filename: z.string().max(40),
  lines: z
    .array(
      z.object({
        text: z.string().max(60),
        style: z.enum(["plain", "key", "val", "kw", "cmt", "num"]).default("plain"),
      })
    )
    .max(8),
});

/** Two-panel comparison: loser (stone) vs winner (peach) */
const mockupComparison = z.object({
  type: z.literal("comparison"),
  loserLabel: z.string().max(40),
  loserLine: z.string().max(70),
  winnerLabel: z.string().max(40),
  winnerLine: z.string().max(70),
  winnerRationale: z.string().max(100).optional(),
});

/** Numbered step cards (2–4 steps) — for solution/tutorial slides */
const mockupSteps = z.object({
  type: z.literal("steps"),
  items: z
    .array(z.object({ title: z.string().max(40), body: z.string().max(70) }))
    .min(2)
    .max(4),
});

/** Dark callout banner with icon — for key takeaways/warnings */
const mockupCallout = z.object({
  type: z.literal("callout"),
  icon: iconField,
  text: z.string().max(120),
});

/** Big editorial metric — one standout number */
const mockupBigstat = z.object({
  type: z.literal("bigstat"),
  number: z.string().max(10),
  unit: z.string().max(30).optional(),
  caption: z.string().max(90),
});

/** Flow chain — sequential nodes joined by arrows (pipelines/sequences) */
/** One row, three nodes. See compressFlowSteps. */
export const FLOW_MAX_STEPS = 3;

/**
 * Squeeze a chain down to what one row can hold, without dropping its payoff.
 *
 * `.diag-flow` is `flex-wrap: wrap`, so a 4th node does not overflow — it lands on a
 * second row under the third, opening with its own arrow. That reads as a BRANCH: the
 * deck shipped "Next.js Webhook → Redis Queue → Worker Process" with "→ n8n Trigger"
 * beneath it, which looks like Redis Queue fanning out to two destinations. The data was
 * a plain linear chain the whole time; the wrap invented the fork.
 *
 * Every flow slide in the history came back with exactly four steps — 4 of 4 — so this
 * is the normal output, not an edge case.
 *
 * Trimming is first · pivot · last rather than `slice(0, 3)`. A chain's last node is its
 * conclusion ("n8n Trigger" is the point of putting a queue in front of it), and slicing
 * from the end deletes exactly that. The pivot is the step the model marked `focus`, or
 * the first middle step when it marked none. No copy is invented: every surviving label
 * is one the model wrote.
 */
export function compressFlowSteps<T extends { label: string; focus?: boolean }>(
  steps: T[]
): T[] {
  if (steps.length <= FLOW_MAX_STEPS) return steps;
  const middle = steps.slice(1, -1);
  const pivot = middle.find((s) => s.focus) ?? middle[0];
  return [steps[0], pivot, steps[steps.length - 1]];
}

/**
 * Sequential chain — 2–3 nodes, LINEAR.
 *
 * Linearity is not validated because it cannot be violated: `steps` is a flat array, so
 * there is no way for a node to carry a second destination. Anything that looked like a
 * branch was the row wrapping (see compressFlowSteps).
 *
 * Capped by transform rather than `.max()` for the same reason as mockupConcept: a fifth
 * step should cost the model its fourth node, not the whole deck, and the carousels
 * history holds plans written when the cap was 5.
 */
const mockupFlow = z.object({
  type: z.literal("flow"),
  steps: z
    .array(z.object({ label: z.string().max(24), focus: z.boolean().optional() }))
    .min(2)
    .transform(compressFlowSteps),
  note: z.string().max(90).optional(),
});

/** Concept hub — parent node → 3–4 child pills (term glossaries) */
/**
 * Parent term broken into sub-concepts.
 *
 * Capped at 3 children by slicing rather than by `.max()`: a 4th child makes the row
 * too dense to read at 1080px, but rejecting the plan over it would throw away an
 * otherwise good deck — and would break re-parsing the older plans in the carousels
 * history table, which were generated when the cap was 4.
 */
const mockupConcept = z.object({
  type: z.literal("concept"),
  parent: z.string().max(20),
  children: z
    .array(z.string().max(18))
    .min(2)
    .transform((c) => c.slice(0, 3)),
  note: z.string().max(90).optional(),
});

/** Icon hub — center node → 3–4 tool icons via dashed arrows */
const mockupHub = z.object({
  type: z.literal("hub"),
  center: z.string().max(20),
  tools: z
    .array(z.object({ icon: iconField, label: z.string().max(16) }))
    .min(2)
    .max(4),
  note: z.string().max(90).optional(),
});

/** Recap checklist — 3–6 ticked items */
const mockupChecklist = z.object({
  type: z.literal("checklist"),
  items: z.array(z.string().max(48)).min(2).max(6),
  note: z.string().max(90).optional(),
});

/** Browser window — product mockup: url bar + 2–4 stat cards (dashboard look) */
const mockupBrowser = z.object({
  type: z.literal("browser"),
  url: z.string().max(40),
  cards: z
    .array(z.object({ label: z.string().max(24), value: z.string().max(16) }))
    .min(2)
    .max(4),
  note: z.string().max(90).optional(),
});

/** Quote inset — editorial pull-quote (EB Garamond) with optional attribution */
const mockupQuote = z.object({
  type: z.literal("quote"),
  quote: z.string().max(180),
  author: z.string().max(40).optional(),
});

/** Data table — ✗/✓ two-column comparison (2–4 rows): "jangan / lakukan" */
const mockupDataTable = z.object({
  type: z.literal("datatable"),
  noLabel: z.string().max(20).default("Jangan"),
  okLabel: z.string().max(20).default("Lakukan"),
  rows: z
    .array(z.object({ no: z.string().max(50), ok: z.string().max(50) }))
    .min(2)
    .max(4),
});

/** Command list — mono `cmd → desc` rows (2–6): CLI menus, shortcut lists */
const mockupCommandList = z.object({
  type: z.literal("commandlist"),
  rows: z
    .array(z.object({ cmd: z.string().max(24), desc: z.string().max(48) }))
    .min(2)
    .max(6),
  note: z.string().max(90).optional(),
});

/** Timeline — two dated cards side-by-side (then / now, dulu / sekarang) */
const mockupTimeline = z.object({
  type: z.literal("timeline"),
  oldLabel: z.string().max(20),
  oldTitle: z.string().max(30),
  oldBody: z.string().max(90),
  newLabel: z.string().max(20),
  newTitle: z.string().max(30),
  newBody: z.string().max(90),
});

/** Prompt card — a copy-paste AI prompt in a bordered mono block */
const mockupPromptcard = z.object({
  type: z.literal("promptcard"),
  label: z.string().max(20).default("COPY THIS"),
  body: z.string().max(180),
});

/** Folder tree — mono directory listing (3–8 rows), one active row in the brand accent */
const mockupFolderTree = z.object({
  type: z.literal("foldertree"),
  lines: z
    .array(z.object({ text: z.string().max(48), active: z.boolean().optional() }))
    .min(3)
    .max(8),
});

/** Command palette — Cmd+K menu on an Ink surface: query + 2–5 icon rows */
const mockupCommandPalette = z.object({
  type: z.literal("commandpalette"),
  query: z.string().max(30),
  rows: z
    .array(
      z.object({ icon: iconField, label: z.string().max(40), active: z.boolean().optional() })
    )
    .min(2)
    .max(5),
});

/** Database — two related tables (schema/ERD), each 2–4 typed columns + relation glyph */
const mockupDatabase = z.object({
  type: z.literal("database"),
  tables: z
    .array(
      z.object({
        name: z.string().max(20),
        rows: z
          .array(z.object({ col: z.string().max(16), type: z.string().max(8) }))
          .min(2)
          .max(4),
      })
    )
    .length(2),
  relation: z.string().max(12).default("1 ─< ∞"),
});

/** Git branch — fixed 2-branch SVG diagram (feature branch + merge back to main) */
const mockupGitBranch = z.object({
  type: z.literal("gitbranch"),
  main: z.array(z.string().max(16)).min(2).max(6),
  branch: z.object({ name: z.string().max(16), at: z.number().int().min(0) }),
  mergeLabel: z.string().max(12).default("merge"),
});

/**
 * Illustration — unDraw editorial SVG for abstract concepts / analogies.
 *
 * The model's entire vocabulary here is: which slugs, and how many. Colour, size,
 * spacing and surface variant are resolved by the renderer — there is deliberately no
 * field to override any of them, because a model-supplied colour cannot be re-scoped
 * per surface the way a CSS token can (see the surface-token note in
 * carousel-css-extra.ts). Capped at 2: the content column is 920px wide, so two items
 * plus the 28px gap already fill it at 446px each — a third would have to shrink below
 * the width where an unDraw drawing stays readable.
 */
const mockupIllustration = z.object({
  type: z.literal("illustration"),
  illustrationSlugs: z
    .array(z.string().transform(normalizeIllustration))
    .min(1)
    .max(2),
  caption: z.string().max(90).optional(),
});

/**
 * Accept the pre-array shape ({ illustrationSlug, illustrationSlug2 }) and fold it into
 * illustrationSlugs. Plans are persisted in the carousels history table and re-parsed on
 * load, so dropping the old keys outright would break every deck already saved. It also
 * absorbs a model that still emits the old field names from a stale prompt.
 */
function migrateLegacyIllustration(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const m = raw as Record<string, unknown>;
  if (m.type !== "illustration" || Array.isArray(m.illustrationSlugs)) return raw;
  const legacy = [m.illustrationSlug, m.illustrationSlug2].filter(
    (s): s is string => typeof s === "string" && s.trim() !== ""
  );
  if (!legacy.length) return raw;
  const rest: Record<string, unknown> = { ...m };
  delete rest.illustrationSlug;
  delete rest.illustrationSlug2;
  return { ...rest, illustrationSlugs: legacy };
}

export const screenshotBriefSchema = z.object({
  source: z.string().max(120),
  mustShow: z.string().max(160),
  mustHide: z.string().max(160),
  cropRatio: z.string().default("4:5"),
});

export const screenshotImageSchema = z.object({
  dataUrl: z.string(),
  uploadedAt: z.string(),
});

/** Screenshot evidence — real case study / incident screenshot */
const mockupScreenshot = z.object({
  type: z.literal("screenshot"),
  screenshotBrief: screenshotBriefSchema.optional(),
  screenshotImage: screenshotImageSchema.optional(),
  evidenceStatus: z.enum(["pending", "captured", "fallback_used"]).default("pending"),
});

/**
 * Custom — structural escape hatch for content that fits none of the built-in mockups.
 *
 * There is no `css` field and no styling channel of any kind: whatever HTML arrives is
 * run through sanitizeCustomHtml at render time, which strips <style>, inline style=,
 * presentational attributes, and every class outside CUSTOM_CLASS_WHITELIST. Structure
 * and copy are the model's; appearance is the design system's.
 */
const mockupCustom = z.object({
  type: z.literal("custom"),
  html: z.string().max(8000),
});

const mockupApiRequest = z.object({
  type: z.literal("apirequest"),
  method: z.enum(["GET", "POST", "PUT", "DELETE", "PATCH"]).default("GET"),
  url: z.string().max(60),
  status: z.string().max(20).default("200 OK"),
  headers: z.array(z.object({ key: z.string().max(24), value: z.string().max(36) })).max(3).optional(),
  responseBody: z.string().max(300),
});

const mockupEventQueue = z.object({
  type: z.literal("eventqueue"),
  producer: z.string().max(24),
  topicName: z.string().max(24),
  events: z.array(z.string().max(32)).min(2).max(4),
  consumer: z.string().max(24),
});

const mockupLatencyComp = z.object({
  type: z.literal("latencycomp"),
  items: z.array(
    z.object({
      label: z.string().max(24),
      value: z.string().max(16),
      percentage: z.number().min(5).max(100),
      highlight: z.boolean().optional(),
    })
  ).min(2).max(3),
  note: z.string().max(90).optional(),
});

const mockupConfig = z.object({
  type: z.literal("config"),
  filename: z.string().max(40),
  lines: z.array(
    z.object({
      key: z.string().max(24),
      val: z.string().max(48),
      comment: z.string().max(48).optional(),
    })
  ).min(2).max(6),
});

const mockupStateMachine = z.object({
  type: z.literal("statemachine"),
  states: z.array(
    z.object({
      name: z.string().max(16),
      status: z.enum(["active", "passed", "pending"]).default("pending"),
    })
  ).min(2).max(4),
  transitions: z.array(z.string().max(20)).max(3),
});

const mockupArchitecture = z.object({
  type: z.literal("architecture"),
  title: z.string().max(30).optional(),
  client: z.string().max(20).default("Client"),
  router: z.string().max(20).default("Load Balancer"),
  nodes: z.array(z.string().max(20)).min(2).max(3),
});

/**
 * Decision guide — 2-3 options, each with the condition that selects it.
 *
 * `.optional()` on `question`, not `.default()`: a default makes the field REQUIRED on
 * the inferred output type, which breaks every `Mockup` literal that omits it. The
 * renderer supplies the fallback.
 *
 * The deliberate omission is any notion of a winner. The three existing comparison
 * mockups all declare one — comparison paints loser/winner, datatable is jangan/lakukan,
 * timeline is dulu/sekarang — and the "kapan pakai yang mana" deck has no winner to
 * declare. Three options are allowed because the real decks need three ("/24, /29 dan
 * /30"); nothing else in the catalogue can hold a third.
 */
const mockupDecision = z.object({
  type: z.literal("decision"),
  question: z.string().max(60).optional(),
  options: z
    .array(
      z.object({
        name: z.string().max(22),
        when: z.string().max(80),
        tag: z.string().max(14).optional(),
      })
    )
    .min(2)
    .max(3),
  note: z.string().max(90).optional(),
});

/** Myth/fact — a misconception, its correction, and optionally why it matters. */
const mockupMythFact = z.object({
  type: z.literal("mythfact"),
  myth: z.string().max(90),
  fact: z.string().max(90),
  because: z.string().max(110).optional(),
});

/**
 * Pitfalls — 3-5 numbered mistakes or warning signs, optionally graded.
 *
 * Numbered rather than ticked: this is the "N Kesalahan" shape, and `checklist` marks
 * every row with a ✓, which against a mistake reads as "done".
 */
const mockupPitfalls = z.object({
  type: z.literal("pitfalls"),
  items: z
    .array(
      z.object({
        text: z.string().max(64),
        level: z.enum(["low", "mid", "high"]).optional(),
      })
    )
    .min(3)
    .max(5),
  note: z.string().max(90).optional(),
});

/**
 * Example chips — "Contoh:" and a row of two to four outlined chips, each a short token
 * with an icon: `Primary-Color`, `Spacing-16`, `Heading-Lg`. For a definition or a step
 * whose proof is a handful of concrete names rather than a diagram; the `step`
 * composition is built around it.
 */
const mockupChips = z.object({
  type: z.literal("chips"),
  label: cappedOpt(24),
  items: lenientArray(
    z.object({
      text: capped(28),
      icon: iconField.optional().catch(undefined),
    }),
    4
  ).refine((xs) => xs.length > 0, "chips needs at least one item"),
});

/**
 * A website, drawn: a browser window around a landing page — nav, a hero line, a call to
 * action and up to three feature cards — built from the site's own words. For a slide
 * that presents a tool, a library or a resource by its site; the `showcase` composition
 * sets it as a window that runs off the bottom of the slide, the way a screenshot of a
 * long page is shown.
 */
const mockupSite = z.object({
  type: z.literal("site"),
  url: capped(48),
  name: capped(28),
  tagline: cappedOpt(90),
  nav: lenientArray(capped(14), 4).optional().catch(undefined),
  cta: cappedOpt(20),
  cards: lenientArray(
    z.object({
      title: capped(28),
      body: cappedOpt(70),
    }),
    3
  ).optional().catch(undefined),
});

const mockupUnion = z.discriminatedUnion("type", [
  mockupCard,
  mockupTerminal,
  mockupComparison,
  mockupSteps,
  mockupCallout,
  mockupBigstat,
  mockupFlow,
  mockupConcept,
  mockupHub,
  mockupChecklist,
  mockupBrowser,
  mockupQuote,
  mockupDataTable,
  mockupCommandList,
  mockupTimeline,
  mockupPromptcard,
  mockupFolderTree,
  mockupCommandPalette,
  mockupDatabase,
  mockupGitBranch,
  mockupIllustration,
  mockupScreenshot,
  mockupCustom,
  mockupApiRequest,
  mockupEventQueue,
  mockupLatencyComp,
  mockupConfig,
  mockupStateMachine,
  mockupArchitecture,
  mockupDecision,
  mockupMythFact,
  mockupPitfalls,
  mockupChips,
  mockupSite,
]);

export const mockupSchema = z.preprocess(migrateLegacyIllustration, mockupUnion);

/**
 * Every mockup type, derived from the union rather than written out beside it.
 *
 * The prompts have to show the model what it may choose from, and a hand-kept copy of
 * this list is a copy that goes stale — which it did: the revision prompts listed one
 * type out of thirty-two, so a chat asking to "ganti mockup jadi timeline" was answered
 * from memory rather than from a menu. Deriving it means adding a mockup to the union
 * puts it in front of the model on the next build.
 */
export const MOCKUP_TYPES = mockupUnion.options.map(
  (o) => o.shape.type.value
) as readonly string[];

export type Mockup = z.infer<typeof mockupUnion>;

/* ── Cover hook (intro scroll-stopper) ────────────────────────── */

const coverHookDevice = z.object({
  kind: z.literal("device"),
  chrome: z.enum(["browser", "terminal"]).default("browser"),
  label: z.string().max(40).optional(),
  lines: z
    .array(
      z.object({
        text: z.string().max(52),
        style: z.enum(["plain", "key", "val", "kw", "cmt", "num"]).default("plain"),
      })
    )
    .min(1)
    .max(6),
});

// Reserved for Phase 2 (wizard attach-screenshot). Not emitted by the wizard yet.
const coverHookImage = z.object({
  kind: z.literal("image"),
  src: z.string(),
  frame: z.enum(["browser", "phone", "plain"]).default("browser"),
  label: z.string().max(40).optional(),
});

// Same contract as mockupCustom: structure only, no styling channel.
const coverHookCustom = z.object({
  kind: z.literal("custom"),
  html: z.string().max(4000),
});

/** Cover anchor — an ID badge (contrarian "X is not a job title" angle) */
const coverHookBadge = z.object({
  kind: z.literal("badge"),
  eyebrowLine: z.string().max(24).optional(), // renderer falls back to "ID · 2026"
  role: z.string().max(22),
  sub: z.string().max(40).optional(),
  struck: z.boolean().optional(),
});

/** Cover anchor — a NOC status grid, all nodes down (risk) or up (recovered).
 *  .optional() not .default(): .default() makes fields REQUIRED on the inferred
 *  output type (Slide), breaking literals. The renderer supplies fallbacks. */
const coverHookNocGrid = z.object({
  kind: z.literal("nocgrid"),
  cols: z.number().int().min(3).max(6).optional(),
  rows: z.number().int().min(2).max(4).optional(),
  state: z.enum(["down", "up"]).optional(),
  banner: z.string().max(24).optional(),
});

/**
 * Cover anchor — an unDraw illustration, the same vocabulary point slides use.
 *
 * Added 25 Aug 2026 because it was the one thing a cover could not be. Asking for
 * "illustration on the cover" was unsatisfiable by construction: a cover carries `hook`
 * and never `mockup`, and no hook kind held an illustration — so the model either emitted
 * a `mockup` key that zod stripped, or a hook kind that failed the union, and the cover
 * came back with an empty anchor box. Repeating the request could not help, because
 * nothing it could return would have worked.
 *
 * Slugs go through the same normalizer as the mockup, so an invented one lands on the
 * fallback rather than rendering nothing.
 */
const coverHookIllustration = z.object({
  kind: z.literal("illustration"),
  illustrationSlugs: z
    .array(z.string().transform(normalizeIllustration))
    .min(1)
    .max(2),
  caption: z.string().max(90).optional(),
});

/** Cover anchor — a Norman door: pull handle labeled with a contradicting action */
const coverHookDoor = z.object({
  kind: z.literal("door"),
  label: z.string().max(12).optional(), // renderer falls back to "DORONG"
  pull: z.boolean().optional(),
});

export const coverHookSchema = z.discriminatedUnion("kind", [
  coverHookDevice,
  coverHookImage,
  coverHookCustom,
  coverHookBadge,
  coverHookNocGrid,
  coverHookDoor,
  coverHookIllustration,
]);

export type CoverHook = z.infer<typeof coverHookSchema>;

/* ── Art direction (the layer above content) ──────────────────────────────
 * Everything below is optional and every field is tolerant: a malformed value is
 * dropped, never allowed to fail the deck. The model writes the CONTENT of this layer
 * (what an annotation says, what the overlay card holds, which corner a note points
 * from); the renderer owns its GEOMETRY (where a slot sits, how big the type is, how far
 * a panel tilts). A deck written before this layer existed renders exactly as it did. */

/**
 * Where an annotation sits, relative to the slide's visual — not to the canvas.
 *
 * Anchoring to the visual is what lets a note point at something: a corner of the panel
 * moves with the panel whichever composition the slide resolves to, while a canvas
 * coordinate would land on the headline in one composition and on empty paper in another.
 */
export const ANNOTATION_SLOTS = ["top-left", "top-right", "bottom-left", "bottom-right"] as const;

/**
 * A margin note on the visual. "hand" is a handwritten aside in the brand accent with a
 * curved arrow into the panel; "tag" is a small mono label with a leader line, for naming
 * a part ("N+1 QUERY", "CACHE HIT"). Short by construction: it annotates, it does not explain.
 */
const annotationSchema = z.object({
  text: z.string().trim().min(1).max(60),
  style: z.enum(["hand", "tag"]).catch("hand"),
  at: z.enum(ANNOTATION_SLOTS).catch("top-right"),
});
export type Annotation = z.infer<typeof annotationSchema>;

/**
 * A card that overlaps a corner of the visual — the "repo card" laid over the panel.
 *
 * It carries a second, smaller fact about the same thing the visual shows: the name of
 * the tool and what it is, the file the snippet lives in, the result after the fix. Chips
 * are short facts (a language, a version, a number the brief actually states). It never
 * repeats the headline.
 */
const overlaySchema = z.object({
  kicker: z.string().max(48).optional().catch(undefined),
  title: z.string().trim().min(1).max(40),
  body: z.string().max(110).optional().catch(undefined),
  chips: z
    .array(z.string().trim().min(1).max(24))
    .transform((c) => c.slice(0, 3))
    .optional()
    .catch(undefined),
});
export type Overlay = z.infer<typeof overlaySchema>;

/**
 * What a `scatter` cover's floating fragment is. Each is a piece of a workspace drawn
 * around the headline: a review comment, a tooltip being clicked, an app tile, a shell
 * command, an open file, a status pill, a colour swatch.
 */
export const PROP_KINDS = ["comment", "tag", "icon", "code", "file", "status", "swatch"] as const;
export type PropKind = (typeof PROP_KINDS)[number];

/**
 * Art direction for one slide. Arrays are capped by slicing, not by `.max()`, for the
 * same reason as mockupConcept: a third annotation should cost the model that note, not
 * the deck.
 */
export const artSchema = z.object({
  /** Tilt the visual panel in perspective, toward the reader's left or right. */
  tilt: z.enum(["left", "right", "none"]).optional().catch(undefined),
  /** Bookmark ribbon at the top edge — for a ranked or numbered item ("#3 of 10"). */
  ribbon: z.boolean().optional().catch(undefined),
  /** Oversized outlined index behind the copy: "#01", "3", "5x". */
  ghost: z.string().trim().max(5).optional().catch(undefined),
  annotations: z
    .array(annotationSchema)
    .transform((a) => a.slice(0, 2))
    .optional()
    .catch(undefined),
  overlay: overlaySchema.optional().catch(undefined),
  /** One bold closing line under the composition. May mark ONE accent word as **word**. */
  statement: z.string().trim().max(100).optional().catch(undefined),
  /** A short pill label (cover and poster): "TOP 7 TOOLS BULAN INI". */
  tag: z.string().trim().max(40).optional().catch(undefined),
  /**
   * The `select` cover's cluster of tilted labels above the headline: the names a reader
   * might give themselves or the thing ("Engineer", "Product Designer", "visionaries").
   */
  labels: lenientArray(capped(20), 5).optional().catch(undefined),
  /** A footnote the headline points at with an asterisk: "*Data per Juni 2026". */
  footnote: cappedOpt(60),
  /** The address a `showcase` slide links to: "60fps.design", "github.com/x/y". */
  link: cappedOpt(48),
  /** The `scatter` cover's floating workspace fragments. See PROP_KINDS. */
  props: lenientArray(
    z.object({
      kind: z.enum(PROP_KINDS).catch("tag"),
      text: capped(60),
      /** A comment's author; a tile's caption. */
      by: cappedOpt(20),
      icon: iconField.optional().catch(undefined),
    }),
    6
  ).optional().catch(undefined),
});
export type Art = z.infer<typeof artSchema>;
export type ArtProp = NonNullable<Art["props"]>[number];

/**
 * Point-slide compositions. The first four are the original single-column flows; the
 * last four are the poster compositions that carry the art layer (ribbon, ghost index,
 * annotations, overlay card, tilted panel). See resolveLayout for which mockups each can
 * actually hold.
 */
export const POINT_LAYOUTS = [
  "standard",
  "mockup-forward",
  "split-content",
  "note-emphasis",
  "spotlight",
  "blueprint",
  "poster",
  "stage",
  "step",
  "showcase",
] as const;
export type PointLayout = (typeof POINT_LAYOUTS)[number];

/**
 * Cover compositions. "editorial" is the dark Ink cover; "poster" the Paper poster;
 * "select" a centered statement with one word selected as if in an editor, a cluster of
 * tilted labels above it and a mono subtitle; "scatter" a giant centered headline with
 * workspace fragments floating around it.
 */
export const COVER_LAYOUTS = ["editorial", "poster", "select", "scatter"] as const;
export type CoverLayout = (typeof COVER_LAYOUTS)[number];

/* ── Slide types ──────────────────────────────────────────────── */

const coverSlide = z.object({
  role: z.literal("cover"),
  eyebrow: z.string().max(40),
  headline: z.string().max(90),
  accentWord: z.string().optional(),
  lede: z.string().max(140).optional(),
  stamp: z.string().optional(),
  ghostNumeral: z.string().optional(),
  hook: coverHookSchema.optional(),
  /**
   * "editorial" is the dark Ink cover; "poster" is the Paper cover — condensed display
   * headline centered over the hook, crop marks, a pill tag at the foot. Absent keeps the
   * editorial cover, so every stored deck opens the way it always did.
   */
  layout: z.enum(COVER_LAYOUTS).optional().catch(undefined),
  art: artSchema.optional().catch(undefined),
});

const pointSlide = z.object({
  role: z.literal("point"),
  counter: z.string(),
  eyebrow: z.string().max(40),
  headline: z.string().max(90),
  accentWord: z.string().optional(),
  body: z.string().max(160),
  /** Slide surface: "ink" (full dark) for deck rhythm; absent/"paper" = default cream */
  surface: z.enum(["paper", "ink"]).optional(),
  /**
   * Composition template. Absent means "renderer's choice" — NOT "standard".
   *
   * This carried .default("standard"), which made the field impossible to leave unset:
   * every plan came out of parsing with an explicit "standard" on every point slide, so
   * the renderer could not tell a deliberate choice from an omission and the whole deck
   * fell back to one composition. See resolveLayout in render-slide.ts.
   *
   * An unknown name is dropped (renderer's choice) rather than failing the deck: the
   * model improvises here, and a misspelt composition is not worth a retry.
   */
  layout: z.enum(POINT_LAYOUTS).optional().catch(undefined),
  art: artSchema.optional().catch(undefined),
  /** New: rich mockup component (preferred) */
  mockup: mockupSchema.optional(),
  /** Legacy: simple info card (backward compat — used when mockup is absent) */
  card: z
    .object({
      icon: iconField,
      title: z.string().max(50),
      body: z.string().max(120),
      tone: cardTone,
    })
    .optional(),
});

const outroSlide = z.object({
  role: z.literal("outro"),
  eyebrow: z.string().max(40).optional(),
  headline: z.string().max(90),
  accentWord: z.string().optional(),
  body: z.string().max(160).optional(),
  surface: z.enum(["paper", "ink"]).optional(),
  cta: z.object({
    strong: z.string().max(60),
    sub: z.string().max(90).optional(),
  }),
  /** "poster" centers a condensed closing line over the CTA; absent keeps the column. */
  layout: z.enum(["standard", "poster"]).optional().catch(undefined),
  art: artSchema.optional().catch(undefined),
});

export const slideSchema = z.discriminatedUnion("role", [coverSlide, pointSlide, outroSlide]);

export const slidePlanSchema = z.object({
  title: z.string().min(1).max(90),
  caption: z.string().min(1).max(2200),
  hashtags: z.array(z.string().min(1).max(30)).length(5),
  slides: z.array(slideSchema).min(1),
});

export type Slide = z.infer<typeof slideSchema>;
export type SlidePlan = z.infer<typeof slidePlanSchema>;

import { escapeHtml } from "../ds/fill";
import type { Annotation, Art, CoverHook, Mockup, Overlay, PointLayout } from "../ds/schema";
import { ANNOTATION_SLOTS } from "../ds/schema";
import { browserChrome, cursor, displayDomain, GLYPH } from "../ds/ui";

/* ═══ Annotated Editorial — the poster compositions ═══════════════════════════
 *
 * The four original point compositions all stack the same blocks down one column —
 * eyebrow, headline, body, mockup — and differ only in which block goes first. However
 * the model varies its choices, a deck of them reads as one template. The compositions
 * here are built the way an art director builds a page: a headline sized to fill its
 * measure, a visual that can tilt and carry an overlapping card, margin notes that point
 * at the one part of it that matters, and a drafting-paper layer under all of it.
 *
 * Division of labour, same as the rest of lib/ds: the model writes the CONTENT of every
 * piece here (the note, the card, which corner it points from); this file owns GEOMETRY —
 * every size, offset, zoom and angle — so no choice the model makes can push a block off
 * the 1080×1350 canvas. Nothing here runs in the browser: the preview iframe is sandboxed,
 * so every fit decision is made now, from the copy, not measured later. That is why the
 * file carries its own glyph-width and mockup-height estimates.
 */

export const ART_LAYOUTS = new Set<PointLayout>(["spotlight", "blueprint", "poster", "stage", "step", "showcase"]);

export function isArtLayout(layout: string | undefined): layout is PointLayout {
  return layout != null && ART_LAYOUTS.has(layout as PointLayout);
}

/** The canvas's content box: 1080 − 2×80 wide, 1350 − 96 − 80 tall. */
export const CONTENT_W = 920;
export const CONTENT_H = 1174;

/* ── Text measure ──────────────────────────────────────────────────────────────
 * Average advance per character, in em, for each face at the weight it is set in here.
 * Calibrated against the inlined fonts at real sizes (see test/ds/art.test.ts); an
 * estimate that errs a few percent wide only costs one step down the size scale. */

export type Voice = "sans" | "condensed";

export const FACE_EM = {
  sans: 0.6, // Sora 800, sentence case
  condensed: 0.47, // Anton, all caps
  body: 0.52, // Inter 500
  mono: 0.6, // JetBrains Mono — every glyph is 0.6em
  statement: 0.56, // Sora 700
} as const;

/** Rendered line-height of each voice; must match carousel-css-art.ts. */
export const LINE_HEIGHT: Record<Voice, number> = { sans: 1.02, condensed: 0.94 };

/**
 * How many lines `text` wraps to with a given per-character advance, and whether a single
 * word overflows. A proportional face's space is about half a glyph; a mono face's is a
 * whole one, so mono callers pass `spacePx = charPx`. A word wider than the line counts
 * the extra lines it takes when the box breaks it anywhere.
 */
export function wrapCount(text: string, charPx: number, width: number, spacePx = charPx * 0.5) {
  // A column squeezed to nothing still holds a glyph per line; without the floor a
  // non-positive width would never let the break-anywhere arithmetic below terminate.
  const w = Math.max(width, charPx, 1);
  const words = text.replace(/\*\*/g, "").trim().split(/\s+/).filter(Boolean);
  let lines = words.length ? 1 : 0;
  let line = 0;
  let overflow = false;
  for (const word of words) {
    const ww = word.length * charPx;
    if (ww > w) overflow = true;
    if (line === 0) line = ww;
    else if (line + spacePx + ww <= w) line += spacePx + ww;
    else {
      lines++;
      line = ww;
    }
    if (line > w) {
      const extra = Math.ceil(line / w) - 1;
      lines += extra;
      line -= extra * w;
    }
  }
  return { lines, overflow };
}

/** Kept for the headline tests: wrap at a display size in a voice. */
export function wrapLines(text: string, voice: Voice, size: number, width: number) {
  return wrapCount(text, FACE_EM[voice] * size, width);
}

/** Height of a block of running text. */
export function blockHeight(text: string | undefined, face: keyof typeof FACE_EM, px: number, lh: number, width: number): number {
  if (!text?.trim()) return 0;
  return wrapCount(text, FACE_EM[face] * px, width).lines * px * lh;
}

/* ── Headline fitting ────────────────────────────────────────────────────────── */

const SIZES: Record<Voice, number[]> = {
  sans: [128, 120, 112, 104, 96, 88, 80, 72, 64, 56],
  condensed: [220, 200, 184, 168, 152, 140, 128, 116, 104, 96, 88, 80],
};

export interface FitBox {
  width: number;
  maxLines: number;
  maxHeight: number;
  maxSize: number;
}

export function fitHeadline(text: string, voice: Voice, box: FitBox): number {
  const sizes = SIZES[voice].filter((s) => s <= box.maxSize);
  for (const size of sizes) {
    const { lines, overflow } = wrapLines(text, voice, size, box.width);
    if (overflow) continue;
    if (lines > box.maxLines) continue;
    if (lines * size * LINE_HEIGHT[voice] > box.maxHeight) continue;
    return size;
  }
  return sizes[sizes.length - 1];
}

/** Like fitHeadline, but null when not even the smallest size fits the box. */
export function fitHeadlineStrict(text: string, voice: Voice, box: FitBox): number | null {
  for (const size of SIZES[voice].filter((s) => s <= box.maxSize)) {
    const { lines, overflow } = wrapLines(text, voice, size, box.width);
    if (overflow || lines > box.maxLines) continue;
    if (lines * size * LINE_HEIGHT[voice] > box.maxHeight) continue;
    return size;
  }
  return null;
}

export function headlineHeight(text: string, voice: Voice, size: number, width: number): number {
  return wrapLines(text, voice, size, width).lines * size * LINE_HEIGHT[voice];
}

/* ── Mockup height ──────────────────────────────────────────────────────────────
 * How tall a mockup lays out at a given natural width, before zoom. Every text-bearing
 * type is modelled from its own CSS — the font, size and line-height of each block, the
 * width its column gets at this natural width, its padding and gaps — with the copy the
 * model actually wrote wrapped at the face's average advance. The constants were fitted
 * against a browser laying out every type at 520-900px with copy from a few words up to
 * the schema caps: each model lands at or above the measured height and within a few
 * percent of it. The drawn diagrams (flow, concept, hub, browser, gitbranch, architecture)
 * do not wrap, so they keep the measured table. Deliberately a little generous: the cost
 * of over-estimating is a visual a few percent smaller than it could be; the cost of
 * under-estimating is a slide that runs off the canvas. */

/** Average advance per character, in em, of the faces the mockups set copy in. */
const EM = {
  inter: 0.57, // Inter 400-600 at 22-32px
  sora: 0.62, // Sora 500-700
  garamond: 0.46, // EB Garamond italic 500, the quote
  catatan: 0.62, // Sora 700 32px, the note panel (a hair wide: its line is 40px tall)
} as const;

/** Lines `text` wraps to in a proportional face; 0 when there is no text. */
function lines(text: string | undefined, px: number, em: number, width: number): number {
  return text?.trim() ? wrapCount(text, px * em, width).lines : 0;
}

/**
 * Lines of mono text. Every glyph and every space is 0.6em, plus any letter-spacing. In a
 * pre-wrap block the leading indentation takes room too, so it counts as glyphs; an empty
 * line in such a block is still a line.
 */
function monoLines(text: string | undefined, px: number, width: number, trackingEm = 0): number {
  if (text == null) return 0;
  const c = px * (0.6 + trackingEm);
  const s = text.replace(/^\s+/, (lead) => "·".repeat(lead.length));
  return Math.max(1, wrapCount(s, c, width, c).lines);
}

const sum = <T,>(xs: readonly T[], f: (x: T) => number) => xs.reduce((n, x) => n + f(x), 0);

/** The note panel ("Catatan"): label tab, then 32px Sora in the full width less its frame. */
const CATATAN_INNER = 67;
const CATATAN_LINE = 40.3;

function noteOf(m: Mockup, natural: number): number {
  if (!("note" in m) || typeof m.note !== "string" || !m.note.trim()) return 0;
  return 128 + CATATAN_LINE * lines(m.note, 32, EM.catatan, natural - CATATAN_INNER);
}

/** The one-line note the drawn diagrams were measured with. */
const NOTE_H = 168;

/**
 * Intrinsic size of each illustration in a rendered mockup, from the `width`/`height` the
 * SVG carries. An illustration lays out at the smaller of the box and that intrinsic
 * width, at its own aspect ratio — so a 697×461 drawing is 461px tall in any box wider
 * than 697px, and a portrait one hits the height cap long before that.
 */
export function illustrationSizes(html: string | undefined): { w: number; h: number }[] {
  if (!html) return [];
  const out: { w: number; h: number }[] = [];
  for (const m of html.matchAll(/class="illus-item"><svg\b([^>]*)>/g)) {
    const w = Number(/\swidth="([\d.]+)"/.exec(m[1])?.[1]);
    const h = Number(/\sheight="([\d.]+)"/.exec(m[1])?.[1]);
    if (w > 0 && h > 0) out.push({ w, h });
  }
  return out;
}

function illustrationHeight(m: Extract<Mockup, { type: "illustration" }>, natural: number, html?: string): number {
  const sizes = illustrationSizes(html);
  const pair = m.illustrationSlugs.length > 1;
  let art: number;
  if (sizes.length === 0) art = pair ? 400 : 470;
  else if (pair) {
    const item = (natural - 28) / 2;
    art = Math.min(400, Math.max(...sizes.map((s) => Math.min(item, s.w) * (s.h / s.w))));
  } else art = Math.min(470, Math.min(natural, sizes[0].w) * (sizes[0].h / sizes[0].w));
  const caption = m.caption?.trim() ? 75 + 40.5 * lines(m.caption, 32, EM.catatan, natural - CATATAN_INNER) : 0;
  return 32 + art + caption;
}

/** Drawn diagrams, measured at natural widths 640/700/860/900 with a one-line note. */
const MEASURED: Partial<Record<Mockup["type"], [number, number, number, number]>> = {
  flow: [232, 232, 232, 232],
  concept: [548, 548, 548, 548],
  hub: [568, 568, 568, 568],
  browser: [645, 645, 645, 645],
  gitbranch: [380, 380, 380, 380],
  screenshot: [245, 245, 245, 245],
  custom: [300, 300, 300, 300],
  architecture: [519, 519, 519, 519],
};

function col(natural: number): 0 | 1 | 2 | 3 {
  return natural <= 640 ? 0 : natural <= 700 ? 1 : natural <= 860 ? 2 : 3;
}

function modelledHeight(m: Mockup, n: number, html?: string): number | undefined {
  switch (m.type) {
    case "terminal":
      // 36px padding, the window bar, then 24px mono at 1.6, wrapping anywhere.
      return 124 + 38.4 * sum(m.lines, (l) => monoLines(l.text, 24, n - 83));
    case "foldertree":
      return 83 + 51 * sum(m.lines, (l) => monoLines(l.text, 30, n - 91));
    case "config":
      // The comment sits 12px past a space: counted as one more glyph before the "#".
      return 125 + 44.2 * sum(m.lines, (l) => monoLines(`${l.key}: ${l.val}${l.comment ? ` ·# ${l.comment}` : ""}`, 26, n - 67));
    case "promptcard":
      // The <pre> keeps its default 1em margins; the label tab hangs outside the frame.
      return 148 + 46.5 * sum(m.body.split("\n"), (t) => monoLines(t, 30, n - 84));
    case "apirequest":
      return (
        82 +
        (m.headers?.length ? 33 + 33 * sum(m.headers, (h) => monoLines(`${h.key}: ${h.value}`, 22, n - 51)) : 0) +
        48 + 36 * sum(m.responseBody.split("\n"), (t) => monoLines(t, 24, n - 51))
      );
    case "commandpalette":
      return 63 + 40 * monoLines(m.query, 30, n - 98) + sum(m.rows, (r) => 44 + 37 * monoLines(r.label, 28, n - 112 - (r.active ? 40 : 0)));
    case "commandlist":
      return (
        sum(m.rows, (r) => {
          // A flex row: the command (min 280px) and its description share the width, and
          // when both want more than there is they give it back in proportion to their size.
          const room = n - 32;
          let cmd = Math.max(280, r.cmd.length * 20.4);
          const desc = r.desc.length * 28 * EM.inter;
          if (cmd + desc > room) cmd = Math.max(280, cmd - (cmd + desc - room) * (cmd / (cmd + desc)));
          return 54 + Math.max(45 * monoLines(r.cmd, 34, cmd), 34 * lines(r.desc, 28, EM.inter, room - cmd));
        }) +
        1.5 * (m.rows.length - 1) + noteOf(m, n)
      );
    case "quote":
      return 80 + 64.8 * lines(m.quote, 48, EM.garamond, n - 150) + (m.author ? 24 + 32 * monoLines(m.author, 24, n - 150, 0.08) : 0);
    case "callout":
      return 52 + Math.max(40, 36.4 * lines(m.text, 26, 0.58, n - 120));
    case "card":
      return 64 + Math.max(48, 46 * lines(m.title, 40, EM.sora, n - 128)) + 8 + 39.2 * lines(m.body, 28, EM.inter, n - 64);
    case "bigstat":
      return (
        48 + 96 * lines(m.number, 96, 0.62, n) +
        (m.unit ? 8 + 48 * lines(m.unit, 40, EM.sora, n) : 0) +
        (m.caption ? 16 + 41.6 * lines(m.caption, 32, EM.inter, Math.min(800, n)) : 0)
      );
    case "steps":
      return sum(m.items, (s) => 40 + 31.2 * lines(s.title, 26, EM.sora, n - 96) + 28.6 * lines(s.body, 22, EM.inter, n - 96)) + 16 * (m.items.length - 1);
    case "checklist":
      return sum(m.items, (t) => 41.6 * lines(t, 32, EM.sora, n - 60)) + 20 * (m.items.length - 1) + noteOf(m, n);
    case "pitfalls":
      return sum(m.items, (it) => 39 + Math.max(32, 32.4 * lines(it.text, 24, EM.inter, n - 101))) + 12 * (m.items.length - 1) + noteOf(m, n);
    case "latencycomp":
      return sum(m.items, (it) => 71 + 35 * lines(it.label, 28, EM.sora, n - 67 - it.value.length * 15.6)) + 20 * (m.items.length - 1) + noteOf(m, n);
    case "timeline": {
      const w = (n - 24) / 2 - 68;
      const card = (d: string, h: string, t: string) =>
        102 + 29 * monoLines(d, 22, w, 0.12) + 41.4 * lines(h, 36, EM.sora, w) + 36.4 * lines(t, 26, EM.inter, w);
      return Math.max(card(m.oldLabel, m.oldTitle, m.oldBody), card(m.newLabel, m.newTitle, m.newBody));
    }
    case "decision": {
      const k = m.options.length;
      const w = (n - 18 * (k - 1)) / k - 47;
      const opt = (o: (typeof m.options)[number]) =>
        89.5 + 34.5 * lines(o.name, 30, EM.sora, w) + (o.tag ? 40 : 0) + 30.8 * lines(o.when, 22, EM.inter, w);
      return (m.question ? 22 + 29 * monoLines(m.question, 22, n, 0.1) : 51) + Math.max(...m.options.map(opt)) + noteOf(m, n);
    }
    case "mythfact": {
      const row = (t: string, tag: number) => 47 + Math.max(32, 33.75 * lines(t, 25, EM.inter, n - 69 - tag));
      return row(m.myth, 73) + 16 + row(m.fact, 104) + (m.because ? 40.5 + 30.45 * lines(m.because, 21, EM.inter, n - 4) : 0);
    }
    case "statemachine": {
      // States and their transition arrows flow in a wrapping row; each row is a state tall.
      const widths = m.states.map(
        (s, i) => 77 + s.name.length * 26 * 0.66 + (i < m.states.length - 1 ? 16 + (8 + (m.transitions[i] || "next").length) * 11 : 0)
      );
      let rows = 1;
      let line = 0;
      for (const w of widths) {
        if (line && line + 16 + w > n) {
          rows++;
          line = w;
        } else line += (line ? 16 : 0) + w;
      }
      return 40 + rows * 72 + (rows - 1) * 16;
    }
    case "datatable": {
      const cell = (n - 32) / 2;
      const head = 40 + 32 * Math.max(monoLines(`✗ ${m.noLabel}`, 24, cell, 0.1), monoLines(`✓ ${m.okLabel}`, 24, cell, 0.1));
      return 1.5 + head + sum(m.rows, (r) => 53 + 37.8 * Math.max(lines(r.no, 28, 0.58, cell), lines(r.ok, 28, 0.58, cell)));
    }
    case "comparison": {
      const inner = (n - 24) / 2 - 67;
      const panel = (label: string, line: string, bars: number) =>
        91 + 29 * monoLines(label, 22, inner, 0.18) + (bars * 24 + (bars - 1) * 14) + 29 * monoLines(line, 22, inner, 0.14);
      const note = m.winnerRationale?.trim()
        ? 120 + CATATAN_LINE * lines(m.winnerRationale, 32, EM.catatan, n - CATATAN_INNER)
        : 0;
      return Math.max(220, panel(m.loserLabel, m.loserLine, 3), panel(m.winnerLabel, m.winnerLine, 4)) + note;
    }
    case "eventqueue": {
      // Producer and consumer are fixed 180px nodes; the queue between them takes the rest.
      const node = (t: string) => 72 + 32.5 * lines(t, 26, EM.sora, 137);
      const queue = n - 435;
      const broker =
        80 + 32 * monoLines(m.topicName, 24, queue) +
        sum(m.events, (e) => 23 + 26.5 * monoLines(e, 20, queue - 55)) + 10 * (m.events.length - 1);
      return 20 + Math.max(180, node(m.producer), node(m.consumer), broker);
    }
    case "database": {
      // Two tables and the relation glyph in a wrapping row: side by side when all three
      // fit the width, otherwise the second table drops under the first. A table is as
      // wide as its widest line — 26px mono header, 24px mono rows — and at least 300px.
      const width = (t: (typeof m.tables)[number]) =>
        Math.max(300, 98 + t.name.length * 15.6, ...t.rows.map((r) => 72 + (r.col.length + r.type.length) * 14.4));
      const height = (t: (typeof m.tables)[number]) => 66 + t.rows.length * 61;
      const [a, b] = m.tables;
      const side = width(a) + 48 + m.relation.length * 16.8 + 48 + width(b) <= n;
      return side ? Math.max(height(a), height(b)) : height(a) + 48 + height(b);
    }
    case "chips": {
      // Label row, then outlined chips packed left to right: 30px Inter beside a 30px
      // icon, 26px of padding a side, 20px between chips and 18px between rows.
      const label = m.label === undefined || m.label.trim() ? 62 : 0;
      let rows = 1;
      let line = 0;
      for (const c of m.items) {
        const w = Math.min(n, 100 + c.text.length * 30 * EM.inter);
        if (line && line + 20 + w > n) {
          rows++;
          line = w;
        } else line += (line ? 20 : 0) + w;
      }
      return label + rows * 76 + (rows - 1) * 18;
    }
    case "site": {
      const page = n - 3;
      const hero =
        56 + 70 * lines(m.name, 60, EM.sora, page - 120) +
        (m.tagline ? 16 + 42 * lines(m.tagline, 30, EM.inter, Math.min(760, page - 120)) : 0) +
        (m.cta ? 28 + 62 : 0) + 48;
      const cardW = (page - 80 - 40) / 3 - 56;
      const cards = m.cards?.length
        ? Math.max(...m.cards.map((c) => 106 + 31 * lines(c.title, 26, EM.sora, cardW) + (c.body ? 8 + 29 * lines(c.body, 21, EM.inter, cardW) : 0)))
        : 170;
      return 79 + 92 + hero + cards + 44;
    }
    case "illustration":
      return illustrationHeight(m, n, html);
    default:
      return undefined;
  }
}

/**
 * @param html the rendered mockup, when the caller has it: an illustration's height
 *   depends on the drawing's own aspect ratio, which only the SVG knows.
 */
export function estimateMockupHeight(m: Mockup, natural: number, html?: string): number {
  const modelled = modelledHeight(m, natural, html);
  // A modelled height already tracks the copy; 2% covers rendering noise. A table value
  // carries more slack because the copy it was measured with is not the copy on the slide.
  if (modelled !== undefined) return Math.round(modelled * 1.02);
  const c = col(natural);
  let h: number;
  switch (m.type) {
    case "flow": {
      // Nodes share the row; a label too long for its share wraps and the node grows by
      // a 26px line past its 64px minimum.
      const k = m.steps.length;
      const per = (natural - (k - 1) * 70) / k - 51;
      const tallest = Math.max(...m.steps.map((s) => monoLines(s.label, 26, per)));
      h = Math.max(64, 28 + 26 * tallest) + noteOf(m, natural);
      break;
    }
    case "concept":
    case "hub":
    case "browser":
      h = (MEASURED[m.type]?.[c] ?? 400) - NOTE_H + noteOf(m, natural);
      break;
    case "architecture":
      // A server label past ~13 characters wraps inside its 280px node.
      h = (MEASURED.architecture?.[c] ?? 519) + (m.nodes.some((x) => x.length > 13) ? 36 : 0) + (m.title ? 0 : -60);
      break;
    default:
      h = MEASURED[m.type]?.[c] ?? 400;
  }
  return Math.round(h * 1.06);
}

/* ── Decor layer ─────────────────────────────────────────────────────────────── */

export type Corner = "tl" | "tr" | "bl" | "br";

export function dots(corner: Corner): string {
  return `<div class="art-dots at-${corner}" aria-hidden="true">${"<i></i>".repeat(12)}</div>`;
}

export function cropMarks(): string {
  return `<div class="art-marks" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i></div>`;
}

const SPARKLE_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4 L55 42 L96 50 L55 58 L50 96 L45 58 L4 50 L45 42 Z M50 4 L50 96 M4 50 L96 50 M18 18 L82 82 M82 18 L18 82"/></svg>`;

export function sparkle(corner: Corner): string {
  return `<div class="art-sparkle at-${corner}" aria-hidden="true">${SPARKLE_SVG}</div>`;
}

export function hatch(corner: Corner): string {
  return `<div class="art-hatch at-${corner}" aria-hidden="true"></div>`;
}

export function ghost(text: string | undefined): string {
  if (!text) return "";
  return `<div class="art-ghost" aria-hidden="true">${escapeHtml(text)}</div>`;
}

export function ribbon(on: boolean | undefined): string {
  return on ? `<div class="art-ribbon" aria-hidden="true"></div>` : "";
}

/**
 * Copy that may mark one accent word as `**word**`: the first pair becomes the accent
 * span, any other asterisks are dropped. Escaped either way — the markers were printing
 * on the canvas before this, because the statement was escaped verbatim.
 */
export function accentHtml(text: string): string {
  const m = /\*\*([^*]+)\*\*/.exec(text);
  if (!m) return escapeHtml(text.replace(/\*\*/g, ""));
  const before = text.slice(0, m.index).replace(/\*\*/g, "");
  const after = text.slice(m.index + m[0].length).replace(/\*\*/g, "");
  return `${escapeHtml(before)}<span class="a">${escapeHtml(m[1])}</span>${escapeHtml(after)}`;
}

/** The slide number as a ghost index: "03 / 08" → "03". */
export function counterIndex(counter: string | undefined): string | undefined {
  const m = counter?.match(/\d+/);
  return m ? m[0].padStart(2, "0") : undefined;
}

/* ── Annotations ─────────────────────────────────────────────────────────────────
 * A note is anchored to a corner of the visual, never to the canvas, so it keeps pointing
 * at the panel whichever composition the slide resolves to. Handwritten notes sit in a
 * band the composition reserves above or below the visual; tags are stuck ON the visual's
 * edge, the way a callout label is stuck onto a screenshot, and ride its tilt. */

type Slot = (typeof ANNOTATION_SLOTS)[number];

/** One hand-drawn arrow per corner, each curving from the note into the panel. */
const ARROWS: Record<Slot, string> = {
  "top-right": `<svg class="art-arrow" viewBox="0 0 140 96" aria-hidden="true"><path d="M126 10 C 96 8, 52 22, 30 76"/><path d="M16 60 L30 80 L46 64"/></svg>`,
  "top-left": `<svg class="art-arrow" viewBox="0 0 140 96" aria-hidden="true"><path d="M14 10 C 44 8, 88 22, 110 76"/><path d="M94 64 L110 80 L124 60"/></svg>`,
  "bottom-right": `<svg class="art-arrow" viewBox="0 0 140 96" aria-hidden="true"><path d="M126 86 C 96 88, 52 74, 30 20"/><path d="M16 36 L30 16 L46 32"/></svg>`,
  "bottom-left": `<svg class="art-arrow" viewBox="0 0 140 96" aria-hidden="true"><path d="M14 86 C 44 88, 88 74, 110 20"/><path d="M94 32 L110 16 L124 36"/></svg>`,
};

/** A corner the overlay or an earlier note already holds goes to the nearest free one. */
function freeSlot(wanted: Slot, taken: Set<string>): Slot | null {
  if (!taken.has(wanted)) return wanted;
  const [v, h] = wanted.split("-") as ["top" | "bottom", "left" | "right"];
  const flipH = `${v}-${h === "left" ? "right" : "left"}` as Slot;
  const flipV = `${v === "top" ? "bottom" : "top"}-${h}` as Slot;
  return [flipH, flipV, ...ANNOTATION_SLOTS].find((s) => !taken.has(s)) ?? null;
}

export interface AnnotationsOut {
  /** Handwritten notes: upright, in the bands above/below the visual. */
  hand: string;
  /** Tags: stuck onto the visual's own edges, so they ride its tilt. */
  tags: string;
  bandTop: boolean;
  bandBottom: boolean;
  tagTop: boolean;
  tagBottom: boolean;
  /** Height the hand note in each band needs: one line of Caveat or two, plus its arrow. */
  topBand: number;
  bottomBand: number;
}

/** Room a tag needs outside the visual's edge (its own height plus the leader). */
const TAG_ROOM = 58;

function tagRoomOf(n: AnnotationsOut): number {
  return (n.tagTop ? TAG_ROOM : 0) + (n.tagBottom ? TAG_ROOM : 0);
}

/** Padding the stage reserves above / below the visual for its notes. */
function topPad(n: AnnotationsOut): number {
  return n.bandTop ? n.topBand : n.tagTop ? TAG_ROOM : 0;
}
function bottomPad(n: AnnotationsOut): number {
  return n.bandBottom ? n.bottomBand : n.tagBottom ? TAG_ROOM : 0;
}
/** The stage's padding, inline: a two-line note needs more than the class default. */
function padStyle(top: number, bottom: number): string {
  return top || bottom ? ` style="padding-top:${Math.round(top)}px;padding-bottom:${Math.round(bottom)}px"` : "";
}

/**
 * Height a handwritten note takes: 46px Caveat in a 380px column, clamped to two lines by
 * its CSS, over the curved arrow. A short note fits the 112px band; a long one used to
 * hang down over the visual, because the band did not know how long the note was.
 */
const HAND_CHAR = 46 * 0.44;
function handHeight(text: string): number {
  return Math.max(BAND, Math.min(2, wrapCount(text, HAND_CHAR, 380).lines) * 45 + 76);
}

/** A tag is a label; past this it is a sentence in a box, and it is drawn as a hand note. */
const TAG_MAX = 24;

function stageClasses(n: AnnotationsOut): string {
  return `${n.bandTop ? " band-top" : n.tagTop ? " tag-top" : ""}${n.bandBottom ? " band-bottom" : n.tagBottom ? " tag-bottom" : ""}`;
}

export function renderAnnotations(list: Annotation[] | undefined, reserved: Slot[] = []): AnnotationsOut {
  const taken = new Set<string>(reserved);
  const out: AnnotationsOut = { hand: "", tags: "", bandTop: false, bandBottom: false, tagTop: false, tagBottom: false, topBand: 0, bottomBand: 0 };
  for (const a of list ?? []) {
    const slot = freeSlot(a.at, taken);
    if (!slot) continue;
    taken.add(slot);
    if (a.style === "tag" && a.text.length <= TAG_MAX) {
      out.tags += `<div class="art-anno tag at-${slot}"><span class="art-tag">${escapeHtml(a.text)}</span></div>`;
      if (slot.startsWith("bottom")) out.tagBottom = true;
      else out.tagTop = true;
      continue;
    }
    if (slot.startsWith("top")) {
      out.bandTop = true;
      out.topBand = Math.max(out.topBand, handHeight(a.text));
    } else {
      out.bandBottom = true;
      out.bottomBand = Math.max(out.bottomBand, handHeight(a.text));
    }
    out.hand += `<div class="art-anno hand at-${slot}"><span class="art-hand">${escapeHtml(a.text)}</span>${ARROWS[slot]}</div>`;
  }
  return out;
}

/** Height a hand-note band reserves above or below the visual. */
const BAND = 112;

/* ── Overlay card ─────────────────────────────────────────────────────────────── */

export function renderOverlay(o: Overlay | undefined, corner: "bottom-left" | "bottom-right"): string {
  if (!o) return "";
  const n = o.chips?.length ?? 0;
  const chips = (o.chips ?? [])
    .map((c, i) => `<span class="art-chip${n > 1 && i === n - 1 ? " accent" : ""}">${escapeHtml(c)}</span>`)
    .join("");
  return `<aside class="art-overlay at-${corner}">
    ${o.kicker ? `<div class="art-ov-kicker">${escapeHtml(o.kicker)}</div>` : ""}
    <div class="art-ov-title">${escapeHtml(o.title)}</div>
    ${o.body ? `<div class="art-ov-body">${escapeHtml(o.body)}</div>` : ""}
    ${chips ? `<div class="art-ov-chips">${chips}</div>` : ""}
  </aside>`;
}

/** How much of the visual an overlay card may cover, measured up from its bottom edge. */
const OVERLAY_OVERLAP = 28;

/**
 * Inner text width of the overlay card: 410 wide, 26px padding each side, a 9px accent
 * edge and a 1.5px border — 347.5px. Estimated a few px narrower on purpose: a chip row
 * that the estimate says fits but the browser wraps makes the card 42px taller than the
 * space reserved for it, and the extra height lands on the visual.
 */
const OVERLAY_INNER = 340;

export function estimateOverlayHeight(o: Overlay | undefined): number {
  if (!o) return 0;
  let h = 44; // vertical padding
  if (o.kicker) h += 26;
  h += 6 + wrapCount(o.title, 34 * 0.6, OVERLAY_INNER).lines * 37;
  if (o.body) h += 8 + wrapCount(o.body, 21 * 0.52, OVERLAY_INNER).lines * 29;
  if (o.chips?.length) {
    // Chips pack left to right; each is its text at 17px mono plus 29px of padding/border.
    let rows = 1;
    let line = 0;
    for (const c of o.chips) {
      const w = c.length * 17 * 0.6 + 33;
      if (line && line + 8 + w > OVERLAY_INNER) {
        rows++;
        line = w;
      } else line += (line ? 8 : 0) + w;
    }
    h += 14 + rows * 34 + (rows - 1) * 8;
  }
  return Math.round(h);
}

/** Space the stage reserves under the visual so the card's lower part has somewhere to sit. */
function overlayHang(o: Overlay | undefined): number {
  return o ? Math.max(0, estimateOverlayHeight(o) - OVERLAY_OVERLAP) : 0;
}

/* ── The visual ──────────────────────────────────────────────────────────────────
 * Every mockup is drawn for a 920px column. A poster composition gives it a different
 * box, so the mockup is laid out at a natural width it reads well at and scaled with
 * `zoom` — which, unlike transform:scale, re-lays the box out at the scaled size, so the
 * grid around it sees the real footprint. The zoom is the smaller of what fits the width
 * and what fits the height the composition has left. A panel that is already a window
 * (terminal, browser, palette, request, config, prompt, callout) carries its own chrome;
 * everything else is set on a sheet, so a tilt reads as a page lifted off the paper
 * rather than as loose text skewed. */

export const WINDOW_MOCKUPS = new Set<Mockup["type"]>([
  "terminal",
  "browser",
  "commandpalette",
  "apirequest",
  "config",
  "promptcard",
  "callout",
  "site",
]);

/**
 * The narrowest natural width each mockup still lays out correctly at. The mono mockups
 * carry lines capped at ~45-48 characters (MOCKUP_BUDGETS in the prompts), and a mono
 * glyph is 0.6em, so at 28px a full line needs ~760-810px plus the panel's padding;
 * laid out narrower, the panel clips the end of every long line rather than wrapping it.
 */
const MIN_NATURAL: Partial<Record<Mockup["type"], number>> = {
  terminal: 860,
  config: 840,
  foldertree: 860,
  apirequest: 820,
  commandlist: 780,
  browser: 760,
  database: 860,
  gitbranch: 760,
  architecture: 760,
  eventqueue: 760,
};

/**
 * Width a mono mockup needs for the longest line the model actually wrote: 0.6em per
 * glyph at 28px plus the panel's padding. A short terminal does not need the 860px its
 * cap allows, and laying it out narrower means less zoom, which means bigger code.
 */
function monoNeed(m: Mockup): number | undefined {
  const MONO = 28 * 0.6;
  const longest = (xs: string[]) => Math.max(0, ...xs.map((x) => x.length));
  switch (m.type) {
    case "terminal":
      return longest(m.lines.map((l) => l.text)) * MONO + 110;
    case "foldertree":
      return longest(m.lines.map((l) => l.text)) * MONO + 110;
    case "config":
      return longest(m.lines.map((l) => `${l.key}=${l.val}${l.comment ? `  # ${l.comment}` : ""}`)) * MONO + 120;
    default:
      return undefined;
  }
}

/**
 * How much width a mockup's content wants before it starts to look sparse. A compact
 * block (a card, one number, a quote) laid out at 700px is a small island zoomed down;
 * laid out at 520px it fills its box at full size. Diagrams with a row of nodes need the
 * middle tier; windows and wide topologies the top.
 */
const COMPACT_MOCKUPS = new Set<Mockup["type"]>([
  "card", "callout", "bigstat", "quote", "checklist", "illustration", "pitfalls",
  "steps", "mythfact", "promptcard", "custom", "screenshot", "chips",
]);
const MEDIUM_MOCKUPS = new Set<Mockup["type"]>([
  "concept", "hub", "flow", "decision", "latencycomp", "comparison", "datatable",
  "timeline", "commandpalette", "statemachine",
]);

type Box = "spotlight" | "bp-side" | "bp-stack" | "poster" | "stage";

const NATURAL_BY_TIER: Record<Box, [number, number, number]> = {
  spotlight: [520, 620, 700],
  "bp-side": [520, 600, 640],
  "bp-stack": [620, 720, 860],
  poster: [620, 720, 860],
  stage: [640, 760, 900],
};

export function baseNatural(m: Mockup, box: Box): number {
  const tier = COMPACT_MOCKUPS.has(m.type) ? 0 : MEDIUM_MOCKUPS.has(m.type) ? 1 : 2;
  return NATURAL_BY_TIER[box][tier];
}

/**
 * Width a row of labelled nodes needs. The node diagrams lay their row out at whatever
 * width they are given and do not wrap, so three long labels ("margin 8-48px", "padding
 * 8-48px", "gap 8-64px") laid out at 600px push the last node off the panel. Measured on
 * the inlined fonts: a node label is ~14px a character plus ~60px of padding, and each
 * gap or arrow between nodes ~44px.
 */
function rowNeed(m: Mockup): number | undefined {
  const sum = (xs: string[], per: number, pad: number) => xs.reduce((n, x) => n + x.length * per + pad, 0);
  switch (m.type) {
    case "concept":
      return sum(m.children, 14, 64) + (m.children.length - 1) * 44 + 40;
    case "flow":
      return sum(m.steps.map((x) => x.label), 15, 64) + (m.steps.length - 1) * 70 + 40;
    case "hub":
      return m.tools.reduce((n, t) => n + Math.max(130, t.label.length * 13 + 30), 0) + (m.tools.length - 1) * 40 + 40;
    default:
      return undefined;
  }
}

export function naturalWidth(m: Mockup, base: number): number {
  const row = rowNeed(m);
  // A row wider than the 920px column is laid out at the width it needs and zoomed down,
  // rather than squeezed until its last node runs off the panel.
  if (row !== undefined) return Math.round(Math.min(1240, Math.max(base, row)));
  const need = monoNeed(m);
  if (need !== undefined) return Math.round(Math.min(MIN_NATURAL[m.type] ?? 880, Math.max(base, need)));
  return Math.max(base, MIN_NATURAL[m.type] ?? 0);
}

const SHEET_PAD = 40;
/** Below this a mockup's 28px body copy drops under ~16px on the canvas. */
const MIN_ZOOM = 0.56;

interface FitArgs {
  mockup: Mockup;
  natural: number;
  width: number;
  availHeight: number;
  sheet: boolean;
  /** Allow scaling a small diagram up to fill a generous box. */
  maxZoom?: number;
  /** The rendered mockup, for the estimates that read it. */
  html?: string;
}

function fitZoom(a: FitArgs): number {
  const pad = a.sheet ? SHEET_PAD * 2 : 0;
  const byWidth = (a.width - pad) / a.natural;
  const byHeight = (a.availHeight - pad) / estimateMockupHeight(a.mockup, a.natural, a.html);
  return Math.max(MIN_ZOOM, Math.min(a.maxZoom ?? 1, byWidth, byHeight));
}

/** Estimated on-canvas height of the visual at a zoom, sheet padding included. */
function visualHeight(m: Mockup, natural: number, zoom: number, sheet: boolean, html?: string): number {
  return estimateMockupHeight(m, natural, html) * zoom + (sheet ? SHEET_PAD * 2 : 0);
}

/**
 * Tags along the bottom edge would sit where an overlay card hangs, so with a card on
 * the visual every tag moves to the top edge, same side.
 */
function tagsClearOf(list: Annotation[] | undefined, overlay: Overlay | undefined): Annotation[] | undefined {
  if (!overlay || !list) return list;
  return list.map((a) =>
    a.style === "tag" && a.at.startsWith("bottom") ? { ...a, at: a.at.replace("bottom", "top") as Slot } : a
  );
}

function renderVisual(
  mockupHtml: string,
  o: { natural: number; zoom: number; sheet: boolean; tilt: "left" | "right" | "none"; flat?: boolean },
  extras = ""
): string {
  return `<div class="art-vis tilt-${o.tilt}${o.sheet ? " sheet" : ""}${o.flat ? " flat" : ""}">
    <div class="art-screen" style="width:${o.natural}px;zoom:${o.zoom.toFixed(3)}">${mockupHtml}</div>${extras}
  </div>`;
}

/* ── Compositions ────────────────────────────────────────────────────────────── */

export interface ArtPointInput {
  layout: PointLayout;
  slideIndex: number;
  surfaceClass: string;
  counter: string;
  eyebrow: string;
  eyebrowClass: string;
  headline: { pre: string; accent: string; post: string };
  body: string;
  mockup: Mockup;
  mockupHtml: string;
  /** The mockup still reads in blueprint's ~520px diagram column. */
  narrowSafe: boolean;
  art: Art | undefined;
  brand: string;
}

export function headlineHtml(h: ArtPointInput["headline"]): string {
  return `${escapeHtml(h.pre)}${h.accent ? `<span class="a">${escapeHtml(h.accent)}</span>` : ""}${escapeHtml(h.post)}`;
}

export function plainHeadline(h: ArtPointInput["headline"]): string {
  return `${h.pre}${h.accent}${h.post}`.replace(/\*\*/g, "");
}

function mast(counter: string | undefined, hasRibbon: boolean, brand: string): string {
  return `<header class="art-mast${hasRibbon ? " has-ribbon" : ""}">
    <span class="art-brand"><img src="${brand}" alt=""><span>@vourdev</span></span>
    ${counter ? `<span class="counter">${escapeHtml(counter)}</span>` : ""}
  </header>`;
}

/** Decor corners rotate by slide index, so neighbours never repeat the same ornament. */
function decorFor(layout: PointLayout, i: number): string {
  const odd = i % 2 === 1;
  switch (layout) {
    case "poster":
      return cropMarks() + dots(odd ? "tl" : "tr") + sparkle(odd ? "br" : "bl");
    case "blueprint":
      return dots(odd ? "bl" : "tl") + hatch(odd ? "tr" : "br");
    case "spotlight":
      return dots(odd ? "bl" : "br") + (odd ? "" : sparkle("tl"));
    case "stage":
      return dots(odd ? "tl" : "tr") + hatch(odd ? "br" : "bl");
    case "step":
      return sparkle(odd ? "tr" : "br");
    default:
      return "";
  }
}

const MAST_H = 44;
const KICKER_H = 56 + 26;
/** The step pill: 32px Sora at 1.15 plus its padding and border. */
const STEP_PILL_H = 72;
/** The showcase description column, and the least of the window that must stay on the slide. */
const SHOW_DESC_W = 880;
const SHOW_MIN_WINDOW = 420;

/** The showcase's list number: the ghost index the plan set ("#1" → "1."), else the counter's. */
export function showcaseIndex(ghostText: string | undefined, counter: string): string | undefined {
  const g = ghostText?.replace(/^#/, "").trim();
  if (g) return /^\d+$/.test(g) ? `${Number(g)}.` : g;
  const n = counter.match(/\d+/)?.[0];
  return n ? `${Number(n)}.` : undefined;
}
export const SAFETY = 28;

interface Composed {
  html: string;
  /** How many px taller the visual is estimated to be than the room left for it. */
  deficit: number;
  /** It fits only by shrinking the mockup below comfortable reading size. */
  cramped: boolean;
}

/**
 * Below this zoom a mockup's 28px copy lands under ~18px on the canvas — it fits, but it
 * reads as texture rather than content. A composition that can only fit the visual this
 * small is treated as not fitting, as long as another one can do better.
 */
const COMFORT_ZOOM = 0.66;

function composeArtPoint(p: ArtPointInput): Composed {
  const art = p.art ?? {};
  const plain = plainHeadline(p.headline);
  const surface = p.surfaceClass;
  const ghostText =
    art.ghost ?? (p.layout === "spotlight" || p.layout === "blueprint" ? counterIndex(p.counter) : undefined);
  const decor = decorFor(p.layout, p.slideIndex);
  const sheet = !WINDOW_MOCKUPS.has(p.mockup.type);
  const statementH = art.statement ? 40 + blockHeight(art.statement, "statement", 42, 1.14, CONTENT_W) : 0;

  switch (p.layout) {
    case "spotlight": {
      const sideW = 250;
      // The panel may run 40px into the right margin: a tilted panel that stops exactly
      // at the content edge reads as boxed in, one that crosses it reads as lifted.
      const stageW = CONTENT_W - sideW - 36 + 40;
      const tilt = art.tilt ?? (p.slideIndex % 2 ? "right" : "left");
      const size = fitHeadline(plain, "sans", { width: CONTENT_W, maxLines: 3, maxHeight: 330, maxSize: 112 });
      // The card reaches back across the mono column when the column is short enough to
      // leave it room; a long column keeps the card on the visual's own side.
      const sideH = blockHeight(p.body, "mono", 25, 1.55, sideW);
      const ovCorner: "bottom-left" | "bottom-right" = sideH > 330 ? "bottom-right" : "bottom-left";
      const notes = renderAnnotations(tagsClearOf(art.annotations, art.overlay), art.overlay ? [ovCorner] : []);
      const hang = overlayHang(art.overlay);
      const avail =
        CONTENT_H - MAST_H - KICKER_H - 20 - headlineHeight(plain, "sans", size, CONTENT_W) - 42 - 40 -
        statementH - topPad(notes) - Math.max(bottomPad(notes), hang) - SAFETY;
      const natural = naturalWidth(p.mockup, baseNatural(p.mockup, "spotlight"));
      const zoom = fitZoom({ mockup: p.mockup, html: p.mockupHtml, natural, width: stageW, availHeight: avail, sheet, maxZoom: 1.12 });
      const visual = renderVisual(p.mockupHtml, { natural, zoom, sheet, tilt }, notes.tags);
      const deficit = visualHeight(p.mockup, natural, zoom, sheet, p.mockupHtml) - avail;
      const cramped = zoom < COMFORT_ZOOM;
      const html = `<section class="art comp-spotlight ${surface}" data-screen-label="Point · Spotlight">
  <div class="art-bg" aria-hidden="true">${decor}${ghost(ghostText)}</div>
  ${ribbon(art.ribbon)}
  ${mast(p.counter, Boolean(art.ribbon), p.brand)}
  <div class="eyebrow art-kicker ${p.eyebrowClass}">${escapeHtml(p.eyebrow)}</div>
  <h1 class="art-head voice-sans" style="font-size:${size}px">${headlineHtml(p.headline)}</h1>
  <div class="art-rule"></div>
  <div class="art-side">${escapeHtml(p.body)}</div>
  <div class="art-stage${stageClasses(notes)}"${padStyle(topPad(notes), Math.max(bottomPad(notes), hang))}>
    ${visual}${renderOverlay(art.overlay, ovCorner)}${notes.hand}
  </div>
  ${art.statement ? `<p class="art-statement">${accentHtml(art.statement)}</p>` : ""}
</section>`;
      return { html, deficit, cramped };
    }

    case "blueprint": {
      const side = p.narrowSafe;
      const size = fitHeadline(plain, "condensed", {
        width: 900,
        maxLines: 4,
        maxHeight: side ? 470 : 360,
        maxSize: side ? 168 : 152,
      });
      const headH = headlineHeight(plain, "condensed", size, 900);
      // Short notes read as dimension callouts on a drawing, so they become tags; a longer
      // aside stays handwritten — a sentence boxed in a mono tag reads as a warning label.
      const footH = 28 + Math.max(40, art.statement ? blockHeight(art.statement, "statement", 34, 1.14, 600) : 0);
      const bodyW = side ? 360 : CONTENT_W;
      const bodyH = 28 + blockHeight(p.body, "body", 30, 1.42, bodyW);
      // Beside the body the card reaches back across the copy column — unless the body
      // runs far enough down that column to meet it, in which case it stays on the visual.
      const bodyBottom = 96 + MAST_H + 56 + headH + 46 + bodyH;
      const cardTop = 1350 - 80 - footH - estimateOverlayHeight(art.overlay) - 16;
      const ovCorner: "bottom-left" | "bottom-right" = side && bodyBottom < cardTop ? "bottom-left" : "bottom-right";
      const notes = renderAnnotations(
        tagsClearOf(
          (art.annotations ?? []).map((a) => (a.text.length <= 18 ? { ...a, style: "tag" as const } : a)),
          art.overlay
        ),
        art.overlay ? [ovCorner] : []
      );
      const hang = overlayHang(art.overlay);
      const top = topPad(notes);
      const bottom = Math.max(bottomPad(notes), hang);
      const avail = side
        ? CONTENT_H - MAST_H - 56 - headH - 40 - footH - top - bottom - SAFETY
        : CONTENT_H - MAST_H - 56 - headH - 46 - bodyH - 40 - footH - top - bottom - SAFETY;
      const natural = naturalWidth(p.mockup, baseNatural(p.mockup, side ? "bp-side" : "bp-stack"));
      const width = side ? CONTENT_W - 360 - 40 : CONTENT_W;
      const zoom = fitZoom({ mockup: p.mockup, html: p.mockupHtml, natural, width, availHeight: avail, sheet: false, maxZoom: side ? 1 : 1.15 });
      const visual = renderVisual(p.mockupHtml, { natural, zoom, sheet: false, tilt: "none" }, notes.tags);
      const deficit = visualHeight(p.mockup, natural, zoom, false, p.mockupHtml) - avail;
      const cramped = zoom < COMFORT_ZOOM;
      const html = `<section class="art comp-blueprint ${side ? "bp-side" : "bp-stack"} ${surface}" data-screen-label="Point · Blueprint">
  <div class="art-bg" aria-hidden="true">${decor}${ghost(ghostText)}<div class="art-guides"></div></div>
  ${ribbon(art.ribbon)}
  ${mast(p.counter, Boolean(art.ribbon), p.brand)}
  <h1 class="art-head voice-condensed" style="font-size:${size}px">${headlineHtml(p.headline)}</h1>
  <div class="art-rule"></div>
  <p class="art-body">${escapeHtml(p.body)}</p>
  <div class="art-stage${stageClasses(notes)}"${padStyle(top, bottom)}>${visual}${renderOverlay(art.overlay, ovCorner)}${notes.hand}</div>
  <div class="art-foot">${art.statement ? `<p class="art-statement">${accentHtml(art.statement)}</p>` : "<span></span>"}<span class="geser">Geser →</span></div>
</section>`;
      return { html, deficit, cramped };
    }

    case "poster": {
      const size = fitHeadline(plain, "condensed", { width: 900, maxLines: 3, maxHeight: 400, maxSize: 184 });
      const notes = renderAnnotations(art.annotations, []);
      const pill = art.tag ?? art.statement;
      const avail =
        CONTENT_H - MAST_H - KICKER_H - 20 - headlineHeight(plain, "condensed", size, 900) - 36 -
        (28 + blockHeight(p.body, "body", 30, 1.42, 820)) - (pill ? 32 + 56 : 0) -
        (notes.bandTop ? notes.topBand : 0) - (notes.bandBottom ? notes.bottomBand : 0) - SAFETY;
      const natural = naturalWidth(p.mockup, baseNatural(p.mockup, "poster"));
      const zoom = fitZoom({ mockup: p.mockup, html: p.mockupHtml, natural, width: 820, availHeight: avail - tagRoomOf(notes), sheet: false, maxZoom: 1.15 });
      const visual = renderVisual(p.mockupHtml, { natural, zoom, sheet: false, tilt: "none" }, notes.tags);
      const deficit = visualHeight(p.mockup, natural, zoom, false, p.mockupHtml) - (avail - tagRoomOf(notes));
      const cramped = zoom < COMFORT_ZOOM;
      const html = `<section class="art comp-poster ${surface}" data-screen-label="Point · Poster">
  <div class="art-bg" aria-hidden="true">${decor}${ghost(art.ghost)}</div>
  ${ribbon(art.ribbon)}
  ${mast(p.counter, Boolean(art.ribbon), p.brand)}
  <div class="eyebrow art-kicker ${p.eyebrowClass}">${escapeHtml(p.eyebrow)}</div>
  <h1 class="art-head voice-condensed" style="font-size:${size}px">${headlineHtml(p.headline)}</h1>
  <div class="art-stage${stageClasses(notes)}"${padStyle(topPad(notes), bottomPad(notes))}>${visual}${notes.hand}</div>
  <p class="art-body">${escapeHtml(p.body)}</p>
  ${pill ? `<div class="art-pill"><i></i>${escapeHtml(pill.replace(/\*\*/g, ""))}</div>` : ""}
</section>`;
      return { html, deficit, cramped };
    }

    case "step": {
      // Text first: a step pill being clicked, a headline at full measure, the point as
      // one bulleted line, and the proof — usually a row of example chips — under it.
      // The block is centred in the height the mast leaves, the way the reference slides
      // let one idea sit in a lot of paper.
      const size = fitHeadline(plain, "sans", { width: CONTENT_W, maxLines: 3, maxHeight: 400, maxSize: 128 });
      const headH = headlineHeight(plain, "sans", size, CONTENT_W);
      const bodyH = blockHeight(p.body, "body", 36, 1.38, CONTENT_W - 44);
      const natural = p.mockup.type === "chips" ? CONTENT_W : naturalWidth(p.mockup, baseNatural(p.mockup, "stage"));
      const avail = CONTENT_H - MAST_H - STEP_PILL_H - 44 - headH - 36 - bodyH - 56 - SAFETY;
      const zoom = fitZoom({ mockup: p.mockup, html: p.mockupHtml, natural, width: CONTENT_W, availHeight: avail, sheet: false, maxZoom: 1 });
      const flat = p.mockup.type === "chips";
      const visual = renderVisual(p.mockupHtml, { natural, zoom, sheet: false, tilt: "none", flat });
      const deficit = visualHeight(p.mockup, natural, zoom, false, p.mockupHtml) - avail;
      const cramped = zoom < COMFORT_ZOOM;
      const html = `<section class="art comp-step bg-dots ${surface}" data-screen-label="Point · Step">
  <div class="art-bg" aria-hidden="true">${decor}</div>
  ${mast(p.counter, false, p.brand)}
  <div class="step-stack">
    <div class="step-pill-wrap"><span class="step-pill">${escapeHtml(p.eyebrow)}</span>${cursor("on-pill")}</div>
    <h1 class="art-head voice-sans" style="font-size:${size}px">${headlineHtml(p.headline)}</h1>
    <p class="step-bullet"><i aria-hidden="true"></i><span>${escapeHtml(p.body)}</span></p>
    <div class="step-visual">${visual}</div>
  </div>
</section>`;
      return { html, deficit, cramped };
    }

    case "showcase": {
      // A resource presented by its page: number, name, address, one line on what it is,
      // and the site itself as a browser window that runs off the bottom of the slide. The
      // window is cropped by design, so its height never has to fit — only the copy above
      // it does, and the window must keep enough of itself on the canvas to read as a page.
      const link = art.link ?? ("url" in p.mockup && typeof p.mockup.url === "string" ? p.mockup.url : undefined);
      const index = showcaseIndex(art.ghost, p.counter);
      const size = fitHeadline(plain, "sans", { width: CONTENT_W, maxLines: 2, maxHeight: 250, maxSize: 132 });
      const headH = headlineHeight(plain, "sans", size, CONTENT_W);
      const bodyH = Math.min(3, wrapCount(p.body, 34 * FACE_EM.body, SHOW_DESC_W).lines) * 34 * 1.42;
      const top = 96 + MAST_H + 56 + headH + (link ? 22 + 52 : 0) + 30 + bodyH + 52;
      const deficit = SHOW_MIN_WINDOW - (1350 - top);
      const page =
        p.mockup.type === "screenshot"
          ? `<div class="site shot">${browserChrome(link ?? p.mockup.screenshotBrief?.source ?? "")}<div class="shot-body">${p.mockupHtml}</div></div>`
          : p.mockupHtml;
      const html = `<section class="art comp-showcase bg-dots ${surface}" data-screen-label="Point · Showcase">
  <div class="art-bg" aria-hidden="true">${ghost(undefined)}</div>
  ${ribbon(art.ribbon)}
  <header class="art-mast show-mast${art.ribbon ? " has-ribbon" : ""}">
    <span class="art-brand"><img src="${p.brand}" alt=""><span>@vourdev</span></span>
    <span class="show-index">${index ? escapeHtml(index) : ""}</span>
    <span class="geser">Geser →</span>
  </header>
  <h1 class="art-head voice-sans show-title" style="font-size:${size}px">${headlineHtml(p.headline)}</h1>
  ${link ? `<div class="show-link"><span class="show-link-ico">${GLYPH.link}</span><span class="show-link-t">${escapeHtml(displayDomain(link))}</span>${cursor("at-link")}</div>` : ""}
  <p class="art-body show-desc">${escapeHtml(p.body)}</p>
  <div class="show-window">${page}</div>
</section>`;
      return { html, deficit, cramped: false };
    }

    case "stage":
    default: {
      const tilt = art.tilt ?? "none";
      const size = fitHeadline(plain, "sans", { width: CONTENT_W, maxLines: 3, maxHeight: 250, maxSize: 96 });
      const notes = renderAnnotations(tagsClearOf(art.annotations, art.overlay), art.overlay ? ["bottom-right"] : []);
      const hang = overlayHang(art.overlay);
      const avail =
        CONTENT_H - MAST_H - 36 - (48 + 26) - 20 - headlineHeight(plain, "sans", size, CONTENT_W) -
        (18 + blockHeight(p.body, "body", 30, 1.42, CONTENT_W)) - (art.statement ? statementH - 18 : 0) -
        topPad(notes) - Math.max(bottomPad(notes), hang) - SAFETY;
      const natural = naturalWidth(p.mockup, baseNatural(p.mockup, "stage"));
      const zoom = fitZoom({ mockup: p.mockup, html: p.mockupHtml, natural, width: CONTENT_W, availHeight: avail, sheet, maxZoom: 1.2 });
      const visual = renderVisual(p.mockupHtml, { natural, zoom, sheet, tilt }, notes.tags);
      const deficit = visualHeight(p.mockup, natural, zoom, sheet, p.mockupHtml) - avail;
      const cramped = zoom < COMFORT_ZOOM;
      const html = `<section class="art comp-stage ${surface}" data-screen-label="Point · Stage">
  <div class="art-bg" aria-hidden="true">${decor}${ghost(art.ghost)}</div>
  ${ribbon(art.ribbon)}
  ${mast(p.counter, Boolean(art.ribbon), p.brand)}
  <div class="art-stage${stageClasses(notes)}"${padStyle(topPad(notes), Math.max(bottomPad(notes), hang))}>
    ${visual}${renderOverlay(art.overlay, "bottom-right")}${notes.hand}
  </div>
  <div class="eyebrow art-kicker ${p.eyebrowClass}">${escapeHtml(p.eyebrow)}</div>
  <h1 class="art-head voice-sans" style="font-size:${size}px">${headlineHtml(p.headline)}</h1>
  <p class="art-body">${escapeHtml(p.body)}</p>
  ${art.statement ? `<p class="art-statement">${accentHtml(art.statement)}</p>` : ""}
</section>`;
      return { html, deficit, cramped };
    }
  }
}

/** Where a composition goes when its visual does not fit: always toward more height. */
const FALLBACK: Record<string, PointLayout[]> = {
  spotlight: ["stage", "blueprint"],
  poster: ["stage", "blueprint"],
  stage: ["blueprint"],
  blueprint: ["stage"],
  step: ["stage", "blueprint"],
  showcase: ["stage", "blueprint"],
};

/** A few px of estimate error is noise; past this the slide would visibly overflow. */
const DEFICIT_TOLERANCE = 12;

/**
 * Render a poster composition, degrading until the visual fits.
 *
 * The model picks a composition for what the slide SAYS; it cannot see how tall the
 * mockup it also picked will be. When the estimate says the visual will not fit, the
 * slide moves to a composition with more vertical room before anything is dropped, and
 * only if none of them fit are the extras that cost height — margin notes, the overlay
 * card, the closing statement — let go, in that order. The content (headline, body,
 * mockup) is never dropped.
 */
/** Spotlight's mono column is 260px wide; past this a body runs ten lines down it. */
export const SPOTLIGHT_BODY_MAX = 120;

export function renderArtPoint(p: ArtPointInput): string {
  const start: PointLayout = p.layout === "spotlight" && p.body.length > SPOTLIGHT_BODY_MAX ? "stage" : p.layout;
  const order = [start, ...(FALLBACK[start] ?? [])];
  const art = p.art ?? {};
  const variants: (Art | undefined)[] = [
    art,
    { ...art, annotations: art.annotations?.filter((a) => a.style === "tag") },
    { ...art, annotations: undefined, overlay: undefined },
    { ...art, annotations: undefined, overlay: undefined, statement: undefined },
  ];
  // First pass: the first try that fits comfortably. Second: the first that fits at all.
  // Last resort: whichever overflows least. The order of `variants` means the art layer
  // is only thinned after every composition has been tried with it intact.
  let fitting: Composed | undefined;
  let best: Composed | undefined;
  for (const a of variants) {
    for (const layout of order) {
      const c = composeArtPoint({ ...p, layout, art: a });
      const fits = c.deficit <= DEFICIT_TOLERANCE;
      if (fits && !c.cramped) return c.html;
      if (fits && !fitting) fitting = c;
      if (!best || c.deficit < best.deficit) best = c;
    }
  }
  return (fitting ?? best!).html;
}

/* ── Poster cover ───────────────────────────────────────────────────────────────
 * The Paper cover: the scroll-stopper as a printed poster. Condensed display headline
 * centered across the full measure, the hook visual under it, a pill tag at the foot,
 * crop marks and ornaments in the margins. */

export interface PosterCoverInput {
  slideIndex: number;
  eyebrow: string;
  headline: { pre: string; accent: string; post: string };
  lede: string;
  stamp: string;
  hook: CoverHook | undefined;
  hookHtml: string;
  art: Art | undefined;
  brand: string;
}

/**
 * Cover anchors drawn for the Ink cover: their nodes, glyphs and labels are light-on-dark
 * literals, and on Paper they wash out to grey boxes. On the poster cover they sit on an
 * Ink plate — the dark panel laid on the paper, the same move as a tilted terminal.
 */
const DARK_HOOKS = new Set<CoverHook["kind"]>(["nocgrid", "badge", "door"]);

/** Natural height of a cover anchor at the poster's 920px width. */
export function estimateHookHeight(h: CoverHook): number {
  switch (h.kind) {
    case "illustration":
      return (h.illustrationSlugs.length > 1 ? 420 : 500) + (h.caption ? 110 : 0);
    case "device":
      return 150 + 46 * h.lines.length;
    case "nocgrid": {
      const cols = h.cols ?? 6;
      const rows = h.rows ?? 3;
      const node = (nocGridWidth(cols) - (cols - 1) * 14) / cols;
      return rows * (node + 14) + 90;
    }
    case "badge":
      return 470;
    case "door":
      return 500;
    case "image":
      return 520;
    default:
      return 420;
  }
}

/**
 * Width of a status grid on the poster cover. The grid's nodes are square and share the
 * width, so three columns at the full 840px are 270px tiles and a 3×3 grid is taller than
 * the room under the headline; capping each tile at 150px keeps every grid a grid.
 */
export function nocGridWidth(cols: number): number {
  return Math.min(840, cols * 150 + (cols - 1) * 14);
}

/** Below this a cover hook stops reading as a picture: a terminal is a dark speck. */
const HOOK_LEGIBLE = 0.55;

export function renderPosterCover(c: PosterCoverInput): string {
  const art = c.art ?? {};
  const plain = plainHeadline(c.headline);
  const notes = renderAnnotations(art.annotations, []);
  const decor = cropMarks() + dots("tl") + hatch("tr") + sparkle("bl") + ghost(art.ghost);
  const plate = c.hook ? DARK_HOOKS.has(c.hook.kind) : false;
  const hookH = c.hook && c.hookHtml.trim() ? estimateHookHeight(c.hook) + (plate ? 96 : 0) : 0;
  const ledeH = c.lede ? 28 + blockHeight(c.lede, "body", 32, 1.4, 820) : 0;
  const notesH = (notes.bandTop ? notes.topBand : 0) + (notes.bandBottom ? notes.bottomBand : 0);
  const roomFor = (size: number) =>
    CONTENT_H - 56 - (64 + 26) - 20 - headlineHeight(plain, "condensed", size, CONTENT_W) - ledeH - 32 - (28 + 60) - notesH - SAFETY;
  // The headline takes up to 470px of a hook cover. When that leaves the hook too little
  // room to read, the headline gives some back (down to 330px); when even that is not
  // enough, the hook is dropped and the type carries the cover — a speck of a drawing
  // under a four-line headline reads as a rendering fault, not as a picture.
  let hasHook = hookH > 0;
  let size = 0;
  let hookZoom = 1;
  for (const maxHeight of [470, 400, 330]) {
    size = fitHeadline(plain, "condensed", { width: CONTENT_W, maxLines: 3, maxHeight, maxSize: 200 });
    hookZoom = hookH ? Math.min(1, roomFor(size) / hookH) : 1;
    if (hookZoom >= HOOK_LEGIBLE) break;
  }
  if (hasHook && hookZoom < HOOK_LEGIBLE - 0.1) hasHook = false;
  if (!hasHook) {
    size = fitHeadline(plain, "condensed", { width: CONTENT_W, maxLines: 4, maxHeight: 640, maxSize: 220 });
    hookZoom = 1;
  }
  hookZoom = Math.max(0.3, hookZoom);
  const nocW = c.hook?.kind === "nocgrid" ? `;--noc-w:${nocGridWidth(c.hook.cols ?? 6)}px` : "";
  const hookBox = `<div class="art-hook${plate ? " plate" : ""}" style="zoom:${hookZoom.toFixed(3)}${nocW}">${c.hookHtml}</div>`;
  return `<section class="art cover-poster paper" data-screen-label="01 · Cover">
  <div class="art-bg" aria-hidden="true">${decor}</div>
  ${ribbon(art.ribbon)}
  <header class="art-mast cover${art.ribbon ? " has-ribbon" : ""}">
    <span class="brand-row"><span class="brand-disc sm"><img src="${c.brand}" alt="@vourdev"></span><span class="brand-handle">@vourdev</span></span>
    ${c.stamp ? `<span class="series-stamp active">${escapeHtml(c.stamp)}</span>` : ""}
  </header>
  <div class="eyebrow art-kicker">${escapeHtml(c.eyebrow)}</div>
  <h1 class="art-head voice-condensed" style="font-size:${size}px">${headlineHtml(c.headline)}</h1>
  ${c.lede ? `<p class="lede art-lede">${escapeHtml(c.lede)}</p>` : ""}
  ${hasHook ? `<div class="art-stage${notes.bandTop ? " band-top" : ""}${notes.bandBottom ? " band-bottom" : ""}"${padStyle(notes.bandTop ? notes.topBand : 0, notes.bandBottom ? notes.bottomBand : 0)}><div class="hook-frame">${hookBox}${notes.hand}${notes.tags}</div></div>` : `<div class="art-spacer"></div>`}
  <div class="art-foot">
    ${art.tag ? `<div class="art-pill"><i></i>${escapeHtml(art.tag)}</div>` : "<span></span>"}
    <span class="geser">Geser →</span>
  </div>
</section>`;
}

/* ── Poster outro ────────────────────────────────────────────────────────────── */

export interface PosterOutroInput {
  slideIndex: number;
  surfaceClass: string;
  eyebrow: string;
  headline: { pre: string; accent: string; post: string };
  body: string;
  ctaStrong: string;
  ctaSub: string;
  art: Art | undefined;
  brand: string;
}

export function renderPosterOutro(o: PosterOutroInput): string {
  const art = o.art ?? {};
  const plain = plainHeadline(o.headline);
  const size = fitHeadline(plain, "condensed", { width: 900, maxLines: 3, maxHeight: 420, maxSize: 176 });
  // An outro note points at the call to action, from above it.
  const notes = renderAnnotations(
    (art.annotations ?? []).map((a) => ({ ...a, style: "hand" as const, at: a.at.startsWith("top") ? a.at : (a.at.replace("bottom", "top") as Slot) })),
    []
  );
  return `<section class="art outro-poster ${o.surfaceClass}" data-screen-label="Outro · Poster">
  <div class="art-bg" aria-hidden="true">${cropMarks()}${dots("tr")}${sparkle("bl")}${ghost(art.ghost)}</div>
  ${o.eyebrow ? `<div class="eyebrow art-kicker">${escapeHtml(o.eyebrow)}</div>` : ""}
  <h1 class="art-head voice-condensed" style="font-size:${size}px">${headlineHtml(o.headline)}</h1>
  ${o.body ? `<p class="art-body">${escapeHtml(o.body)}</p>` : ""}
  <div class="art-stage cta${notes.bandTop ? " band-top" : ""}">
    <div class="art-cta"><div class="strong">${escapeHtml(o.ctaStrong)}</div>${o.ctaSub ? `<div class="sub">${escapeHtml(o.ctaSub)}</div>` : ""}${cursor("at-cta")}</div>
    ${notes.hand}
  </div>
  <div class="art-foot center"><span class="brand-row"><span class="brand-disc sm"><img src="${o.brand}" alt="@vourdev"></span><span class="brand-handle">@vourdev</span></span></div>
</section>`;
}

/* ── The column templates ────────────────────────────────────────────────────────
 * The four column flows, the Ink editorial cover and the standard outro predate the
 * geometry above: they set type at fixed CSS sizes and let the mockup take whatever is
 * left. With copy near its caps — the shape a less careful model writes — that leaves a
 * headline running off the bottom of the cover, or a body sitting on its own mockup. These
 * estimates let the renderer decide before it draws: size a headline down to the room it
 * has, or move the slide to a composition that can carry it. */

/** Whether a column flow holds this slide at the type sizes its CSS sets. */
export function columnFlowFits(layout: PointLayout, headline: string, body: string, m: Mockup): boolean {
  const text = headline.replace(/\*\*/g, "");
  if (layout === "split-content") {
    // 72px headline and 28px body in the 435px copy column; the mockup in the other one.
    const col = 435;
    // A row of nodes or a line of code that needs more than the column does not wrap.
    const need = rowNeed(m) ?? monoNeed(m);
    if (need !== undefined && need > col + 40) return false;
    const copy =
      24 + 64 + 24 + 24 + wrapLines(text, "sans", 72, col).lines * 72 * 1.1 + 32 + wrapCount(body, 28 * 0.55, col).lines * 28 * 1.4;
    const visual = 48 + estimateMockupHeight(m, col);
    return Math.max(copy, visual) <= CONTENT_H - 40;
  }
  const total =
    24 + 64 + 24 + 24 + wrapLines(text, "sans", 88, CONTENT_W).lines * 88 * 1.04 + 32 +
    wrapCount(body, 32 * 0.55, 900).lines * 32 * 1.4 + 40 + estimateMockupHeight(m, CONTENT_W) +
    (layout === "note-emphasis" ? 40 : 0);
  return total <= CONTENT_H - 20;
}

/** The Ink editorial cover's headline size: 128px when it fits, smaller when it must. */
export function editorialCoverSize(headline: string, eyebrow: string, lede: string): number {
  const ledeH = lede.trim() ? 32 + wrapCount(lede, 32 * 0.55, 860).lines * 32 * 1.4 : 0;
  const room = CONTENT_H - 72 - (eyebrow.trim() ? 48 : 0) - 24 - ledeH - 92 - SAFETY;
  return fitHeadline(headline.replace(/\*\*/g, ""), "sans", { width: CONTENT_W, maxLines: 6, maxHeight: room, maxSize: 128 });
}

/**
 * The standard outro's headline size, or null when the slide cannot hold its copy at any
 * size — the caller then sets it as the poster outro, whose condensed face carries more.
 */
export function standardOutroSize(o: { headline: string; eyebrow: string; body: string; ctaStrong: string; ctaSub: string }): number | null {
  const bodyH = o.body.trim() ? 32 + wrapCount(o.body, 32 * 0.55, 900).lines * 32 * 1.4 : 0;
  const ctaH =
    48 + wrapCount(o.ctaStrong, 32 * 0.6, 864).lines * 38.4 +
    (o.ctaSub.trim() ? 8 + wrapCount(o.ctaSub, 26 * 0.55, 864).lines * 36.4 : 0);
  const room = CONTENT_H - (o.eyebrow.trim() ? 88 : 0) - 24 - bodyH - 40 - ctaH - 104 - SAFETY;
  return fitHeadlineStrict(o.headline.replace(/\*\*/g, ""), "sans", { width: CONTENT_W, maxLines: 5, maxHeight: room, maxSize: 104 });
}

/**
 * Zoom for the hook on the Ink editorial cover, or null when the hook would have to shrink
 * below 40% — the cover is then set as the poster cover, which has the condensed face and
 * the room for a long headline. The hook used to take whatever height was left; with a
 * long headline and lede that was less than the grid or the badge needs, and the drawing
 * ran off the bottom of the cover or onto the lede.
 */
export function editorialHookZoom(h: CoverHook, headline: string, eyebrow: string, lede: string): number | null {
  const headH = wrapLines(headline.replace(/\*\*/g, ""), "sans", 88, CONTENT_W).lines * 88 * 1.04;
  const ledeH = lede.trim() ? 24 + wrapCount(lede, 32 * 0.55, 900).lines * 32 * 1.4 : 0;
  const room = CONTENT_H - 72 - (eyebrow.trim() ? 88 : 0) - 24 - headH - ledeH - 54 - 24 - SAFETY;
  const zoom = Math.min(1, room / estimateHookHeight(h));
  return zoom >= 0.4 ? zoom : null;
}

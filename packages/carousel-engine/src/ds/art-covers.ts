import { escapeHtml } from "../ds/fill";
import { renderIcon } from "../ds/icons";
import type { Art, ArtProp, PropKind } from "../ds/schema";
import {
  CONTENT_H,
  CONTENT_W,
  FACE_EM,
  LINE_HEIGHT,
  SAFETY,
  accentHtml,
  dots,
  headlineHtml,
  plainHeadline,
  sparkle,
  wrapCount,
  wrapLines,
  type Voice,
} from "../ds/art";
import { cursor, GLYPH } from "../ds/ui";

/* ═══ Interface covers ═══════════════════════════════════════════════════════════════
 *
 * Two Paper covers built from the reader's own tools rather than from a hook visual:
 *
 *  - select: the headline as text in an editor, its accent word caught in a selection
 *    with both drag handles; a cluster of tilted labels above it; a mono subtitle; a
 *    footnote the headline points at with an asterisk.
 *  - scatter: a giant centred headline with fragments of a workspace floating round it —
 *    a review comment, a tooltip being clicked, an app tile, a shell command — the way a
 *    design tool looks mid-session.
 *
 * Both return null when the headline cannot fit at the smallest size the composition
 * allows; the caller falls back to the poster cover, which has the width and the
 * condensed face for a long line.
 */

export interface InterfaceCoverInput {
  slideIndex: number;
  eyebrow: string;
  headline: { pre: string; accent: string; post: string };
  lede: string;
  stamp: string;
  art: Art | undefined;
  brand: string;
}

const SANS_SIZES = [150, 140, 128, 120, 112, 104, 96, 88, 80, 72, 64];

/**
 * The accent is set unbreakable (a selection does not wrap mid-phrase), so it is measured
 * as one word: its spaces become underscores before the wrap estimate sees it.
 */
function measureText(h: InterfaceCoverInput["headline"]): string {
  return plainHeadline({ pre: h.pre, accent: h.accent.replace(/\s+/g, "_"), post: h.post });
}

/** The largest size the text sets at within the box, or null when even the smallest fails. */
function fitOrNull(text: string, voice: Voice, box: { width: number; maxLines: number; maxHeight: number; maxSize: number }): number | null {
  for (const size of SANS_SIZES.filter((s) => s <= box.maxSize)) {
    const { lines, overflow } = wrapLines(text, voice, size, box.width);
    if (overflow || lines > box.maxLines) continue;
    if (lines * size * LINE_HEIGHT[voice] > box.maxHeight) continue;
    return size;
  }
  return null;
}

function headHeight(text: string, size: number, width: number): number {
  return wrapLines(text, "sans", size, width).lines * size * LINE_HEIGHT.sans;
}

/* ── select ─────────────────────────────────────────────────────────────────────────── */

/** Rotation and lift of each label in the cluster, so no two neighbours lean the same way. */
const LABEL_POSE = [
  { r: -4, y: 6 },
  { r: 3, y: -8 },
  { r: -2, y: 10 },
  { r: 5, y: -4 },
  { r: -3, y: 2 },
];

function labelCluster(labels: string[]): { html: string; height: number } {
  if (!labels.length) return { html: "", height: 0 };
  // Alternate the two voices the reference mixes: a sans name card, a mono tag.
  let rows = 1;
  let line = 0;
  const html = labels
    .map((t, i) => {
      const mono = i % 2 === 1;
      const w = Math.min(520, 56 + t.length * (mono ? 36 * 0.66 : 40 * FACE_EM.sans)) - 28;
      if (line && line + w > 860) {
        rows++;
        line = w;
      } else line += w;
      const pose = LABEL_POSE[i % LABEL_POSE.length];
      return `<span class="sel-label${mono ? " mono" : ""}" style="--r:${pose.r}deg;--y:${pose.y}px">${escapeHtml(t)}</span>`;
    })
    .join("");
  return { html: `<div class="sel-labels" aria-hidden="true">${html}</div>`, height: rows * 74 + 44 };
}

export function renderSelectCover(c: InterfaceCoverInput): string | null {
  const art = c.art ?? {};
  const labels = labelCluster(art.labels ?? []);
  const footnote = art.footnote?.trim();
  // The subtitle steps down a size rather than lose its end to an ellipsis: 38px for up to
  // three lines, then 34 and 30, and only past four lines at 30px is it clamped.
  let ledePx = 38;
  let ledeLines = 0;
  if (c.lede) {
    for (const px of [38, 34, 30]) {
      ledePx = px;
      ledeLines = wrapCount(c.lede, px * 0.6, 860, px * 0.6).lines;
      if (ledeLines <= 3) break;
    }
    ledeLines = Math.min(4, ledeLines);
  }
  const fixed =
    (c.eyebrow ? 34 + 30 : 0) + labels.height + (ledeLines ? 34 + ledeLines * ledePx * 1.32 : 0) + 40 + 56 + (footnote ? 72 : 64) + SAFETY;
  const size = fitOrNull(measureText(c.headline), "sans", {
    width: CONTENT_W,
    maxLines: 5,
    maxHeight: CONTENT_H - fixed,
    maxSize: 150,
  });
  if (size === null) return null;

  const h = c.headline;
  const selected = h.accent
    ? `<span class="sel">${escapeHtml(h.accent)}<i class="sel-h l" aria-hidden="true"></i><i class="sel-h r" aria-hidden="true"></i></span>`
    : "";
  const mark = footnote ? `<sup class="fn-mark" aria-hidden="true">*</sup>` : "";
  return `<section class="art cover-select bg-dots paper" data-screen-label="01 · Cover">
  <div class="art-bg" aria-hidden="true">${dots("tl")}${sparkle("br")}</div>
  <div class="sel-main">
    ${c.eyebrow ? `<div class="sel-eyebrow">${escapeHtml(c.eyebrow)}</div>` : ""}
    ${labels.html}
    <h1 class="art-head voice-sans sel-head" style="font-size:${size}px">${escapeHtml(h.pre)}${selected}${escapeHtml(h.post)}${mark}</h1>
    ${c.lede ? `<p class="sel-sub"${ledePx !== 38 ? ` style="font-size:${ledePx}px"` : ""}>${escapeHtml(c.lede)}</p>` : ""}
    <div class="sel-by"><span class="brand-disc sm"><img src="${c.brand}" alt="@vourdev"></span><span class="brand-handle">@vourdev</span></div>
  </div>
  <div class="art-foot">${footnote ? `<span class="fn-line">*${escapeHtml(footnote)}</span>` : "<span></span>"}<span class="geser">Geser →</span></div>
</section>`;
}

/* ── scatter ────────────────────────────────────────────────────────────────────────── */

type SlotId = "s1" | "s2" | "s3" | "s5" | "s6" | "s7";

/**
 * Where each fragment can sit. The centre column (x 180-900, y 340-1000) belongs to the
 * headline; the slots are the margins round it — the top band, the two side margins and
 * the bottom band — each with a size cap that its CSS enforces, so a fragment holding too
 * much text is clipped inside its own box instead of crossing into the headline.
 */
const SLOT_ORDER: Record<PropKind, SlotId[]> = {
  comment: ["s1", "s6"],
  tag: ["s3", "s7", "s1", "s6"],
  icon: ["s2", "s5"],
  swatch: ["s2", "s5"],
  code: ["s6", "s7", "s3", "s1"],
  file: ["s6", "s3", "s7", "s1"],
  status: ["s7", "s6", "s3", "s1"],
};

/** Slots whose fragment is being clicked: the cursor sits on it. */
const CLICKED = new Set<SlotId>(["s1", "s3", "s5", "s7"]);

function initial(s: string): string {
  return escapeHtml((s.trim()[0] ?? "•").toUpperCase());
}

function renderProp(p: ArtProp, slot: SlotId): string {
  const click = CLICKED.has(slot) ? cursor("at-br", slot !== "s1") : "";
  const cls = `sc-prop ${slot}`;
  switch (p.kind) {
    case "comment":
      return `<div class="${cls} sc-comment"><span class="sc-avatar">${initial(p.by ?? p.text)}</span><div class="sc-c-main"><div class="sc-c-head"><b>${escapeHtml(p.by ?? "Reviewer")}</b><span>baru saja</span></div><div class="sc-c-text">${escapeHtml(p.text)}</div></div>${click}</div>`;
    case "icon":
      return `<div class="${cls} sc-tile"><span class="sc-tile-ico">${renderIcon(p.icon ?? "sparkles", { size: 56, color: "currentColor" })}</span><span class="sc-tile-cap">${escapeHtml(p.by ?? p.text)}</span>${click}</div>`;
    case "swatch": {
      const hex = /^#[0-9a-f]{6}$/i.test(p.text.trim()) ? p.text.trim() : undefined;
      return `<div class="${cls} sc-tile sc-swatch"><span class="sc-sw"${hex ? ` style="background:${hex}"` : ""}></span><span class="sc-tile-cap">${escapeHtml(p.text)}</span>${click}</div>`;
    }
    case "code":
      return `<div class="${cls} sc-code"><span class="sc-prompt">$</span><span class="sc-one">${escapeHtml(p.text)}</span>${click}</div>`;
    case "file":
      return `<div class="${cls} sc-file"><span class="sc-file-ico">${renderIcon("file-code", { size: 28, color: "currentColor" })}</span><span class="sc-one">${escapeHtml(p.text)}</span>${click}</div>`;
    case "status":
      return `<div class="${cls} sc-status"><i></i><span class="sc-one">${escapeHtml(p.text)}</span>${click}</div>`;
    case "tag":
    default:
      return `<div class="${cls} sc-tag"><span class="sc-two">${escapeHtml(p.text)}</span>${click}</div>`;
  }
}

/** Fill each slot with the first fragment that fits it; a fragment with no free slot is dropped. */
export function placeProps(props: ArtProp[]): Partial<Record<SlotId, ArtProp>> {
  const out: Partial<Record<SlotId, ArtProp>> = {};
  for (const p of props) {
    const slot = SLOT_ORDER[p.kind]?.find((s) => !out[s]);
    if (slot) out[slot] = p;
  }
  return out;
}

/** The left margin's tool rail: an editor's activity bar, its first tool selected. */
function toolbar(): string {
  const icons = ["code", "terminal", "git-branch", "database", "bug", "rocket"];
  return `<div class="sc-toolbar" aria-hidden="true">${icons
    .map((i, k) => `<span class="${k === 0 ? "on" : ""}">${renderIcon(i, { size: 34, color: "currentColor" })}</span>`)
    .join("")}<span class="sc-more">${GLYPH.forward}</span></div>`;
}

export function renderScatterCover(c: InterfaceCoverInput): string | null {
  const art = c.art ?? {};
  const centerW = 720;
  const ledeLines = c.lede ? Math.min(3, wrapCount(c.lede, 34 * FACE_EM.body, centerW).lines) : 0;
  const fixed = (c.eyebrow ? 30 + 26 : 0) + 40 + 18 + 34 + (ledeLines ? ledeLines * 34 * 1.36 : 0);
  const size = fitOrNull(plainHeadline(c.headline), "sans", {
    width: centerW,
    maxLines: 4,
    maxHeight: 660 - fixed,
    maxSize: 140,
  });
  if (size === null) return null;

  const placed = placeProps(art.props ?? []);
  // An empty tile slot still gets a tile: the composition is built on four corners of
  // activity, and a bare corner reads as a missing piece rather than as calm.
  if (!placed.s2) placed.s2 = { kind: "icon", text: "code", icon: "code" };
  if (!placed.s5) placed.s5 = { kind: "icon", text: "layers", icon: "layers" };
  const props = (Object.entries(placed) as [SlotId, ArtProp][])
    .map(([slot, p]) => (slot === "s5" ? `<div class="sc-select" aria-hidden="true"><i></i><i></i><i></i><i></i></div>${renderProp(p, slot)}` : renderProp(p, slot)))
    .join("\n  ");
  const centreH = headHeight(plainHeadline(c.headline), size, centerW) + fixed;

  return `<section class="art cover-scatter bg-dots paper" data-screen-label="01 · Cover">
  <div class="art-bg" aria-hidden="true"><span class="sc-star">${GLYPH.star}</span></div>
  ${toolbar()}
  ${props}
  <div class="sc-main" style="--h:${Math.round(centreH)}px">
    ${c.eyebrow ? `<div class="sc-kicker">${escapeHtml(c.eyebrow)}</div>` : ""}
    <h1 class="art-head voice-sans sc-head" style="font-size:${size}px">${headlineHtml(c.headline)}</h1>
    <div class="sc-rule" aria-hidden="true"><i></i></div>
    ${c.lede ? `<p class="sc-lede">${accentHtml(c.lede)}</p>` : ""}
  </div>
  <div class="sc-brand"><span class="brand-disc sm"><img src="${c.brand}" alt="@vourdev"></span><span>@vourdev</span></div>
  <span class="geser sc-geser">Geser →</span>
</section>`;
}

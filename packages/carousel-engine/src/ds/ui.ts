import { escapeHtml } from "../ds/fill";
import { renderIcon } from "../ds/icons";
import type { Mockup } from "../ds/schema";

/* ═══ Interface layer — the pieces of a product UI drawn onto a slide ═══════════════
 *
 * A cursor clicking a step pill, a word selected as if in an editor, a browser window
 * running off the bottom of the canvas, workspace fragments floating round a headline:
 * the slide borrows the reader's own tools to point at its content. Everything here is a
 * static drawing — the deck is a sandboxed 1080×1350 image — and every piece is sized by
 * CSS with hard caps (max-width, line clamps), so copy that runs long gets shorter rather
 * than pushing a piece into its neighbour.
 *
 * Colour follows the brand rule of one accent: the cursor, the selection and the filled
 * tags are ember, never the system blue of the tools they quote.
 */

/**
 * A pointer cursor, tip at the element's attach point, with an optional click burst —
 * three short strokes fanned out from the tip, the mark of a click caught mid-press.
 * `at` is a position class from carousel-css-ui.ts (`on-pill`, `at-br`, `at-bl`, …).
 */
export function cursor(at: string, burst = true): string {
  return `<span class="ui-cursor ${at}${burst ? " burst" : ""}" aria-hidden="true"><svg viewBox="-20 -20 64 64"><path class="ui-burst" d="M-6 -9 L-10.5 -17 M-11 -3.5 L-19 -6 M0 -11.5 L1.5 -19.5"/><path class="ui-arrow" d="M0 0 L31 12.6 L18 17.6 L12.6 31 Z"/></svg></span>`;
}

/* ── Browser chrome glyphs, drawn rather than taken from the icon set ─────────────── */

const G = (d: string, extra = "") =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"${extra}><path d="${d}"/></svg>`;

export const GLYPH = {
  back: G("M15 5 L8 12 L15 19"),
  forward: G("M9 5 L16 12 L9 19"),
  sidebar: G("M4 5 H20 V19 H4 Z M9.5 5 V19"),
  lock: G("M7 11 V8 A5 5 0 0 1 17 8 V11 M5.5 11 H18.5 V20 H5.5 Z"),
  reload: G("M19 12 A7 7 0 1 1 16.9 7 M19 4 V8 H15"),
  share: G("M12 15 V3 M8 7 L12 3 L16 7 M6 11 V20 H18 V11"),
  plus: G("M12 5 V19 M5 12 H19"),
  tabs: G("M8 8 V4 H20 V16 H16 M4 8 H16 V20 H4 Z"),
  link: G("M10 14 L14 10 M8.5 16.5 L6.8 18.2 A3.6 3.6 0 0 1 1.7 13.1 L5.6 9.2 A3.6 3.6 0 0 1 10.7 9.2 M15.5 7.5 L17.2 5.8 A3.6 3.6 0 0 1 22.3 10.9 L18.4 14.8 A3.6 3.6 0 0 1 13.3 14.8"),
  star: G("M12 2.8 L14.8 8.9 L21.4 9.6 L16.4 14.1 L17.8 20.6 L12 17.3 L6.2 20.6 L7.6 14.1 L2.6 9.6 L9.2 8.9 Z"),
  hash: G("M9 3 L7 21 M17 3 L15 21 M3.5 8.5 H20.5 M2.5 15.5 H19.5"),
  frame: G("M7 3 V21 M17 3 V21 M3 7 H21 M3 17 H21"),
} as const;

/** "https://www.60fps.design/" → "60fps.design". */
export function displayDomain(url: string): string {
  return url
    .trim()
    .replace(/^[a-z]+:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/+$/, "");
}

/** The window bar shared by the drawn site and the showcase frame. */
export function browserChrome(url: string): string {
  return `<div class="ui-chrome">
    <span class="b-dots"><i class="r"></i><i class="y"></i><i class="g"></i></span>
    <span class="ui-chrome-ico">${GLYPH.sidebar}</span>
    <span class="ui-chrome-ico">${GLYPH.back}</span>
    <span class="ui-chrome-ico dim">${GLYPH.forward}</span>
    <span class="ui-url">${GLYPH.lock}<span>${escapeHtml(displayDomain(url))}</span></span>
    <span class="ui-chrome-ico">${GLYPH.reload}</span>
    <span class="ui-chrome-ico">${GLYPH.share}</span>
    <span class="ui-chrome-ico">${GLYPH.plus}</span>
    <span class="ui-chrome-ico">${GLYPH.tabs}</span>
  </div>`;
}

/* ── Mockups ──────────────────────────────────────────────────────────────────────── */

/** "Contoh" → "Contoh:"; an explicit empty label hides the label row. */
function chipsLabel(label: string | undefined): string {
  if (label === undefined) return "Contoh:";
  const t = label.trim();
  return t ? (t.endsWith(":") ? t : `${t}:`) : "";
}

export function renderChipsMockup(m: Extract<Mockup, { type: "chips" }>): string {
  const label = chipsLabel(m.label);
  const chips = m.items
    .map((c) => {
      // A colour token shows its colour: "#1C0A05" gets a dark swatch, not the accent dot.
      const hex = /^#[0-9a-f]{6}$/i.test(c.text.trim()) ? c.text.trim() : undefined;
      const mark = hex
        ? `<i class="xchip-dot" style="background:${hex}"></i>`
        : c.icon
          ? `<span class="xchip-ico">${renderIcon(c.icon, { size: 30, color: "currentColor" })}</span>`
          : `<i class="xchip-dot"></i>`;
      return `<span class="xchip">${mark}<span class="xchip-t">${escapeHtml(c.text)}</span></span>`;
    })
    .join("");
  return `<div class="diag-wrap"><div class="chipset">${label ? `<div class="chipset-label">${escapeHtml(label)}</div>` : ""}<div class="chipset-row">${chips}</div></div></div>`;
}

/**
 * The drawn website. Every part past the name is optional, and the page never comes out
 * empty: with no cards, three skeleton tiles hold the place where the features would be,
 * the way a page still loading looks.
 */
export function renderSiteMockup(m: Extract<Mockup, { type: "site" }>): string {
  const initial = escapeHtml((m.name.trim()[0] ?? "•").toUpperCase());
  const nav = (m.nav ?? []).map((n) => `<span>${escapeHtml(n)}</span>`).join("");
  const cards = m.cards?.length
    ? m.cards
        .map(
          (c) =>
            `<div class="site-card"><i class="site-card-mark"></i><div class="site-card-t">${escapeHtml(c.title)}</div>${c.body ? `<div class="site-card-b">${escapeHtml(c.body)}</div>` : ""}</div>`
        )
        .join("")
    : `<div class="site-card ghost"><i></i><b></b><b class="s"></b></div>`.repeat(3);
  return `<div class="diag-wrap"><div class="site">
  ${browserChrome(m.url)}
  <div class="site-page">
    <div class="site-top">
      <span class="site-logo"><i>${initial}</i><span>${escapeHtml(m.name)}</span></span>
      ${nav ? `<span class="site-menu">${nav}</span>` : ""}
      <span class="site-signin">Masuk</span>
    </div>
    <div class="site-hero">
      <div class="site-name">${escapeHtml(m.name)}</div>
      ${m.tagline ? `<div class="site-tag">${escapeHtml(m.tagline)}</div>` : ""}
      ${m.cta ? `<span class="site-cta">${escapeHtml(m.cta)}<span aria-hidden="true">→</span></span>` : ""}
    </div>
    <div class="site-cards">${cards}</div>
  </div>
</div></div>`;
}

// Annotated Editorial — the stylesheet for lib/ds/art.ts.
//
// Appended after carousel-css.ts and carousel-css-extra.ts, and scoped to `section.art`
// so nothing here can reach a slide built by the original templates. Colour comes from
// the same two places as everywhere else in the deck: the --ms-* surface tokens (which
// flip with the surface) and lib/ds/tokens.ts. Every dark-surface rule is written as
// `section.art:not(.paper)`, the same convention test/ds/surface-parity.test.ts holds
// carousel-css-extra.ts to.
import {
  VOUR_BLACK,
  VOUR_CHARCOAL,
  VOUR_MIST,
  VOUR_ORANGE,
  VOUR_ORANGE_BRIGHT,
  VOUR_ORANGE_DEEP,
} from "../ds/tokens";

/** Hex without the hash, for embedding in a data: URI. */
const enc = (hex: string) => hex.replace("#", "%23");

/**
 * Drafting paper: a 90px grid (12 × 15 cells on the 1080 × 1350 canvas, so the lines
 * land on whole cells at every edge), dashed hairlines with a small cross at each
 * intersection. Drawn through the centre of a 90px tile and shifted half a cell, so the
 * crosses sit on the intersections rather than being split across tile edges.
 */
function grid(ink: string, lineAlpha: number, crossAlpha: number): string {
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='90' height='90'>` +
    `<path d='M45 0V90M0 45H90' stroke='${enc(ink)}' stroke-opacity='${lineAlpha}' stroke-dasharray='4 6'/>` +
    `<path d='M45 38V52M38 45H52' stroke='${enc(ink)}' stroke-opacity='${crossAlpha}' stroke-width='1.6'/>` +
    `</svg>`;
  return `url("data:image/svg+xml,${svg.replace(/</g, "%3C").replace(/>/g, "%3E")}") -45px -45px / 90px 90px`;
}

export const carouselArtCss = String.raw`
  /* ═══ Surfaces ═══ */
  body section.art.paper {
    background:
      ${grid(VOUR_BLACK, 0.07, 0.24)},
      radial-gradient(48% 34% at 100% 0%, rgba(238,75,26,0.11), transparent 72%),
      radial-gradient(44% 30% at 0% 100%, rgba(238,75,26,0.09), transparent 72%),
      ${VOUR_MIST};
  }
  body section.art:not(.paper) {
    background:
      ${grid(VOUR_MIST, 0.06, 0.18)},
      radial-gradient(50% 36% at 100% 0%, rgba(255,122,69,0.10), transparent 70%),
      radial-gradient(130% 90% at 50% 0%, ${VOUR_CHARCOAL}, ${VOUR_BLACK} 68%);
  }
  /* The base stylesheet's dark-surface glow layer sits on ::before; the art surfaces
     carry their own glows in the background stack above. */
  body section.art:not(.paper)::before { display: none; }

  section.art { padding: 96px 80px 80px; }

  /* ═══ Decor layer ═══
     Behind everything, never interactive, never in the reading order. Ornaments live in
     the 80px margins or in space the composition leaves empty by construction. */
  section.art > .art-bg {
    position: absolute; inset: 0; z-index: 0; pointer-events: none; overflow: hidden;
  }
  .art-bg > * { position: absolute; }

  .art-marks i { position: absolute; width: 44px; height: 44px; border: 0 solid rgba(28,10,5,0.55); }
  .art-marks .tl { top: 36px; left: 36px; border-top-width: 2px; border-left-width: 2px; }
  .art-marks .tr { top: 36px; right: 36px; border-top-width: 2px; border-right-width: 2px; }
  .art-marks .bl { bottom: 36px; left: 36px; border-bottom-width: 2px; border-left-width: 2px; }
  .art-marks .br { bottom: 36px; right: 36px; border-bottom-width: 2px; border-right-width: 2px; }
  .art-marks { inset: 0; }
  section.art:not(.paper) .art-marks i { border-color: rgba(247,241,232,0.5); }

  .art-dots { display: grid; grid-template-columns: repeat(3, 10px); gap: 13px; }
  .art-dots i { width: 10px; height: 10px; border-radius: 50%; background: rgba(28,10,5,0.2); }
  section.art:not(.paper) .art-dots i { background: rgba(247,241,232,0.2); }
  .art-dots.at-tl { top: 196px; left: 14px; }
  .art-dots.at-tr { top: 196px; right: 14px; }
  .art-dots.at-bl { bottom: 150px; left: 14px; }
  .art-dots.at-br { bottom: 150px; right: 14px; }

  .art-sparkle svg { width: 84px; height: 84px; fill: none; stroke: ${VOUR_ORANGE}; stroke-opacity: 0.5; stroke-width: 1.3; }
  .art-sparkle.at-tl { top: 300px; left: -6px; }
  .art-sparkle.at-tr { top: 300px; right: -6px; }
  .art-sparkle.at-bl { bottom: 330px; left: -6px; }
  .art-sparkle.at-br { bottom: 330px; right: -6px; }

  .art-hatch {
    width: 58px; height: 58px; border: 1.5px solid rgba(238,75,26,0.4);
    background: repeating-linear-gradient(135deg, rgba(238,75,26,0.35) 0 1.5px, transparent 1.5px 9px);
  }
  .art-hatch.at-tl { top: 232px; left: 10px; }
  .art-hatch.at-tr { top: 232px; right: 10px; }
  .art-hatch.at-bl { bottom: 300px; left: 10px; }
  .art-hatch.at-br { bottom: 300px; right: 10px; }

  /* Ghost index: outlined, oversized, behind the copy. Outline only — a filled numeral at
     this size would be the loudest thing on the slide, and it is texture, not content. */
  .art-ghost {
    top: 58px; right: 34px;
    font-family: 'Anton', 'Sora', sans-serif; font-size: 420px; line-height: 0.82;
    letter-spacing: -0.01em; color: transparent;
    -webkit-text-stroke: 2.5px rgba(238,75,26,0.26);
  }
  section.art:not(.paper) .art-ghost { -webkit-text-stroke-color: rgba(255,122,69,0.28); }
  section.comp-poster .art-ghost, section.comp-stage .art-ghost { top: auto; bottom: 40px; right: 30px; font-size: 340px; }

  /* Dashed construction lines behind a blueprint diagram. */
  .art-guides {
    right: 80px; bottom: 120px; width: 600px; height: 560px;
    background:
      repeating-linear-gradient(90deg, transparent 0 119px, rgba(238,75,26,0.16) 119px 120px),
      repeating-linear-gradient(0deg, transparent 0 119px, rgba(238,75,26,0.16) 119px 120px);
    -webkit-mask: linear-gradient(180deg, transparent, #000 30%, #000 80%, transparent);
            mask: linear-gradient(180deg, transparent, #000 30%, #000 80%, transparent);
  }
  section.comp-blueprint.bp-stack .art-guides { display: none; }

  /* Bookmark ribbon, hung from the top edge. */
  section.art > .art-ribbon {
    position: absolute; top: 0; left: 80px; z-index: 2;
    width: 60px; height: 118px; background: ${VOUR_ORANGE};
    clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%);
  }
  section.art:not(.paper) > .art-ribbon { background: ${VOUR_ORANGE_BRIGHT}; }

  /* ═══ Masthead ═══ */
  .art-mast { display: flex; align-items: center; justify-content: space-between; min-height: 44px; flex: none; }
  .art-mast.has-ribbon { padding-left: 92px; }
  .art-brand {
    display: inline-flex; align-items: center; gap: 12px;
    font-family: 'JetBrains Mono', monospace; font-weight: 600; font-size: 22px;
    letter-spacing: 0.04em; color: var(--ms-fg);
  }
  .art-brand img { width: 40px; height: 40px; border-radius: 50%; background: ${VOUR_BLACK}; display: block; }

  /* ═══ Type ═══ */
  section.art .art-kicker { margin-top: 56px; align-self: flex-start; justify-self: start; }
  section.art h1.art-head { margin: 20px 0 0; }
  .voice-sans { font-family: 'Sora', sans-serif; font-weight: 800; line-height: 1.02; letter-spacing: -0.035em; }
  .voice-condensed {
    font-family: 'Anton', 'Sora', sans-serif; font-weight: 400; line-height: 0.94;
    letter-spacing: 0.004em; text-transform: uppercase;
  }
  .art-rule { width: 72px; height: 6px; border-radius: 3px; background: var(--ms-accent-display); margin-top: 36px; flex: none; }
  .art-side {
    font-family: 'JetBrains Mono', monospace; font-weight: 500; font-size: 25px; line-height: 1.55;
    color: var(--ms-fg-muted);
  }
  section.art .art-body {
    margin: 0; font-family: 'Inter', sans-serif; font-weight: 500; font-size: 30px; line-height: 1.42;
    color: var(--ms-fg-muted);
  }
  .art-statement {
    margin: 0; font-family: 'Sora', sans-serif; font-weight: 700; font-size: 42px; line-height: 1.14;
    letter-spacing: -0.02em; color: var(--ms-fg);
  }
  .art-statement .a, section.art .art-body .a { color: var(--ms-accent-display); }

  /* ═══ The visual ═══ */
  .art-stage { position: relative; display: flex; align-items: center; justify-content: center; min-height: 0; }
  .art-stage.band-top { padding-top: 112px; }
  .art-stage.band-bottom { padding-bottom: 112px; }
  .art-stage.tag-top { padding-top: 58px; }
  .art-stage.tag-bottom { padding-bottom: 58px; }
  .art-vis { position: relative; flex: none; transform-origin: 50% 50%; }
  .art-vis.sheet {
    background: var(--ms-panel); border: 1.5px solid var(--ms-line); border-radius: 28px; padding: 40px;
    box-shadow: 0 40px 70px -28px rgba(28,10,5,0.34), 0 2px 0 rgba(28,10,5,0.04);
  }
  section.art:not(.paper) .art-vis.sheet { box-shadow: 0 40px 70px -24px rgba(0,0,0,0.6); }
  .art-vis:not(.sheet) { filter: drop-shadow(0 30px 34px rgba(28,10,5,0.20)); }
  section.art:not(.paper) .art-vis:not(.sheet) { filter: drop-shadow(0 30px 34px rgba(0,0,0,0.45)); }
  .art-vis.tilt-left  { transform: perspective(2400px) rotateY(9deg) rotateX(4deg) rotate(-2.2deg); }
  .art-vis.tilt-right { transform: perspective(2400px) rotateY(-9deg) rotateX(4deg) rotate(2.2deg); }

  /* A mockup is built to sit in the base column; inside a frame it is just content. */
  .art-screen > .diag-wrap { margin-top: 0 !important; flex: none !important; min-height: 0; }
  .art-screen > .catatan { margin-top: 28px !important; }
  .art-screen > .card { margin-top: 0 !important; }
  .art-screen .illustration-group { height: auto; }
  .art-screen .illustration-group .illus-item { flex-shrink: 1; height: auto; max-width: 100%; }
  .art-screen .illustration-group.is-single .illus-item svg { height: auto; width: 100%; max-height: 470px; max-width: 100%; }
  .art-screen .illustration-group.is-pair .illus-item svg { height: auto; width: 100%; max-height: 400px; max-width: 100%; }

  /* ═══ Overlay card ═══ */
  .art-overlay {
    position: absolute; z-index: 4; width: 440px;
    background: var(--ms-panel); border: 1.5px solid var(--ms-line); border-left: 9px solid var(--ms-accent-display);
    border-radius: 18px; padding: 22px 26px 22px 26px;
    box-shadow: 0 30px 50px -18px rgba(28,10,5,0.38);
  }
  section.art:not(.paper) .art-overlay { box-shadow: 0 30px 50px -18px rgba(0,0,0,0.7); }
  .art-overlay.at-bottom-left { left: -40px; bottom: 0; }
  .art-overlay.at-bottom-right { right: -16px; bottom: 0; }
  .art-ov-kicker {
    font-family: 'JetBrains Mono', monospace; font-size: 19px; font-weight: 500; letter-spacing: 0.02em;
    color: var(--ms-fg-muted);
  }
  .art-ov-title {
    font-family: 'Sora', sans-serif; font-weight: 800; font-size: 34px; line-height: 1.08;
    letter-spacing: -0.02em; color: var(--ms-fg); margin-top: 6px;
  }
  .art-ov-body { font-family: 'Inter', sans-serif; font-weight: 500; font-size: 21px; line-height: 1.38; color: var(--ms-fg-muted); margin-top: 8px; }
  .art-ov-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
  .art-chip {
    font-family: 'JetBrains Mono', monospace; font-size: 17px; font-weight: 600; letter-spacing: 0.02em;
    color: var(--ms-fg); border: 1.5px solid var(--ms-line); border-radius: 999px; padding: 5px 13px 4px;
  }
  .art-chip.accent { color: var(--ms-accent); border-color: var(--ms-accent-display); }

  /* ═══ Annotations ═══ */
  .art-anno { position: absolute; z-index: 5; }
  .art-anno.hand { display: flex; flex-direction: column; width: 380px; }
  .art-hand {
    font-family: 'Caveat', cursive; font-weight: 600; font-size: 46px; line-height: 0.98;
    color: var(--ms-accent); display: block;
  }
  section.art:not(.paper) .art-hand { color: ${VOUR_ORANGE_BRIGHT}; }
  .art-arrow {
    width: 118px; height: 80px; flex: none; fill: none;
    stroke: var(--ms-accent-display); stroke-width: 3.2; stroke-linecap: round; stroke-linejoin: round;
  }
  .art-anno.hand.at-top-right { top: 0; right: 0; align-items: flex-end; text-align: right; }
  .art-anno.hand.at-top-right .art-hand { transform: rotate(-3deg); }
  .art-anno.hand.at-top-right .art-arrow { align-self: flex-start; margin: -2px 0 0 40px; }
  .art-anno.hand.at-top-left { top: 0; left: 0; align-items: flex-start; }
  .art-anno.hand.at-top-left .art-hand { transform: rotate(-2deg); }
  .art-anno.hand.at-top-left .art-arrow { align-self: flex-end; margin: -2px 40px 0 0; }
  .art-anno.hand.at-bottom-right { bottom: 0; right: 0; flex-direction: column-reverse; align-items: flex-end; text-align: right; }
  .art-anno.hand.at-bottom-right .art-hand { transform: rotate(-2deg); }
  .art-anno.hand.at-bottom-right .art-arrow { align-self: flex-start; margin: 0 0 -2px 40px; }
  .art-anno.hand.at-bottom-left { bottom: 0; left: 0; flex-direction: column-reverse; align-items: flex-start; }
  .art-anno.hand.at-bottom-left .art-hand { transform: rotate(2deg); }
  .art-anno.hand.at-bottom-left .art-arrow { align-self: flex-end; margin: 0 40px -2px 0; }

  /* Tags ride the visual: stuck onto its corner, half on, half off. */
  /* Outside the edge, never over the content: the visual is dense to its borders, and a
     label stuck on top of it hides the very part it names. A short leader ties it back. */
  .art-anno.tag { display: flex; flex-direction: column; align-items: flex-start; }
  .art-anno.tag::after { content: ""; width: 2px; height: 14px; margin-left: 22px; background: var(--ms-accent-display); }
  .art-anno.tag.at-top-left { bottom: 100%; left: 8px; }
  .art-anno.tag.at-top-right { bottom: 100%; right: 8px; align-items: flex-end; }
  .art-anno.tag.at-top-right::after { margin: 0 22px 0 0; }
  .art-anno.tag.at-bottom-left { top: 100%; left: 8px; flex-direction: column-reverse; }
  .art-anno.tag.at-bottom-right { top: 100%; right: 8px; flex-direction: column-reverse; align-items: flex-end; }
  .art-anno.tag.at-bottom-right::after { margin: 0 22px 0 0; }
  .art-tag {
    display: inline-block; white-space: nowrap;
    font-family: 'JetBrains Mono', monospace; font-weight: 600; font-size: 19px; letter-spacing: 0.1em;
    text-transform: uppercase; color: var(--ms-accent);
    background: var(--ms-panel); border: 2px solid var(--ms-accent-display); border-radius: 9px;
    padding: 9px 14px 7px; box-shadow: 0 10px 20px -8px rgba(28,10,5,0.3);
  }

  /* ═══ Pill + foot ═══ */
  .art-pill {
    display: inline-flex; align-items: center; gap: 16px; align-self: center;
    padding: 16px 30px 14px; border: 2px solid var(--ms-fg); border-radius: 999px;
    font-family: 'JetBrains Mono', monospace; font-size: 22px; font-weight: 600;
    letter-spacing: 0.2em; text-transform: uppercase; color: var(--ms-fg);
  }
  .art-pill i { width: 14px; height: 14px; border-radius: 50%; background: var(--ms-accent-display); flex: none; }
  .art-foot { display: flex; align-items: center; justify-content: space-between; margin-top: auto; padding-top: 28px; flex: none; }
  .art-foot.center { justify-content: center; }
  section.art .geser { position: static; }

  /* ═══ Spotlight ═══
     Headline across the full measure; a narrow mono column on the left; the visual
     tilted on the right with the overlay card reaching back across into the column. */
  section.comp-spotlight {
    display: grid !important;
    grid-template-columns: 250px 1fr; column-gap: 36px;
    grid-template-rows: auto auto auto auto minmax(0, 1fr) auto;
    align-content: start;
  }
  section.comp-spotlight > .art-mast { grid-column: 1 / -1; grid-row: 1; }
  section.comp-spotlight > .art-kicker { grid-column: 1 / -1; grid-row: 2; }
  section.comp-spotlight > .art-head { grid-column: 1 / -1; grid-row: 3; }
  section.comp-spotlight > .art-rule { grid-column: 1; grid-row: 4; }
  section.comp-spotlight > .art-side { grid-column: 1; grid-row: 5; margin-top: 32px; align-self: start; }
  section.comp-spotlight > .art-stage { grid-column: 2; grid-row: 4 / 6; margin-top: 40px; margin-right: -40px; align-self: center; }
  section.comp-spotlight > .art-statement { grid-column: 1 / -1; grid-row: 6; margin-top: 44px; }
  section.comp-spotlight .art-overlay.at-bottom-left { left: -210px; bottom: 0; width: 410px; }

  /* ═══ Blueprint ═══
     Condensed headline at poster scale, then copy and diagram side by side (bp-side) or
     stacked (bp-stack, for diagrams that need the full 920px), on construction lines. */
  section.comp-blueprint { display: grid !important; column-gap: 40px; align-content: start; }
  section.comp-blueprint.bp-side {
    grid-template-columns: 360px 1fr;
    grid-template-rows: auto auto auto auto minmax(0, 1fr) auto;
  }
  section.comp-blueprint.bp-stack {
    grid-template-columns: 1fr;
    grid-template-rows: auto auto auto auto minmax(0, 1fr) auto;
  }
  section.comp-blueprint > .art-mast { grid-column: 1 / -1; grid-row: 1; }
  section.comp-blueprint > .art-head { grid-column: 1 / -1; grid-row: 2; margin-top: 56px; }
  section.comp-blueprint > .art-rule { grid-column: 1; grid-row: 3; margin-top: 40px; }
  section.comp-blueprint > .art-body { grid-column: 1; grid-row: 4; margin-top: 28px; }
  section.comp-blueprint.bp-side > .art-stage { grid-column: 2; grid-row: 3 / 6; align-self: end; justify-content: flex-end; margin-top: 40px; }
  section.comp-blueprint.bp-stack > .art-stage { grid-column: 1; grid-row: 5; margin-top: 40px; align-self: center; }
  section.comp-blueprint > .art-foot { grid-column: 1 / -1; grid-row: 6; }
  section.comp-blueprint .art-statement { font-size: 34px; max-width: 600px; }
  section.comp-blueprint.bp-side .art-overlay.at-bottom-left { left: -150px; }

  /* ═══ Poster ═══ Centered, condensed, one hero object. */
  section.comp-poster { align-items: center; text-align: center; }
  section.comp-poster > .art-mast { align-self: stretch; }
  section.comp-poster > .art-kicker { align-self: center; }
  section.comp-poster > .art-stage { flex: 1; margin-top: 36px; width: 100%; }
  section.comp-poster > .art-body { margin-top: 28px; max-width: 820px; }
  section.comp-poster > .art-pill { margin-top: 32px; }

  /* ═══ Stage ═══ The visual takes the room; the copy follows it. */
  section.comp-stage > .art-stage { flex: 1; margin-top: 36px; }
  section.comp-stage > .art-kicker { margin-top: 48px; }
  section.comp-stage > .art-body { margin-top: 18px; }
  section.comp-stage > .art-statement { margin-top: 22px; font-size: 36px; }

  /* ═══ Poster cover ═══ */
  section.cover-poster { align-items: center; text-align: center; }
  section.cover-poster > .art-mast { align-self: stretch; }
  .art-mast.cover .brand-disc.sm { width: 56px; height: 56px; }
  .art-mast.cover .brand-handle { font-size: 28px; }
  section.cover-poster > .art-kicker { align-self: center; margin-top: 64px; }
  section.cover-poster > .art-lede { margin-top: 28px; max-width: 820px; color: var(--ms-fg-muted); }
  section.cover-poster > .art-stage { flex: 1; margin-top: 32px; width: 100%; }
  section.cover-poster > .art-spacer { flex: 1; }
  section.cover-poster > .art-foot { align-self: stretch; }
  section.cover-poster .art-stage { align-items: center; justify-content: center; }
  .art-hook { display: flex; align-items: center; justify-content: center; max-width: 100%; }
  .art-hook > .anchor-wrap { flex: none; }
  /* The Ink plate: the dark anchors (status grid, ID badge, door) were drawn for the Ink
     cover, so on Paper they are laid on a piece of it rather than washed out to grey. */
  .art-hook.plate {
    background: radial-gradient(120% 90% at 50% 0%, ${VOUR_CHARCOAL}, ${VOUR_BLACK} 72%);
    border-radius: 32px; padding: 48px;
    box-shadow: 0 40px 70px -28px rgba(28,10,5,0.45);
  }

  /* ═══ Poster outro ═══ */
  section.outro-poster { align-items: center; text-align: center; justify-content: center; }
  section.outro-poster > .art-kicker { align-self: center; margin-top: 0; }
  section.outro-poster > .art-body { margin-top: 28px; max-width: 820px; }
  section.outro-poster > .art-stage { margin-top: 56px; width: 100%; }
  section.outro-poster > .art-foot { position: absolute; left: 80px; right: 80px; bottom: 80px; padding: 0; }
  .art-cta {
    display: inline-flex; flex-direction: column; align-items: center; gap: 8px;
    background: var(--ms-accent-display); color: ${VOUR_MIST};
    border-radius: 999px; padding: 26px 56px 24px;
    box-shadow: 0 24px 40px -16px rgba(238,75,26,0.55);
  }
  section.art:not(.paper) .art-cta { color: ${VOUR_BLACK}; }
  .art-cta .strong { font-family: 'Sora', sans-serif; font-weight: 800; font-size: 40px; line-height: 1.05; letter-spacing: -0.02em; }
  .art-cta .sub { font-family: 'Inter', sans-serif; font-weight: 600; font-size: 22px; opacity: 0.9; }
  section.outro-poster .art-stage.cta.band-top { padding-top: 120px; }

  /* Small accent text sits on the deep ember on Paper (4.5:1); the display ember is
     reserved for rules, fills and large type. */
  section.art.paper .art-kicker:not(.chip) { color: ${VOUR_ORANGE_DEEP}; }
`;

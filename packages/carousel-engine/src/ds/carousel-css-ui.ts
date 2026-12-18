// Interface layer — the stylesheet for lib/ds/ui.ts, the step and showcase compositions
// in lib/ds/art.ts, and the select and scatter covers in lib/ds/art-covers.ts.
//
// Appended after carousel-css-art.ts. The two new mockups (chips, site) can render inside
// the original column templates as well as the poster compositions, so their rules are
// not scoped to section.art; everything compositional is. Colour comes from the --ms-*
// surface tokens, so Paper and Ink flip together, and from lib/ds/tokens.ts. Every piece
// that holds model-written copy has a hard cap here — a max-width with an ellipsis, or a
// line clamp — so copy that runs long is cut inside its own box instead of pushing it
// into a neighbour: the geometry in art.ts estimates, and these rules guarantee.
import {
  VOUR_BLACK,
  VOUR_CHARCOAL,
  VOUR_MIST,
  VOUR_ORANGE,
  VOUR_ORANGE_BRIGHT,
  VOUR_POSITIVE,
  VOUR_WHITE,
} from "../ds/tokens";

export const carouselUiCss = String.raw`
  /* ═══ Hard caps on the art layer's copy ═══ A tag is a label, a hand note an aside:
     past their length they are cut inside their own box (the band under a two-line note
     is reserved in art.ts), never left to run off the canvas or down over the visual. */
  .art-tag { max-width: 440px; overflow: hidden; text-overflow: ellipsis; }
  /* The clamp's overflow box gets room round the glyphs: Caveat strokes overhang their
     advance, and a right-aligned note lost the tail of its last letter at the box edge. */
  .art-hand { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    padding: 2px 16px 8px; margin: -2px -16px -8px; }
  /* A server label longer than its 280px node wraps inside it instead of running out. */
  .vm-node .node-text { white-space: normal; overflow-wrap: anywhere; }
  /* The status grid on the poster cover is sized by its column count (art.ts nocGridWidth). */
  .art-hook .cover-noc { width: var(--noc-w, 100%); }
  /* Poster cover: the hook sits in a frame its notes anchor to, so a note points at the
     drawing's own corner rather than at the corner of the full-width stage around it. */
  .cover-poster .hook-frame { position: relative; display: inline-flex; max-width: 100%; }
  .cover-poster .hook-frame > .art-anno.hand.at-top-right { top: auto; bottom: calc(100% - 10px); right: -40px; }
  .cover-poster .hook-frame > .art-anno.hand.at-top-left { top: auto; bottom: calc(100% - 10px); left: -40px; }
  .cover-poster .hook-frame > .art-anno.hand.at-bottom-right { bottom: auto; top: calc(100% - 10px); right: -40px; }
  .cover-poster .hook-frame > .art-anno.hand.at-bottom-left { bottom: auto; top: calc(100% - 10px); left: -40px; }
  /* The Ink cover's hook, zoomed to the room the headline leaves (art.ts editorialHookZoom). */
  .hook-fit { flex: 1; min-height: 0; display: flex; flex-direction: column; align-self: stretch; justify-content: center; }
  .hook-fit > .anchor-wrap { flex: none; }
  /* split-content: a wide child must not widen its column. With plain 1fr the column's
     minimum was its content, so a 756px illustration pushed the copy column off the
     canvas; the drawing is sized to the column instead. */
  section.layout-split-content { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .layout-split-content .illustration-group .illus-item { flex-shrink: 1; min-width: 0; max-width: 100%; height: auto; }
  .layout-split-content .illustration-group.is-single .illus-item svg { width: 100%; height: auto; max-height: 460px; }

  /* ═══ Dot-grid paper ═══ The interface slides sit on a designer's canvas: a plain
     dot grid instead of the drafting lines, so the UI pieces read as objects on a board. */
  body section.art.paper.bg-dots {
    background:
      radial-gradient(circle, rgba(28,10,5,0.15) 1.5px, transparent 1.8px) 0 0 / 36px 36px,
      radial-gradient(48% 34% at 100% 0%, rgba(238,75,26,0.08), transparent 72%),
      radial-gradient(44% 30% at 0% 100%, rgba(238,75,26,0.06), transparent 72%),
      ${VOUR_MIST};
  }
  body section.art.bg-dots:not(.paper) {
    background:
      radial-gradient(circle, rgba(247,241,232,0.13) 1.5px, transparent 1.8px) 0 0 / 36px 36px,
      radial-gradient(50% 36% at 100% 0%, rgba(255,122,69,0.10), transparent 70%),
      radial-gradient(130% 90% at 50% 0%, ${VOUR_CHARCOAL}, ${VOUR_BLACK} 68%);
  }

  /* ═══ Cursor ═══ The tip is the svg's origin, 20px in from the box's top-left. */
  .ui-cursor { position: absolute; z-index: 7; width: 64px; height: 64px; pointer-events: none; }
  .ui-cursor svg { width: 100%; height: 100%; overflow: visible; display: block;
    filter: drop-shadow(0 8px 10px rgba(28,10,5,0.28)); }
  .ui-arrow { fill: var(--ms-accent-display); stroke: ${VOUR_WHITE}; stroke-width: 3; stroke-linejoin: round; }
  section:not(.paper) .ui-arrow { stroke: ${VOUR_BLACK}; }
  .ui-burst { fill: none; stroke: var(--ms-accent-display); stroke-width: 3.2; stroke-linecap: round; display: none; }
  .ui-cursor.burst .ui-burst { display: inline; }
  .ui-cursor.on-pill { left: calc(100% - 14px); top: -26px; }
  .ui-cursor.at-br { left: calc(100% - 26px); top: calc(100% - 28px); }
  .ui-cursor.at-cta { left: calc(100% - 50px); top: calc(100% - 42px); }
  .ui-cursor.at-link { left: calc(100% - 12px); top: calc(100% - 26px); }

  /* ═══ Chips mockup ═══ */
  .chipset { width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 22px; text-align: left; }
  .chipset-label { font-family: 'Inter', sans-serif; font-weight: 600; font-size: 32px; line-height: 1.25; color: var(--ms-accent); }
  .chipset-row { display: flex; flex-wrap: wrap; gap: 18px 20px; max-width: 100%; }
  .xchip {
    display: inline-flex; align-items: center; gap: 14px; max-width: 100%; min-width: 0;
    padding: 18px 26px; border: 2px solid rgba(238,75,26,0.36); border-radius: 16px;
    background: var(--ms-panel); box-shadow: 0 12px 22px -16px rgba(28,10,5,0.35);
    font-family: 'Inter', sans-serif; font-weight: 500; font-size: 30px; line-height: 1.2; color: var(--ms-fg);
  }
  section:not(.paper) .xchip { border-color: rgba(255,122,69,0.42); }
  .xchip-t { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .xchip-ico { display: flex; flex: none; color: var(--ms-accent-display); }
  .xchip-ico svg { width: 30px; height: 30px; }
  .xchip-dot { width: 28px; height: 28px; border-radius: 8px; background: var(--ms-accent-display); flex: none;
    box-shadow: inset 0 0 0 1.5px rgba(28,10,5,0.12); }

  /* ═══ Browser chrome (drawn site, showcase frame) ═══ */
  .ui-chrome { display: flex; align-items: center; gap: 16px; padding: 20px 26px;
    background: var(--ms-panel-deep); border-bottom: 1.5px solid var(--ms-line); }
  .ui-chrome .b-dots { margin-right: 8px; flex: none; }
  .ui-chrome-ico { display: flex; flex: none; color: var(--ms-fg-faint); }
  .ui-chrome-ico.dim { opacity: 0.45; }
  .ui-chrome-ico svg, .ui-url svg { width: 26px; height: 26px; fill: none; stroke: currentColor;
    stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .ui-url { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: center; gap: 10px;
    padding: 9px 22px; border-radius: 12px; background: var(--ms-panel); border: 1px solid var(--ms-line);
    font-family: 'Inter', sans-serif; font-weight: 500; font-size: 22px; color: var(--ms-fg-muted); }
  .ui-url svg { width: 20px; height: 20px; flex: none; }
  .ui-url span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }

  /* ═══ Site mockup ═══ */
  .site { width: 100%; background: var(--ms-panel); border: 1.5px solid var(--ms-line); border-radius: 24px;
    overflow: hidden; text-align: left; box-shadow: 0 24px 60px rgba(28,10,5,0.10); }
  .site-page { padding: 0 0 44px; }
  .site-top { display: flex; align-items: center; gap: 28px; padding: 24px 40px; border-bottom: 1px solid var(--ms-line); }
  .site-logo { display: flex; align-items: center; gap: 12px; min-width: 0;
    font-family: 'Sora', sans-serif; font-weight: 800; font-size: 26px; color: var(--ms-fg); }
  .site-logo i { font-style: normal; width: 42px; height: 42px; border-radius: 12px; flex: none;
    display: grid; place-items: center; background: var(--ms-accent); color: var(--ms-accent-on); font-size: 24px; }
  .site-logo span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 260px; }
  .site-menu { display: flex; gap: 26px; margin-left: auto; min-width: 0; overflow: hidden; white-space: nowrap;
    font-family: 'Inter', sans-serif; font-weight: 500; font-size: 21px; color: var(--ms-fg-muted); }
  .site-signin { margin-left: auto; flex: none; padding: 10px 22px; border-radius: 999px; border: 1.5px solid var(--ms-line);
    font-family: 'Inter', sans-serif; font-weight: 600; font-size: 20px; color: var(--ms-fg); }
  .site-menu + .site-signin { margin-left: 0; }
  .site-hero { padding: 56px 60px 48px; display: flex; flex-direction: column; align-items: center; text-align: center; }
  .site-name { max-width: 100%; overflow-wrap: anywhere; font-family: 'Sora', sans-serif; font-weight: 800;
    font-size: 60px; line-height: 1.1; letter-spacing: -0.03em; color: var(--ms-fg);
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .site-tag { margin-top: 16px; max-width: 760px; font-family: 'Inter', sans-serif; font-weight: 500;
    font-size: 30px; line-height: 1.4; color: var(--ms-fg-muted);
    display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .site-cta { margin-top: 28px; display: inline-flex; align-items: center; gap: 12px; max-width: 100%;
    padding: 16px 32px; border-radius: 999px; background: var(--ms-fg); color: var(--ms-panel);
    font-family: 'Inter', sans-serif; font-weight: 600; font-size: 24px; white-space: nowrap; }
  .site-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; padding: 0 40px; }
  .site-card { border: 1.5px solid var(--ms-line); border-radius: 18px; padding: 28px; background: var(--ms-panel-deep); min-height: 170px; }
  .site-card-mark { display: block; width: 36px; height: 36px; border-radius: 10px; background: rgba(238,75,26,0.18); margin-bottom: 16px; }
  .site-card-t { font-family: 'Sora', sans-serif; font-weight: 700; font-size: 26px; line-height: 1.2; color: var(--ms-fg);
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .site-card-b { margin-top: 8px; font-family: 'Inter', sans-serif; font-weight: 500; font-size: 21px; line-height: 1.4;
    color: var(--ms-fg-muted); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .site-card.ghost i { display: block; width: 36px; height: 36px; border-radius: 10px; background: var(--ms-line); }
  .site-card.ghost b { display: block; height: 18px; border-radius: 9px; background: var(--ms-line); margin-top: 22px; width: 80%; }
  .site-card.ghost b.s { width: 55%; margin-top: 12px; }
  .site.shot .shot-body > .diag-wrap { margin: 0 !important; }
  .site.shot .diag-screenshot img { display: block; width: 100%; height: auto; }

  /* ═══ Step ═══ A pill being clicked, a headline, one bulleted line, the examples. */
  section.comp-step > .step-stack { margin: auto 0; width: 100%; display: flex; flex-direction: column; align-items: flex-start; padding-bottom: 12px; }
  .step-pill-wrap { position: relative; display: inline-flex; max-width: 760px; }
  .step-pill { display: inline-block; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    padding: 17px 34px 16px; border-radius: 999px; background: var(--ms-accent-display); color: ${VOUR_WHITE};
    font-family: 'Sora', sans-serif; font-weight: 700; font-size: 32px; line-height: 1.15; letter-spacing: -0.01em;
    box-shadow: 0 14px 26px -14px rgba(238,75,26,0.7); }
  section.art:not(.paper) .step-pill { color: ${VOUR_BLACK}; }
  section.comp-step h1.art-head { margin: 44px 0 0; max-width: 100%; }
  .step-bullet { margin: 36px 0 0; display: flex; align-items: flex-start; gap: 22px; max-width: 100%;
    font-family: 'Inter', sans-serif; font-weight: 500; font-size: 36px; line-height: 1.38; color: var(--ms-fg); }
  .step-bullet i { flex: none; width: 22px; height: 22px; margin-top: 15px; border-radius: 50%; background: var(--ms-accent-display); }
  .step-bullet span { display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
  .step-visual { margin-top: 56px; width: 100%; display: flex; justify-content: flex-start; }
  .art-vis.flat { filter: none !important; }

  /* ═══ Showcase ═══ Number, name, address, one line, and the page running off the slide. */
  section.comp-showcase { align-items: center; text-align: center; padding-bottom: 0; }
  /* The window is taller than the slide on purpose; nothing above it may give way to it. */
  section.comp-showcase > * { flex-shrink: 0; }
  section.comp-showcase > .show-mast { align-self: stretch; display: grid; grid-template-columns: 1fr auto 1fr; }
  .show-mast .art-brand { justify-self: start; }
  .show-index { font-family: 'Sora', sans-serif; font-weight: 700; font-size: 46px; line-height: 1; letter-spacing: -0.02em; color: var(--ms-fg-faint); }
  section.art .show-mast .geser { justify-self: end; position: static; }
  section.comp-showcase h1.show-title { margin: 56px 0 0; max-width: 100%; }
  .show-link { position: relative; margin-top: 22px; display: inline-flex; align-items: center; gap: 14px; max-width: 820px; color: var(--ms-accent); }
  .show-link-ico { display: flex; flex: none; }
  .show-link-ico svg { width: 38px; height: 38px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .show-link-t { font-family: 'Inter', sans-serif; font-weight: 600; font-size: 38px; line-height: 1.3;
    text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: 8px;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  section.comp-showcase .show-desc { margin-top: 30px; max-width: 880px; font-size: 34px;
    display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .show-window { margin-top: 52px; width: 1000px; height: 1100px; flex: none; align-self: center; text-align: left;
    border-radius: 26px 26px 0 0; overflow: hidden; box-shadow: 0 40px 80px -24px rgba(28,10,5,0.40); }
  section.art:not(.paper) .show-window { box-shadow: 0 40px 80px -24px rgba(0,0,0,0.7); }
  .show-window > .diag-wrap { margin: 0 !important; height: 100%; align-items: stretch; }
  .show-window .site, .show-window .browser { height: 100%; border-radius: 26px 26px 0 0; box-shadow: none; }
  .show-window > .site.shot { height: 100%; border-radius: 26px 26px 0 0; }
  /* A dashboard is a page too: under its stat cards an empty chart panel carries the page
     on to the slide's edge, instead of a white field that reads as unfinished. */
  .show-window .browser { display: flex; flex-direction: column; }
  .show-window .browser::after { content: ""; flex: 1; min-height: 360px; margin: 0 32px 32px; border-radius: 16px;
    border: 1.5px solid var(--ms-line);
    background:
      linear-gradient(180deg, transparent 52%, rgba(238,75,26,0.10)),
      repeating-linear-gradient(0deg, var(--ms-line) 0 1.5px, transparent 1.5px 64px); }
  body section:not(.paper) .browser { background: ${VOUR_BLACK}; }

  /* ═══ Poster outro ═══ The CTA is being clicked. */
  .art-cta { position: relative; }

  /* ═══ Select cover ═══ */
  section.cover-select { align-items: center; text-align: center; }
  section.cover-select > .sel-main { margin: auto 0; width: 100%; display: flex; flex-direction: column; align-items: center; }
  .sel-eyebrow { margin-bottom: 30px; max-width: 860px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    font-family: 'JetBrains Mono', monospace; font-weight: 600; font-size: 26px; letter-spacing: 0.14em;
    text-transform: uppercase; color: var(--ms-fg-muted); }
  .sel-labels { display: flex; flex-wrap: wrap; justify-content: center; max-width: 880px; margin-bottom: 44px; padding: 0 14px; }
  .sel-label { position: relative; display: inline-block; max-width: 520px; margin: 4px -14px; padding: 12px 28px 13px;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    background: var(--ms-panel); border-radius: 14px; box-shadow: 0 18px 30px -16px rgba(28,10,5,0.35), 0 0 0 1px var(--ms-line);
    transform: translateY(var(--y, 0)) rotate(var(--r, 0deg));
    font-family: 'Sora', sans-serif; font-weight: 700; font-size: 40px; line-height: 1.2; color: var(--ms-fg); }
  .sel-label.mono { z-index: 1; font-family: 'JetBrains Mono', monospace; font-size: 36px; letter-spacing: -0.01em; color: var(--ms-accent); }
  section.cover-select h1.sel-head { margin: 0; max-width: 100%; letter-spacing: -0.045em; }
  /* The selection covers the line, not the font's whole box: an inline background spans
     ascender to descender (~1.26em on a 1.02 line) and ran up over the line above. */
  .sel { position: relative; isolation: isolate; white-space: nowrap; padding: 0 0.06em; }
  .sel::before { content: ""; position: absolute; z-index: -1; left: 0; right: 0; top: 0.17em; bottom: 0.03em; background: rgba(238,75,26,0.17); }
  .sel-h { position: absolute; top: 0.13em; bottom: 0; width: 5px; background: var(--ms-accent-display); }
  .sel-h.l { left: -5px; }
  .sel-h.r { right: -5px; }
  .sel-h.l::before, .sel-h.r::after { content: ""; position: absolute; left: 50%; width: 24px; height: 24px; margin-left: -12px;
    border-radius: 50%; background: var(--ms-accent-display); }
  .sel-h.l::before { top: -18px; }
  .sel-h.r::after { bottom: -18px; }
  .fn-mark { position: relative; top: 0.08em; margin-left: 0.04em; font-size: 0.5em; vertical-align: top; color: var(--ms-accent-display); }
  .sel-sub { margin: 36px 0 0; max-width: 860px; font-family: 'JetBrains Mono', monospace; font-weight: 500; font-size: 38px; line-height: 1.32;
    color: var(--ms-accent); display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
  .sel-by { margin-top: 40px; display: inline-flex; align-items: center; gap: 14px; }
  .sel-by .brand-handle { font-size: 28px; }
  section.cover-select > .art-foot { align-self: stretch; }
  .fn-line { max-width: 700px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
    font-family: 'JetBrains Mono', monospace; font-weight: 500; font-size: 22px; line-height: 1.35; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ms-fg-muted); }

  /* ═══ Scatter cover ═══ The centre column (x 180-900, y 340-1000) is the headline's;
     every fragment lives in a margin slot with its own size cap. */
  section.cover-scatter { padding: 0; }
  .sc-main { position: absolute; left: 180px; right: 180px; top: 340px; height: 660px; z-index: 2;
    display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  .sc-kicker { margin-bottom: 26px; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    font-family: 'JetBrains Mono', monospace; font-weight: 600; font-size: 26px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--ms-accent); }
  section.cover-scatter h1.sc-head { margin: 0; max-width: 100%; letter-spacing: -0.045em; }
  .sc-rule { position: relative; flex: none; width: 460px; height: 2px; margin-top: 40px; background: var(--ms-accent-display); }
  .sc-rule i { position: absolute; left: 50%; top: 50%; width: 18px; height: 18px; margin: -9px 0 0 -9px;
    background: var(--ms-panel); border: 2.5px solid var(--ms-accent-display); }
  .sc-lede { margin: 34px 0 0; max-width: 720px; font-family: 'Inter', sans-serif; font-weight: 500; font-size: 34px; line-height: 1.36;
    color: var(--ms-fg-muted); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .sc-lede .a { color: var(--ms-accent); }

  .sc-prop { position: absolute; z-index: 3; text-align: left; transform: rotate(var(--r, 0deg));
    background: var(--ms-panel); border-radius: 18px; box-shadow: 0 24px 40px -22px rgba(28,10,5,0.45), 0 0 0 1px var(--ms-line); }
  .sc-prop.s1 { left: 54px; top: 92px; max-width: 400px; --r: -4deg; }
  .sc-prop.s1.sc-comment { width: 400px; }
  .sc-prop.s2 { left: 492px; top: 104px; --r: 3deg; }
  .sc-prop.s3 { right: 64px; top: 128px; max-width: 320px; --r: 5deg; }
  .sc-prop.s5 { right: 24px; top: 566px; --r: -3deg; }
  .sc-prop.s6 { left: 58px; top: 1046px; max-width: 460px; --r: -3deg; }
  .sc-prop.s7 { right: 70px; top: 1060px; max-width: 340px; --r: 4deg; }

  .sc-comment { display: flex; align-items: flex-start; gap: 18px; padding: 22px 24px; }
  .sc-avatar { flex: none; width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center;
    background: rgba(238,75,26,0.16); color: var(--ms-accent); font-family: 'Sora', sans-serif; font-weight: 700; font-size: 26px; }
  .sc-c-main { min-width: 0; }
  .sc-c-head { display: flex; align-items: baseline; gap: 10px; }
  .sc-c-head b { max-width: 190px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    font-family: 'Sora', sans-serif; font-weight: 700; font-size: 24px; color: var(--ms-fg); }
  .sc-c-head span { white-space: nowrap; font-family: 'Inter', sans-serif; font-size: 20px; color: var(--ms-fg-faint); }
  .sc-c-text { margin-top: 6px; font-family: 'Inter', sans-serif; font-weight: 500; font-size: 25px; line-height: 1.35; color: var(--ms-fg-muted);
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .sc-tag { padding: 18px 26px; border-radius: 16px; background: var(--ms-accent-display); color: ${VOUR_WHITE};
    box-shadow: 0 20px 34px -18px rgba(238,75,26,0.8);
    font-family: 'Inter', sans-serif; font-weight: 600; font-size: 27px; line-height: 1.3; }
  .sc-two { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .sc-one { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sc-tile > .ui-cursor.at-br { left: calc(100% - 16px); top: calc(100% - 16px); }
  .sc-tile { width: 124px; padding: 18px 0 14px; border-radius: 26px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
  .sc-tile-ico { display: flex; color: var(--ms-accent-display); }
  .sc-tile-cap { max-width: 104px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    font-family: 'JetBrains Mono', monospace; font-weight: 600; font-size: 17px; color: var(--ms-fg-muted); }
  .sc-swatch .sc-sw { width: 84px; height: 70px; border-radius: 14px; background: var(--ms-accent-display); }
  .sc-code { display: flex; align-items: center; gap: 12px; padding: 16px 22px; border-radius: 14px;
    background: ${VOUR_BLACK}; color: ${VOUR_WHITE}; font-family: 'JetBrains Mono', monospace; font-weight: 500; font-size: 24px; }
  .sc-prompt { flex: none; color: ${VOUR_ORANGE_BRIGHT}; }
  .sc-file { display: flex; align-items: center; gap: 12px; padding: 16px 22px;
    font-family: 'JetBrains Mono', monospace; font-weight: 600; font-size: 24px; color: var(--ms-fg); }
  .sc-file-ico { display: flex; flex: none; color: var(--ms-accent-display); }
  .sc-status { display: flex; align-items: center; gap: 12px; padding: 14px 22px; border-radius: 999px;
    font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 22px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ms-fg); }
  .sc-status i { flex: none; width: 14px; height: 14px; border-radius: 50%; background: ${VOUR_POSITIVE}; box-shadow: 0 0 0 5px rgba(53,107,52,0.16); }

  .sc-select { position: absolute; z-index: 2; right: 14px; top: 548px; width: 160px; height: 188px;
    border: 2px dashed var(--ms-accent-display); transform: rotate(-3deg); }
  .sc-select i { position: absolute; width: 14px; height: 14px; background: var(--ms-panel); border: 2px solid var(--ms-accent-display); }
  .sc-select i:nth-child(1) { left: -8px; top: -8px; }
  .sc-select i:nth-child(2) { right: -8px; top: -8px; }
  .sc-select i:nth-child(3) { left: -8px; bottom: -8px; }
  .sc-select i:nth-child(4) { right: -8px; bottom: -8px; }

  .sc-toolbar { position: absolute; z-index: 3; left: 34px; top: 420px; width: 92px; padding: 14px 0;
    display: flex; flex-direction: column; align-items: center; gap: 14px; transform: rotate(-2deg);
    background: var(--ms-panel); border-radius: 26px; color: var(--ms-fg-muted);
    box-shadow: 0 24px 40px -22px rgba(28,10,5,0.45), 0 0 0 1px var(--ms-line); }
  .sc-toolbar span { width: 64px; height: 64px; display: grid; place-items: center; border-radius: 16px; }
  .sc-toolbar span.on { background: rgba(238,75,26,0.14); color: var(--ms-accent-display); box-shadow: inset 0 0 0 2px var(--ms-accent-display); }
  .sc-toolbar .sc-more { height: 36px; }
  .sc-toolbar .sc-more svg { width: 28px; height: 28px; fill: none; stroke: currentColor; stroke-width: 2.2; transform: rotate(90deg); }

  .sc-brand { position: absolute; z-index: 3; left: 50%; top: 1172px; transform: translateX(-50%);
    display: inline-flex; align-items: center; gap: 14px; padding: 12px 30px 12px 12px; border-radius: 999px;
    background: var(--ms-panel); box-shadow: 0 0 0 1px var(--ms-line), 0 18px 32px -20px rgba(28,10,5,0.4);
    font-family: 'Inter', sans-serif; font-weight: 600; font-size: 28px; color: var(--ms-fg); }
  .art-bg > .sc-star { left: 318px; top: 1232px; }
  .sc-star svg { width: 52px; height: 52px; fill: none; stroke: ${VOUR_ORANGE}; stroke-opacity: 0.7; stroke-width: 1.6; stroke-linejoin: round; }
  section.art .geser.sc-geser { position: absolute; left: auto; right: 80px; bottom: 66px; }
`;

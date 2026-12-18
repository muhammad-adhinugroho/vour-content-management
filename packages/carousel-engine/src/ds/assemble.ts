import type { Slide, SlidePlan } from "../ds/schema";
import { slideSchema } from "../ds/schema";
import { repairSlide } from "../ds/repair";
import { renderSlide } from "../ds/render-slide";
import { carouselCss } from "../ds/carousel-css";
import { carouselExtraCss } from "../ds/carousel-css-extra";
import { carouselArtCss } from "../ds/carousel-css-art";
import { carouselUiCss } from "../ds/carousel-css-ui";
import { inlineFontFaceCss } from "../ds/fonts-inline";

/**
 * The slide as the renderer should see it: repaired and parsed, whatever path it came by.
 *
 * Three routes reach this function with a plan that was never parsed — the wizard's
 * preview (`/api/assemble`), the export capture and the automation run — so the art
 * layer's tolerance (`.catch`, sliced arrays, clamped copy) and the repair pass only ever
 * applied to a freshly generated plan. A stored, edited or hand-built plan, or one from a
 * weaker model, went to the renderer raw. Every slide now goes through the same repair
 * and parse as a generated one; a slide that still cannot parse renders as it was, so
 * this can only ever make a deck safer, never refuse one.
 */
export function normalizeSlide(slide: Slide): Slide {
  let copy: unknown;
  try {
    copy = structuredClone(slide);
  } catch {
    return slide;
  }
  repairSlide(copy);
  const parsed = slideSchema.safeParse(copy);
  return parsed.success ? parsed.data : slide;
}

export function assembleCarousel(plan: SlidePlan): string {
  const { title, caption, hashtags, slides } = plan;
  const meta = JSON.stringify(
    { title, caption, hashtags },
    null,
    2
  );
  // Index is passed explicitly: renderSlide uses it to scope any custom CSS to
  // its own slide, so one slide's <style> cannot restyle the rest of the deck.
  const body = slides.map((slide, i) => renderSlide(normalizeSlide(slide), i)).join("\n");
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<script type="application/json" id="vourdev-meta">
${meta}
</script>
<style>${inlineFontFaceCss}</style>
<style>${carouselCss}</style>
<style>${carouselExtraCss}</style>
<style>${carouselArtCss}</style>
<style>${carouselUiCss}</style>
</head>
<body>
${body}
</body>
</html>`;
}

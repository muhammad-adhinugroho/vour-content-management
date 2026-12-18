import { describe, expect, it } from "vitest";
import {
  assembleCarousel,
  compressFlowSteps,
  repairSlidePlan,
  samplePlan,
  slidePlanSchema,
  VourCarouselPipeline,
  VOICE_RULE,
} from "../src/index";

describe("packages/carousel-engine", () => {
  it("preserves @vourdev voice rules and publishing contract", () => {
    expect(VOICE_RULE).toContain("gw");
    expect(VOICE_RULE).toContain("lu");
    expect(samplePlan.hashtags).toHaveLength(5);
    const repaired = repairSlidePlan(structuredClone(samplePlan));
    const parsed = slidePlanSchema.parse(repaired);
    expect(parsed.slides.length).toBeGreaterThanOrEqual(3);
  });

  it("folds flow steps > 3 linearly into first, focus, last", () => {
    const folded = compressFlowSteps([
      { label: "A" },
      { label: "B" },
      { label: "C", focus: true },
      { label: "D" },
    ]);
    expect(folded.map((s) => s.label)).toEqual(["A", "C", "D"]);
  });

  it("assembles complete standalone HTML via pipeline contract", async () => {
    const pipeline = new VourCarouselPipeline();
    const html = await pipeline.assembleHtml(samplePlan);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("<section");
    expect(html).toContain(samplePlan.title);
  });
});

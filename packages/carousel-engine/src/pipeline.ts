import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type {
  AIProvider,
  BriefInput,
  CapturedSlide,
  CarouselMechanismPipeline,
  EvidenceAttempt,
  MarkdownBrief,
  RevisionEntry,
} from "./contracts";
import {
  generateBrief as runGenerateBrief,
  generateSlidePlan as runGenerateSlidePlan,
  polishBriefVoice as runPolishBriefVoice,
  reviseSlidePlanScoped as runReviseSlidePlanScoped,
} from "./ai/generate";
import { resolveLanguageModel } from "./ai/local-adapter";
import { assembleCarousel } from "./ds/assemble";
import type { SlidePlan } from "./ds/schema";
import { captureCarouselServer } from "./export/capture-server";
import { SLIDE_H, SLIDE_W } from "./export/slide-format";
import { fulfillWebEvidence } from "./evidence/fulfill";

export class VourCarouselPipeline implements CarouselMechanismPipeline<SlidePlan> {
  readonly id = "vour-carousel-ds-v1";
  readonly version = "1.0.0";

  async generateBrief(input: BriefInput, provider: AIProvider): Promise<MarkdownBrief> {
    const model = resolveLanguageModel(provider.kind, provider.modelId);
    const angleHint = input.angle ? `\nSudut pembahasan: ${input.angle}` : "";
    const productHint = input.productHint
      ? `\nProduk relevan (jembatan edukatif natural, bukan hard-sell): ${input.productHint.name} (${input.productHint.keyBenefit})`
      : "";
    const brief = await runGenerateBrief(`${input.idea}${angleHint}${productHint}`, model);
    return { brief, wordCount: brief.split(/\s+/).filter(Boolean).length };
  }

  async polishVoice(brief: string, provider: AIProvider): Promise<string> {
    const model = resolveLanguageModel(provider.kind, provider.modelId);
    return runPolishBriefVoice(brief, model);
  }

  async generateSlidePlan(
    brief: string,
    mockupStats: Record<string, number>,
    provider: AIProvider
  ): Promise<{ plan: SlidePlan; repairsApplied: string[] }> {
    const model = resolveLanguageModel(provider.kind, provider.modelId);
    const underusedTypes = Object.entries(mockupStats)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 10)
      .map(([k]) => k);
    const plan = await runGenerateSlidePlan(brief, model, { underusedTypes });
    return { plan, repairsApplied: [] };
  }

  async reviseScoped(
    current: SlidePlan,
    instruction: string,
    memory: RevisionEntry[],
    provider: AIProvider
  ): Promise<{ plan: SlidePlan; summary: string; touchedSlides: number[] }> {
    const model = resolveLanguageModel(provider.kind, provider.modelId);
    const history = memory.map((m) => ({ request: m.instruction, outcome: m.summary }));
    const res = await runReviseSlidePlanScoped(current, instruction, model, history);
    return {
      plan: res.plan,
      summary: res.changed.join("; ") || "Revisi diterapkan.",
      touchedSlides: res.scope.slides,
    };
  }

  async fulfillEvidence(
    plan: SlidePlan,
    mode: "interactive" | "headless", _outputDir?: string, provider?: AIProvider
  ): Promise<{ plan: SlidePlan; attempts: EvidenceAttempt[] }> {
    const model = resolveLanguageModel(provider?.kind, provider?.modelId);
    const res = await fulfillWebEvidence(plan, {
      path: mode === "interactive" ? "user" : "automation",
      proposer: model,
      judge: model,
    });
    const attempts: EvidenceAttempt[] = res.attempts.map((a) => ({
      slideIndex: a.slideIndex ?? 0,
      target: a.entity,
      status: a.outcome === "captured" ? "captured" : "manual_required",
      reason: a.reason,
      candidateUrls: a.url ? [a.url] : undefined,
    }));
    return { plan: res.plan, attempts };
  }

  async assembleHtml(plan: SlidePlan): Promise<string> {
    return assembleCarousel(plan);
  }

  async captureSlides(html: string, outputDir: string): Promise<CapturedSlide[]> {
    mkdirSync(outputDir, { recursive: true });
    const buffers = await captureCarouselServer(html);
    return buffers.map((buf, index) => {
      const hash = createHash("sha256").update(buf).digest("hex").slice(0, 16);
      const filename = `slide-${String(index + 1).padStart(2, "0")}-${hash}.jpg`;
      const fullPath = path.join(outputDir, filename);
      writeFileSync(fullPath, buf);
      return {
        index,
        filename,
        path: fullPath,
        hash,
        width: SLIDE_W,
        height: SLIDE_H,
        bytes: buf.length,
      };
    });
  }
}

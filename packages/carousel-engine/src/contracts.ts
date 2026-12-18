import { z } from "zod";

export const AIProviderKindSchema = z.enum([
  "local-claude",
  "local-codex",
  "local-opencode",
  "local-antigravity",
  "local-freebuff",
  "omniroute",
]);
export type AIProviderKind = z.infer<typeof AIProviderKindSchema>;

export interface AIProvider {
  modelId?: string;
  kind: AIProviderKind;
  label: string;
  available: boolean;
  generateText(opts: { system: string; prompt: string; maxTokens?: number }): Promise<string>;
}

export interface BriefInput {
  idea: string;
  topicId?: string;
  angle?: string;
  productHint?: {
    name: string;
    keyBenefit: string;
    ctaText: string;
  };
}

export interface MarkdownBrief {
  brief: string;
  wordCount: number;
}

export interface RevisionEntry {
  instruction: string;
  summary: string;
  createdAt: number;
}

export interface EvidenceAttempt {
  slideIndex: number;
  target: string;
  status: "captured" | "failed" | "manual_required";
  reason?: string;
  candidateUrls?: string[];
  imagePath?: string;
  dataUrl?: string;
}

export interface CapturedSlide {
  index: number;
  filename: string;
  path: string;
  hash: string;
  width: number;
  height: number;
  bytes: number;
}

export interface CarouselMechanismPipeline<TPlan = unknown> {
  readonly id: string;
  readonly version: string;
  generateBrief(input: BriefInput, provider: AIProvider): Promise<MarkdownBrief>;
  polishVoice(brief: string, provider: AIProvider): Promise<string>;
  generateSlidePlan(
    brief: string,
    mockupStats: Record<string, number>,
    provider: AIProvider
  ): Promise<{ plan: TPlan; repairsApplied: string[] }>;
  reviseScoped(
    current: TPlan,
    instruction: string,
    memory: RevisionEntry[],
    provider: AIProvider
  ): Promise<{ plan: TPlan; summary: string; touchedSlides: number[] }>;
  fulfillEvidence(
    plan: TPlan,
    mode: "interactive" | "headless",
    outputDir: string
  ): Promise<{ plan: TPlan; attempts: EvidenceAttempt[] }>;
  assembleHtml(plan: TPlan): Promise<string>;
  captureSlides(html: string, outputDir: string): Promise<CapturedSlide[]>;
}

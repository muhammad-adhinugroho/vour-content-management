import { checkedSelection } from "../agents/models";
import { Hono } from "hono";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  createAIProvider,
  detectProviders,
  normalizeUploadedEvidence,
  samplePlan,
  VourCarouselPipeline,
  type AIProviderKind,
  type SlidePlan,
} from "@vcm/carousel-engine";
import { getDb } from "../db/schema";
import { CAROUSELS_DIR } from "../paths";

export const carouselsRoutes = new Hono();
const pipeline = new VourCarouselPipeline();

async function selectedProvider(body: { provider?: AIProviderKind; modelId?: string }, r: { [key: string]: unknown }) {
  const kind = body.provider || (r.model as AIProviderKind) || "local-claude";
  return createAIProvider(kind, await checkedSelection(kind, body.modelId ?? (kind === r.model ? r.model_id : "")));
}

function safeJson<T>(raw: unknown, fallback: T): T {
  try {
    if (!raw) return fallback;
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

async function computeMockupStats(): Promise<Record<string, number>> {
  const res = await getDb().execute("SELECT slide_plan_json FROM carousels WHERE slide_plan_json IS NOT NULL");
  const counts: Record<string, number> = {};
  for (const row of res.rows) {
    const plan = safeJson<SlidePlan | null>(row.slide_plan_json, null);
    for (const s of plan?.slides ?? []) {
      const m = (s as any).mockup?.type;
      if (m) counts[m] = (counts[m] ?? 0) + 1;
    }
  }
  return counts;
}

carouselsRoutes.get("/", async (c) => {
  const res = await getDb().execute("SELECT * FROM carousels ORDER BY updated_at DESC");
  const carousels = res.rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    model: String(r.model), modelId: String(r.model_id ?? ""),
    status: String(r.status),
    slideCount: safeJson<SlidePlan | null>(r.slide_plan_json, null)?.slides.length ?? 0,
    slides: safeJson<any[]>(r.slide_paths_json, []),
    topicId: r.topic_id ? String(r.topic_id) : null,
    dueAt: r.due_at ? String(r.due_at) : null,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }));
  return c.json({ carousels, providers: detectProviders(), pipeline: { id: pipeline.id, version: pipeline.version } });
});

carouselsRoutes.post("/", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const id = `car-${Date.now().toString(36)}-${randomBytes(2).toString("hex")}`;
  const now = Date.now();
  const useSample = Boolean(body.sample);
  const title = useSample ? samplePlan.title : String(body.title || body.idea || "Untitled Carousel").slice(0, 90);
  const model = String(body.provider || "local-claude");
  const plan = useSample ? samplePlan : null;

  await getDb().execute({
    sql: `INSERT INTO carousels (id, title, model, model_id, brief_md, slide_plan_json, slide_paths_json, evidence_json, caption, hashtags_json, status, topic_id, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, '[]', '[]', ?, ?, 'draft', ?, ?, ?)`,
    args: [
      id,
      title,
      model, await checkedSelection(model, body.modelId),
      useSample ? `# ${samplePlan.title}\n\nSample deck ready to inspect and export.` : String(body.brief || ""),
      plan ? JSON.stringify(plan) : null,
      plan?.caption ?? "",
      JSON.stringify(plan?.hashtags ?? ["fyp", "backend", "devtools", "coding", "vourdev"]),
      body.topicId ?? null,
      now,
      now,
    ],
  });

  return c.json({ id }, 201);
});

carouselsRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  const res = await getDb().execute({ sql: "SELECT * FROM carousels WHERE id = ?", args: [id] });
  const r = res.rows[0];
  if (!r) return c.json({ error: "Carousel not found" }, 404);

  const memRes = await getDb().execute({
    sql: "SELECT instruction, summary, created_at FROM revision_memory WHERE carousel_id = ? ORDER BY created_at DESC LIMIT 20",
    args: [id],
  });

  const plan = safeJson<SlidePlan | null>(r.slide_plan_json, null);
  const previewHtml = plan ? await pipeline.assembleHtml(plan) : null;

  return c.json({
    carousel: {
      id: String(r.id),
      title: String(r.title),
      model: String(r.model), modelId: String(r.model_id ?? ""),
      briefMd: String(r.brief_md || ""),
      plan,
      slides: safeJson<any[]>(r.slide_paths_json, []),
      evidence: safeJson<any[]>(r.evidence_json, []),
      caption: String(r.caption || ""),
      hashtags: safeJson<string[]>(r.hashtags_json, []),
      status: String(r.status),
      topicId: r.topic_id ? String(r.topic_id) : null,
      dueAt: r.due_at ? String(r.due_at) : null,
      createdAt: Number(r.created_at),
      updatedAt: Number(r.updated_at),
    },
    revisionMemory: memRes.rows.map((m) => ({
      instruction: String(m.instruction),
      summary: String(m.summary),
      createdAt: Number(m.created_at),
    })),
    previewHtml,
  });
});

carouselsRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  await getDb().execute({
    sql: `UPDATE carousels SET
            title = COALESCE(?, title),
            model = COALESCE(?, model),
            model_id = COALESCE(?, model_id),
            brief_md = COALESCE(?, brief_md),
            slide_plan_json = COALESCE(?, slide_plan_json),
            status = COALESCE(?, status),
            due_at = COALESCE(?, due_at),
            updated_at = ?
          WHERE id = ?`,
    args: [
      body.title ?? null,
      body.provider ?? null,
      body.provider ? await checkedSelection(body.provider, body.modelId) : null,
      body.briefMd ?? null,
      body.plan ? JSON.stringify(body.plan) : null,
      body.status ?? null,
      body.dueAt ?? null,
      Date.now(),
      id,
    ],
  });
  return c.json({ ok: true });
});

carouselsRoutes.post("/:id/brief", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  const r = (await getDb().execute({sql: "SELECT model, model_id FROM carousels WHERE id = ?", args: [id]})).rows[0];
  if (!r) return c.json({error: "Carousel not found"}, 404);
  const provider = await selectedProvider(body, r);
  const generated = await pipeline.generateBrief(
    { idea: String(body.idea || ""), angle: body.angle, productHint: body.productHint },
    provider
  );
  const brief = body.polishVoice !== false ? await pipeline.polishVoice(generated.brief, provider) : generated.brief;
  await getDb().execute({
    sql: "UPDATE carousels SET brief_md = ?, model = ?, model_id = ?, updated_at = ? WHERE id = ?",
    args: [brief, provider.kind, provider.modelId ?? "", Date.now(), id],
  });
  return c.json({ brief });
});

carouselsRoutes.post("/:id/plan", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => ({}));
  const res = await getDb().execute({ sql: "SELECT * FROM carousels WHERE id = ?", args: [id] });
  const r = res.rows[0];
  if (!r) return c.json({ error: "Not found" }, 404);

  const brief = String(body.briefMd || r.brief_md || "");
  if (!brief.trim()) return c.json({ error: "Markdown brief is empty" }, 400);

  const provider = await selectedProvider(body, r);
  const stats = await computeMockupStats();
  const { plan } = await pipeline.generateSlidePlan(brief, stats, provider);

  let finalPlan = plan;
  let attempts: any[] = [];
  if (body.fulfillEvidence !== false) {
    const ev = await pipeline.fulfillEvidence(plan, "interactive", undefined, provider);
    finalPlan = ev.plan;
    attempts = ev.attempts;
  }

  await getDb().execute({
    sql: "UPDATE carousels SET model = ?, model_id = ?, title = ?, slide_plan_json = ?, evidence_json = ?, caption = ?, hashtags_json = ?, updated_at = ? WHERE id = ?",
    args: [
      provider.kind, provider.modelId ?? "",
      finalPlan.title,
      JSON.stringify(finalPlan),
      JSON.stringify(attempts),
      finalPlan.caption,
      JSON.stringify(finalPlan.hashtags),
      Date.now(),
      id,
    ],
  });
  const previewHtml = await pipeline.assembleHtml(finalPlan);
  return c.json({ plan: finalPlan, attempts, previewHtml });
});

carouselsRoutes.post("/:id/revise", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  const res = await getDb().execute({ sql: "SELECT * FROM carousels WHERE id = ?", args: [id] });
  const r = res.rows[0];
  if (!r || !r.slide_plan_json) return c.json({ error: "Slide plan not generated yet" }, 400);

  const current = JSON.parse(String(r.slide_plan_json)) as SlidePlan;
  const memRes = await getDb().execute({
    sql: "SELECT instruction, summary, created_at FROM revision_memory WHERE carousel_id = ? ORDER BY created_at DESC LIMIT 12",
    args: [id],
  });
  const memory = memRes.rows.map((m) => ({
    instruction: String(m.instruction),
    summary: String(m.summary),
    createdAt: Number(m.created_at),
  }));

  const provider = await selectedProvider(body, r);
  const revised = await pipeline.reviseScoped(current, String(body.instruction || ""), memory, provider);

  const now = Date.now();
  await getDb().execute({
    sql: "UPDATE carousels SET model = ?, model_id = ?, title = ?, slide_plan_json = ?, caption = ?, hashtags_json = ?, updated_at = ? WHERE id = ?",
    args: [
      provider.kind, provider.modelId ?? "",
      revised.plan.title,
      JSON.stringify(revised.plan),
      revised.plan.caption,
      JSON.stringify(revised.plan.hashtags),
      now,
      id,
    ],
  });
  await getDb().execute({
    sql: "INSERT INTO revision_memory (id, carousel_id, instruction, scope_json, summary, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    args: [
      `mem-${now.toString(36)}`,
      id,
      String(body.instruction || ""),
      JSON.stringify({ slides: revised.touchedSlides }),
      revised.summary,
      now,
    ],
  });

  const previewHtml = await pipeline.assembleHtml(revised.plan);
  return c.json({ plan: revised.plan, summary: revised.summary, touchedSlides: revised.touchedSlides, previewHtml });
});

carouselsRoutes.post("/:id/evidence", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  const res = await getDb().execute({ sql: "SELECT slide_plan_json FROM carousels WHERE id = ?", args: [id] });
  const r = res.rows[0];
  if (!r || !r.slide_plan_json) return c.json({ error: "Plan not found" }, 404);

  const plan = JSON.parse(String(r.slide_plan_json)) as SlidePlan;
  const slideIndex = Number(body.slideIndex);
  const normalized = await normalizeUploadedEvidence(String(body.dataUrl || ""), body.cropRatio);

  const slide = plan.slides[slideIndex] as any;
  if (slide?.role === "point" && slide?.mockup?.type === "screenshot") {
    slide.mockup.evidenceStatus = "captured";
    slide.mockup.screenshotImage = { dataUrl: normalized.dataUrl, width: normalized.width, height: normalized.height };
  }

  await getDb().execute({
    sql: "UPDATE carousels SET slide_plan_json = ?, updated_at = ? WHERE id = ?",
    args: [JSON.stringify(plan), Date.now(), id],
  });
  const previewHtml = await pipeline.assembleHtml(plan);
  return c.json({ plan, warning: normalized.warning, previewHtml });
});

carouselsRoutes.post("/:id/export", async (c) => {
  const id = c.req.param("id");
  const res = await getDb().execute({ sql: "SELECT * FROM carousels WHERE id = ?", args: [id] });
  const r = res.rows[0];
  if (!r || !r.slide_plan_json) return c.json({ error: "Slide plan missing" }, 400);

  const plan = JSON.parse(String(r.slide_plan_json)) as SlidePlan;
  const html = await pipeline.assembleHtml(plan);
  const outDir = path.join(CAROUSELS_DIR, id);
  const captured = await pipeline.captureSlides(html, outDir);

  await getDb().execute({
    sql: "UPDATE carousels SET slide_paths_json = ?, status = 'exported', updated_at = ? WHERE id = ?",
    args: [JSON.stringify(captured), Date.now(), id],
  });
  return c.json({ ok: true, slides: captured });
});

carouselsRoutes.get("/:id/slides/:file", (c) => {
  const id = c.req.param("id");
  const file = path.basename(c.req.param("file"));
  const full = path.join(CAROUSELS_DIR, id, file);
  if (!existsSync(full)) return c.text("Not found", 404);
  return new Response(readFileSync(full), { headers: { "Content-Type": "image/jpeg" } });
});

import { checkedSelection } from "../agents/models";
import { Hono } from "hono";
import { randomBytes } from "node:crypto";
import { getDb } from "../db/schema";
import { createAIProvider, detectProviders, isDuplicateTopic } from "@vcm/carousel-engine";
import { scaffoldProjectFromUpload } from "../video/scaffold";

export const topicsRoutes = new Hono();

topicsRoutes.get("/", async (c) => {
  const [tRes, pRes] = await Promise.all([
    getDb().execute("SELECT * FROM topics ORDER BY updated_at DESC"),
    getDb().execute("SELECT * FROM products WHERE active = 1"),
  ]);

  const topics = tRes.rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    category: String(r.category),
    formatTarget: String(r.format_target),
    status: String(r.status),
    description: String(r.description || ""),
    keywords: JSON.parse(String(r.keywords_json || "[]")) as string[],
    angle: String(r.angle || ""),
    targetAudienceFit: String(r.target_audience_fit || ""),
    relatedProductId: r.related_product_id ? String(r.related_product_id) : null,
    source: String(r.source || "manual"),
    priority: Number(r.priority || 5),
    carouselId: r.carousel_id ? String(r.carousel_id) : null,
    editId: r.edit_id ? String(r.edit_id) : null,
    dueAt: r.due_at ? String(r.due_at) : null,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }));

  const products = pRes.rows.map((p) => ({
    id: String(p.id),
    name: String(p.name),
    price: String(p.price),
    keyBenefit: String(p.key_benefit),
    ctaText: String(p.cta_text),
    active: Boolean(p.active),
  }));

  return c.json({ topics, products });
});

topicsRoutes.post("/", async (c) => {
  const body = await c.req.json();
  const title = String(body.title || "").trim();
  if (!title) return c.json({ error: "Topic title is required" }, 400);
  const id = `top-${Date.now().toString(36)}-${randomBytes(2).toString("hex")}`;
  const now = Date.now();

  await getDb().execute({
    sql: `INSERT INTO topics (id, title, category, format_target, status, description, keywords_json, angle, related_product_id, source, priority, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?, ?)`,
    args: [
      id,
      title,
      String(body.category || "evergreen"),
      String(body.formatTarget || "both"),
      String(body.status || "idea"),
      String(body.description || ""),
      JSON.stringify(Array.isArray(body.keywords) ? body.keywords : []),
      String(body.angle || ""),
      body.relatedProductId ?? null,
      Number(body.priority || 5),
      now,
      now,
    ],
  });
  return c.json({ id }, 201);
});

topicsRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  await getDb().execute({
    sql: `UPDATE topics SET
            title = COALESCE(?, title),
            category = COALESCE(?, category),
            format_target = COALESCE(?, format_target),
            status = COALESCE(?, status),
            angle = COALESCE(?, angle),
            updated_at = ?
          WHERE id = ?`,
    args: [
      body.title ?? null,
      body.category ?? null,
      body.formatTarget ?? null,
      body.status ?? null,
      body.angle ?? null,
      Date.now(),
      id,
    ],
  });
  return c.json({ ok: true });
});

topicsRoutes.delete("/:id", async (c) => {
  await getDb().execute({ sql: "DELETE FROM topics WHERE id = ?", args: [c.req.param("id")] });
  return c.json({ ok: true });
});

// Topic Intelligence Agent: extract candidates from Obsidian / raw work notes -> pending_review
topicsRoutes.post("/extract-notes", async (c) => {
  const body = await c.req.json();
  const rawNotes = String(body.rawNotes || "").trim();
  if (rawNotes.length < 10) return c.json({ error: "Paste raw notes (at least 10 characters)" }, 400);

  const [prodRes, existingRes] = await Promise.all([
    getDb().execute("SELECT * FROM products WHERE active = 1"),
    getDb().execute("SELECT id, title, keywords_json FROM topics"),
  ]);
  const products = prodRes.rows.map((p) => ({
    id: String(p.id),
    name: String(p.name),
    keyBenefit: String(p.key_benefit),
  }));
  const existingTitles = existingRes.rows.map((r) => String(r.title));

  const providers = detectProviders();
  const activeProv = process.env.VCM_SKIP_AI_STUDY === "1" || body.offline ? null : providers.find((p) => p.available && (!body.provider || p.kind === body.provider));
  if (body.provider && !activeProv && !body.offline && process.env.VCM_SKIP_AI_STUDY !== "1") return c.json({error: "Provider unavailable"}, 400);
  let candidates: Array<{
    title: string;
    category: string;
    formatTarget: string;
    targetAudienceFit: string;
    relatedProductId?: string;
    suggestedAngle?: string;
  }> = [];

  if (activeProv) {
    const provider = createAIProvider(activeProv.kind, await checkedSelection(activeProv.kind, body.modelId));
    const productList = products.map((p) => `- id: "${p.id}", name: "${p.name}", keyBenefit: "${p.keyBenefit}"`).join("\n");
    const raw = await provider.generateText({
      system: `Kamu adalah Topic Research Agent untuk kreator edukasi teknologi (web dev, AI tools, productivity).
Ekstrak kandidat topik untuk Video Reel maupun Carousel dari catatan mentah.
Kategori hanya: evergreen | trending | personal | product.
Format target: video | carousel | both.
Daftar produk aktif:
${productList || "(tidak ada)"}
Output STRICT JSON: { "candidates": [ { "title": "...", "category": "evergreen|trending|personal|product", "formatTarget": "both|video|carousel", "targetAudienceFit": "...", "relatedProductId": "...", "suggestedAngle": "..." } ] }`,
      prompt: rawNotes,
    });
    const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    const parsed = first >= 0 && last > first ? JSON.parse(cleaned.slice(first, last + 1)) : { candidates: [] };
    candidates = parsed.candidates ?? [];
  } else {
    // Offline deterministic paragraph split fallback when no CLI/API is active
    candidates = rawNotes
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter((p) => p.length > 20)
      .slice(0, 5)
      .map((p) => ({
        title: p.split(/[.!?\n]/)[0].slice(0, 85),
        category: "personal",
        formatTarget: "both",
        targetAudienceFit: "Praktik langsung developer dari catatan kerja harian.",
      }));
  }

  const inserted: string[] = [];
  const now = Date.now();
  for (const cand of candidates) {
    if (!cand.title || isDuplicateTopic(cand.title, existingTitles).isDuplicate) continue;
    existingTitles.push(cand.title);
    const id = `top-${now.toString(36)}-${randomBytes(2).toString("hex")}`;
    await getDb().execute({
      sql: `INSERT INTO topics (id, title, category, format_target, status, description, keywords_json, angle, target_audience_fit, related_product_id, source, priority, created_at, updated_at)
            VALUES (?, ?, ?, ?, 'pending_review', '', '[]', ?, ?, ?, 'research-agent-mvp', 7, ?, ?)`,
      args: [
        id,
        cand.title.slice(0, 120),
        ["evergreen", "trending", "personal", "product"].includes(cand.category) ? cand.category : "evergreen",
        ["video", "carousel", "both"].includes(cand.formatTarget) ? cand.formatTarget : "both",
        cand.suggestedAngle ?? "",
        cand.targetAudienceFit ?? "",
        cand.category === "product" ? cand.relatedProductId ?? null : null,
        now,
        now,
      ],
    });
    inserted.push(id);
  }

  return c.json({ ok: true, count: inserted.length, ids: inserted });
});

// Launch either a Faceless Video Edit OR a Carousel Deck directly from any topic
topicsRoutes.post("/:id/launch", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  const target: "video" | "carousel" = body.target === "video" ? "video" : "carousel";

  const res = await getDb().execute({ sql: "SELECT * FROM topics WHERE id = ?", args: [id] });
  const topic = res.rows[0];
  if (!topic) return c.json({ error: "Topic not found" }, 404);

  const now = Date.now();
  if (target === "carousel") {
    const carId = `car-${now.toString(36)}-${randomBytes(2).toString("hex")}`;
    await getDb().execute({
      sql: `INSERT INTO carousels (id, title, model, brief_md, slide_paths_json, evidence_json, caption, hashtags_json, status, topic_id, created_at, updated_at)
            VALUES (?, ?, 'local-claude', ?, '[]', '[]', '', '["fyp","coding","devtools","engineering","vourdev"]', 'draft', ?, ?, ?)`,
      args: [
        carId,
        String(topic.title).slice(0, 90),
        `# ${topic.title}\n\n${topic.angle ? `Angle: ${topic.angle}\n` : ""}`,
        id,
        now,
        now,
      ],
    });
    await getDb().execute({ sql: "UPDATE topics SET carousel_id = ?, status = 'queued', updated_at = ? WHERE id = ?", args: [carId, now, id] });
    return c.json({ ok: true, target: "carousel", id: carId });
  }

  const styleSlug = String(body.styleSlug || "faceless-reel");
  const scaffolded = await scaffoldProjectFromUpload({
    title: String(topic.title),
    mode: "faceless",
    styleSlug,
    scriptText: `# ${topic.title}\n${topic.angle || ""}`,
  });
  await getDb().execute({
    sql: `INSERT INTO edits (id, title, mode, style_slug, project_dir, status, duration_sec, active_version, topic_id, created_at, updated_at)
          VALUES (?, ?, 'faceless', ?, ?, 'draft', 0, 'V1', ?, ?, ?)`,
    args: [scaffolded.id, String(topic.title), styleSlug, scaffolded.projectDir, id, now, now],
  });
  await getDb().execute({ sql: "UPDATE topics SET edit_id = ?, status = 'queued', updated_at = ? WHERE id = ?", args: [scaffolded.id, now, id] });
  return c.json({ ok: true, target: "video", id: scaffolded.id });
});

import { checkedSelection } from "../agents/models";
import { Hono } from "hono";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getDb } from "../db/schema";
import { REFS_DIR, REVENG_DIR } from "../paths";
import { getAgentCatalog, normalizeAgentId, type CliAgentId } from "../agents/cli-bridge";
import {
  continueReverseJobFromCheckpoint,
  getReverseJob,
  REVERSE_STEPS,
  startReverseEngineerJob,
} from "../reverse-engineer/orchestrator";

export const reverseEngineerRoutes = new Hono();

reverseEngineerRoutes.get("/", async (c) => {
  const res = await getDb().execute("SELECT id FROM reverse_jobs ORDER BY created_at DESC LIMIT 20");
  const jobs = (await Promise.all(res.rows.map((r) => getReverseJob(String(r.id))))).filter(Boolean);

  const localRefs: Array<{ label: string; path: string }> = [];
  if (existsSync(REFS_DIR)) {
    for (const f of readdirSync(REFS_DIR)) {
      if (f.endsWith(".mp4")) localRefs.push({ label: f, path: path.join(REFS_DIR, f) });
    }
    const th = path.join(REFS_DIR, "Talking Head");
    if (existsSync(th)) {
      for (const f of readdirSync(th)) {
        if (f.endsWith(".mp4")) localRefs.push({ label: `Talking Head/${f}`, path: path.join(th, f) });
      }
    }
  }

  return c.json({ steps: REVERSE_STEPS, jobs, localRefs, agents: getAgentCatalog() });
});

reverseEngineerRoutes.post("/", async (c) => {
  const ct = c.req.header("content-type") || "";
  let refs: string[] = [];
  let styleName = "";
  let baseEngine = "auto";
  let modelId = "";
  let agent: CliAgentId = "claude";
  let showPlanFirst = true;
  let testTakePath: string | undefined;

  if (ct.includes("multipart/form-data")) {
    const body = await c.req.parseBody();
    styleName = String(body.styleName || "").trim();
    baseEngine = String(body.baseEngine || "auto");
    agent = normalizeAgentId(body.agent);
    modelId = await checkedSelection(agent, body.modelId);
    showPlanFirst = body.showPlanFirst !== "false";

    const rawUrls = String(body.refsText || "")
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    refs.push(...rawUrls);

    const upDir = path.join(REVENG_DIR, "_uploads");
    mkdirSync(upDir, { recursive: true });
    if (body.refFile instanceof File) {
      const dest = path.join(upDir, `${Date.now()}-${body.refFile.name}`);
      writeFileSync(dest, Buffer.from(await body.refFile.arrayBuffer()));
      refs.unshift(dest);
    }
    if (body.testTake instanceof File) {
      const dest = path.join(upDir, `take-${Date.now()}-${body.testTake.name}`);
      writeFileSync(dest, Buffer.from(await body.testTake.arrayBuffer()));
      testTakePath = dest;
    }
  } else {
    const json = await c.req.json();
    refs = Array.isArray(json.refs)
      ? json.refs.map(String).filter(Boolean)
      : String(json.refsText || "")
          .split(/[\n,]+/)
          .map((s) => s.trim())
          .filter(Boolean);
    styleName = String(json.styleName || "").trim();
    baseEngine = String(json.baseEngine || "auto");
    agent = normalizeAgentId(json.agent);
    modelId = await checkedSelection(agent, json.modelId);
    showPlanFirst = json.showPlanFirst !== false;
    testTakePath = typeof json.testTakePath === "string" ? json.testTakePath : undefined;
  }

  if (!refs.length) return c.json({ error: "Provide at least 1 reference video URL or file path." }, 400);
  if (!styleName) styleName = `Style ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;

  const job = await startReverseEngineerJob({ refs, styleName, baseEngine, agent, modelId, showPlanFirst, testTakePath });
  return c.json({ job }, 201);
});

reverseEngineerRoutes.get("/:id", async (c) => {
  const job = await getReverseJob(c.req.param("id"));
  if (!job) return c.json({ error: "Job not found" }, 404);
  return c.json({ job });
});

reverseEngineerRoutes.post("/:id/approve", async (c) => {
  const id = c.req.param("id");
  const existing = await getReverseJob(id);
  if (!existing) return c.json({ error: "Job not found" }, 404);
  const job = await continueReverseJobFromCheckpoint(id);
  return c.json({ job });
});

reverseEngineerRoutes.get("/:id/sheet", async (c) => {
  const job = await getReverseJob(c.req.param("id"));
  if (!job) return c.text("Not found", 404);
  const sheet = path.join(job.workDir, "sheets", "ref-1-cut-sheet.jpg");
  if (!existsSync(sheet)) return c.text("Not found", 404);
  return new Response(readFileSync(sheet), { headers: { "Content-Type": "image/jpeg" } });
});

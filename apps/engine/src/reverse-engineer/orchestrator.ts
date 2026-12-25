import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { getDb } from "../db/schema";
import { eventBus } from "../events/bus";
import { buildToolEnv, REVENG_DIR, resolvePythonBin, VCM_ROOT } from "../paths";
import { createAIProvider, type AIProviderKind } from "@vcm/carousel-engine";
import { normalizeAgentId, type CliAgentId } from "../agents/cli-bridge";
import { slugify } from "../video/scaffold";

const execFileAsync = promisify(execFile);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PY_DIR = path.join(HERE, "py");

export const REVERSE_STEPS = [
  { step: 1, title: "Get the videos", desc: "fetch.py downloads each reference at full resolution into its own folder and keeps a list of sources." },
  { step: 2, title: "Measure", desc: "measure.py reads every frame, separates audio, reads cuts, palette, and transcribes spoken words." },
  { step: 3, title: "Look and listen", desc: "AI goes through every cut sheet and full-resolution frame, verifies cuts, and logs transition mechanics." },
  { step: 4, title: "Write the study", desc: "Documents screen time share, colours, type specs, transitions frame by frame, beat map, pacing, and sound." },
  { step: 5, title: "Checkpoint: your OK", desc: "Stops and shows the style summary, signature moves with numbers, base editor, and local plan before building." },
  { step: 6, title: "Build the style", desc: "Builds a reusable skill in library/<style> and symlinks it into Studio (My styles) & agent skills." },
  { step: 7, title: "Test and score", desc: "Edits a test take, measures the edit, and scores it against the reference study. Skipped without a test take." },
] as const;

export interface ReverseJobRecord {
  id: string;
  styleSlug: string;
  styleName: string;
  baseEngine: string;
  agent: string;
  modelId: string;
  showPlanFirst: boolean;
  stage: number;
  status: "running" | "checkpoint" | "completed" | "failed";
  refs: string[];
  testTakePath?: string | null;
  studySummary: string;
  signatureMoves: string[];
  scorecard: any;
  logs: string[];
  workDir: string;
  cutSheetUrl?: string;
  createdAt: number;
  updatedAt: number;
}

function appendLog(logs: string[], msg: string): string[] {
  return [...logs.slice(-80), `[${new Date().toLocaleTimeString()}] ${msg}`];
}

async function updateJob(id: string, patch: Partial<{
  stage: number;
  status: string;
  baseEngine: string;
  studySummary: string;
  signatureMoves: string[];
  scorecard: any;
  logs: string[];
}>): Promise<ReverseJobRecord | null> {
  const db = getDb();
  const res = await db.execute({ sql: "SELECT * FROM reverse_jobs WHERE id = ?", args: [id] });
  const row = res.rows[0];
  if (!row) return null;

  const next = {
    stage: patch.stage ?? Number(row.stage),
    status: patch.status ?? String(row.status),
    baseEngine: patch.baseEngine ?? String(row.base_engine),
    studySummary: patch.studySummary ?? String(row.study_summary),
    signatureMoves: patch.signatureMoves ?? JSON.parse(String(row.signature_moves_json || "[]")),
    scorecard: patch.scorecard ?? JSON.parse(String(row.scorecard_json || "{}")),
    logs: patch.logs ?? JSON.parse(String(row.logs_json || "[]")),
    updatedAt: Date.now(),
  };

  await db.execute({
    sql: `UPDATE reverse_jobs SET stage=?, status=?, base_engine=?, study_summary=?, signature_moves_json=?, scorecard_json=?, logs_json=?, updated_at=? WHERE id=?`,
    args: [
      next.stage,
      next.status,
      next.baseEngine,
      next.studySummary,
      JSON.stringify(next.signatureMoves),
      JSON.stringify(next.scorecard),
      JSON.stringify(next.logs),
      next.updatedAt,
      id,
    ],
  });

  const job = await getReverseJob(id);
  eventBus.emit("reverse-engineer", job, { jobId: id });
  return job;
}

export async function getReverseJob(id: string): Promise<ReverseJobRecord | null> {
  const res = await getDb().execute({ sql: "SELECT * FROM reverse_jobs WHERE id = ?", args: [id] });
  const r = res.rows[0];
  if (!r) return null;
  const workDir = String(r.work_dir);
  const sheetPath = path.join(workDir, "sheets", "ref-1-cut-sheet.jpg");
  return {
    id: String(r.id),
    styleSlug: String(r.style_slug),
    styleName: String(r.style_name),
    baseEngine: String(r.base_engine),
    agent: String(r.agent), modelId: String(r.model_id ?? ""),
    showPlanFirst: Boolean(r.show_plan_first),
    stage: Number(r.stage),
    status: String(r.status) as ReverseJobRecord["status"],
    refs: JSON.parse(String(r.refs_json || "[]")),
    testTakePath: r.test_take_path ? String(r.test_take_path) : null,
    studySummary: String(r.study_summary || ""),
    signatureMoves: JSON.parse(String(r.signature_moves_json || "[]")),
    scorecard: JSON.parse(String(r.scorecard_json || "{}")),
    logs: JSON.parse(String(r.logs_json || "[]")),
    workDir,
    cutSheetUrl: existsSync(sheetPath) ? `/api/reverse-engineer/${r.id}/sheet` : undefined,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  };
}

export async function startReverseEngineerJob(input: {
  refs: string[];
  styleName: string;
  baseEngine?: string;
  agent?: CliAgentId;
  modelId?: string;
  showPlanFirst?: boolean;
  testTakePath?: string;
}): Promise<ReverseJobRecord> {
  const id = `rev-${Date.now().toString(36)}-${randomBytes(2).toString("hex")}`;
  const styleSlug = slugify(input.styleName || `custom-style-${id.slice(-4)}`);
  const workDir = path.join(REVENG_DIR, `${styleSlug}-${id.slice(-4)}`);
  mkdirSync(workDir, { recursive: true });

  const now = Date.now();
  await getDb().execute({
    sql: `INSERT INTO reverse_jobs (id, style_slug, style_name, base_engine, agent, model_id, show_plan_first, stage, status, refs_json, test_take_path, study_summary, signature_moves_json, scorecard_json, logs_json, work_dir, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'running', ?, ?, '', '[]', '{}', ?, ?, ?, ?)`,
    args: [
      id,
      styleSlug,
      input.styleName.trim() || styleSlug,
      input.baseEngine || "auto",
      input.agent || "claude", input.modelId ?? "",
      input.showPlanFirst === false ? 0 : 1,
      JSON.stringify(input.refs),
      input.testTakePath ?? null,
      JSON.stringify([`[${new Date().toLocaleTimeString()}] Job created for "${input.styleName}"`]),
      workDir,
      now,
      now,
    ],
  });

  const job = (await getReverseJob(id))!;
  void runStages1to5(job).catch(async (err) => {
    const cur = await getReverseJob(id);
    await updateJob(id, {
      status: "failed",
      logs: appendLog(cur?.logs ?? [], `Error: ${err instanceof Error ? err.message : String(err)}`),
    });
  });
  return job;
}

async function runStages1to5(job: ReverseJobRecord): Promise<void> {
  const py = resolvePythonBin();
  const env = buildToolEnv();
  let logs = job.logs;

  // Stage 1: fetch.py
  logs = appendLog(logs, "Stage 1/7: Fetching reference video(s) at full resolution...");
  await updateJob(job.id, { stage: 1, logs });
  await execFileAsync(py, [path.join(PY_DIR, "fetch.py"), "--work-dir", job.workDir, "--refs", ...job.refs], { env });

  // Stage 2: measure.py
  logs = appendLog(logs, "Stage 2/7: Measuring frame cuts, palette, brightness, audio RMS & words...");
  await updateJob(job.id, { stage: 2, logs });
  await execFileAsync(py, [path.join(PY_DIR, "measure.py"), "--work-dir", job.workDir], { env });

  const metrics = JSON.parse(readFileSync(path.join(job.workDir, "metrics.json"), "utf8"));
  const agg = metrics.aggregate;
  const chosenBase = job.baseEngine === "auto" ? agg.recommended_base || "graphite" : job.baseEngine;

  // Stage 3 & 4: Look & listen + Write the study
  logs = appendLog(logs, "Stage 3/7: Inspecting cut sheets & writing style study...");
  await updateJob(job.id, { stage: 3, baseEngine: chosenBase, logs });

  const signatureMoves = [
    `${agg.median_shot_s}s median shot length (${agg.cuts_per_min} cuts/min)`,
    `Palette: ${(agg.palette || []).join(" · ")}`,
    `Luminance polarity: ${agg.dark_ratio > agg.light_ratio ? "Dark studio plate" : "Light editorial plate"} (mean ${agg.mean_brightness}/255)`,
    `Base architecture: ${chosenBase} (HyperFrames + FFmpeg local pipeline)`,
  ];

  let studySummary = `Reverse-engineered "${job.styleName}" built on ${chosenBase}: ${agg.median_shot_s}s median shot pacing (${agg.cuts_per_min} cuts/min) with ${(agg.palette || []).slice(0, 3).join(", ")} palette.`;
  let studyMarkdown = `# ${job.styleName}: Style Study\n\n- Summary: ${studySummary}\n- Base engine: ${chosenBase}\n- Cut timestamps: ${(metrics.primary.cut_timestamps || []).join(", ")}s\n`;

  // Optional AI Vision / Study enrichment when a headless local CLI agent is available
  const agentId = normalizeAgentId(job.agent);
  const providerKind: AIProviderKind =
    agentId === "codex"
      ? "local-codex"
      : agentId === "opencode"
        ? "local-opencode"
        : agentId === "antigravity"
          ? "local-antigravity"
          : agentId === "freebuff"
            ? "local-freebuff"
            : "local-claude";
  const provider = createAIProvider(providerKind, job.modelId);
  if (provider.available && process.env.VCM_SKIP_AI_STUDY !== "1") {
    try {
      const aiStudy = await provider.generateText({
        system: "You are a film editor analyzing quantitative cut metrics. Summarize the editing style concisely in 1-2 crisp sentences + 3 bullet editing rules. Never invent numbers.",
        prompt: `Analyze these measured video reference metrics and produce a concise editorial style study for "${job.styleName}" built on "${chosenBase}":\n${JSON.stringify(metrics.primary, null, 2).slice(0, 3500)}`,
      });
      if (aiStudy.trim()) {
        studyMarkdown += `\n## AI Editorial Study\n${aiStudy.trim()}\n`;
        const firstLine = aiStudy.trim().split("\n").find((l) => l.trim() && !l.startsWith("#"));
        if (firstLine) studySummary = firstLine.trim().slice(0, 260);
      }
    } catch (e) {
      logs = appendLog(logs, `AI study fallback used (${e instanceof Error ? e.message : "offline"})`);
    }
  }

  writeFileSync(path.join(job.workDir, "STUDY.md"), studyMarkdown);
  logs = appendLog(logs, "Stage 4/7: STUDY.md written.");
  await updateJob(job.id, { stage: 4, baseEngine: chosenBase, studySummary, signatureMoves, logs });

  if (job.showPlanFirst) {
    logs = appendLog(logs, "Stage 5/7: Checkpoint ready — awaiting your OK to build skill.");
    await updateJob(job.id, { stage: 5, status: "checkpoint", logs });
    return;
  }

  await continueReverseJobFromCheckpoint(job.id);
}

export async function continueReverseJobFromCheckpoint(jobId: string): Promise<ReverseJobRecord> {
  const job = await getReverseJob(jobId);
  if (!job) throw new Error("Reverse Engineer job not found");

  const env = buildToolEnv();
  let logs = appendLog(job.logs, "Stage 6/7: Building reusable style skill & linking to Studio...");
  await updateJob(jobId, { stage: 6, status: "running", logs });

  await execFileAsync(
    "node",
    [
      path.join(HERE, "scaffold-style.mjs"),
      "--slug",
      job.styleSlug,
      "--name",
      job.styleName,
      "--base",
      job.baseEngine === "auto" ? "graphite" : job.baseEngine,
      "--workDir",
      job.workDir,
    ],
    { env }
  );

  // Stage 7: Test and score. Without a test take there is nothing to compare: the reference always matches itself.
  const testTarget = job.testTakePath && existsSync(job.testTakePath) ? job.testTakePath : null;
  logs = appendLog(
    logs,
    testTarget
      ? "Stage 7/7: Scoring test output against reference metrics..."
      : `Stage 7/7: ${job.testTakePath ? "Test take not found" : "No test take supplied"}, style not scored.`
  );
  await updateJob(jobId, { stage: 7, logs });

  let scorecard: any = {};
  if (testTarget) {
    const { stdout } = await execFileAsync(
      resolvePythonBin(),
      [path.join(PY_DIR, "score.py"), "--work-dir", job.workDir, "--test-video", testTarget],
      { env }
    );
    scorecard = JSON.parse(stdout.trim());
  }

  const skillDir = path.join(VCM_ROOT, "video-skills", "Skills-editing-type", "library", job.styleSlug);
  await getDb().execute({
    sql: `INSERT OR REPLACE INTO custom_styles (slug, name, base_engine, description, study_path, skill_dir, score_json, source_refs_json, status, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ready', ?)`,
    args: [
      job.styleSlug,
      job.styleName,
      job.baseEngine,
      job.studySummary,
      path.join(job.workDir, "STUDY.md"),
      skillDir,
      JSON.stringify(scorecard),
      JSON.stringify(job.refs),
      Date.now(),
    ],
  });

  logs = appendLog(logs, `Complete! Style "${job.styleName}" is live in My Styles & agent skills.`);
  return (await updateJob(jobId, { stage: 7, status: "completed", scorecard, logs }))!;
}

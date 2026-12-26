import { checkedSelection } from "../agents/models";
import { mediaResponse } from "../video/stream";
import { Hono, type Context } from "hono";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";
import { getDb } from "../db/schema";
import {
  buildTimelineData,
  projectNLE,
  exportDualMp4,
  loadNotes,
  locateElementLines,
  safeJoin,
  saveAnnotatedFrame,
  saveNotes,
  scanEditDirectory,
  type FrameNote,
} from "../video/project";
import type { AttachmentUpload } from "../video/attachments";
import { ScaffoldError, scaffoldProjectFromUpload, scaffoldSampleEdit } from "../video/scaffold";
import {
  getActiveRun,
  getAgentCatalog,
  listClaudeSessionsForDir,
  normalizeAgentId,
  PROGRESS_STEPS,
  startAgentRun,
  stopActiveRun,
} from "../agents/cli-bridge";
import { importAudio, saveNLEState, transcribe } from "../video/nle";
import {
  createCaptionBlock,
  deleteCaptionBlock,
  readCaptionSnapshot,
  restoreCaptionSnapshot,
  updateCaptionBlock,
  type CaptionSnapshot,
} from "../video/captions";
import { EDITS_DIR } from "../paths";
import { isInside, moveToTrash } from "../video/trash";
import { appendChat, loadChat } from "../agents/chat-log";

export const editsRoutes = new Hono();

/** Runs the agent and remembers its session id so Continue can resume it later, even after a restart. */
async function trackedRun(editId: string, opts: Parameters<typeof startAgentRun>[0]) {
  const res = await startAgentRun(opts);
  if (res.sessionId) {
    await getDb().execute({ sql: "UPDATE edits SET last_session_id = ? WHERE id = ?", args: [res.sessionId, editId] });
  }
  return res;
}

async function getEditRow(id: string) {
  const res = await getDb().execute({ sql: "SELECT * FROM edits WHERE id = ?", args: [id] });
  return res.rows[0] ?? null;
}

type EditMode = "footage" | "faceless";
const parseMode = (value: unknown, fallback: EditMode): EditMode =>
  value === "footage" || value === "faceless" ? value : fallback;
const defaultStyle = (mode: EditMode) => (mode === "faceless" ? "slab" : "graphite");

async function scaffoldOr4xx(c: Context, run: () => ReturnType<typeof scaffoldProjectFromUpload>) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof ScaffoldError) return c.json({ error: error.message }, 400);
    throw error;
  }
}

editsRoutes.get("/", async (c) => {
  const res = await getDb().execute("SELECT * FROM edits ORDER BY updated_at DESC");
  const edits = res.rows.map((r) => {
    const dir = String(r.project_dir);
    const scanned = existsSync(dir) ? scanEditDirectory(dir) : { entries: [], videos: [], versions: ["V1"] };
    return {
      id: String(r.id),
      title: String(r.title),
      mode: String(r.mode),
      styleSlug: String(r.style_slug),
      projectDir: dir,
      status: String(r.status),
      durationSec: Number(r.duration_sec) || scanned.entries[0]?.duration || 0,
      activeVersion: String(r.active_version || "V1"),
      topicId: r.topic_id ? String(r.topic_id) : null,
      dueAt: r.due_at ? String(r.due_at) : null,
      hasLivePreview: scanned.entries.length > 0,
      renderedCount: scanned.videos.filter((v) => v.kind !== "raw").length,
      isWorking: Boolean(getActiveRun(String(r.id))),
      createdAt: Number(r.created_at),
      updatedAt: Number(r.updated_at),
    };
  });
  return c.json({ edits, agents: getAgentCatalog() });
});

editsRoutes.post("/", async (c) => {
  const ct = c.req.header("content-type") || "";
  if (ct.includes("multipart/form-data")) {
    // `all` keeps every file sent as "attachments"; a field sent once is still a single value.
    const body = await c.req.parseBody({ all: true });
    const mode = parseMode(body.mode, "footage");
    const styleSlug = String(body.styleSlug || defaultStyle(mode));
    if (styleSlug === "storyboard" && (mode !== "footage" || !(body.file instanceof File) || !/\.(mp4|mov|m4v|webm)$/i.test(body.file.name))) {
      return c.json({ error: "Choose a video for Storyboard (MP4, MOV, M4V or WebM)." }, 400);
    }
    const title = String(body.title || (body.file instanceof File ? body.file.name.replace(/\.[^.]+$/, "") : `${mode}-edit`));
    const scriptText = typeof body.scriptText === "string" ? body.scriptText : undefined;
    const startAi = body.startAi !== "false";
    const agent = normalizeAgentId(body.agent);
    const modelId = await checkedSelection(agent, body.modelId);

    const field = (value: unknown) => (typeof value === "string" ? value : "");
    let uploadedPath: string | undefined;
    if (body.file instanceof File) {
      const tmpDir = path.join(EDITS_DIR, "_uploads");
      mkdirSync(tmpDir, { recursive: true });
      uploadedPath = path.join(tmpDir, `${Date.now()}-${path.basename(body.file.name)}`);
      const buf = Buffer.from(await body.file.arrayBuffer());
      writeFileSync(uploadedPath, buf);
    }

    const attachments: AttachmentUpload[] = [];
    const attachDir = path.join(EDITS_DIR, "_uploads", `attach-${randomBytes(6).toString("hex")}`);
    for (const file of [body.attachments].flat()) {
      if (!(file instanceof File)) continue;
      mkdirSync(attachDir, { recursive: true });
      const held = path.join(attachDir, String(attachments.length));
      writeFileSync(held, Buffer.from(await file.arrayBuffer()));
      attachments.push({ name: file.name, path: held });
    }

    const scaffolded = await scaffoldOr4xx(c, () => scaffoldProjectFromUpload({
      title,
      mode,
      styleSlug,
      uploadedFilePath: uploadedPath,
      scriptText,
      attachments,
      links: field(body.links),
      notes: field(body.notes),
    })).finally(() => rmSync(attachDir, { recursive: true, force: true }));
    if (scaffolded instanceof Response) return scaffolded;

    const now = Date.now();
    await getDb().execute({
      sql: `INSERT INTO edits (id, title, mode, style_slug, project_dir, status, duration_sec, active_version, created_at, updated_at, agent, model_id)
            VALUES (?, ?, ?, ?, ?, ?, 0, 'V1', ?, ?, ?, ?)`,
      args: [scaffolded.id, title, mode, styleSlug, scaffolded.projectDir, startAi ? "working" : "draft", now, now, agent, modelId],
    });

    if (startAi) {
      void trackedRun(scaffolded.id, {
        editId: scaffolded.id,
        cwd: scaffolded.projectDir,
        agent, modelId,
        prompt: scaffolded.initialPrompt,
      }).then(async (res) => {
        await getDb().execute({
          sql: "UPDATE edits SET status = ?, updated_at = ? WHERE id = ?",
          args: [res.ok ? "ready" : "draft", Date.now(), scaffolded.id],
        });
      });
    }

    return c.json({ id: scaffolded.id, projectDir: scaffolded.projectDir }, 201);
  }

  const json = await c.req.json().catch(() => ({}));
  if (json.sample) {
    const s = await scaffoldSampleEdit();
    const now = Date.now();
    await getDb().execute({
      sql: `INSERT INTO edits (id, title, mode, style_slug, project_dir, status, duration_sec, active_version, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 'ready', 6, 'V1', ?, ?)`,
      args: [s.id, s.title, s.mode, s.styleSlug, s.projectDir, now, now],
    });
    return c.json({ id: s.id, projectDir: s.projectDir }, 201);
  }

  const title = String(json.title || "Untitled Edit");
  const mode = parseMode(json.mode, "faceless");
  const styleSlug = String(json.styleSlug || defaultStyle(mode));
  const scaffolded = await scaffoldOr4xx(c, () => scaffoldProjectFromUpload({
    title,
    mode,
    styleSlug,
    scriptText: typeof json.scriptText === "string" ? json.scriptText : undefined,
  }));
  if (scaffolded instanceof Response) return scaffolded;
  const now = Date.now();
  await getDb().execute({
    sql: `INSERT INTO edits (id, title, mode, style_slug, project_dir, status, duration_sec, active_version, topic_id, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, 'draft', 0, 'V1', ?, ?, ?)`,
    args: [scaffolded.id, title, mode, styleSlug, scaffolded.projectDir, json.topicId ?? null, now, now],
  });
  return c.json({ id: scaffolded.id, projectDir: scaffolded.projectDir }, 201);
});

editsRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  const row = await getEditRow(id);
  if (!row) return c.json({ error: "Edit not found" }, 404);
  const projectDir = String(row.project_dir);
  const scanned = existsSync(projectDir) ? scanEditDirectory(projectDir) : { entries: [], videos: [], versions: ["V1"] };
  const timeline = existsSync(projectDir)
    ? await buildTimelineData(projectDir)
    : { duration: 0, fps: 30, width: 1080, height: 1920, scenes: [], captions: [], sfx: [], waveform: [], filmstrip: [], notes: [] };

  const activeRun = getActiveRun(id);
  const sessions = existsSync(projectDir) ? listClaudeSessionsForDir(projectDir) : [];

  return c.json({
    edit: {
      id: String(row.id),
      title: String(row.title),
      mode: String(row.mode),
      styleSlug: String(row.style_slug),
      projectDir,
      agent: String(row.agent), modelId: String(row.model_id),
      status: activeRun ? "working" : String(row.status),
      durationSec: timeline.duration || Number(row.duration_sec),
      activeVersion: String(row.active_version || "V1"),
      dueAt: row.due_at ? String(row.due_at) : null,
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at),
    },
    entries: scanned.entries,
    videos: scanned.videos,
    versions: scanned.versions,
    timeline,
    activeRun,
    lastSessionId: String(row.last_session_id ?? ""),
    chat: existsSync(projectDir) ? loadChat(projectDir) : [],
    // Idle and not finished: either the agent was stopped, it failed, or it never started.
    canContinue: !activeRun && String(row.status) !== "ready" && existsSync(projectDir),
    progressSteps: PROGRESS_STEPS,
    sessions,
    agents: getAgentCatalog(),
  });
});

const MAX_TITLE = 120;

editsRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const row = await getEditRow(id);
  if (!row) return c.json({ error: "Edit not found" }, 404);
  const body = await c.req.json();
  let title: string | null = null;
  if (body.title !== undefined) {
    title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) return c.json({ error: "Title cannot be empty" }, 400);
    if (title.length > MAX_TITLE) return c.json({ error: `Title must be ${MAX_TITLE} characters or fewer` }, 400);
  }
  await getDb().execute({
    sql: "UPDATE edits SET title = COALESCE(?, title), status = COALESCE(?, status), active_version = COALESCE(?, active_version), due_at = COALESCE(?, due_at), updated_at = ? WHERE id = ?",
    args: [title, body.status ?? null, body.activeVersion ?? null, body.dueAt ?? null, Date.now(), id],
  });
  return c.json({ ok: true });
});

editsRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  const row = await getEditRow(id);
  if (!row) return c.json({ error: "Edit not found" }, 404);
  stopActiveRun(id);
  const projectDir = String(row.project_dir);
  // Only folders the studio created are moved. A project imported from elsewhere keeps its files.
  let trashed = false;
  if (existsSync(projectDir) && isInside(EDITS_DIR, projectDir)) {
    moveToTrash(projectDir);
    trashed = true;
  }
  const db = getDb();
  await db.execute({ sql: "UPDATE topics SET edit_id = NULL WHERE edit_id = ?", args: [id] });
  await db.execute({ sql: "DELETE FROM edits WHERE id = ?", args: [id] });
  return c.json({ ok: true, trashed });
});

editsRoutes.post("/:id/note", async (c) => {
  const id = c.req.param("id");
  const row = await getEditRow(id);
  if (!row) return c.json({ error: "Edit not found" }, 404);

  const body = await c.req.json();
  const text = String(body.text ?? "").trim();
  if (!text) return c.json({ error: "Note text is required" }, 400);

  const projectDir = String(row.project_dir);
  const agent = normalizeAgentId(body.agent ?? row.agent);
  const modelId = body.runAgent === false ? "" : await checkedSelection(agent,
    body.modelId ?? (agent === row.agent ? row.model_id : ""), projectDir);
  const time = Number.isFinite(body.time) ? Number(body.time) : null;
  const noteId = `n${Date.now().toString(36)}${randomBytes(2).toString("hex")}`;

  let picture: string | null = null;
  if (typeof body.picture === "string" && body.picture.startsWith("data:image/")) {
    picture = saveAnnotatedFrame(projectDir, noteId, body.picture);
  }

  const entry = typeof body.entry === "string" ? body.entry : null;
  const inside = Array.isArray(body.inside) ? body.inside.slice(0, 6).map(String) : undefined;
  const code = inside && entry ? locateElementLines(projectDir, entry, inside) : undefined;

  const note: FrameNote = {
    id: noteId,
    text,
    time,
    source: body.source ?? "live",
    entry,
    region: body.region,
    marks: body.marks,
    inside,
    code,
    picture,
    status: "queued",
    createdAt: Date.now(),
  };

  const notes = loadNotes(projectDir);
  notes.push(note);
  saveNotes(projectDir, notes);
  appendChat(projectDir, id, { kind: "note", text, time, noteId, ts: note.createdAt });

  if (body.stopAndSend) {
    stopActiveRun(id);
  }

  if (body.runAgent !== false) {
    const promptLines = [
      `[Sent from Vour Content Management Video Studio]`,
      time != null ? `At ${time.toFixed(2)}s in ${entry || "composition"}, the user wrote:` : `The user wrote:`,
      Number.isFinite(body.sourceTime) ? `Composition source time: ${body.sourceTime.toFixed(3)}s.` : "",
      text,
      note.region
        ? `Circled region: x=${note.region.x}..${note.region.x + note.region.w}, y=${note.region.y}..${note.region.y + note.region.h} (${note.region.fw}x${note.region.fh}).`
        : "",
      code?.length ? `Relevant code lines:\n${code.map((l) => `- ${l.file}:${l.line}: ${l.text}`).join("\n")}` : "",
      picture ? `Annotated frame saved at: ${picture}` : "",
      `Update the HyperFrames composition directly in "${projectDir}" without rendering unless asked.`,
    ].filter(Boolean);

    await getDb().execute({sql: "UPDATE edits SET agent = ?, model_id = ? WHERE id = ?", args: [agent, modelId, id]});
    note.status = "sent";
    saveNotes(projectDir, notes);

    void trackedRun(id, {
      editId: id,
      cwd: projectDir,
      agent, modelId,
      prompt: promptLines.join("\n"),
      resumeId: typeof body.sessionId === "string" ? body.sessionId : undefined,
    }).then(async (res) => {
      const updated = loadNotes(projectDir).map((n) => (n.id === noteId ? { ...n, status: (res.ok ? "done" : "failed") as FrameNote["status"] } : n));
      saveNotes(projectDir, updated);
      await getDb().execute({
        sql: "UPDATE edits SET status = ?, updated_at = ? WHERE id = ?",
        args: [res.ok ? "ready" : "draft", Date.now(), id],
      });
    });
  }

  return c.json({ ok: true, note });
});

editsRoutes.post("/:id/stop", (c) => {
  const stopped = stopActiveRun(c.req.param("id"));
  return c.json({ ok: true, stopped });
});

editsRoutes.post("/:id/continue", async (c) => {
  const id = c.req.param("id");
  const row = await getEditRow(id);
  if (!row) return c.json({ error: "Edit not found" }, 404);
  if (getActiveRun(id)) return c.json({ error: "The agent is already running" }, 409);
  const projectDir = String(row.project_dir);
  if (!existsSync(projectDir)) return c.json({ error: "The project folder is missing" }, 409);
  const body = await c.req.json().catch(() => ({}));
  const agent = normalizeAgentId(body.agent ?? row.agent);
  const modelId = await checkedSelection(agent, body.modelId ?? (agent === row.agent ? row.model_id : ""), projectDir);
  const resumeId = String(row.last_session_id ?? "");
  await getDb().execute({
    sql: "UPDATE edits SET agent = ?, model_id = ?, status = 'working', updated_at = ? WHERE id = ?",
    args: [agent, modelId, Date.now(), id],
  });
  void trackedRun(id, {
    editId: id,
    cwd: projectDir,
    agent, modelId,
    prompt: [
      `Continue where you left off on the edit in "${projectDir}".`,
      "Look at the current state of the project first, then finish the remaining work. Do not start over or redo finished steps.",
    ].join("\n"),
    resumeId: resumeId || undefined,
  }).then(async (res) => {
    await getDb().execute({
      sql: "UPDATE edits SET status = ?, updated_at = ? WHERE id = ?",
      args: [res.ok ? "ready" : "draft", Date.now(), id],
    });
  });
  return c.json({ ok: true, resumed: Boolean(resumeId) });
});

editsRoutes.post("/:id/export", async (c) => {
  const id = c.req.param("id");
  const row = await getEditRow(id);
  if (!row) return c.json({ error: "Edit not found" }, 404);
  const projectDir = String(row.project_dir);
  const result = await exportDualMp4(projectDir);
  await getDb().execute({ sql: "UPDATE edits SET status = 'ready', updated_at = ? WHERE id = ?", args: [Date.now(), id] });
  return c.json({ ok: true, ...result });
});

// Serves project media & thumbnails with HTTP Range support for video scrubbing
editsRoutes.get("/:id/media/*", async (c) => {
  const id = c.req.param("id");
  const row = await getEditRow(id);
  if (!row) return c.text("Not found", 404);
  const projectDir = String(row.project_dir);
  const prefix = `/api/edits/${id}/media/`;
  const rel = decodeURIComponent(c.req.path.slice(prefix.length));
  const full = safeJoin(projectDir, rel);
  if (!full || !existsSync(full)) return c.text("Not found", 404);

  const st = statSync(full);
  if (!st.isFile()) return c.text("Not found", 404);

  const ext = path.extname(full).toLowerCase();
  const MIME: Record<string, string> = {
    ".mp4": "video/mp4",
    ".mov": "video/quicktime",
    ".webm": "video/webm",
    ".wav": "audio/wav",
    ".m4a": "audio/mp4",
    ".mp3": "audio/mpeg",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".json": "application/json",
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".glb": "model/gltf-binary",
    ".woff2": "font/woff2",
  };
  const type = MIME[ext] || "application/octet-stream";
  return mediaResponse(full,type,c.req.header("range"));
});

editsRoutes.get("/:id/nle", async (c) => {
  const row = await getEditRow(c.req.param("id"));
  if (!row) return c.json({ error: "Edit not found" }, 404);
  return c.json({ nle: await projectNLE(String(row.project_dir)) });
});

editsRoutes.put("/:id/nle", async (c) => {
  const row = await getEditRow(c.req.param("id"));
  if (!row) return c.json({ error: "Edit not found" }, 404);
  try {
    const nle = saveNLEState(String(row.project_dir), await c.req.json());
    return c.json({ ok: true, nle });
  } catch {
    return c.json({ error: "Could not save timeline. Check clip paths, times and aspect settings." }, 400);
  }
});

editsRoutes.post("/:id/audio", async (c) => {
  const row = await getEditRow(c.req.param("id"));
  if (!row) return c.json({ error: "Edit not found" }, 404);
  const body = await c.req.parseBody();
  if (!(body.file instanceof File)) return c.json({ error: "Missing audio file" }, 400);
  try {
    return c.json({ ok: true, ...(await importAudio(String(row.project_dir), String(body.kind), body.file)) });
  } catch {
    return c.json({ error: "Provide a readable audio file and a voice or music track." }, 400);
  }
});

editsRoutes.post("/:id/transcribe", async (c) => {
  const row = await getEditRow(c.req.param("id"));
  if (!row) return c.json({ error: "Edit not found" }, 404);
  const root = String(row.project_dir);
  try {
    return c.json({ ok: true, wordCount: await transcribe(root, await projectNLE(root)) });
  } catch (error) {
    console.error(error);
    return c.json({ error: "Check for active voice audio and the local vour-editor speech tools." }, 422);
  }
});

editsRoutes.post("/:id/captions", async (c) => {
  const row = await getEditRow(c.req.param("id"));
  if (!row) return c.json({ error: "Edit not found" }, 404);
  const projectDir = String(row.project_dir);
  const body = await c.req.json().catch(() => ({}));
  try {
    const beforeSnapshot = readCaptionSnapshot(projectDir);
    const caption = createCaptionBlock(projectDir, {
      label: String(body.label ?? ""),
      start: typeof body.start === "number" && Number.isFinite(body.start) ? body.start : 0,
      duration: typeof body.duration === "number" && Number.isFinite(body.duration) ? body.duration : 0.8,
      templateId: typeof body.templateId === "string" ? body.templateId : undefined,
    });
    const afterSnapshot = readCaptionSnapshot(projectDir);
    const timeline = await buildTimelineData(projectDir);
    return c.json({ ok: true, caption, beforeSnapshot, afterSnapshot, timeline });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : "Could not create caption." }, 400);
  }
});

editsRoutes.put("/:id/captions/snapshot", async (c) => {
  const row = await getEditRow(c.req.param("id"));
  if (!row) return c.json({ error: "Edit not found" }, 404);
  const projectDir = String(row.project_dir);
  const body = (await c.req.json().catch(() => ({}))) as Partial<CaptionSnapshot>;
  if (
    (body.kind !== "inline-caps" && body.kind !== "plan-caps" && body.kind !== "words") ||
    typeof body.raw !== "string"
  ) {
    return c.json({ error: "Invalid caption snapshot." }, 400);
  }
  try {
    const restored = restoreCaptionSnapshot(projectDir, { kind: body.kind, raw: body.raw });
    if (!restored) return c.json({ error: "Could not restore caption snapshot." }, 400);
    const timeline = await buildTimelineData(projectDir);
    return c.json({ ok: true, timeline });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : "Could not restore caption snapshot." }, 400);
  }
});

editsRoutes.patch("/:id/captions/:captionId", async (c) => {
  const row = await getEditRow(c.req.param("id"));
  if (!row) return c.json({ error: "Edit not found" }, 404);
  const projectDir = String(row.project_dir);
  const captionId = decodeURIComponent(c.req.param("captionId"));
  const body = await c.req.json().catch(() => ({}));
  try {
    const beforeSnapshot = readCaptionSnapshot(projectDir);
    const caption = updateCaptionBlock(projectDir, captionId, {
      label: String(body.label ?? ""),
      start: typeof body.start === "number" && Number.isFinite(body.start) ? body.start : undefined,
      duration: typeof body.duration === "number" && Number.isFinite(body.duration) ? body.duration : undefined,
    });
    const afterSnapshot = readCaptionSnapshot(projectDir);
    const timeline = await buildTimelineData(projectDir);
    return c.json({ ok: true, caption, beforeSnapshot, afterSnapshot, timeline });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : "Could not update caption." }, 400);
  }
});

editsRoutes.delete("/:id/captions/:captionId", async (c) => {
  const row = await getEditRow(c.req.param("id"));
  if (!row) return c.json({ error: "Edit not found" }, 404);
  const projectDir = String(row.project_dir);
  const captionId = decodeURIComponent(c.req.param("captionId"));
  const beforeSnapshot = readCaptionSnapshot(projectDir);
  if (!deleteCaptionBlock(projectDir, captionId)) {
    return c.json({ error: "Caption not found" }, 404);
  }
  const afterSnapshot = readCaptionSnapshot(projectDir);
  const timeline = await buildTimelineData(projectDir);
  return c.json({ ok: true, beforeSnapshot, afterSnapshot, timeline });
});

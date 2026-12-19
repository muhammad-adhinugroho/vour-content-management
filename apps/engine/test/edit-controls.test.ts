import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const tempDir = mkdtempSync(path.join(os.tmpdir(), "vcm-controls-"));
const trash = path.join(tempDir, "Trash");
process.env.VCM_ROOT = tempDir;
process.env.VCM_DB_PATH = path.join(tempDir, "test.db");
process.env.VCM_TRASH_DIR = trash;
process.env.VCM_SKIP_AI_STUDY = "1";

const { app, bootEngine } = await import("../src/server");
const { getDb } = await import("../src/db/schema");
const { moveToTrash, isInside } = await import("../src/video/trash");

const edits = path.join(tempDir, "workspace", "edits");

async function addEdit(id: string, opts: { dir?: string; sessionId?: string; title?: string } = {}) {
  const dir = opts.dir ?? path.join(edits, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "index.html"), '<div data-composition-id="t" data-duration="5"></div>');
  const now = Date.now();
  await getDb().execute({
    sql: `INSERT INTO edits (id, title, mode, style_slug, project_dir, status, duration_sec, active_version, created_at, updated_at, agent, model_id, last_session_id)
          VALUES (?, ?, 'footage', 'vour-adaptive', ?, 'draft', 5, 'V1', ?, ?, 'claude', '', ?)`,
    args: [id, opts.title ?? "Original title", dir, now, now, opts.sessionId ?? ""],
  });
  return dir;
}
const json = (method: string, body?: unknown) => ({
  method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
});
const detail = async (id: string) => (await (await app.request(`/api/edits/${id}`)).json());

describe("edit controls", () => {
  beforeAll(async () => { await bootEngine(); });
  afterAll(() => { rmSync(tempDir, { recursive: true, force: true }); });

  it("renames an edit and rejects empty or oversized titles", async () => {
    await addEdit("rename-me");
    const ok = await app.request("/api/edits/rename-me", json("PATCH", { title: "  New name  " }));
    expect(ok.status).toBe(200);
    expect((await detail("rename-me")).edit.title).toBe("New name");
    expect((await app.request("/api/edits/rename-me", json("PATCH", { title: "   " }))).status).toBe(400);
    expect((await app.request("/api/edits/rename-me", json("PATCH", { title: "x".repeat(121) }))).status).toBe(400);
    expect((await detail("rename-me")).edit.title).toBe("New name");
    // Other fields keep working and a missing title leaves the name alone.
    expect((await app.request("/api/edits/rename-me", json("PATCH", { status: "ready" }))).status).toBe(200);
    expect((await detail("rename-me")).edit.title).toBe("New name");
    expect((await app.request("/api/edits/nope", json("PATCH", { title: "x" }))).status).toBe(404);
  });

  it("deletes an edit: row gone, folder in the Trash, topic link cleared", async () => {
    const dir = await addEdit("delete-me");
    await getDb().execute({
      sql: "INSERT INTO topics (id, title, edit_id, created_at, updated_at) VALUES ('t-del', 'Topic', 'delete-me', 1, 1)", args: [],
    });
    const res = await app.request("/api/edits/delete-me", json("DELETE"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, trashed: true });
    expect(existsSync(dir)).toBe(false);
    expect(existsSync(path.join(trash, "delete-me", "index.html"))).toBe(true);
    expect((await app.request("/api/edits/delete-me")).status).toBe(404);
    const topic = await getDb().execute("SELECT edit_id FROM topics WHERE id = 't-del'");
    expect(topic.rows[0].edit_id).toBeNull();
    expect((await app.request("/api/edits/delete-me", json("DELETE"))).status).toBe(404);
  });

  it("only trashes folders inside the edits workspace", async () => {
    const outside = path.join(tempDir, "elsewhere", "my-project");
    await addEdit("outside-edit", { dir: outside });
    const res = await app.request("/api/edits/outside-edit", json("DELETE"));
    expect(await res.json()).toMatchObject({ ok: true, trashed: false });
    expect(existsSync(path.join(outside, "index.html"))).toBe(true);
    expect((await app.request("/api/edits/outside-edit")).status).toBe(404);
  });

  it("trash helper never moves its root and avoids name clashes", () => {
    expect(isInside(edits, edits)).toBe(false);
    expect(isInside(edits, path.join(edits, "a"))).toBe(true);
    expect(isInside(edits, path.join(edits, "..", "b"))).toBe(false);
    const a = path.join(tempDir, "x", "same"); mkdirSync(a, { recursive: true });
    const b = path.join(tempDir, "y", "same"); mkdirSync(b, { recursive: true });
    const first = moveToTrash(a, trash);
    const second = moveToTrash(b, trash);
    expect(first).not.toBe(second);
    expect(existsSync(first) && existsSync(second)).toBe(true);
  });

  describe("continue", () => {
    const log = path.join(tempDir, "agent-args.log");
    const bin = path.join(tempDir, "mock-claude");
    beforeAll(() => {
      writeFileSync(bin, `#!/bin/sh
printf '%s\\n' "$@" > "${log}"
cat > "${log}.stdin"
printf '%s\\n' '{"type":"system","subtype":"init","session_id":"sess-new"}'
printf '%s\\n' '{"type":"assistant","message":{"content":[{"type":"tool_use","id":"t1","name":"Read","input":{"file_path":"/p/plan.js"}}]}}'
printf '%s\\n' '{"type":"result","subtype":"success","result":"done","session_id":"sess-new"}'
`);
      chmodSync(bin, 0o700);
      process.env.LITE_CLAUDE_BIN = bin;
    });
    const settle = async (id: string) => {
      for (let i = 0; i < 100; i++) {
        const d = await detail(id);
        if (d.edit.status !== "working") return d;
        await new Promise((r) => setTimeout(r, 50));
      }
      throw new Error("agent never finished");
    };

    it("resumes the stored session and remembers the new one", async () => {
      await addEdit("resume-me", { sessionId: "sess-old" });
      expect((await detail("resume-me")).canContinue).toBe(true);
      const res = await app.request("/api/edits/resume-me/continue", json("POST", {}));
      expect(res.status).toBe(200);
      const done = await settle("resume-me");
      const args = readFileSync(log, "utf8").split("\n");
      expect(args[args.indexOf("--resume") + 1]).toBe("sess-old");
      expect(readFileSync(`${log}.stdin`, "utf8")).toMatch(/Continue where you left off/);
      expect(done.edit.status).toBe("ready");
      expect(done.lastSessionId).toBe("sess-new");
    });

    it("starts fresh with a continue prompt when there is no stored session", async () => {
      await addEdit("fresh-continue");
      expect((await detail("fresh-continue")).canContinue).toBe(true);
      expect((await app.request("/api/edits/fresh-continue/continue", json("POST", {}))).status).toBe(200);
      await settle("fresh-continue");
      expect(readFileSync(log, "utf8")).not.toContain("--resume");
      expect(readFileSync(`${log}.stdin`, "utf8")).toMatch(/Continue where you left off/);
    });

    it("keeps the chat: notes, agent steps and the agent's reply survive the run and a reload", async () => {
      await addEdit("chatty");
      const note = await app.request("/api/edits/chatty/note", json("POST", { text: "Make the title bigger", time: 1.5, runAgent: true }));
      expect(note.status).toBeLessThan(300);
      await settle("chatty");
      const chat = (await detail("chatty")).chat as Array<{ kind: string; text?: string; label?: string; ok?: boolean }>;
      const kinds = chat.map((e) => e.kind);
      expect(kinds[0]).toBe("note");
      expect(chat[0].text).toBe("Make the title bigger");
      expect(kinds).toContain("run");
      expect(chat.find((e) => e.kind === "step")?.label).toBe("Reading plan.js");
      const reply = chat.at(-1)!;
      expect(reply).toMatchObject({ kind: "reply", text: "done", ok: true });
      // stored on disk, so a restart or reopening the project still shows it
      const onDisk = JSON.parse(readFileSync(path.join(edits, "chatty", ".final-phase-lite", "chat.json"), "utf8"));
      expect(onDisk.length).toBe(chat.length);
    });

    it("404 for unknown edits", async () => {
      expect((await app.request("/api/edits/missing/continue", json("POST", {}))).status).toBe(404);
    });
  });
});

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = mkdtempSync(path.join(os.tmpdir(), "vcm-cap-"));
process.env.VCM_DB_PATH = path.join(tmp, "test.db");

import { extractCaptionBlocks, updateCaptionBlock, deleteCaptionBlock } from "../src/video/captions";
import { app, bootEngine } from "../src/server";
import { getDb } from "../src/db/schema";

describe("Caption extraction & direct live-edit mutation", () => {
  beforeAll(async () => {
    await bootEngine();
  });

  afterAll(() => {
    rmSync(tmp, { recursive: true, force: true });
  });

  it("extracts and updates inline Lightbox const caps in comp/index.html to millisecond precision", () => {
    const dir = path.join(tmp, "lightbox-proj");
    mkdirSync(path.join(dir, "comp"), { recursive: true });
    mkdirSync(path.join(dir, "work"), { recursive: true });
    writeFileSync(
      path.join(dir, "work", "words.json"),
      JSON.stringify({ words: [{ w: "Old", s: 0.0, e: 0.3 }, { w: "caption", s: 0.3, e: 0.6 }] })
    );
    writeFileSync(
      path.join(dir, "comp", "index.html"),
      `<!doctype html><html><body><div id="root" data-composition-id="main" data-duration="5" data-width="1080" data-height="1920"></div>
<script type="module">
const caps = [{"s":0,"w":"Sometimes you","last":0.48,"e":0.52},{"s":0.52,"w":"need to","last":0.66,"e":0.76}];
edit(caps);
</script></body></html>`
    );

    const blocks = extractCaptionBlocks(dir);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toMatchObject({ id: "cap-inline-0", label: "Sometimes you", start: 0, meta: "inline-caps" });

    const updated = updateCaptionBlock(dir, "cap-inline-1", {
      label: "really need to",
      start: 0.525,
      duration: 0.315,
    });
    expect(updated.label).toBe("really need to");
    expect(updated.start).toBeCloseTo(0.525, 3);
    expect(updated.duration).toBeCloseTo(0.315, 3);

    const htmlAfter = readFileSync(path.join(dir, "comp", "index.html"), "utf8");
    expect(htmlAfter).toContain('"w":"really need to"');
    expect(htmlAfter).toContain('"s":0.525');
    expect(htmlAfter).toContain('"e":0.84');

    const afterBlocks = extractCaptionBlocks(dir);
    expect(afterBlocks[1]?.label).toBe("really need to");
  });

  it("extracts and updates Graphite PLAN.caps in comp/assets/plan.js while preserving word styles", () => {
    const dir = path.join(tmp, "graphite-proj");
    mkdirSync(path.join(dir, "comp", "assets"), { recursive: true });
    writeFileSync(
      path.join(dir, "comp", "assets", "plan.js"),
      `export const PLAN = {
  dur: 10,
  cards: [],
  caps: [
    { on: 0.00, off: 0.98, lines: [[['Coba', 0.04], ['guys,', 0.27]], [['liat', 0.50], ['ini,', 0.72]]], dx: [-0.3, 0.35] },
    { on: 2.69, off: 4.05, lines: [[['tahun', 2.69]], [['2026,', 2.98, 'w']]], dx: [-0.35, 0.4] },
  ],
};`
    );

    const blocks = extractCaptionBlocks(dir);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]?.label).toBe("Coba guys, liat ini,");
    expect(blocks[1]?.label).toBe("tahun 2026,");

    const updated = updateCaptionBlock(dir, "cap-plan-1", {
      label: "tahun 2027!",
      start: 2.65,
      duration: 1.45,
    });
    expect(updated.label).toBe("tahun 2027!");

    const jsAfter = readFileSync(path.join(dir, "comp", "assets", "plan.js"), "utf8");
    expect(jsAfter).toContain("2027!");
    expect(jsAfter).toContain("'w'");
    expect(jsAfter).toContain("cards: []");
    expect(extractCaptionBlocks(dir)[1]?.label).toBe("tahun 2027!");
  });

  it("updates and deletes word-group captions in work/words.json via PATCH & DELETE API routes", async () => {
    const dir = path.join(tmp, "words-proj");
    mkdirSync(path.join(dir, "work"), { recursive: true });
    writeFileSync(
      path.join(dir, "work", "words.json"),
      JSON.stringify({
        words: [
          { w: "Hello", s: 0.1, e: 0.4 },
          { w: "world", s: 0.42, e: 0.8 },
          { w: "today", s: 1.5, e: 1.9 },
        ],
      })
    );

    const now = Date.now();
    await getDb().execute({
      sql: `INSERT INTO edits (id, title, mode, style_slug, project_dir, status, duration_sec, active_version, created_at, updated_at)
            VALUES (?, ?, 'faceless', 'faceless-reel', ?, 'ready', 5, 'V1', ?, ?)`,
      args: ["cap-api-test", "Caption API Test", dir, now, now],
    });

    const patchRes = await app.request("/api/edits/cap-api-test/captions/cap-words-0", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: "Hi everyone", start: 0.125, duration: 0.725 }),
    });
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.ok).toBe(true);
    expect(patched.timeline.captions[0].label).toBe("Hi everyone");
    expect(patched.timeline.captions[0].start).toBeCloseTo(0.125, 3);

    const delRes = await app.request("/api/edits/cap-api-test/captions/cap-words-1", { method: "DELETE" });
    expect(delRes.status).toBe(200);
    const deleted = await delRes.json();
    expect(deleted.timeline.captions).toHaveLength(1);
    expect(deleteCaptionBlock(dir, "cap-words-99")).toBe(false);
  });

  it("creates/pastes Graphite captions preserving styles and supports lossless snapshot undo/redo", async () => {
    const dir = path.join(tmp, "graphite-api-proj");
    mkdirSync(path.join(dir, "comp", "assets"), { recursive: true });
    writeFileSync(
      path.join(dir, "comp", "assets", "plan.js"),
      `export const PLAN = {
  dur: 12,
  cards: [],
  caps: [
    { on: 1.00, off: 2.20, lines: [[['Halo', 1.00, 'r']], [['dunia', 1.50]]], dx: [-0.3, 0.35] },
  ],
};`
    );

    const now = Date.now();
    await getDb().execute({
      sql: `INSERT INTO edits (id, title, mode, style_slug, project_dir, status, duration_sec, active_version, created_at, updated_at)
            VALUES (?, ?, 'footage', 'graphite', ?, 'ready', 12, 'V1', ?, ?)`,
      args: ["cap-graphite-test", "Graphite Caption API", dir, now, now],
    });

    // 1. Text-only edit keeps exact timing untouched
    const patchRes = await app.request("/api/edits/cap-graphite-test/captions/cap-plan-0", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: "Hai semua" }),
    });
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.timeline.captions[0].label).toBe("Hai semua");
    expect(patched.timeline.captions[0].start).toBeCloseTo(1.0, 3);
    expect(patched.timeline.captions[0].duration).toBeCloseTo(1.2, 3);
    expect(patched.beforeSnapshot?.kind).toBe("plan-caps");

    // 2. Paste/create a caption cloned from cap-plan-0 at t=5.0s
    const createRes = await app.request("/api/edits/cap-graphite-test/captions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: "Hai semua", start: 5.0, duration: 1.2, templateId: "cap-plan-0" }),
    });
    expect(createRes.status).toBe(200);
    const created = await createRes.json();
    expect(created.timeline.captions).toHaveLength(2);
    expect(created.timeline.captions[1].start).toBeCloseTo(5.0, 3);

    // 3. Undo paste via snapshot restore
    const undoPasteRes = await app.request("/api/edits/cap-graphite-test/captions/snapshot", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(created.beforeSnapshot),
    });
    expect(undoPasteRes.status).toBe(200);
    const afterUndoPaste = await undoPasteRes.json();
    expect(afterUndoPaste.timeline.captions).toHaveLength(1);

    // 4. Undo text edit via snapshot restore
    const undoEditRes = await app.request("/api/edits/cap-graphite-test/captions/snapshot", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patched.beforeSnapshot),
    });
    expect(undoEditRes.status).toBe(200);
    const afterUndoEdit = await undoEditRes.json();
    expect(afterUndoEdit.timeline.captions[0].label).toBe("Halo dunia");
  });
});

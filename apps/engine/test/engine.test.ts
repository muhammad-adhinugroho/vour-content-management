import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const tempDir = mkdtempSync(path.join(os.tmpdir(), "vcm-test-"));
process.env.VCM_DB_PATH = path.join(tempDir, "test.db");
process.env.VCM_SKIP_AI_STUDY = "1";

// Private edits are deliberately absent from a fresh checkout.
const sample = "workspace/edits/Topic/This Video is build only with antigravity/video-v2";
if (!existsSync(path.resolve(import.meta.dirname, "../../..", sample))) {
  process.env.VCM_ROOT = tempDir;
  const fixture = path.join(tempDir, sample);
  mkdirSync(path.join(fixture, "work"), { recursive: true });
  writeFileSync(path.join(fixture, "index.html"), '<div data-composition-id="test" data-duration="25"></div>');
  writeFileSync(path.join(fixture, "work/cues.json"), JSON.stringify(
    Array.from({length: 6}, (_, at) => ({file: "pop.mp3", at}))
  ));
  const { execFileSync } = await import("node:child_process");
  const { resolveFfmpegBin } = await import("../src/paths");
  execFileSync(resolveFfmpegBin(), ["-v","error","-f","lavfi","-i","sine=frequency=120:duration=25",path.join(fixture,"work/voice.wav")]);
}
const { app, bootEngine } = await import("../src/server");

describe("@vcm/engine API & integration", () => {
  beforeAll(async () => {
    await bootEngine();
  });

  afterAll(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("rejects browser submissions before invoking local tools", async () => {
    const response = await app.request("/api/edits", {
      method: "POST", headers: { Origin: "https://example.com" }, body: "{}",
    });
    expect(response.status).toBe(403);
  });

  it("boots DB, imports existing Antigravity edits, and serves /health + /api/studio/home", async () => {
    const health = await app.request("/health");
    expect(health.status).toBe(200);

    const homeRes = await app.request("/api/studio/home");
    expect(homeRes.status).toBe(200);
    const home = await homeRes.json();
    expect(home.counts.videos).toBeGreaterThanOrEqual(1);
  });

  it("returns timeline waveform, scenes, captions, and sfx for antigravity-v2", async () => {
    const res = await app.request("/api/edits/antigravity-v2");
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.entries.length).toBeGreaterThan(0);
    expect(data.timeline.duration).toBeGreaterThan(20);
    expect(data.timeline.waveform.length).toBeGreaterThan(10);
    expect(data.timeline.sfx.length).toBeGreaterThan(5);
  });

  it("creates a topic, launches a carousel draft, and saves a sample carousel", async () => {
    const tRes = await app.request("/api/topics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Idempotency Key Pattern", category: "evergreen", formatTarget: "both" }),
    });
    expect(tRes.status).toBe(201);
    const { id: topicId } = await tRes.json();

    const cRes = await app.request("/api/carousels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sample: true, topicId }),
    });
    expect(cRes.status).toBe(201);
    const { id: carId } = await cRes.json();

    const detail = await app.request(`/api/carousels/${carId}`);
    expect(detail.status).toBe(200);
    const body = await detail.json();
    expect(body.previewHtml).toContain("Idempotency");
  });

  it("extracts topic candidates from raw notes in research-agent format", async () => {
    const res = await app.request("/api/topics/extract-notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rawNotes: "Hari ini debugging race condition di Redis cache yang bikin webhook terpanggil dua kali saat traffic tinggi.\n\nTips bikin pagination cursor-based di PostgreSQL supaya query tidak melambat di halaman ribuan.",
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.count).toBeGreaterThanOrEqual(1);
  });
});

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const tempDir = mkdtempSync(path.join(os.tmpdir(), "vcm-test-"));
process.env.VCM_DB_PATH = path.join(tempDir, "test.db");
process.env.VCM_SKIP_AI_STUDY = "1";

// Always isolate AI and project fixtures from the local library.
const sample = "workspace/edits/Topic/This Video is build only with antigravity/video-v2";
{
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

  it("forwards a selected model to the CLI as a separate argument", async () => {
    const {createAIProvider, modelArgs} = await import("@vcm/carousel-engine");
    const {chmodSync} = await import("node:fs");
    const bin = path.join(tempDir, "mock-claude");
    writeFileSync(bin, '#!/bin/sh\ncat >/dev/null\nprintf "%s\\n" "$@"\n');
    chmodSync(bin, 0o700);
    const old = process.env.LITE_CLAUDE_BIN;
    process.env.LITE_CLAUDE_BIN = bin;
    try {
      const result = await createAIProvider("local-claude", "sonnet").generateText({system:"Test", prompt:"Test"});
      expect(result.split("\n").slice(0,2)).toEqual(["--model", "sonnet"]);
      expect(modelArgs("")).toEqual([]);
      expect(() => modelArgs("--other-flag")).toThrow();
    } finally {
      if (old === undefined) delete process.env.LITE_CLAUDE_BIN;
      else process.env.LITE_CLAUDE_BIN = old;
    }
  });

  it("resolves Canvas from the editing library", async () => {
    const { CANVAS_DIR } = await import("../src/paths");
    expect(CANVAS_DIR.split(path.sep).join("/")).toMatch(/video-skills\/Skills-editing-type\/library\/canvas$/);
    // VCM_ROOT points at a temp dir in this suite, so check the real repo checkout.
    const repoRoot = path.resolve(import.meta.dirname, "../../..");
    expect(existsSync(path.join(repoRoot, "video-skills/Skills-editing-type/library/canvas/SKILL.md"))).toBe(true);
  });

  it("keeps a local Canvas kit out of the style picker", async () => {
    const dir = path.join(tempDir, "workspace/references/Canvas");
    mkdirSync(path.join(tempDir, "video-skills/Skills-editing-type/library/canvas"), {recursive:true});
    mkdirSync(dir, {recursive:true});
    writeFileSync(path.join(tempDir, "video-skills/Skills-editing-type/library/canvas/SKILL.md"), "Canvas");
    writeFileSync(path.join(dir, "Example - short format 9x16.mp4"), "");
    const data = await (await app.request("/api/studio/styles")).json();
    expect(data.styles.map((s: {slug: string}) => s.slug)).not.toContain("canvas");
  });

  it("keeps the video agent and model when opening an imported project", async () => {
    const form = new FormData();
    form.set("startAi", "false");
    form.set("styleSlug", "canvas");
    form.set("agent", "codex");
    form.set("modelId", "custom-model");
    const response = await app.request("/api/edits", {method: "POST", body: form});
    expect(response.status).toBe(201);
    const {id} = await response.json();
    const detail = await (await app.request(`/api/edits/${id}`)).json();
    expect(detail.edit).toMatchObject({styleSlug: "canvas", agent: "codex", modelId: "custom-model"});
  });

  it("offers Vour Adaptive first and hides the retired styles", async () => {
    const {cpSync} = await import("node:fs");
    const repoRoot = path.resolve(import.meta.dirname, "../../..");
    cpSync(path.join(repoRoot, "video-skills/vour-adaptive"), path.join(tempDir, "video-skills/vour-adaptive"), {recursive:true});
    const data = await (await app.request("/api/studio/styles")).json();
    expect(data.styles[0]).toMatchObject({slug:"vour-adaptive", group:"Featured", modes:["footage","screen"]});
    const slugs = data.styles.map((s: {slug: string}) => s.slug);
    for (const gone of ["graphite", "lightbox", "canvas", "storyboard", "eclipse", "cortex", "amethyst"]) {
      expect(slugs).not.toContain(gone);
    }
  });

  it("still scaffolds a Storyboard project when the slug is posted directly", async () => {
    const {cpSync, readFileSync} = await import("node:fs");
    const {execFileSync} = await import("node:child_process");
    const {resolveFfmpegBin} = await import("../src/paths");
    const library = "video-skills/Skills-editing-type/library";
    for (const file of ["storyboard", "graphite/template/comp/assets/vendor/gsap.min.js"]) {
      cpSync(path.resolve(import.meta.dirname, "../../..", library, file), path.join(tempDir, library, file), {recursive:true});
    }
    const form = new FormData();
    form.set("styleSlug","storyboard");
    form.set("startAi","false");
    expect((await app.request("/api/edits",{method:"POST",body:form})).status).toBe(400);
    const take = path.join(tempDir,"sample.mp4");
    execFileSync(resolveFfmpegBin(), ["-v","error","-f","lavfi","-i","color=s=90x160:r=30:d=1",take]);
    form.set("file",new File([readFileSync(take)],"take.mp4",{type:"video/mp4"}));
    const response = await app.request("/api/edits",{method:"POST",body:form});
    expect(response.status).toBe(201);
    const {projectDir} = await response.json();
    const html = readFileSync(path.join(projectDir,"comp/index.html"),"utf8");
    expect(html).toContain('data-duration="1"');
    expect(html).toContain('data-composition-id="storyboard"');
    expect(readFileSync(path.join(projectDir,"comp/assets/media/source/take.mp4"))).toEqual(readFileSync(take));
  });

  describe("Vour Adaptive scaffold", () => {
    const post = async (fields: Record<string, string>, file?: File) => {
      const form = new FormData();
      form.set("startAi", "false");
      for (const [k, v] of Object.entries(fields)) form.set(k, v);
      if (file) form.set("file", file);
      return app.request("/api/edits", {method: "POST", body: form});
    };
    const lavfiTake = async () => {
      const {readFileSync} = await import("node:fs");
      const {execFileSync} = await import("node:child_process");
      const {resolveFfmpegBin} = await import("../src/paths");
      const take = path.join(tempDir, "adaptive-take.mp4");
      execFileSync(resolveFfmpegBin(), ["-v","error","-y","-f","lavfi","-i","color=s=160x90:r=30:d=1","-f","lavfi","-i","sine=frequency=220:duration=1","-shortest",take]);
      return new File([readFileSync(take)], "take.mp4", {type: "video/mp4"});
    };

    it("defaults screen mode to vour-adaptive and plans a screen edit", async () => {
      const {readFileSync} = await import("node:fs");
      const response = await post({mode: "screen"}, await lavfiTake());
      expect(response.status).toBe(201);
      const {id, projectDir} = await response.json();
      const detail = await (await app.request(`/api/edits/${id}`)).json();
      expect(detail.edit).toMatchObject({styleSlug: "vour-adaptive", mode: "screen"});
      const plan = readFileSync(path.join(projectDir, "comp/assets/plan.js"), "utf8");
      expect(plan).toContain('"mode": "screen"');
      expect(existsSync(path.join(projectDir, "raw/take.mp4"))).toBe(true);
    });

    it("tells the agent to let va words detect the language and to keep every on-screen word in it", async () => {
      const {scaffoldProjectFromUpload} = await import("../src/video/scaffold");
      const file = await lavfiTake();
      const upload = path.join(tempDir, "prompt-take.mp4");
      writeFileSync(upload, Buffer.from(await file.arrayBuffer()));
      const {initialPrompt} = await scaffoldProjectFromUpload({title: "Prompt check", mode: "footage", styleSlug: "vour-adaptive", uploadedFilePath: upload});
      expect(initialPrompt).toMatch(/Run `words` first, without --language/);
      expect(initialPrompt).toMatch(/plan\.lang/);
      expect(initialPrompt).toMatch(/in the detected language, verbatim from the transcript, never translated/);
    });

    it("plans footage mode as a talking head", async () => {
      const {readFileSync} = await import("node:fs");
      const response = await post({mode: "footage"}, await lavfiTake());
      expect(response.status).toBe(201);
      const {id, projectDir} = await response.json();
      const detail = await (await app.request(`/api/edits/${id}`)).json();
      expect(detail.edit.styleSlug).toBe("vour-adaptive");
      expect(readFileSync(path.join(projectDir, "comp/assets/plan.js"), "utf8")).toContain('"mode": "talk"');
    });

    const projectDirs = async () => {
      const {readdirSync} = await import("node:fs");
      const {EDITS_DIR} = await import("../src/paths");
      return existsSync(EDITS_DIR) ? readdirSync(EDITS_DIR).filter((n) => n !== "_uploads").sort() : [];
    };

    it("returns the va new error as 422 when the take is not a video, and removes the half-built project", async () => {
      const before = await projectDirs();
      const response = await post({mode: "screen"}, new File(["not a video"], "take.mp4", {type: "video/mp4"}));
      expect(response.status).toBe(422);
      expect(JSON.stringify(await response.json())).toMatch(/Invalid data/i);
      expect(await projectDirs()).toEqual(before);
    });

    it("rejects an audio-only upload with the default style as 400 and removes the project dir", async () => {
      const {readFileSync} = await import("node:fs");
      const {execFileSync} = await import("node:child_process");
      const {resolveFfmpegBin} = await import("../src/paths");
      const audio = path.join(tempDir, "voice-only.m4a");
      execFileSync(resolveFfmpegBin(), ["-v","error","-y","-f","lavfi","-i","sine=frequency=220:duration=1","-c:a","aac",audio]);
      const before = await projectDirs();
      const response = await post({mode: "footage"}, new File([readFileSync(audio)], "voice.m4a", {type: "audio/mp4"}));
      expect(response.status).toBe(400);
      expect((await response.json()).error).toMatch(/^Vour Adaptive needs a video take \(no video stream found in raw\/take\.m4a\)$/);
      expect(await projectDirs()).toEqual(before);
    });

    it("requires a video in screen mode", async () => {
      const response = await post({mode: "screen"});
      expect(response.status).toBe(400);
      expect((await response.json()).error).toMatch(/video/i);
    });
  });

  it("blocks paid and implicit OpenCode selections before doing work", async () => {
    for (const modelId of ["", "opencode/paid", "third-party/paid", "opencode/paid#low"]) {
      const res = await app.request("/api/carousels", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({provider:"local-opencode", modelId}),
      });
      expect(res.status).toBe(400);
      expect((await res.json()).error).toContain("free");
    }
    const form = new FormData();
    form.set("agent", "opencode");
    form.set("modelId", "opencode/paid");
    expect((await app.request("/api/edits", {method:"POST", body:form})).status).toBe(400);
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
      body: JSON.stringify({ sample: true, topicId, provider: "local-claude", modelId: "opus#high" }),
    });
    expect(cRes.status).toBe(201);
    const { id: carId } = await cRes.json();

    const detail = await app.request(`/api/carousels/${carId}`);
    expect(detail.status).toBe(200);
    const body = await detail.json();
    expect(body.carousel).toMatchObject({model: "local-claude", modelId: "opus#high"});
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

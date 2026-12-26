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

  it("offers Graphite, Lightbox, AI and Life first, short style names, and no retired style", async () => {
    const {cpSync} = await import("node:fs");
    const repoRoot = path.resolve(import.meta.dirname, "../../..");
    for (const rel of ["profiles/styles.txt", "library/graphite", "library/lightbox", "library/slab", "library/life"]) {
      const file = path.join("video-skills/Skills-editing-type", rel);
      cpSync(path.join(repoRoot, file), path.join(tempDir, file), {recursive:true});
    }
    const {styles} = await (await app.request("/api/studio/styles")).json();
    expect(styles.slice(0, 4)).toMatchObject([
      {slug:"graphite", title:"Graphite", group:"Featured", modes:["footage"]},
      {slug:"lightbox", title:"Lightbox", group:"Featured", modes:["footage"]},
      {slug:"slab", title:"AI", group:"Featured", modes:["faceless"]},
      {slug:"life", title:"Life", group:"Featured", modes:["faceless"]},
    ]);
    const titles = Object.fromEntries(styles.map((s: {slug: string; title: string}) => [s.slug, s.title]));
    expect(titles).toMatchObject({eyeshine: "Horor", "gym-edits": "Olahraga", skylight: "Podcast", "vlog-edits": "Vlog"});
    for (const gone of ["vour-adaptive", "canvas", "storyboard", "eclipse", "cortex", "amethyst", "faceless-reel"]) {
      expect(titles).not.toHaveProperty(gone);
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

  describe("Graphite and Lightbox scaffold", () => {
    const post = async (fields: Record<string, string>, file?: File) => {
      const form = new FormData();
      form.set("startAi", "false");
      for (const [k, v] of Object.entries(fields)) form.set(k, v);
      if (file) form.set("file", file);
      return app.request("/api/edits", {method: "POST", body: form});
    };
    const media = async (name: string, ...args: string[]) => {
      const {readFileSync} = await import("node:fs");
      const {execFileSync} = await import("node:child_process");
      const {resolveFfmpegBin} = await import("../src/paths");
      const file = path.join(tempDir, name);
      execFileSync(resolveFfmpegBin(), ["-v","error","-y",...args,file]);
      return new File([readFileSync(file)], name);
    };
    const take = (name = "clip.mp4") => media(name, "-f","lavfi","-i","color=s=160x90:r=30:d=1","-f","lavfi","-i","sine=frequency=220:duration=1","-shortest");
    const projectDirs = async () => {
      const {readdirSync} = await import("node:fs");
      const {EDITS_DIR} = await import("../src/paths");
      return existsSync(EDITS_DIR) ? readdirSync(EDITS_DIR).filter((n) => n !== "_uploads").sort() : [];
    };

    it("uses Graphite for footage by default and starts from the untouched take, not the style's example", async () => {
      const response = await post({mode: "footage"}, await take());
      expect(response.status).toBe(201);
      const {id, projectDir} = await response.json();
      const detail = await (await app.request(`/api/edits/${id}`)).json();
      expect(detail.edit).toMatchObject({styleSlug: "graphite", mode: "footage"});
      expect(detail.entries).toEqual([]);
      expect(existsSync(path.join(projectDir, "raw/take.mp4"))).toBe(true);
      // Graphite writes each word's start as t
      writeFileSync(path.join(projectDir, "work/words.json"), JSON.stringify([{w: "Halo", t: 0.1, e: 0.2}, {w: "dunia", t: 0.7, e: 0.9}]));
      const {timeline} = await (await app.request(`/api/edits/${id}`)).json();
      expect(timeline.captions).toMatchObject([{label: "Halo", start: 0.1}, {label: "dunia", start: 0.7}]);
    });

    it("keeps an iPhone take where the Lightbox commands read it", async () => {
      const response = await post({mode: "footage", styleSlug: "lightbox"}, await take("clip.mov"));
      expect(response.status).toBe(201);
      const {projectDir} = await response.json();
      expect(existsSync(path.join(projectDir, "raw/take.mp4"))).toBe(true);
      expect(existsSync(path.join(projectDir, "comp/scenes.js"))).toBe(true);
    });

    it("lists every Lightbox scene on the timeline", async () => {
      const response = await post({mode: "footage", styleSlug: "lightbox"}, await take());
      const {id, projectDir} = await response.json();
      writeFileSync(path.join(projectDir, "comp/scenes.js"), `export function edit(words) {
  bigWord('FEEL', { s: 5.28, e: 5.96, y: 196, size: 372 });
  { const s = 3.0, e = 5.12, g = scene({ s, e, inn: 'circle', out: 'blur' });
    text(g, 'Let the heartbreak', { cls: 'it', y: 330, t: 3.2 }); }
  { const FINE = 11.05, UP = 11.7, c = glass({ s: 9.86, e: 12.44, y: 1150, h: 436 }); }
  { const s = 12.46, e = 14.5, SF = 790, g = scene({ s, e, inn: 'circle' });
    text(g, 'It just', { y: 216, t: 12.6 }); }
  const g = scene({ s: 15, e: 16.5, inn: 'white' });
  logosBehind([['claude', 6.5], ['openai', 7.1]], { s: 6.4, e: 8.5 });
}`);
      const {timeline} = await (await app.request(`/api/edits/${id}`)).json();
      expect(timeline.scenes.map((b: {label: string; start: number; duration: number}) => [b.label, b.start, Number(b.duration.toFixed(2))])).toEqual([
        ["Let the heartbreak", 3, 2.12], ["FEEL", 5.28, 0.68], ["claude, openai", 6.5, 2], ["Glass card", 9.86, 2.58], ["It just", 12.46, 2.04], ["Scene", 15, 1.5],
      ]);
    });

    it("tells the agent to use one style only, in the speaker's language", async () => {
      const {scaffoldProjectFromUpload} = await import("../src/video/scaffold");
      const upload = path.join(tempDir, "prompt-take.mp4");
      writeFileSync(upload, Buffer.from(await (await take()).arrayBuffer()));
      for (const styleSlug of ["graphite", "lightbox"]) {
        const {initialPrompt} = await scaffoldProjectFromUpload({title: "Prompt check", mode: "footage", styleSlug, uploadedFilePath: upload});
        expect(initialPrompt).toContain(path.join("library", styleSlug, "SKILL.md"));
        expect(initialPrompt).toMatch(/only this editing style/i);
        expect(initialPrompt).toMatch(/verbatim from the transcript, never translated/);
        // agents fetched gigabytes of speech models to double-check a misheard name
        expect(initialPrompt).toMatch(/do not download/i);
        expect(initialPrompt).toMatch(/misheard/);
        expect(initialPrompt).toContain("out/final.mp4");
        expect(initialPrompt).not.toMatch(/vour-adaptive/i);
      }
    });

    it.each(["graphite", "lightbox"])("%s refuses an upload without a picture and leaves no project behind", async (styleSlug) => {
      const before = await projectDirs();
      const audio = await media("voice-only.m4a", "-f","lavfi","-i","sine=frequency=220:duration=1","-c:a","aac");
      for (const file of [audio, new File(["not a video"], "take.mp4"), undefined]) {
        const response = await post({mode: "footage", styleSlug}, file);
        expect(response.status).toBe(400);
        expect((await response.json()).error).toMatch(/needs a video/);
      }
      expect(await projectDirs()).toEqual(before);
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

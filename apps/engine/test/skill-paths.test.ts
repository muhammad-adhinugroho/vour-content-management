// Styles ship in this repo, so the studio must work when ~/.claude/skills has no links to them.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const repoRoot = path.resolve(import.meta.dirname, "../../..");
const temp = mkdtempSync(path.join(os.tmpdir(), "vcm-skills-"));
process.env.VCM_ROOT = temp;
process.env.VCM_DB_PATH = path.join(temp, "test.db");
process.env.HOME = path.join(temp, "home");
const library = "Skills-editing-type/library";
const slab = path.join(temp, "video-skills", library, "slab");
const { app, bootEngine } = await import("../src/server");
const { scaffoldProjectFromUpload } = await import("../src/video/scaffold");

describe("skills without links in the home folder", () => {
  beforeAll(async () => {
    mkdirSync(process.env.HOME!, { recursive: true });
    for (const dir of [`${library}/slab`, `${library}/life`, "faceless-kit", "Skills-editing-type/profiles/styles.txt", "VourEditor/skill/vour-editor/SKILL.md", "papercut/papercut/skill/papercut/SKILL.md",
      `${library}/eyeshine/SKILL.md`, "faceless-reel/SKILL.md"]) {
      cpSync(path.join(repoRoot, "video-skills", dir), path.join(temp, "video-skills", dir), { recursive: true });
    }
    await bootEngine();
  });
  afterAll(() => rmSync(temp, { recursive: true, force: true }));

  it("offers the standalone styles, and Slab instead of Faceless Reel", async () => {
    const { styles } = await (await app.request("/api/studio/styles")).json();
    const dirs = Object.fromEntries(styles.map((s: { slug: string; skillDir: string }) => [s.slug, s.skillDir]));
    expect(dirs).not.toHaveProperty("faceless-reel");
    expect(styles.find((s: { slug: string }) => s.slug === "slab")).toMatchObject({ title: "AI", group: "Featured", modes: ["faceless"] });
    expect(dirs).toMatchObject({
      slab,
      "vour-editor": path.join(temp, "video-skills/VourEditor/skill/vour-editor"),
      papercut: path.join(temp, "video-skills/papercut/papercut/skill/papercut"),
    });
  });

  it("uses Slab for a faceless edit without a style, and opens it as an empty page", async () => {
    const response = await app.request("/api/edits", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: "Berita AI", mode: "faceless", scriptText: "Naskah" }) });
    expect(response.status).toBe(201);
    const { id, projectDir } = await response.json();
    const page = readFileSync(path.join(projectDir, "comp/index.html"), "utf8");
    expect(page).toContain('data-composition-id="main"');
    expect(page.replace(/<title>.*<\/title>/, "").replace(/<[^>]+>/g, "")).not.toMatch(/[A-Z][a-z]+ [a-z]+ [a-z]+/);
    const { edit, entries } = await (await app.request(`/api/edits/${id}`)).json();
    expect(edit.styleSlug).toBe("slab");
    expect(entries[0]).toMatchObject({ entry: "comp/index.html", width: 1080, height: 1920 });
  });

  it("opens a Life project as its own empty page, with its own guide, and keeps the user's notes for its build", async () => {
    const life = path.join(temp, "video-skills", library, "life");
    const { projectDir, initialPrompt } = await scaffoldProjectFromUpload({ title: "Susah tidur", mode: "faceless", styleSlug: "life", scriptText: "Badan capek", notes: "Foto sendiri" });
    const page = readFileSync(path.join(projectDir, "comp/index.html"), "utf8");
    expect(page).toContain("<title>Life</title>");
    expect(page).toContain('data-composition-id="main"');
    expect(initialPrompt).toContain(`Read "${path.join(life, "SKILL.md")}"`);
    expect(initialPrompt).toContain('using style "life"');
    expect(initialPrompt).not.toContain("slab");
    expect(readFileSync(path.join(projectDir, "work/notes.md"), "utf8")).toBe("Foto sendiri");
  });

  it("puts a topic's video in Slab too", async () => {
    const made = await app.request("/api/topics", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: "Repo minggu ini", category: "AI" }) });
    const { id } = await made.json();
    const video = await (await app.request(`/api/topics/${id}/launch`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ target: "video" }) })).json();
    expect((await (await app.request(`/api/edits/${video.id}`)).json()).edit.styleSlug).toBe("slab");
  });

  it("leaves Slab's page out of a project in another style", async () => {
    const { projectDir } = await scaffoldProjectFromUpload({ title: "Horor", mode: "faceless", styleSlug: "eyeshine", scriptText: "Malam itu" });
    expect(existsSync(path.join(projectDir, "comp/index.html"))).toBe(false);
    expect(readFileSync(path.join(projectDir, "work/script.md"), "utf8")).toBe("Malam itu");
  });

  it("asks for the speaker's own words when a faceless project has a voice", async () => {
    const voice = path.join(temp, "voice.m4a");
    writeFileSync(voice, "voice");
    const project = (upload?: string) => scaffoldProjectFromUpload({ title: "Voice", mode: "faceless", styleSlug: "eyeshine", uploadedFilePath: upload });
    expect((await project(voice)).initialPrompt).toMatch(/speaker's language, verbatim.*Correct misheard/);
    expect((await project(voice)).initialPrompt).toContain(path.join("assets", "media", "vo.m4a"));
    expect((await project()).initialPrompt).not.toMatch(/speaker/);
    expect((await project()).initialPrompt).toMatch(/no recording yet/);
  });

  it("shows Slab's scenes and sounds on the timeline as its build wrote them", async () => {
    const { buildTimelineData } = await import("../src/video/project");
    const { projectDir } = await scaffoldProjectFromUpload({ title: "Garis waktu", mode: "faceless", styleSlug: "slab" });
    writeFileSync(path.join(projectDir, "work/scenes.json"), JSON.stringify([{ id: "hook", label: "liat ini", start: 0, end: 1.5 }, { id: "names", label: "", start: 1.5, end: 4 }]));
    writeFileSync(path.join(projectDir, "work/cues.json"), JSON.stringify([{ t: 1.5, k: "slide" }]));
    const { scenes, sfx } = await buildTimelineData(projectDir);
    expect(scenes.map((s) => [s.label, s.start, s.duration])).toEqual([["liat ini", 0, 1.5], ["names", 1.5, 2.5]]);
    expect(sfx[0]).toMatchObject({ label: "slide", start: 1.5 });
  });

  it("points the agent at the repo copy of each skill", async () => {
    const { initialPrompt } = await scaffoldProjectFromUpload({ title: "Prompt", mode: "faceless", styleSlug: "slab" });
    expect(initialPrompt).toContain(`Read "${path.join(slab, "SKILL.md")}"`);
    // The skill guides spell commands as ~/.claude/skills/<name>/..., which may not exist.
    expect(initialPrompt).toContain(`~/.claude/skills/slab -> ${slab}`);
    expect(initialPrompt).not.toContain("faceless-reel");
    expect(initialPrompt).toContain(`~/.claude/skills/vour-editor -> ${path.join(temp, "video-skills/VourEditor/skill/vour-editor")}`);
  });
});

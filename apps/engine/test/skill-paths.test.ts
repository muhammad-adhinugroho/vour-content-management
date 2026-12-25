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
const reel = path.join(temp, "video-skills/faceless-reel");
const { app, bootEngine } = await import("../src/server");
const { scaffoldProjectFromUpload } = await import("../src/video/scaffold");

describe("skills without links in the home folder", () => {
  beforeAll(async () => {
    mkdirSync(process.env.HOME!, { recursive: true });
    for (const dir of ["faceless-reel", "VourEditor/skill/vour-editor/SKILL.md", "papercut/papercut/skill/papercut/SKILL.md",
      "Skills-editing-type/library/eyeshine/SKILL.md"]) {
      cpSync(path.join(repoRoot, "video-skills", dir), path.join(temp, "video-skills", dir), { recursive: true });
    }
    await bootEngine();
  });
  afterAll(() => rmSync(temp, { recursive: true, force: true }));

  it("offers the standalone styles", async () => {
    const { styles } = await (await app.request("/api/studio/styles")).json();
    const dirs = Object.fromEntries(styles.map((s: { slug: string; skillDir: string }) => [s.slug, s.skillDir]));
    expect(dirs).toMatchObject({
      "faceless-reel": reel,
      "vour-editor": path.join(temp, "video-skills/VourEditor/skill/vour-editor"),
      papercut: path.join(temp, "video-skills/papercut/papercut/skill/papercut"),
    });
  });

  it("stamps the faceless template with the project id", async () => {
    const { id, projectDir } = await scaffoldProjectFromUpload({ title: "Reel", mode: "faceless", styleSlug: "faceless-reel" });
    expect(existsSync(path.join(projectDir, "index.html"))).toBe(true);
    expect(readFileSync(path.join(projectDir, "index.html"), "utf8")).toContain(`data-composition-id="${id}"`);
  });

  it("leaves the faceless-reel template out of a project in another style", async () => {
    const { projectDir } = await scaffoldProjectFromUpload({ title: "Horor", mode: "faceless", styleSlug: "eyeshine", scriptText: "Malam itu" });
    expect(existsSync(path.join(projectDir, "index.html"))).toBe(false);
    expect(readFileSync(path.join(projectDir, "work/script.md"), "utf8")).toBe("Malam itu");
  });

  it("asks for the speaker's own words when a faceless project has a voice", async () => {
    const voice = path.join(temp, "voice.m4a");
    writeFileSync(voice, "voice");
    const project = (upload?: string) => scaffoldProjectFromUpload({ title: "Voice", mode: "faceless", styleSlug: "eyeshine", uploadedFilePath: upload });
    expect((await project(voice)).initialPrompt).toMatch(/speaker's language, verbatim.*Correct misheard/);
    expect((await project()).initialPrompt).not.toMatch(/speaker/);
  });

  it("points the agent at the repo copy of each skill", async () => {
    const { initialPrompt } = await scaffoldProjectFromUpload({ title: "Prompt", mode: "faceless", styleSlug: "faceless-reel" });
    expect(initialPrompt).toContain(`Read "${path.join(reel, "SKILL.md")}"`);
    // The skill guides spell commands as ~/.claude/skills/<name>/..., which may not exist.
    expect(initialPrompt).toContain(`~/.claude/skills/faceless-reel -> ${reel}`);
    expect(initialPrompt).toContain(`~/.claude/skills/vour-editor -> ${path.join(temp, "video-skills/VourEditor/skill/vour-editor")}`);
  });
});

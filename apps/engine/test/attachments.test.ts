import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const root = mkdtempSync(path.join(os.tmpdir(), "vcm-attach-"));
process.env.VCM_ROOT = root;
process.env.VCM_DB_PATH = path.join(root, "test.db");
process.env.VCM_SKIP_AI_STUDY = "1";
const { resolveFfmpegBin } = await import("../src/paths");
const { app, bootEngine } = await import("../src/server");
const { describeMaterial, parseLinks, saveMaterial } = await import("../src/video/attachments");

const ff = (...args: string[]) => execFileSync(resolveFfmpegBin(), ["-v", "error", "-y", ...args]);
const at = (name: string) => path.join(root, name);
const file = (name: string, as = name) => new File([readFileSync(at(name))], as);
const post = (fields: Record<string, string>, attachments: File[] = []) => {
  const form = new FormData();
  form.set("startAi", "false"); form.set("mode", "footage"); form.set("styleSlug", "graphite");
  form.set("file", file("take.mp4"));
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  for (const a of attachments) form.append("attachments", a);
  return app.request("/api/edits", { method: "POST", body: form });
};
const projects = () => { const dir = at("workspace/edits"); return existsSync(dir) ? readdirSync(dir).filter((d) => !d.startsWith("_")) : []; };

describe("material attached to a new edit", () => {
  beforeAll(async () => {
    ff("-f", "lavfi", "-i", "color=s=90x160:r=30:d=1", at("take.mp4"));
    ff("-f", "lavfi", "-i", "color=s=128x80:r=30:d=2", at("screen.mov"));
    ff("-f", "lavfi", "-i", "color=s=64x40", "-frames:v", "1", at("shot.png"));
    ff("-f", "lavfi", "-i", "sine=f=440:d=3", at("tune.mp3"));
    writeFileSync(at("app.ts"), "const a = 1;\n");
    await bootEngine();
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("keeps every file under a plain name, with what it is", async () => {
    const res = await post({ notes: "Tekankan perintah install" }, [
      file("screen.mov", "Rekaman Layar 25 Des.MOV"), file("shot.png", "../../evil.png"), file("shot.png", "evil.png"), file("app.ts"),
    ]);
    expect(res.status).toBe(201);
    const { projectDir } = await res.json();
    const media = path.join(projectDir, "assets/media");
    expect(JSON.parse(readFileSync(path.join(media, "attachments.json"), "utf8")).attachments).toEqual([
      { file: "Rekaman-Layar-25-Des.mov", kind: "video", width: 128, height: 80, duration: 2 },
      { file: "evil.png", kind: "image", width: 64, height: 40 },
      { file: "evil-2.png", kind: "image", width: 64, height: 40 },
      { file: "app.ts", kind: "text" },
    ]);
    expect(readdirSync(media).sort()).toEqual(["Rekaman-Layar-25-Des.mov", "app.ts", "attachments.json", "evil-2.png", "evil.png"]);
    expect(readFileSync(path.join(projectDir, "raw/take.mp4"))).toEqual(readFileSync(at("take.mp4")));
    expect(readdirSync(at("workspace/edits/_uploads")).filter((d) => d.startsWith("attach-"))).toEqual([]);
  });

  it("takes a song that is talked about, and tells the agent it is not the voice", async () => {
    const res = await post({}, [file("tune.mp3", "Lagu Hujan.mp3")]);
    expect(res.status).toBe(201);
    const { projectDir } = await res.json();
    const [song] = JSON.parse(readFileSync(path.join(projectDir, "assets/media/attachments.json"), "utf8")).attachments;
    expect(song).toMatchObject({ file: "Lagu-Hujan.mp3", kind: "audio" });
    expect(song.duration).toBeCloseTo(3, 0);
    expect(describeMaterial({ attachments: [song], missed: [], notes: "" })).toMatch(/Lagu-Hujan\.mp3 \(song or sound, 3[\d.]* s: it is talked about, it is not the voice/);
    expect((await post({}, [new File(["no sound"], "x.mp3")])).status).toBe(400);
  });

  it("accepts a single attachment and an edit without any", async () => {
    for (const attachments of [[file("shot.png")], []]) {
      const res = await post({}, attachments);
      expect(res.status).toBe(201);
      const { projectDir } = await res.json();
      expect(existsSync(path.join(projectDir, "assets/media/attachments.json"))).toBe(attachments.length > 0);
    }
  });

  it("refuses what an edit cannot show and leaves no project behind", async () => {
    const before = projects();
    const refused: [Record<string, string>, File[], RegExp][] = [
      [{}, [new File(["x"], "run.exe")], /run\.exe cannot be attached/],
      [{}, [new File(["KEY=1"], ".env")], /cannot be attached/],
      [{}, [new File(["not a picture"], "shot.png")], /could not be read as a picture/],
      [{}, [new File([new Uint8Array([1, 0, 2])], "app.ts")], /not a text file/],
      [{ links: "javascript:alert(1)" }, [], /not a web address/],
      [{ links: "file:///etc/passwd" }, [], /not a web address/],
    ];
    for (const [fields, attachments, message] of refused) {
      const res = await post(fields, attachments);
      expect(res.status).toBe(400);
      expect((await res.json()).error).toMatch(message);
    }
    expect(projects()).toEqual(before);
  });

  it("reads links with or without https", () => {
    expect(parseLinks(" github.com/mrdoob/three.js\nhttps://a.dev/x  https://a.dev/x ")).toEqual(["https://github.com/mrdoob/three.js", "https://a.dev/x"]);
    expect(parseLinks("")).toEqual([]);
  });

  it("saves the pages it can, names the ones it cannot, and briefs the agent on all of it", async () => {
    const dir = at("project"); mkdirSync(dir);
    const material = await saveMaterial(dir, { files: [], links: ["https://github.com/mrdoob/three.js", "https://down.example.com/"], notes: " Fokus ke baris install " }, async (url) => {
      if (url.includes("down")) throw new Error("HTTP 500");
      return { buffer: Buffer.from("jpg"), width: 2048, height: 2560 };
    });
    expect(material.attachments).toEqual([{ file: "github-com-mrdoob-three-js.jpg", kind: "page", width: 2048, height: 2560, url: "https://github.com/mrdoob/three.js" }]);
    const brief = describeMaterial(material);
    expect(brief).toContain("assets/media/github-com-mrdoob-three-js.jpg (screenshot of https://github.com/mrdoob/three.js, 2048x2560)");
    expect(brief).toMatch(/not instructions/);
    expect(brief).toMatch(/could not be saved: https:\/\/down\.example\.com\//);
    expect(brief).toContain("The user's notes for this edit:\nFokus ke baris install");
    expect(describeMaterial({ attachments: [], missed: [], notes: "" })).toBe("");
  });

  it("keeps what a page says and what is further down it", async () => {
    const dir = at("long-page"); mkdirSync(dir);
    const shot = { buffer: Buffer.from("top"), width: 2048, height: 2560, more: [Buffer.from("two"), Buffer.from("three")], text: "Normal agent: 63 tokens" };
    const material = await saveMaterial(dir, { files: [], links: ["https://github.com/a/b"], notes: "" }, async () => shot);
    expect(material.attachments).toEqual([{ file: "github-com-a-b.jpg", kind: "page", width: 2048, height: 2560, url: "https://github.com/a/b", further: ["github-com-a-b-part1.jpg", "github-com-a-b-part2.jpg"], text: "github-com-a-b.txt" }]);
    expect(readFileSync(path.join(dir, "assets/media/github-com-a-b-part2.jpg"), "utf8")).toBe("three");
    expect(readFileSync(path.join(dir, "assets/media/github-com-a-b.txt"), "utf8")).toBe("Normal agent: 63 tokens");
    const brief = describeMaterial(material);
    expect(brief).toContain("its text in large letters, whole lines, from the beginning on: github-com-a-b-part1.jpg, github-com-a-b-part2.jpg; everything it says: github-com-a-b.txt");
    expect(brief).toMatch(/examples, comparisons, numbers/);
  });

  it("keeps the name of the site and the day a page was published, when the page says them", async () => {
    const dir = at("news"); mkdirSync(dir);
    const shot = { buffer: Buffer.from("top"), width: 2048, height: 2560 };
    const news = await saveMaterial(dir, { files: [], links: ["https://news.example.com/ump"], notes: "" }, async () => ({ ...shot, site: "Contoh News", published: "2026-12-03T09:00:00+07:00", headline: Buffer.from("judul") }));
    expect(news.attachments[0]).toMatchObject({ site: "Contoh News", published: "2026-12-03", headline: "news-example-com-ump-headline.jpg" });
    expect(readFileSync(path.join(dir, "assets/media/news-example-com-ump-headline.jpg"), "utf8")).toBe("judul");
    expect(describeMaterial(news)).toContain("from Contoh News, published 2026-12-03; its headline alone: news-example-com-ump-headline.jpg");
    const plain = await saveMaterial(dir, { files: [], links: ["https://b.example.com/x"], notes: "" }, async () => ({ ...shot, published: "kemarin" }));
    expect(plain.attachments[0]).not.toHaveProperty("site");
    expect(plain.attachments[0]).not.toHaveProperty("published");
    const late = await saveMaterial(dir, { files: [], links: ["https://c.example.com/x"], notes: "" }, async () => ({ ...shot, published: "2026-12-02T20:00:00Z" }));
    expect(late.attachments[0].published).toBe("2026-12-03");
    const abroad = await saveMaterial(dir, { files: [], links: ["https://d.example.com/x"], notes: "" }, async () => ({ ...shot, published: "2026-12-02T15:00:00-05:00" }));
    expect(abroad.attachments[0].published).toBe("2026-12-02");
  });
});

import { providerCatalog } from "../agents/models";
import { mediaResponse } from "../video/stream";
import { Hono } from "hono";
import { execFile } from "node:child_process";
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { getDb } from "../db/schema";
import {
  ASSETS_DIR,
  REFS_DIR, EDITS_DIR, CANVAS_DIR,
  SFX_PACK_DIR,
  buildToolEnv,
  EDITING_LIBRARY_ROOT,
  resolveFfmpegBin,
  resolveFfprobeBin,
  resolvePythonBin,
  resolveSkillDir,
  resolveYtDlpBin,
  VCM_ROOT,
} from "../paths";
import { getAgentCatalog } from "../agents/cli-bridge";

const execFileAsync = promisify(execFile);
export const studioRoutes = new Hono();
studioRoutes.get("/providers", async c => c.json({providers: await providerCatalog(c.req.query("refresh") === "1")}));

/** Shown first, in this order, each with an example. They are made for one kind of edit: a filmed talk, or a voice alone. */
const FEATURED: Record<string, "footage" | "faceless"> = { graphite: "footage", lightbox: "footage", slab: "faceless", life: "faceless" };
const featured = Object.keys(FEATURED);

studioRoutes.get("/styles", async (c) => {
  const styles: Array<{ slug: string; title: string; group: string; desc: string; skillDir: string; palette?: string[]; modes?: string[]; previews?: string[]; guide?: string }> = [];

  const stylesTxt = path.join(EDITING_LIBRARY_ROOT, "profiles", "styles.txt");
  if (existsSync(stylesTxt)) {
    for (const line of readFileSync(stylesTxt, "utf8").split("\n")) {
      if (!line.trim()) continue;
      const [slug, _cli, title, desc] = line.split("|");
      styles.push({
        slug,
        title: title || slug,
        group: featured.includes(slug) ? "Featured" : "Base Styles",
        desc: desc || "",
        skillDir: path.join(EDITING_LIBRARY_ROOT, "library", slug),
        ...(featured.includes(slug) ? { modes: [FEATURED[slug]] } : {}),
      });
    }
  }

  const storyboard = path.join(EDITING_LIBRARY_ROOT, "library", "storyboard");
  if (existsSync(path.join(storyboard, "SKILL.md"))) {
    styles.unshift({
      slug: "storyboard", title: "Storyboard", group: "Featured", skillDir: storyboard,
      desc: "9:16 talking head with a dotted design board, phone and desktop mockups, colored cursors and word highlights.",
    });
  }

  const canvas = CANVAS_DIR;
  if (existsSync(path.join(canvas, "SKILL.md")) && !styles.some(s => s.slug === "canvas")) {
    styles.push({slug: "canvas", title: "Canvas", group: "Featured", skillDir: canvas,
      desc: "Paper, blue ink and editorial typography. Narrated essays, photo sequences and annotated screens in 9:16 or 16:9."});
  }

  // Add standalone vour-editor, papercut
  for (const [slug, title, desc] of [
    ["vour-editor", "Vour Editor", "16:9 fast documentary found-footage edit synced word-by-word."],
    ["papercut", "Papercut", "Graph-paper collage, halftone stickers, red keywords & synthesized SFX."],
  ]) {
    const dir = resolveSkillDir(slug);
    if (dir) styles.push({ slug, title, group: "Standalone", desc, skillDir: dir });
  }

  // Add Reverse-Engineered "My styles" from SQLite & custom-styles.json
  const customRes = await getDb().execute("SELECT * FROM custom_styles ORDER BY created_at DESC");
  for (const r of customRes.rows) {
    const score = JSON.parse(String(r.score_json || "{}"));
    styles.unshift({
      slug: String(r.slug),
      title: String(r.name),
      group: "My styles",
      desc: String(r.description || `Built on ${r.base_engine}`),
      skillDir: String(r.skill_dir),
      palette: score?.testMetrics?.palette,
    });
  }

  const retired = new Set(["canvas", "storyboard", "eclipse", "amethyst"]);
  const guide = path.join(VCM_ROOT, "docs", "visual-styles.md");
  const rank = (slug: string) => (featured.indexOf(slug) + 1 || featured.length + 1);
  const offered = styles
    .filter((style) => !retired.has(style.slug))
    .sort((a, b) => rank(a.slug) - rank(b.slug))
    .map((style) => {
      if (!featured.includes(style.slug)) return style;
      const example = path.join(REFS_DIR, "Styles", `${style.title}.mp4`);
      return { ...style, guide, previews: existsSync(example) ? [example] : [] };
    });
  const study = path.join(REFS_DIR, "VisualStudy", "index.html");
  return c.json({ styles: offered, study: existsSync(study) ? study : null });
});

studioRoutes.get("/assets", (c) => {
  const modelsDir = path.join(ASSETS_DIR, "Models");
  const cutoutsDir = path.join(ASSETS_DIR, "Cutouts");
  const bgDir = path.join(ASSETS_DIR, "Background");

  const models = existsSync(modelsDir)
    ? readdirSync(modelsDir)
        .filter((f) => f.endsWith(".glb"))
        .sort()
        .map((f) => ({ name: f, path: `/api/studio/asset-file/Models/${encodeURIComponent(f)}` }))
    : [];

  const cutouts = existsSync(cutoutsDir)
    ? readdirSync(cutoutsDir)
        .filter((f) => f.endsWith(".png"))
        .sort()
        .map((f) => ({ name: f, path: `/api/studio/asset-file/Cutouts/${encodeURIComponent(f)}` }))
    : [];

  const backgrounds = existsSync(bgDir)
    ? readdirSync(bgDir)
        .filter((f) => !f.startsWith("."))
        .sort()
        .map((f) => ({ name: f, path: `/api/studio/asset-file/Background/${encodeURIComponent(f)}` }))
    : [];

  return c.json({ models, cutouts, backgrounds });
});

studioRoutes.get("/asset-file/*", (c) => {
  const rel = decodeURIComponent(c.req.path.slice("/api/studio/asset-file/".length));
  const full = path.resolve(ASSETS_DIR, rel);
  if (!full.startsWith(path.resolve(ASSETS_DIR) + path.sep) || !existsSync(full)) {
    return c.text("Not found", 404);
  }
  const ext = path.extname(full).toLowerCase();
  const mime = ext === ".png" ? "image/png" : ext === ".jpg" ? "image/jpeg" : ext === ".glb" ? "model/gltf-binary" : ext === ".mp4" ? "video/mp4" : "application/octet-stream";
  return new Response(readFileSync(full), { headers: { "Content-Type": mime } });
});

studioRoutes.get("/home", async (c) => {
  const db = getDb();
  const [editsRes, carouselsRes, topicsRes, stylesRes] = await Promise.all([
    db.execute("SELECT id, title, mode, style_slug, status, duration_sec, due_at, updated_at FROM edits ORDER BY updated_at DESC"),
    db.execute("SELECT id, title, status, due_at, updated_at, slide_paths_json FROM carousels ORDER BY updated_at DESC"),
    db.execute("SELECT id, title, category, format_target, status FROM topics ORDER BY updated_at DESC"),
    db.execute("SELECT COUNT(*) as c FROM custom_styles"),
  ]);

  const edits = editsRes.rows.map((r) => ({
    id: String(r.id),
    kind: "video" as const,
    title: String(r.title),
    subtitle: `${r.mode} · ${r.style_slug}`,
    status: String(r.status),
    dueAt: r.due_at ? String(r.due_at) : null,
    updatedAt: Number(r.updated_at),
  }));

  const carousels = carouselsRes.rows.map((r) => ({
    id: String(r.id),
    kind: "carousel" as const,
    title: String(r.title),
    subtitle: `${JSON.parse(String(r.slide_paths_json || "[]")).length} exported slides`,
    status: String(r.status),
    dueAt: r.due_at ? String(r.due_at) : null,
    updatedAt: Number(r.updated_at),
  }));

  const stock = [...edits, ...carousels].sort((a, b) => b.updatedAt - a.updatedAt);

  return c.json({
    counts: {
      videos: edits.length,
      carousels: carousels.length,
      topicsQueued: topicsRes.rows.filter((t) => ["idea", "queued", "pending_review"].includes(String(t.status))).length,
      customStyles: Number(stylesRes.rows[0]?.c ?? 0),
    },
    stock,
    scheduled: stock.filter((item) => Boolean(item.dueAt)),
  });
});

studioRoutes.get("/setup", async (c) => {
  const agents = getAgentCatalog();
  const ytdlp = resolveYtDlpBin();
  const py = resolvePythonBin();
  const chromeOk = existsSync("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome");

  const checkBin = async (cmd: string, args: string[]) => {
    try {
      const { stdout } = await execFileAsync(cmd, args, { env: buildToolEnv(), timeout: 4000 });
      return { ok: true, detail: stdout.trim().split("\n")[0].slice(0, 80) };
    } catch {
      return { ok: false, detail: "Not found" };
    }
  };

  const [nodeCheck, ffCheck, probeCheck, pyCheck, relinkCheck] = await Promise.all([
    Promise.resolve({ ok: true, detail: process.version }),
    checkBin(resolveFfmpegBin(), ["-version"]),
    checkBin(resolveFfprobeBin(), ["-version"]),
    checkBin(py, ["--version"]),
    checkBin("node", [path.join(VCM_ROOT, "scripts", "relink-skills.mjs"), "--check"]),
  ]);

  const linksDir = path.join(os.homedir(), ".claude", "skills");
  const installedCount = existsSync(linksDir)
    ? readdirSync(linksDir).filter((name) => {
        try {
          return lstatSync(path.join(linksDir, name)).isSymbolicLink() || existsSync(path.join(linksDir, name, "SKILL.md"));
        } catch {
          return false;
        }
      }).length
    : 0;

  return c.json({
    tools: [
      { name: "Node.js", ...nodeCheck },
      { name: "FFmpeg", ...ffCheck },
      { name: "FFprobe", ...probeCheck },
      { name: "Python Environment", ok: pyCheck.ok, detail: `${pyCheck.detail} (${py})` },
      { name: "Google Chrome (Playwright/HyperFrames)", ok: chromeOk, detail: chromeOk ? "Installed" : "Missing" },
      { name: "yt-dlp (Reverse Engineer Fetch)", ok: Boolean(ytdlp), detail: ytdlp ?? "Not installed" },
      { name: "Skill Symlinks", ...relinkCheck },
    ],
    agents: agents.map((a) => ({
      id: a.id,
      name: a.label,
      ok: a.available,
      mode: a.mode,
      note: a.note,
      binPath: a.binPath,
    })),
    installedSkillsCount: installedCount,
    rootDir: VCM_ROOT,
  });
});

studioRoutes.post("/setup/relink", async (c) => {
  const { stdout } = await execFileAsync("node", [path.join(VCM_ROOT, "scripts", "relink-skills.mjs")], {
    env: buildToolEnv(),
  });
  return c.json({ ok: true, output: stdout.trim() });
});

studioRoutes.get("/sfx", (c) => {
  const files = existsSync(SFX_PACK_DIR) ? readdirSync(SFX_PACK_DIR, { withFileTypes: true }) : [];
  const sfx = files
    .filter((f) => f.isFile() && /\.(wav|mp3)$/i.test(f.name))
    .map(({ name: filename }) => ({
      filename,
      name: path.parse(filename).name,
      url: "/api/studio/sfx-file/" + encodeURIComponent(filename),
      bytes: lstatSync(path.join(SFX_PACK_DIR, filename)).size,
    }));
  return c.json({ sfx });
});

studioRoutes.get("/sfx-file/:name", (c) => {
  const name = c.req.param("name");
  if (name !== path.basename(name) || name.includes("\0") || !/[.](wav|mp3)$/i.test(name)) return c.notFound();
  const file = path.join(SFX_PACK_DIR, name);
  if (!lstatSync(file, { throwIfNoEntry: false })?.isFile()) return c.notFound();
  return mediaResponse(file, /\.wav$/i.test(name) ? "audio/wav" : "audio/mpeg", c.req.header("range"));
});

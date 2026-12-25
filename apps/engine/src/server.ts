import { ModelSelectionError } from "@vcm/carousel-engine";
import { mediaResponse } from "./video/stream";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { fileURLToPath } from "node:url";
import { streamSSE } from "hono/streaming";
import { existsSync, mkdirSync, readFileSync, statSync, symlinkSync } from "node:fs";
import path from "node:path";
import { getDb, initSchema } from "./db/schema";
import { eventBus } from "./events/bus";
import { EDITS_DIR, FPL_ROOT } from "./paths";
import { probeVideoMeta, safeJoin, scanEditDirectory } from "./video/project";
import { editsRoutes } from "./routes/edits";
import { reverseEngineerRoutes } from "./routes/reverse-engineer";
import { carouselsRoutes } from "./routes/carousels";
import { topicsRoutes } from "./routes/topics";
import { studioRoutes } from "./routes/studio";

const app = new Hono();
app.onError((error, c) => {
  if (error instanceof ModelSelectionError) return c.json({error: error.message}, 400);
  console.error(error);
  return c.json({error: "Internal server error"}, 500);
});
const PORT = Number(process.env.VCM_ENGINE_PORT || 4801);

// Only native clients should dispatch tools. WebKit previews load media via GET.
app.use("/api/*", async (c, next) => {
  if (!["GET", "HEAD"].includes(c.req.method) && (c.req.header("origin") || c.req.header("sec-fetch-site"))) {
    return c.json({ error: "Use the native studio to modify projects" }, 403);
  }
  return next();
});

app.get("/health", (c) => c.json({ ok: true, service: "vcm-engine", port: PORT }));

app.get("/api/events", (c) => {
  return streamSSE(c, async (stream) => {
    let closed = false;
    const unsub = eventBus.subscribe((ev) => {
      if (closed) return;
      void stream.writeSSE({ event: ev.type, data: JSON.stringify(ev) });
    });
    stream.onAbort(() => {
      closed = true;
      unsub();
    });
    await stream.writeSSE({ event: "connected", data: JSON.stringify({ at: Date.now() }) });
    while (!closed && !stream.aborted) {
      await stream.sleep(15000);
      if (!closed && !stream.aborted) {
        await stream.writeSSE({ event: "ping", data: String(Date.now()) });
      }
    }
    unsub();
  });
});

// Serves HyperFrames runtime script so Live Edit compositions run & seek inside iframe
app.get("/_vcm/runtime.js", (c) => {
  const runtimePath = path.join(FPL_ROOT, "vendor", "hyperframes", "hyperframe.runtime.iife.js");
  if (!existsSync(runtimePath)) return c.text("// runtime missing", 404);
  return new Response(readFileSync(runtimePath), {
    headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" },
  });
});

// Live composition host: /preview/:editId/<entry-or-asset>
app.get("/preview/:editId/*", async (c) => {
  const editId = c.req.param("editId");
  const res = await getDb().execute({ sql: "SELECT project_dir FROM edits WHERE id = ?", args: [editId] });
  const row = res.rows[0];
  if (!row) return c.text("Edit not found", 404);

  const projectDir = String(row.project_dir);
  const rel = decodeURIComponent(c.req.path.slice(`/preview/${editId}/`.length)) || "index.html";
  const full = safeJoin(projectDir, rel);
  if (!full || !existsSync(full) || !statSync(full).isFile()) return c.text("Not found", 404);

  const ext = path.extname(full).toLowerCase();
  if (ext === ".html" || ext === ".htm") {
    const raw = readFileSync(full, "utf8");
    const tag = `<script src="/_vcm/runtime.js"></script>`;
    const injected = /<head[^>]*>/i.test(raw) ? raw.replace(/<head[^>]*>/i, (h) => h + tag) : tag + raw;
    return new Response(injected, {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const MIME: Record<string, string> = {
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".glb": "model/gltf-binary",
    ".woff2": "font/woff2",
    ".otf": "font/otf",
    ".ttf": "font/ttf",
  };
  if (ext === ".js" || ext === ".mjs" || ext === ".css" || ext === ".json") {
    return new Response(readFileSync(full), {
      headers: { "Content-Type": MIME[ext], "Cache-Control": "no-store" },
    });
  }
  return mediaResponse(full, MIME[ext] || "application/octet-stream", c.req.header("range"));
});

app.route("/api/edits", editsRoutes);
app.route("/api/reverse-engineer", reverseEngineerRoutes);
app.route("/api/carousels", carouselsRoutes);
app.route("/api/topics", topicsRoutes);
app.route("/api/studio", studioRoutes);

/** Auto-import existing Antigravity, Graphite, and Lightbox video projects on first run. */
async function seedExistingEdits() {
  const db = getDb();
  const existing = await db.execute("SELECT project_dir FROM edits");
  const known = new Set(existing.rows.map((r) => String(r.project_dir)));
  const candidates = [
    {
      id: "antigravity-v2",
      title: "This Video is Build Only With Antigravity (V2)",
      mode: "faceless",
      style: "faceless-reel",
      dir: path.join(EDITS_DIR, "Topic", "This Video is build only with antigravity", "video-v2"),
      siblingExport: undefined as string | undefined,
    },
    {
      id: "antigravity-v1",
      title: "This Video is Build Only With Antigravity (V1)",
      mode: "faceless",
      style: "faceless-reel",
      dir: path.join(EDITS_DIR, "Topic", "This Video is build only with antigravity", "video"),
      siblingExport: undefined as string | undefined,
    },
    {
      id: "awareness-storyboard",
      title: "Awareness · Storyboard V1",
      mode: "footage",
      style: "storyboard",
      dir: path.join(EDITS_DIR, "Comparisons", "Awareness-Duo", "Storyboard"),
      siblingExport: undefined,
    },
    {
      id: "awareness-graphite",
      title: "Awareness Duo · Graphite V2",
      mode: "footage",
      style: "graphite",
      dir: path.join(EDITS_DIR, "Comparisons", "Awareness-Duo", "Graphite"),
      siblingExport: path.join(EDITS_DIR, "Comparisons", "Awareness-Duo", "exports", "Graphite-V2.mp4"),
    },
    {
      id: "awareness-lightbox",
      title: "Awareness Duo · Lightbox V2",
      mode: "footage",
      style: "lightbox",
      dir: path.join(EDITS_DIR, "Comparisons", "Awareness-Duo", "Lightbox"),
      siblingExport: path.join(EDITS_DIR, "Comparisons", "Awareness-Duo", "exports", "Lightbox-V2.mp4"),
    },
    {
      id: "awareness-comparison",
      title: "Awareness · Dual Style Comparison",
      mode: "footage",
      style: "graphite",
      dir: path.join(EDITS_DIR, "Comparisons", "Awareness"),
      siblingExport: undefined as string | undefined,
    },
  ];

  const now = Date.now();
  for (const item of candidates) {
    if (!existsSync(item.dir)) continue;

    // Expose rendered final export inside out/final.mp4 when exports live in a sibling directory
    if (item.siblingExport && existsSync(item.siblingExport)) {
      const outDir = path.join(item.dir, "out");
      const finalLink = path.join(outDir, "final.mp4");
      if (!existsSync(finalLink)) {
        try {
          mkdirSync(outDir, { recursive: true });
          symlinkSync(path.relative(outDir, item.siblingExport), finalLink);
        } catch {}
      }
    }

    if (known.has(item.dir)) continue;
    const scanned = scanEditDirectory(item.dir);
    let dur = scanned.entries[0]?.duration || 0;
    if (!dur && scanned.videos[0]) {
      dur = (await probeVideoMeta(path.join(item.dir, scanned.videos[0].path))).duration;
    }
    await db.execute({
      sql: `INSERT OR IGNORE INTO edits (id, title, mode, style_slug, project_dir, status, duration_sec, active_version, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 'ready', ?, 'V1', ?, ?)`,
      args: [item.id, item.title, item.mode, item.style, item.dir, dur, now, now],
    });
  }
}

export async function bootEngine() {
  await initSchema();
  await seedExistingEdits();
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  await bootEngine();
  serve({ fetch: app.fetch, port: PORT, hostname: "127.0.0.1" }, () => {
    console.log(`[vcm-engine] listening on http://127.0.0.1:${PORT}`);
  });
}

export { app };

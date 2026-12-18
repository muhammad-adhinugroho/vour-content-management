import { execFile } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { buildToolEnv, EDITS_DIR, EDITING_LIBRARY_ROOT, REFS_DIR, resolveFfmpegBin } from "../paths";

const execFileAsync = promisify(execFile);

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || `edit-${Date.now().toString(36)}`
  );
}

export async function scaffoldSampleEdit(): Promise<{ id: string; title: string; projectDir: string; styleSlug: string; mode: "footage" | "faceless" }> {
  const id = `sample-${Date.now().toString(36)}`;
  const projectDir = path.join(EDITS_DIR, id);
  mkdirSync(path.join(projectDir, "raw"), { recursive: true });
  mkdirSync(path.join(projectDir, "out"), { recursive: true });
  mkdirSync(path.join(projectDir, "work"), { recursive: true });

  // Use a short talking-head reference clip if present, else synthesize a crisp 6s sample composition
  const refSample = path.join(REFS_DIR, "Talking Head");
  const firstMp4 = existsSync(refSample)
    ? (await import("node:fs")).readdirSync(refSample).find((f) => f.endsWith(".mp4"))
    : null;

  if (firstMp4) {
    // Trim first 6 seconds for quick interactive sample testing
    await execFileAsync(resolveFfmpegBin(), [
      "-v", "error", "-y", "-i", path.join(refSample, firstMp4), "-t", "6",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "aac",
      path.join(projectDir, "raw", "take.mp4"),
    ]);
  }

  // Scaffold a clean 6-second HyperFrames composition ready for Live edit preview
  const compDir = path.join(projectDir, "comp");
  mkdirSync(compDir, { recursive: true });
  writeFileSync(
    path.join(compDir, "index.html"),
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Sample Editorial Composition</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: 1080px; height: 1920px; overflow: hidden; background: #f3f3f1; font-family: system-ui, -apple-system, sans-serif; color: #111; }
    #root { position: relative; width: 1080px; height: 1920px; background: radial-gradient(circle at 50% 30%, #ffffff 0%, #e7e7e4 100%); display: grid; place-items: center; }
    .grid { position: absolute; inset: 0; background-image: linear-gradient(rgba(0,0,0,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.04) 1px, transparent 1px); background-size: 64px 64px; }
    .card { position: relative; width: 760px; padding: 64px; border-radius: 36px; background: #ffffff; border: 2px solid rgba(0,0,0,0.08); box-shadow: 0 32px 90px rgba(0,0,0,0.09); text-align: center; }
    .tag { display: inline-block; padding: 10px 22px; border-radius: 999px; background: #111; color: #fff; font-size: 26px; font-weight: 600; letter-spacing: 0.04em; margin-bottom: 32px; }
    h1 { font-size: 84px; line-height: 1.05; letter-spacing: -0.03em; margin-bottom: 24px; }
    p { font-size: 38px; color: #555; line-height: 1.4; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="sample-edit" data-width="1080" data-height="1920" data-fps="30" data-duration="6">
    <div class="grid"></div>
    <div id="hero-card" class="card">
      <div class="tag">LIVE PREVIEW</div>
      <h1 id="headline">Sample Editorial Reel</h1>
      <p id="sub">Pause any frame and press C to circle what you want to change.</p>
    </div>
  </div>
  <script>
    const root = document.getElementById("root");
    const card = document.getElementById("hero-card");
    const headline = document.getElementById("headline");
    function renderAt(t) {
      const p = Math.max(0, Math.min(1, t / 6));
      const enter = Math.min(1, t / 0.45);
      const scale = 0.96 + 0.04 * (1 - Math.pow(1 - enter, 3));
      card.style.transform = "scale(" + scale.toFixed(4) + ")";
      card.style.opacity = "1";
      headline.textContent = t > 3.0 ? "Edit With Zero Render" : "Sample Editorial Reel";
      return p;
    }
    window.__at = renderAt;
    let time = 0;
    const timeline = {
      duration: () => 6, totalDuration: () => 6,
      pause() { return this; },
      seek(t) { if (t === undefined) return time; time = t; renderAt(t); return this; },
      totalTime(t) { return this.seek(t); },
      time(t) { return this.seek(t); },
    };
    window.__timelines = { "sample-edit": timeline };
    window.addEventListener("hf-seek", (e) => renderAt(e.detail?.timeSeconds ?? 0));
    renderAt(0);
  </script>
</body>
</html>
`
  );

  writeFileSync(
    path.join(projectDir, "work", "words.json"),
    JSON.stringify({
      words: [
        { w: "Sample", s: 0.2, e: 0.9 },
        { w: "Editorial", s: 1.0, e: 1.8 },
        { w: "Reel", s: 1.9, e: 2.7 },
        { w: "Edit", s: 3.1, e: 3.8 },
        { w: "With", s: 3.9, e: 4.4 },
        { w: "Zero", s: 4.5, e: 5.1 },
        { w: "Render", s: 5.2, e: 5.8 },
      ],
    })
  );

  return {
    id,
    title: "sample-take",
    projectDir,
    styleSlug: "graphite",
    mode: "footage",
  };
}

export async function scaffoldProjectFromUpload(opts: {
  title: string;
  mode: "footage" | "faceless";
  styleSlug: string;
  uploadedFilePath?: string;
  scriptText?: string;
}): Promise<{ id: string; projectDir: string; initialPrompt: string }> {
  const id = `${slugify(opts.title)}-${Date.now().toString(36).slice(-4)}`;
  const projectDir = path.join(EDITS_DIR, id);
  mkdirSync(path.join(projectDir, "raw"), { recursive: true });
  mkdirSync(path.join(projectDir, "work"), { recursive: true });
  mkdirSync(path.join(projectDir, "out"), { recursive: true });
  mkdirSync(path.join(projectDir, "assets", "media"), { recursive: true });

  const env = buildToolEnv();
  const baseCli = ["graphite", "lightbox", "cortex", "eclipse", "amethyst", "skylight", "gym-edits", "vlog-edits"].includes(opts.styleSlug)
    ? opts.styleSlug
    : null;

  if (opts.mode === "footage" && opts.uploadedFilePath && existsSync(opts.uploadedFilePath)) {
    const ext = path.extname(opts.uploadedFilePath) || ".mp4";
    copyFileSync(opts.uploadedFilePath, path.join(projectDir, "raw", `take${ext}`));
    if (baseCli) {
      const cliName = baseCli === "lightbox" ? "lb" : baseCli === "skylight" ? "pc" : baseCli === "gym-edits" ? "gym" : baseCli === "vlog-edits" ? "vlog" : baseCli;
      const script = path.join(EDITING_LIBRARY_ROOT, baseCli, "scripts", `${cliName}.mjs`);
      if (existsSync(script)) {
        await execFileAsync("node", [script, "new", projectDir], { env }).catch(() => {});
      }
    }
  } else if (opts.mode === "faceless") {
    const newReelScript = path.join(process.env.HOME || "", ".claude", "skills", "faceless-reel", "scripts", "new-reel.sh");
    if (existsSync(newReelScript)) {
      await execFileAsync("bash", [newReelScript, projectDir, "25", "clean", id], { env }).catch(() => {});
    }
    if (opts.uploadedFilePath && existsSync(opts.uploadedFilePath)) {
      const ext = path.extname(opts.uploadedFilePath).toLowerCase();
      if ([".wav", ".mp3", ".m4a"].includes(ext)) {
        copyFileSync(opts.uploadedFilePath, path.join(projectDir, "assets", "media", `vo${ext}`));
      } else {
        copyFileSync(opts.uploadedFilePath, path.join(projectDir, "raw", `source${ext}`));
      }
    }
    if (opts.scriptText) {
      writeFileSync(path.join(projectDir, "work", "script.md"), opts.scriptText);
    }
  }

  const skillPath = [
    path.join(EDITING_LIBRARY_ROOT, "library", opts.styleSlug, "SKILL.md"),
    path.join(EDITING_LIBRARY_ROOT, "tech", "skills", opts.styleSlug, "SKILL.md"),
    path.join(process.env.HOME || "", ".claude", "skills", opts.styleSlug, "SKILL.md"),
  ].find((p) => existsSync(p));

  const initialPrompt = [
    `Edit this project in "${projectDir}" using style "${opts.styleSlug}".`,
    skillPath ? `Read "${skillPath}" first and follow its pipeline strictly.` : "",
    opts.mode === "footage"
      ? `The user dropped raw footage at "${path.join(projectDir, "raw")}".`
      : `Mode: 100% Faceless 9:16 30fps reel. ${opts.scriptText ? `Script/Topic:\n${opts.scriptText}` : ""}`,
    `Keep the composition HyperFrames-live-preview ready using the local toolchain.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { id, projectDir, initialPrompt };
}

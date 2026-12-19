import { execFile } from "node:child_process";
import { probeVideoMeta } from "./project";
import { constants, readFileSync, copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { VCM_ROOT, buildToolEnv, EDITS_DIR, EDITING_LIBRARY_ROOT, CANVAS_DIR, REFS_DIR, VOUR_ADAPTIVE_ROOT, resolveFfmpegBin } from "../paths";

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

async function prepareStoryboard(projectDir: string, filename: string, title: string) {
  const { duration } = await probeVideoMeta(path.join(projectDir, "raw", filename));
  if (duration <= 0) throw new Error("Storyboard needs a video with a known duration.");
  const library = path.join(EDITING_LIBRARY_ROOT, "library");
  const source = path.join(library, "storyboard", "template");
  const comp = path.join(projectDir, "comp");
  mkdirSync(comp, {recursive: true});
  for (const file of ["board.js", "board.css"]) copyFileSync(path.join(source, file), path.join(comp, file));
  copyFileSync(path.join(library, "graphite/template/comp/assets/vendor/gsap.min.js"), path.join(comp, "gsap.min.js"));
  // HyperFrames serves only the composition directory. Clone media locally on APFS.
  mkdirSync(path.join(comp, "assets", "media", "source"), {recursive: true});
  const localTake = "assets/media/source/" + filename;
  copyFileSync(path.join(projectDir, "raw", filename), path.join(comp, localTake), constants.COPYFILE_FICLONE);
  const html = readFileSync(path.join(source, "index.html"), "utf8")
    .replaceAll("DURATION", String(duration)).replace("SOURCE", localTake);
  writeFileSync(path.join(comp, "index.html"), html);
  const label = Array.from(title.trim() || "New edit").slice(0, 15).join("");
  const plan = {
    file: label, page: "Storyboard",
    scenes: [{type: "face", at: 0, until: Math.min(2.5, duration), title: label, lead: ""}],
    captions: [],
  };
  writeFileSync(path.join(comp, "plan.js"), "window.boardPlan = " + JSON.stringify(plan, null, 2) + ";\n");
}

/** A scaffold step failed in a way the caller should see (the message is safe to return to the client). */
export class ScaffoldError extends Error {
  constructor(message: string, readonly status: 400 | 422 = 422) { super(message); }
}

function describeFailure(error: unknown): string {
  const stderr = String((error as {stderr?: unknown})?.stderr ?? "").trim();
  if (stderr) return stderr.split("\n").slice(-12).join("\n");
  return error instanceof Error ? error.message : String(error);
}

async function prepareVourAdaptive(projectDir: string, takeFile: string, mode: "footage" | "screen", env: NodeJS.ProcessEnv) {
  const script = path.join(VOUR_ADAPTIVE_ROOT, "scripts", "va.mjs");
  if (!existsSync(script)) throw new ScaffoldError("Vour Adaptive is not installed (video-skills/vour-adaptive is missing).");
  const args = [script, "new", projectDir, "--mode", mode === "screen" ? "screen" : "talk", "--format", "v", "--take", path.join("raw", takeFile)];
  // Not swallowed like the legacy CLIs: a project without comp/assets/plan.js is unusable, so the half-built project
  // dir (created by scaffoldProjectFromUpload for this upload alone) is removed and the failure goes to the client.
  await execFileAsync("node", args, {env, cwd: projectDir}).catch((error) => {
    rmSync(projectDir, {recursive: true, force: true});
    const failure = describeFailure(error);
    const noVideo = /^Vour Adaptive needs a video take \(no video stream found in .*\)$/m.exec(failure);
    if (noVideo) throw new ScaffoldError(noVideo[0], 400);
    throw new ScaffoldError(`Vour Adaptive setup failed: ${failure}`);
  });
}

export async function scaffoldProjectFromUpload(opts: {
  title: string;
  mode: "footage" | "faceless" | "screen";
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

  const adaptive = opts.styleSlug === "vour-adaptive" && (opts.mode === "footage" || opts.mode === "screen");
  if (adaptive && !(opts.uploadedFilePath && existsSync(opts.uploadedFilePath))) {
    throw new ScaffoldError("Choose a video for Vour Adaptive.", 400);
  }
  if ((opts.mode === "footage" || opts.mode === "screen") && opts.uploadedFilePath && existsSync(opts.uploadedFilePath)) {
    const ext = path.extname(opts.uploadedFilePath) || ".mp4";
    if (opts.styleSlug === "storyboard" && !/^\.(mp4|mov|m4v|webm)$/i.test(ext)) {
      throw new Error("Choose a video for Storyboard.");
    }
    copyFileSync(opts.uploadedFilePath, path.join(projectDir, "raw", `take${ext}`));
    if (opts.styleSlug === "storyboard") await prepareStoryboard(projectDir, `take${ext}`, opts.title);
    if (adaptive) await prepareVourAdaptive(projectDir, `take${ext}`, opts.mode as "footage" | "screen", env);
    if (baseCli) {
      const cliName = baseCli === "lightbox" ? "lb" : baseCli === "skylight" ? "pc" : baseCli === "gym-edits" ? "gym" : baseCli === "vlog-edits" ? "vlog" : baseCli;
      const script = path.join(EDITING_LIBRARY_ROOT, "library", baseCli, "scripts", `${cliName}.mjs`);
      if (existsSync(script)) {
        // Legacy base CLIs stay best-effort: the agent can still scaffold by hand from SKILL.md.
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

  const canvasDir = CANVAS_DIR;
  const guide = path.join(VCM_ROOT, "docs", "visual-styles.md");
  const skillPath = [
    path.join(EDITING_LIBRARY_ROOT, "library", opts.styleSlug, "SKILL.md"),
    path.join(process.env.HOME || "", ".claude", "skills", opts.styleSlug, "SKILL.md"),
  ].find((p) => existsSync(p));

  const adaptiveSkill = path.join(VOUR_ADAPTIVE_ROOT, "SKILL.md");
  const adaptivePrompt = [
    `Edit this project in "${projectDir}" using style "vour-adaptive".`,
    `Read "${adaptiveSkill}" first and follow its pipeline strictly.`,
    `The user's ${opts.mode === "screen" ? "screen + hands" : "talking-head"} take is at "${path.join(projectDir, "raw")}" (raw/take.*). Mode: ${opts.mode === "screen" ? "screen" : "talk"}. The plan file is "comp/assets/plan.js", already created by \`va new\`.`,
    `Run \`words\` first, without --language (it detects the speaker's language and writes plan.lang), then write the beats in the plan from the transcript before building; write every caption, title and list card in the detected language, verbatim from the transcript, never translated. Add a CTA only if the speaker says one, in their own words; otherwise set cta to null. Pick each 3D object by what the speaker means (run \`va objects <word>\`); if no object fits, use a text or list card.`,
    `Keep the composition HyperFrames-live-preview ready using the local toolchain.`,
  ].join("\n\n");
  if (adaptive) return { id, projectDir, initialPrompt: adaptivePrompt };

  const initialPrompt = [
    `Edit this project in "${projectDir}" using style "${opts.styleSlug}".`,
    ["graphite", "lightbox", "canvas", "storyboard"].includes(opts.styleSlug) && existsSync(guide)
      ? `Use the ${opts.styleSlug} section of "${guide}" for composition and timing.` : "",
    opts.styleSlug === "canvas"
      ? `Canvas design references and components are in "${canvasDir}". Use reference/style.md and reference/devices.md as visual guidance only. Do not run setup or installation prompts.`
      : skillPath ? `Read "${skillPath}" first and follow its pipeline strictly.` : "",
    opts.mode !== "faceless"
      ? `The user dropped raw footage at "${path.join(projectDir, "raw")}".`
      : `Mode: 100% Faceless 9:16 30fps reel. ${opts.scriptText ? `Script/Topic:\n${opts.scriptText}` : ""}`,
    `Keep the composition HyperFrames-live-preview ready using the local toolchain.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { id, projectDir, initialPrompt };
}

import { execFile } from "node:child_process";
import { probeVideoMeta } from "./project";
import { AttachmentError, checkAttachments, describeMaterial, parseLinks, saveMaterial, type AttachmentUpload } from "./attachments";
import { constants, readFileSync, copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { VCM_ROOT, buildToolEnv, EDITS_DIR, EDITING_LIBRARY_ROOT, CANVAS_DIR, REFS_DIR, STANDALONE_SKILLS, resolveFfmpegBin, resolveFfprobeBin, resolveSkillDir } from "../paths";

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

/** The upload does not fit the style; the message is safe to return to the client. */
export class ScaffoldError extends Error {}

function describeFailure(error: unknown): string {
  const stderr = String((error as {stderr?: unknown})?.stderr ?? "").trim();
  if (stderr) return stderr.split("\n").slice(-12).join("\n");
  return error instanceof Error ? error.message : String(error);
}

/** The skill guides spell commands as ~/.claude/skills/<name>/..., which only exists after a relink. */
function describeSkillPaths(slug: string, dir: string | null): string {
  const { "faceless-reel": _replaced, ...standalone } = STANDALONE_SKILLS;
  const dirs = { ...standalone, ...(dir ? { [slug]: dir } : {}) };
  const lines = Object.entries(dirs)
    .filter(([, target]) => existsSync(target))
    .map(([name, target]) => `~/.claude/skills/${name} -> ${target}`);
  return lines.length ? `Where a skill guide uses one of these paths, use the folder on the right instead:\n${lines.join("\n")}` : "";
}

/** Styles built around a filmed speaker: without a picture there is nothing to edit. */
const TALKING_HEAD: Record<string, string> = { graphite: "Graphite", lightbox: "Lightbox" };

async function hasPicture(file: string): Promise<boolean> {
  const args = ["-v", "error", "-select_streams", "V", "-show_entries", "stream=index", "-of", "csv=p=0", file];
  return execFileAsync(resolveFfprobeBin(), args).then(({ stdout }) => stdout.trim() !== "", () => false);
}

async function checkMaterial(uploads: AttachmentUpload[], linkText: string) {
  try {
    return { links: parseLinks(linkText), files: await checkAttachments(uploads) };
  } catch (error) {
    throw error instanceof AttachmentError ? new ScaffoldError(error.message) : error;
  }
}

export async function scaffoldProjectFromUpload(opts: {
  title: string;
  mode: "footage" | "faceless";
  styleSlug: string;
  uploadedFilePath?: string;
  scriptText?: string;
  /** Screen recordings, screenshots, code: anything to show besides the footage. */
  attachments?: AttachmentUpload[];
  /** Web pages to show, as the user typed them. */
  links?: string;
  notes?: string;
}): Promise<{ id: string; projectDir: string; initialPrompt: string }> {
  const upload = opts.uploadedFilePath && existsSync(opts.uploadedFilePath) ? opts.uploadedFilePath : undefined;
  const talkingHead = opts.mode === "footage" ? TALKING_HEAD[opts.styleSlug] : undefined;
  if (talkingHead && !(upload && await hasPicture(upload))) {
    throw new ScaffoldError(`${talkingHead} needs a video of someone talking (MP4 or MOV).`);
  }
  // Checked before anything is created, so a refused file leaves no project behind.
  const { files, links } = await checkMaterial(opts.attachments ?? [], opts.links ?? "");

  const id = `${slugify(opts.title)}-${Date.now().toString(36).slice(-4)}`;
  const projectDir = path.join(EDITS_DIR, id);
  mkdirSync(path.join(projectDir, "raw"), { recursive: true });
  mkdirSync(path.join(projectDir, "work"), { recursive: true });
  mkdirSync(path.join(projectDir, "out"), { recursive: true });
  mkdirSync(path.join(projectDir, "assets", "media"), { recursive: true });

  const env = buildToolEnv();
  let voicePath: string | undefined;
  // Not graphite: its `new` copies the example edit, which would show someone else's words until the agent
  // rewrites them. The agent runs it as step 1 of the guide.
  const baseCli = ["lightbox", "eclipse", "amethyst", "skylight", "gym-edits", "vlog-edits"].includes(opts.styleSlug)
    ? opts.styleSlug
    : null;

  if (opts.mode === "footage" && upload) {
    // The Lightbox commands and the Studio timeline read raw/take.mp4; ffmpeg goes by content, not by name.
    const ext = talkingHead ? ".mp4" : path.extname(upload) || ".mp4";
    if (opts.styleSlug === "storyboard" && !/^\.(mp4|mov|m4v|webm)$/i.test(ext)) {
      throw new Error("Choose a video for Storyboard.");
    }
    copyFileSync(upload, path.join(projectDir, "raw", `take${ext}`));
    if (opts.styleSlug === "storyboard") await prepareStoryboard(projectDir, `take${ext}`, opts.title);
    if (baseCli) {
      const cliName = baseCli === "lightbox" ? "lb" : baseCli === "skylight" ? "pc" : baseCli === "gym-edits" ? "gym" : baseCli === "vlog-edits" ? "vlog" : baseCli;
      const script = path.join(EDITING_LIBRARY_ROOT, "library", baseCli, "scripts", `${cliName}.mjs`);
      if (existsSync(script)) {
        // Legacy base CLIs stay best-effort: the agent can still scaffold by hand from SKILL.md.
        await execFileAsync("node", [script, "new", projectDir], { env }).catch(() => {});
      }
    }
  } else if (opts.mode === "faceless") {
    // Slab and Life open as an empty page of their own; another style builds its own.
    const ownScript = path.join(EDITING_LIBRARY_ROOT, "library", opts.styleSlug, "scripts", `${opts.styleSlug}.mjs`);
    if (["slab", "life"].includes(opts.styleSlug) && existsSync(ownScript)) {
      await execFileAsync("node", [ownScript, "new", projectDir], { env })
        .catch((error) => console.error(`${opts.styleSlug} page failed: ${describeFailure(error)}`));
    }
    if (upload) {
      const ext = path.extname(upload).toLowerCase();
      voicePath = [".wav", ".mp3", ".m4a"].includes(ext) ? path.join("assets", "media", `vo${ext}`) : path.join("raw", `source${ext}`);
      copyFileSync(upload, path.join(projectDir, voicePath));
    }
    if (opts.scriptText) {
      writeFileSync(path.join(projectDir, "work", "script.md"), opts.scriptText);
    }
    // The build of a style checks what a video claims against these too: a source or a date the user wrote down is known.
    if (opts.notes?.trim()) {
      writeFileSync(path.join(projectDir, "work", "notes.md"), opts.notes.trim());
    }
  }

  const material = await saveMaterial(projectDir, { files, links, notes: opts.notes ?? "" });

  const canvasDir = CANVAS_DIR;
  const guide = path.join(VCM_ROOT, "docs", "visual-styles.md");
  const skillDir = resolveSkillDir(opts.styleSlug);
  const skillPath = skillDir && path.join(skillDir, "SKILL.md");

  const skillPathNote = describeSkillPaths(opts.styleSlug, skillDir);

  const speakersWords = `Write every on-screen word in the speaker's language, verbatim from the transcript, never translated. Correct misheard words and names from the context, keeping their times. Add a call to action only if the speaker says one, in their own words.`;

  const initialPrompt = [
    `Edit this project in "${projectDir}" using style "${opts.styleSlug}".`,
    ["canvas", "storyboard"].includes(opts.styleSlug) && existsSync(guide)
      ? `Use the ${opts.styleSlug} section of "${guide}" for composition and timing.` : "",
    opts.styleSlug === "canvas"
      ? `Canvas design references and components are in "${canvasDir}". Use reference/style.md and reference/devices.md as visual guidance only. Do not run setup or installation prompts.`
      : skillPath ? `Read "${skillPath}" first and follow its pipeline strictly.` : "",
    `Use only this editing style. Do not take scenes, objects, colours or templates from another one; another skill's folder is only for a tool this guide names.`,
    skillPathNote,
    `Work with the tools and models already installed: do not download others. If something is missing, say so in your reply.`,
    opts.mode !== "faceless"
      ? [
          `The user dropped raw footage at "${path.join(projectDir, "raw")}". Keep all work in this project folder.`,
          speakersWords,
          `Save the finished video as "${path.join(projectDir, "out", "final.mp4")}": the Studio timeline plays that file.`,
        ].join("\n")
      : [
          `Mode: faceless, 9:16, 30 fps. ${voicePath ? `The voice is in "${path.join(projectDir, voicePath)}".` : "There is no recording yet: do what the guide says for an edit without a voice."}`,
          `Save the finished video as "${path.join(projectDir, "out", "final.mp4")}": the Studio timeline plays that file.`,
          opts.scriptText ? `Script/Topic:\n${opts.scriptText}` : "",
        ].filter(Boolean).join("\n"),
    opts.mode === "faceless" && upload ? speakersWords : "",
    describeMaterial(material),
    `Keep the composition HyperFrames-live-preview ready using the local toolchain.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { id, projectDir, initialPrompt };
}

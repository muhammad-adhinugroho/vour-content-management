import path from "node:path";

export interface StepDescription {
  type: "read" | "write" | "search" | "run" | "render" | "check" | "skill" | "plan";
  label: string;
  detail: string;
  /** Progress step of the style commands in it, when it runs any. */
  step?: number;
}

const MAX_LABEL = 96;
const clip = (text: string, max: number) => (text.length > max ? text.slice(0, max - 1) + "…" : text);

function filePath(input: any): string {
  return String(input?.file_path ?? input?.filePath ?? input?.path ?? input?.notebook_path ?? "");
}

function words(name: string): string {
  const spaced = name.replace(/[_-]+/g, " ").trim();
  return spaced ? spaced[0].toUpperCase() + spaced.slice(1) : "Working";
}

/** What each command of the Graphite, Lightbox and Slab tools does, and the progress step (1 to 6) it belongs to. */
const STYLE_COMMANDS: Record<string, [StepDescription["type"], string, number]> = {
  setup: ["run", "Installing the editing tools", 1],
  doctor: ["check", "Checking the editing tools", 1],
  selftest: ["check", "Running the self-test", 1],
  new: ["run", "Setting up the project", 1],
  listen: ["run", "Transcribing the voice", 2],
  words: ["run", "Transcribing the voice", 2],
  voice: ["run", "Transcribing the voice", 2],
  fix: ["run", "Correcting misheard names", 2],
  draft: ["run", "Drafting the scenes", 2],
  pictures: ["read", "Looking up how scenes are written", 1],
  read: ["read", "Reading the attached pictures", 2],
  prep: ["run", "Cutting the take", 2],
  cut: ["run", "Cutting the take", 2],
  frame: ["run", "Framing the speaker", 3],
  matte: ["run", "Cutting out the speaker", 3],
  sprites: ["run", "Preparing the video tiles", 3],
  build: ["run", "Building the page", 4],
  render: ["render", "Rendering the picture", 5],
  mix: ["render", "Mixing the audio", 5],
  finish: ["render", "Joining picture and sound", 5],
  final: ["render", "Rendering and mixing the final video", 5],
  snap: ["check", "Taking preview snapshots", 4],
  look: ["check", "Taking preview snapshots", 4],
  sheet: ["check", "Taking preview snapshots", 6],
  colour: ["check", "Checking the camera colour", 6],
};

/** The furthest style command in a shell script, or null. Agents keep the tool in a variable, node "$G" build "$V", or
 *  in a function, SL() { node slab.mjs "$@"; }; SL build . */
export function styleCommand(script: string): (Pick<StepDescription, "type" | "label"> & { step: number }) | null {
  if (!/\b(graphite|lb|slab|life)\.mjs\b/.test(script)) return null;
  let last: ReturnType<typeof styleCommand> = null;
  const wrappers = [...script.matchAll(/\b(\w+)\s*\(\)\s*\{[^}]*\b(?:graphite|lb|slab|life)\.mjs\b/g)].map(([, name]) => `|\\b${name}`).join("");
  for (const [, tool, name] of script.matchAll(new RegExp(`(?:\\b(graphite|lb|slab|life)\\.mjs|\\$\\{?\\w+\\}?${wrappers})["']?\\s+([a-z]+)\\b`, "g"))) {
    if (!Object.hasOwn(STYLE_COMMANDS, name)) continue;
    const [type, label, step] = STYLE_COMMANDS[name];
    if (last?.step === 5) continue;                       // a render takes nearly all the time of a chain it is in
    if (!last || step >= last.step) last = { type, label: tool ? `${label} (${tool} ${name})` : label, step };
  }
  return last;
}

/** The progress step (1 to 6) a described step shows is reached. Reading and looking around reach none, so they give 1. */
export function progressStep({ type, label, detail, step }: StepDescription): number {
  if (step) return step;
  if (type === "render") return 5;
  if (type === "check") return 4;
  if (type === "write") return /plan|script|scenes\.js|clip\.json/i.test(label) ? 2 : 4;
  if (type !== "run") return 1;
  if (/transcrib/i.test(label)) return 2;
  return /\b(curl|yt-dlp)\b/.test(detail) ? 3 : 1;
}

/** Turns a shell command into what it does, in a short sentence. */
function describeCommand(command: string, description: string): StepDescription {
  const cmd = command.trim();
  const first = cmd.split("\n")[0];
  const detail = cmd.slice(0, 300);
  const style = styleCommand(cmd);
  if (style) return { type: style.type, label: clip(description.trim(), MAX_LABEL) || style.label, detail, step: style.step };
  if (/hyperframes\s+render|\bhf\s+render/.test(first)) return { type: "render", label: "Rendering with HyperFrames", detail };
  if (/hyperframes\s+(snapshot|check)|\bhf\s+(snapshot|check)/.test(first)) {
    return { type: "check", label: /snapshot/.test(first) ? "Taking preview snapshots" : "Checking the composition", detail };
  }
  if (/transcribe\.py|words\.py|faster.whisper/.test(first)) return { type: "run", label: "Transcribing the voice", detail };
  if (/mix_dual|mix-sfx|bed-mix/.test(first)) return { type: "render", label: "Mixing the audio", detail };
  if (/\bffmpeg\b/.test(first)) return { type: "run", label: "Processing media with ffmpeg", detail };
  if (description.trim()) return { type: "run", label: clip(description.trim(), MAX_LABEL), detail };
  return { type: "run", label: clip(`Running: ${first}`, MAX_LABEL), detail };
}

/**
 * One description of a tool call for every agent (Claude, OpenCode, Antigravity, Codex),
 * so the app shows "Reading plan.js" instead of the raw tool name.
 */
export function describeStep(tool: string, rawInput?: unknown): StepDescription {
  const input: any = rawInput && typeof rawInput === "object" ? rawInput : {};
  const name = String(tool ?? "").trim();
  const key = name.toLowerCase().replace(/[\s-]+/g, "_");
  const fp = filePath(input);
  const base = fp ? path.basename(fp) : "";

  if (/^(bash|shell|run_command|exec|execute|run|command|terminal|local_shell)$/.test(key)) {
    return describeCommand(String(input.command ?? input.cmd ?? ""), String(input.description ?? ""));
  }
  if (/^(read|read_file|view_file|view|open_file|cat)$/.test(key)) {
    return { type: "read", label: `Reading ${base || "a file"}`, detail: fp };
  }
  if (/^(write|write_file|write_to_file|create_file|create)$/.test(key)) {
    return { type: "write", label: `Writing ${base || "a file"}`, detail: fp };
  }
  if (/^(edit|multiedit|multi_edit|replace|replace_file_content|str_replace|str_replace_editor|notebookedit)$/.test(key)) {
    return { type: "write", label: `Editing ${base || "a file"}`, detail: fp };
  }
  if (/^(apply_patch|patch)$/.test(key)) {
    return { type: "write", label: "Editing files", detail: "" };
  }
  if (/^(grep|search|search_files|codebase_search|ripgrep|find_in_files)$/.test(key)) {
    const pattern = String(input.pattern ?? input.query ?? "").trim();
    return { type: "search", label: pattern ? `Searching for “${clip(pattern, 48)}”` : "Searching files", detail: pattern };
  }
  if (/^(glob|find|find_files|list|ls|list_dir|list_directory)$/.test(key)) {
    const pattern = String(input.pattern ?? input.path ?? "").trim();
    return { type: "search", label: pattern ? `Finding ${clip(pattern, 56)}` : "Listing files", detail: pattern };
  }
  if (/^(todowrite|todo_write|update_plan|plan)$/.test(key)) {
    return { type: "plan", label: "Updating the to-do list", detail: "" };
  }
  if (key === "skill") {
    return { type: "skill", label: `Loading the ${input.skill || "editing"} skill`, detail: String(input.args ?? "") };
  }
  if (/^(webfetch|web_fetch|websearch|web_search|fetch)$/.test(key)) {
    const target = String(input.url ?? input.query ?? "");
    return { type: "search", label: target ? `Looking up ${clip(target, 60)}` : "Looking something up online", detail: target };
  }
  if (key === "task" || key === "agent") return { type: "plan", label: "Delegating a subtask", detail: String(input.description ?? "") };
  return { type: "run", label: clip(words(name), MAX_LABEL), detail: "" };
}

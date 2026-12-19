import path from "node:path";

export interface StepDescription {
  type: "read" | "write" | "search" | "run" | "render" | "check" | "skill" | "plan";
  label: string;
  detail: string;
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

const VA_COMMANDS: Record<string, [StepDescription["type"], string]> = {
  new: ["run", "Setting up the project (va new)"],
  words: ["run", "Transcribing the voice (va words)"],
  matte: ["run", "Cutting out the speaker (va matte)"],
  build: ["run", "Building the plan (va build)"],
  check: ["check", "Checking the plan (va check)"],
  snap: ["check", "Taking preview snapshots (va snap)"],
  render: ["render", "Rendering the picture (va render)"],
  finish: ["render", "Rendering and mixing the final video (va finish)"],
  reframe: ["run", "Reframing the take (va reframe)"],
  selftest: ["check", "Running the self-test (va selftest)"],
};

/** Turns a shell command into what it does, in a short sentence. */
function describeCommand(command: string, description: string): StepDescription {
  const cmd = command.trim();
  const first = cmd.split("\n")[0];
  const detail = cmd.slice(0, 300);
  const va = first.match(/va\.mjs\s+([a-z]+)/);
  if (va && VA_COMMANDS[va[1]]) {
    const [type, label] = VA_COMMANDS[va[1]];
    return { type, label, detail };
  }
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

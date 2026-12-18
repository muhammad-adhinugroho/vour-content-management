import { modelArgs, freeOpenCodeModels, requireFreeModel } from "@vcm/carousel-engine";
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildToolEnv } from "../paths";
import { eventBus } from "../events/bus";

export type CliAgentId = "claude" | "codex" | "opencode" | "freebuff" | "antigravity";

export interface AgentCatalogItem {
  id: CliAgentId;
  label: string;
  shortLabel: string;
  available: boolean;
  mode: "headless" | "interactive-tui";
  binPath: string | null;
  note: string;
}

export interface AgentStepEvent {
  id: string;
  kind: "tool" | "result" | "text" | "thinking" | "prompt" | "turn-end";
  type?: string;
  label: string;
  detail?: string;
  ok?: boolean;
  ts: number;
}

export interface ActiveRun {
  editId: string;
  agent: CliAgentId;
  startedAt: number;
  currentStepIndex: number; // 1..6 matching the 6 progress steps in Gambar 4 & 5
  stepLabel: string;
  steps: AgentStepEvent[];
  process: ChildProcess;
  sessionId?: string;
}

const activeRuns = new Map<string, ActiveRun>();

export const PROGRESS_STEPS = [
  { step: 1, label: "Checking the editing tools" },
  { step: 2, label: "Planning the edit" },
  { step: 3, label: "Gathering what the edit needs" },
  { step: 4, label: "Building the edit" },
  { step: 5, label: "Rendering" },
  { step: 6, label: "Checking the result" },
] as const;

export function normalizeAgentId(raw: unknown): CliAgentId {
  const s = String(raw || "claude").toLowerCase();
  if (s === "codex" || s === "opencode" || s === "freebuff" || s === "antigravity") return s;
  if (s === "agy") return "antigravity";
  return "claude";
}

export function findCliBinary(agent: CliAgentId): string | null {
  const home = os.homedir();
  const candidates: Record<CliAgentId, string[]> = {
    claude: [
      process.env.LITE_CLAUDE_BIN || "",
      "/opt/homebrew/bin/claude",
      "/usr/local/bin/claude",
      path.join(home, ".local", "bin", "claude"),
    ],
    codex: [
      path.join(home, ".local", "bin", "codex"),
      "/opt/homebrew/bin/codex",
      "/usr/local/bin/codex",
    ],
    opencode: [
      path.join(home, ".opencode", "bin", "opencode"),
      "/opt/homebrew/bin/opencode",
      "/usr/local/bin/opencode",
    ],
    freebuff: [
      // Prefer cached native binary directly so startup does not stall on release checks
      path.join(home, ".config", "manicode", "freebuff"),
      "/opt/homebrew/bin/freebuff",
      "/usr/local/bin/freebuff",
    ],
    antigravity: [
      process.env.AGY_BIN || "",
      path.join(home, ".local", "bin", "agy"),
      "/opt/homebrew/bin/agy",
      "/usr/local/bin/agy",
    ],
  };
  for (const p of candidates[agent]) {
    if (p && existsSync(p)) return p;
  }
  const cmdName = agent === "antigravity" ? "agy" : agent;
  try {
    const out = execFileSync("which", [cmdName], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    if (out) return out.split(/\r?\n/)[0].trim();
  } catch {}
  return null;
}

export function getAvailableAgents(): Record<CliAgentId, boolean> {
  return {
    claude: Boolean(findCliBinary("claude")),
    codex: Boolean(findCliBinary("codex")),
    opencode: Boolean(findCliBinary("opencode")),
    freebuff: Boolean(findCliBinary("freebuff")),
    antigravity: Boolean(findCliBinary("antigravity")),
  };
}

export function getAgentCatalog(): AgentCatalogItem[] {
  const claude = findCliBinary("claude");
  const codex = findCliBinary("codex");
  const opencode = findCliBinary("opencode");
  const freebuff = findCliBinary("freebuff");
  const antigravity = findCliBinary("antigravity");
  return [
    {
      id: "claude",
      label: "Claude Code CLI",
      shortLabel: "Claude",
      available: Boolean(claude),
      mode: "headless",
      binPath: claude,
      note: "Streaming tool steps + resume",
    },
    {
      id: "codex",
      label: "Codex CLI (ChatGPT)",
      shortLabel: "Codex",
      available: Boolean(codex),
      mode: "headless",
      binPath: codex,
      note: "Headless exec via stdin",
    },
    {
      id: "opencode",
      label: "OpenCode CLI",
      shortLabel: "OpenCode",
      available: Boolean(opencode),
      mode: "headless",
      binPath: opencode,
      note: "opencode run --format json",
    },
    {
      id: "antigravity",
      label: "Antigravity CLI (agy)",
      shortLabel: "Antigravity",
      available: Boolean(antigravity),
      mode: "headless",
      binPath: antigravity,
      note: "agy -p --output-format stream-json",
    },
    {
      id: "freebuff",
      label: "Freebuff CLI (Interactive TUI)",
      shortLabel: "Freebuff",
      available: Boolean(freebuff),
      mode: "interactive-tui",
      binPath: freebuff,
      note: "Interactive TUI only (writes prompt file)",
    },
  ];
}

export function getActiveRun(editId: string): Omit<ActiveRun, "process"> | null {
  const run = activeRuns.get(editId);
  if (!run) return null;
  const { process: _p, ...rest } = run;
  return rest;
}

export function stopActiveRun(editId: string): boolean {
  const run = activeRuns.get(editId);
  if (!run) return false;
  try {
    run.process.kill("SIGTERM");
  } catch {}
  activeRuns.delete(editId);
  eventBus.emit("run", { editId, active: null }, { editId });
  return true;
}

function inferStepIndex(label: string, detail = ""): number {
  const text = `${label} ${detail}`.toLowerCase();
  if (/doctor|env\.sh|status\.py|which |check.*tool|hf --version/.test(text)) return 1;
  if (/plan|script|transcribe|words\.json|scenes\.js|plan\.js|todo/.test(text)) return 2;
  if (/assets|models|\.glb|cutout|sfx|copy|curl|yt-dlp|gather|matte/.test(text)) return 3;
  if (/render|hf render|mix_dual|ffmpeg.*final|delivery/.test(text)) return 5;
  if (/snapshot|check-captions|hf check|final-sheet|look\.jpg/.test(text)) return 6;
  return 4;
}

function describeToolCall(name: string, input: any = {}): { type: string; label: string; detail: string } {
  const cmd = String(input?.command ?? "");
  const fp = String(input?.file_path ?? input?.notebook_path ?? "");
  const base = fp ? path.basename(fp) : "";
  switch (name) {
    case "Bash":
      return {
        type: /\bhf render|ffmpeg/.test(cmd) ? "render" : "run",
        label: String(input?.description || cmd.split("\n")[0] || "Running command").slice(0, 96),
        detail: cmd.slice(0, 300),
      };
    case "Write":
      return { type: "write", label: `Writing ${base || "file"}`, detail: fp };
    case "Edit":
    case "MultiEdit":
      return { type: "write", label: `Updating ${base || "file"}`, detail: fp };
    case "Read":
      return { type: "read", label: `Reading ${base || "file"}`, detail: fp };
    case "Skill":
      return { type: "skill", label: `Loading ${input?.skill || "editing"} skill`, detail: String(input?.args || "") };
    default:
      return { type: "run", label: String(name || "Working"), detail: "" };
  }
}

export async function startAgentRun(opts: {
  modelId?: string;
  editId: string;
  cwd: string;
  agent: CliAgentId;
  prompt: string;
  resumeId?: string;
}): Promise<{ ok: boolean; sessionId?: string; output: string; error?: string }> {
  const bin = findCliBinary(opts.agent);
  if (!bin) {
    return Promise.resolve({
      ok: false,
      output: "",
      error: `${opts.agent} CLI is not installed on this machine.`,
    });
  }

  // Freebuff is an interactive Ink TUI without a batch --print flag: stage prompt & report cleanly instead of hanging.
  if (opts.agent === "freebuff") {
    const handoffDir = path.join(opts.cwd, ".final-phase-lite");
    mkdirSync(handoffDir, { recursive: true });
    const handoffFile = path.join(handoffDir, "freebuff-prompt.txt");
    writeFileSync(handoffFile, opts.prompt);
    const msg = `Freebuff CLI (${bin}) is an interactive TUI without a headless --print flag. Prompt staged to ${handoffFile} — run \`${bin} --trust-agents --cwd "${opts.cwd}"\` in your terminal, or pick Claude / OpenCode / Antigravity / Codex for automatic runs.`;
    return Promise.resolve({ ok: false, output: "", error: msg });
  }

  // Stop any prior run on the same edit
  stopActiveRun(opts.editId);

  const args =
    opts.agent === "claude"
      ? [
          "-p",
          "--output-format",
          "stream-json",
          "--verbose",
          "--permission-mode",
          "dontAsk",
          "--allowedTools",
          "Read",
          "Write",
          "Edit",
          "Glob",
          "Grep",
          "Bash",
          "Skill",
          ...(opts.resumeId ? ["--resume", opts.resumeId] : []),
        ]
      : opts.agent === "codex"
        ? ["exec", "-"]
        : opts.agent === "antigravity"
          ? [
              "--output-format=stream-json",
              "--mode=auto",
              "--dangerously-skip-permissions",
              ...(opts.resumeId ? [`-r=${opts.resumeId}`] : []),
              `-p=${opts.prompt}`,
            ]
          : [
              "run",
              "--format",
              "json",
              "--auto",
              ...(opts.resumeId ? ["--session", opts.resumeId] : []),
              "--", opts.prompt,
            ];

  const env = buildToolEnv({ FORCE_COLOR: "0" });
  try {
    const flags = modelArgs(opts.modelId, opts.agent);
    if (opts.agent === "opencode") {
      requireFreeModel(opts.modelId ?? "", await freeOpenCodeModels(bin, opts.cwd, env));
    }
    args.splice(opts.agent === "codex" || opts.agent === "opencode" ? 1 : 0, 0, ...flags);
  } catch (error) {
    return {ok: false, output: "", error: String(error)};
  }
  const child = spawn(bin, args, {
    cwd: opts.cwd,
    stdio: ["pipe", "pipe", "pipe"],
    env,
  });

  const runState: ActiveRun = {
    editId: opts.editId,
    agent: opts.agent,
    startedAt: Date.now(),
    currentStepIndex: 1,
    stepLabel: PROGRESS_STEPS[0].label,
    steps: [
      {
        id: `prompt-${Date.now()}`,
        kind: "prompt",
        label: opts.prompt.split("\n")[0].slice(0, 120),
        ts: Date.now(),
      },
    ],
    process: child,
    sessionId: opts.resumeId,
  };
  activeRuns.set(opts.editId, runState);
  eventBus.emit("run", { editId: opts.editId, active: getActiveRun(opts.editId) }, { editId: opts.editId });

  return new Promise((resolve) => {
    let carry = "";
    let stderr = "";
    let finalText = "";
    let ok = true;

    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      if (opts.agent === "codex") {
        finalText += chunk;
        const line = chunk.trim().split("\n").pop();
        if (line) {
          runState.steps.push({ id: `s-${Date.now()}`, kind: "text", label: line.slice(0, 110), ts: Date.now() });
          eventBus.emit("run", { editId: opts.editId, active: getActiveRun(opts.editId) }, { editId: opts.editId });
        }
        return;
      }

      const lines = (carry + chunk).split("\n");
      carry = lines.pop() ?? "";
      for (const raw of lines) {
        let ev: any;
        try {
          ev = JSON.parse(raw);
        } catch {
          if (raw.trim()) finalText += (finalText ? "\n" : "") + raw.trim();
          continue;
        }

        // OpenCode NDJSON format (`opencode run --format json`)
        if (opts.agent === "opencode") {
          if (ev.sessionID && !runState.sessionId) runState.sessionId = String(ev.sessionID);
          const part = ev.part ?? {};
          if (ev.type === "text" && typeof part.text === "string" && part.text.trim()) {
            finalText += (finalText ? "\n" : "") + part.text.trim();
          } else if (ev.type === "tool_use" || part.type === "tool") {
            const label = String(part.tool || ev.tool || "Running tool").slice(0, 96);
            const detail = JSON.stringify(part.state?.input || part.input || "").slice(0, 220);
            const nextIdx = Math.max(runState.currentStepIndex, inferStepIndex(label, detail));
            runState.currentStepIndex = nextIdx;
            runState.stepLabel = PROGRESS_STEPS[nextIdx - 1]?.label ?? label;
            runState.steps.push({ id: String(part.id || `oc-${Date.now()}`), kind: "tool", label, detail, ts: Date.now() });
            eventBus.emit("run", { editId: opts.editId, active: getActiveRun(opts.editId) }, { editId: opts.editId });
          } else if (ev.type === "step_finish" && part.reason && part.reason !== "stop" && part.reason !== "tool-calls") {
            ok = false;
          }
          continue;
        }

        // Antigravity (`agy --output-format=stream-json`)
        if (opts.agent === "antigravity") {
          if (ev.conversation_id) runState.sessionId = String(ev.conversation_id);
          if (ev.event === "init" && ev.conversation_id) runState.sessionId = String(ev.conversation_id);
          if (ev.event === "step_update" && ev.step_update) {
            const su = ev.step_update;
            if (su.conversation_id) runState.sessionId = String(su.conversation_id);
            const stype = String(su.step_type || "");
            if (stype && stype !== "user_input" && stype !== "agent_response") {
              const label = stype.replace(/_/g, " ");
              const detail = String(su.command || su.path || su.tool_name || "").slice(0, 200);
              const nextIdx = Math.max(runState.currentStepIndex, inferStepIndex(label, detail));
              runState.currentStepIndex = nextIdx;
              runState.stepLabel = PROGRESS_STEPS[nextIdx - 1]?.label ?? label;
              runState.steps.push({ id: `agy-${su.step_index ?? Date.now()}`, kind: "tool", label, detail, ts: Date.now() });
              eventBus.emit("run", { editId: opts.editId, active: getActiveRun(opts.editId) }, { editId: opts.editId });
            }
            if (typeof su.text_delta === "string") finalText += su.text_delta;
          }
          if (ev.event === "result" && ev.result) {
            ok = ev.result.status === "SUCCESS";
            if (typeof ev.result.response === "string") finalText = ev.result.response;
            if (ev.result.conversation_id) runState.sessionId = String(ev.result.conversation_id);
          }
          continue;
        }

        // Claude Code (`claude -p --output-format stream-json`)
        if (ev.type === "system" && ev.subtype === "init" && ev.session_id) {
          runState.sessionId = ev.session_id;
        }
        if (ev.type === "assistant" && Array.isArray(ev.message?.content)) {
          for (const block of ev.message.content) {
            if (block?.type === "tool_use") {
              const desc = describeToolCall(block.name, block.input);
              const nextIdx = Math.max(runState.currentStepIndex, inferStepIndex(desc.label, desc.detail));
              runState.currentStepIndex = nextIdx;
              runState.stepLabel = PROGRESS_STEPS[nextIdx - 1]?.label ?? desc.label;
              runState.steps.push({
                id: block.id || `tool-${Date.now()}`,
                kind: "tool",
                type: desc.type,
                label: desc.label,
                detail: desc.detail,
                ts: Date.now(),
              });
              eventBus.emit("run", { editId: opts.editId, active: getActiveRun(opts.editId) }, { editId: opts.editId });
            } else if (block?.type === "text" && block.text?.trim()) {
              finalText = block.text.trim();
            }
          }
        }
        if (ev.type === "result") {
          ok = ev.subtype === "success" && !ev.is_error;
          if (typeof ev.result === "string") finalText = ev.result;
          if (ev.session_id) runState.sessionId = ev.session_id;
        }
      }
    });

    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (d: string) => (stderr = (stderr + d).slice(-4000)));

    child.on("close", (code) => {
      activeRuns.delete(opts.editId);
      const succeeded = ok && code === 0;
      eventBus.emit(
        "run",
        {
          editId: opts.editId,
          active: null,
          last: { ok: succeeded, finishedAt: Date.now(), sessionId: runState.sessionId, summary: finalText.slice(0, 300) },
        },
        { editId: opts.editId }
      );
      resolve({
        ok: succeeded,
        sessionId: runState.sessionId,
        output: finalText,
        error: succeeded ? undefined : stderr || `Exited with code ${code}`,
      });
    });

    if (opts.agent === "claude" || opts.agent === "codex") {
      child.stdin?.write(opts.prompt);
    }
    child.stdin?.end();
  });
}

export function listClaudeSessionsForDir(cwd: string, limit = 8): Array<{ id: string; mtime: number; title: string }> {
  const encoded = path.resolve(cwd).replace(/[^a-zA-Z0-9]/g, "-");
  const dir = path.join(os.homedir(), ".claude", "projects", encoded);
  if (!existsSync(dir)) return [];
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith(".jsonl"))
      .map((f) => {
        const full = path.join(dir, f);
        const st = statSync(full);
        let title = f.replace(".jsonl", "");
        try {
          const head = readFileSync(full, "utf8").slice(0, 8192);
          const m = head.match(/"aiTitle":"([^"]+)"/);
          if (m) title = m[1];
        } catch {}
        return { id: f.replace(".jsonl", ""), mtime: st.mtimeMs, title };
      })
      .sort((a, b) => b.mtime - a.mtime)
      .slice(0, limit);
  } catch {
    return [];
  }
}

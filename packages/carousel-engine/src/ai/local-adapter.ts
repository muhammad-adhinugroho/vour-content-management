import { freeOpenCodeModels, ModelSelectionError, requireFreeModel } from "./open-code";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import type { LanguageModel } from "ai";
import { generateText } from "ai";
import type { AIProvider, AIProviderKind } from "../contracts";
import { availableModels, resolveModel } from "./registry";

function findBin(fallbacks: string[]): string | null {
  for (const p of fallbacks) if (existsSync(p)) return p;
  return null;
}

export function detectProviders(): Array<{ kind: AIProviderKind; label: string; available: boolean }> {
  const home = process.env.HOME || "";
  const claude = findBin([process.env.LITE_CLAUDE_BIN || "", "/opt/homebrew/bin/claude", "/usr/local/bin/claude", `${home}/.local/bin/claude`]);
  const codex = findBin([`${home}/.local/bin/codex`, "/opt/homebrew/bin/codex", "/usr/local/bin/codex"]);
  const opencode = findBin([`${home}/.opencode/bin/opencode`, "/opt/homebrew/bin/opencode", "/usr/local/bin/opencode"]);
  const agy = findBin([process.env.AGY_BIN || "", `${home}/.local/bin/agy`, "/opt/homebrew/bin/agy", "/usr/local/bin/agy"]);
  const freebuff = findBin([`${home}/.config/manicode/freebuff`, "/opt/homebrew/bin/freebuff", "/usr/local/bin/freebuff"]);
  const omni = availableModels().length > 0;
  return [
    { kind: "local-claude", label: "Claude Code", available: Boolean(claude) },
    { kind: "local-codex", label: "Codex CLI", available: Boolean(codex) },
    { kind: "local-opencode", label: "OpenCode CLI", available: Boolean(opencode) },
    { kind: "local-antigravity", label: "Antigravity CLI (agy)", available: Boolean(agy) },
    {
      kind: "local-freebuff",
      label: freebuff ? "Freebuff CLI (Interactive TUI only)" : "Freebuff CLI",
      available: false, // TUI lacks headless prompt mode
    },
    { kind: "omniroute", label: "OmniRoute API", available: omni },
  ];
}

function runCli(bin: string, args: string[], prompt: string | null, timeoutMs = 180_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, FORCE_COLOR: "0" } });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new Error(`CLI timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (d) => (stderr += d));
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0 && stdout.trim()) resolve(stdout.trim());
      else reject(new Error(stderr.trim() || `CLI exited with code ${code}`));
    });
    if (prompt !== null) child.stdin.write(prompt);
    child.stdin.end();
  });
}

function formatPromptMessages(prompt: any[]): string {
  return prompt
    .map((msg) => {
      const role = String(msg.role ?? "user").toUpperCase();
      if (typeof msg.content === "string") return `${role}:\n${msg.content}`;
      if (Array.isArray(msg.content)) {
        const text = msg.content.map((p: any) => p.text ?? "").filter(Boolean).join("\n");
        return `${role}:\n${text}`;
      }
      return "";
    })
    .filter(Boolean)
    .join("\n\n");
}

export function modelIdFor(value: unknown): string {
  if (value == null || value === "") return "";
  if (typeof value !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_.:/+#-]{0,159}$/.test(value))
    throw new ModelSelectionError("Invalid model ID");
  return value;
}

// Keep model#variant in the existing project field, translating only at the CLI boundary.
export function modelArgs(value: unknown, provider = ""): string[] {
  const id = modelIdFor(value);
  const kind = provider.replace(/^local-/, "");
  if (kind === "opencode") {
    if (!/^opencode\/[a-z0-9][a-z0-9._-]*-free(#[a-z0-9_-]+)?$/.test(id))
      throw new ModelSelectionError("OpenCode requires an explicit free model.");
    return ["--model", id];
  }
  if (id.includes("#")) {
    const [model, effort, extra] = id.split("#");
    if (extra === undefined && kind === "claude" && /^(low|medium|high|xhigh|max)$/.test(effort))
      return ["--model", model, "--effort", effort];
    if (extra === undefined && kind === "codex" && /^[a-z0-9_-]+$/.test(effort))
      return ["--model", model, "-c", 'model_reasoning_effort="' + effort + '"'];
    throw new ModelSelectionError("Unsupported model variant.");
  }
  return id ? ["--model", id] : [];
}

export function resolveLanguageModel(kind: AIProviderKind = "local-claude", modelId = ""): LanguageModel {
  const flags = modelArgs(modelId, kind);
  if (kind === "omniroute") {
    const combo = availableModels().find(id => id === (modelId || "vour-high"));
    if (!combo) throw new Error("OmniRoute model is not configured");
    return resolveModel(combo);
  }

  const home = process.env.HOME || "";
  const bin =
    kind === "local-codex"
      ? findBin([`${home}/.local/bin/codex`, "/opt/homebrew/bin/codex", "/usr/local/bin/codex"])
      : kind === "local-opencode"
        ? findBin([`${home}/.opencode/bin/opencode`, "/opt/homebrew/bin/opencode", "/usr/local/bin/opencode"])
        : kind === "local-antigravity"
          ? findBin([process.env.AGY_BIN || "", `${home}/.local/bin/agy`, "/opt/homebrew/bin/agy", "/usr/local/bin/agy"])
          : kind === "local-freebuff"
            ? null
            : findBin([process.env.LITE_CLAUDE_BIN || "", "/opt/homebrew/bin/claude", "/usr/local/bin/claude", `${home}/.local/bin/claude`]);

  // LanguageModelV3 compatible local CLI wrapper (local CLI execution + AI SDK retry/repair stack)
  const model: any = {
    specificationVersion: "v3",
    provider: "vour-high",
    modelId: modelId || kind,
    supportedUrls: {},
    async doGenerate(options: any) {
      if (kind === "local-freebuff") {
        throw new Error("Freebuff CLI is an interactive TUI without headless text output. Use Claude, OpenCode, Antigravity, or Codex.");
      }
      if (!bin) throw new Error(`${kind} CLI is not installed on this computer.`);
      if (kind === "local-opencode") requireFreeModel(modelId, await freeOpenCodeModels(bin));
      const promptText = formatPromptMessages(options.prompt ?? []);
      const text =
        kind === "local-codex"
          ? await runCli(bin, ["exec", ...flags, "-"], promptText)
          : kind === "local-opencode"
            ? await runCli(bin, ["run", ...flags, "--auto", "--", promptText], null)
            : kind === "local-antigravity"
              ? await runCli(bin, [...flags, "--output-format=text", "--mode=plan", `-p=${promptText}`], null)
              : await runCli(bin, [...flags, "-p", "--output-format", "text"], promptText);
      return {
        content: [{ type: "text", text }],
        finishReason: { unified: "stop", raw: "stop" },
        usage: {
          inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 0, text: 0, reasoning: 0 },
        },
        warnings: [],
      };
    },
    async doStream() {
      throw new Error("Streaming not used in local batch carousel generation.");
    },
  };
  return model as LanguageModel;
}

export function createAIProvider(kind: AIProviderKind = "local-claude", modelId = ""): AIProvider {
  const providers = detectProviders();
  const entry = providers.find((p) => p.kind === kind);
  if (!entry) throw new Error("Unknown AI provider");
  const model = resolveLanguageModel(entry.kind, modelId);

  return {
    kind: entry.kind,
    modelId,
    label: entry.label,
    available: entry.available,
    async generateText({ system, prompt }) {
      const res = await generateText({ model, system, prompt, maxRetries: 0 });
      return res.text;
    },
  };
}

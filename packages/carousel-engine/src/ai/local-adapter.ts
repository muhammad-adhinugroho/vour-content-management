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
  const claude = findBin(["/opt/homebrew/bin/claude", "/usr/local/bin/claude", `${home}/.local/bin/claude`]);
  const codex = findBin([`${home}/.local/bin/codex`, "/opt/homebrew/bin/codex", "/usr/local/bin/codex"]);
  const opencode = findBin([`${home}/.opencode/bin/opencode`, "/opt/homebrew/bin/opencode", "/usr/local/bin/opencode"]);
  const agy = findBin([`${home}/.local/bin/agy`, "/opt/homebrew/bin/agy", "/usr/local/bin/agy"]);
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

export function resolveLanguageModel(kind: AIProviderKind = "local-claude"): LanguageModel {
  if (kind === "omniroute" && availableModels().length > 0) {
    return resolveModel("vour-high");
  }

  const home = process.env.HOME || "";
  const bin =
    kind === "local-codex"
      ? findBin([`${home}/.local/bin/codex`, "/opt/homebrew/bin/codex", "/usr/local/bin/codex"])
      : kind === "local-opencode"
        ? findBin([`${home}/.opencode/bin/opencode`, "/opt/homebrew/bin/opencode", "/usr/local/bin/opencode"])
        : kind === "local-antigravity"
          ? findBin([`${home}/.local/bin/agy`, "/opt/homebrew/bin/agy", "/usr/local/bin/agy"])
          : kind === "local-freebuff"
            ? null
            : findBin(["/opt/homebrew/bin/claude", "/usr/local/bin/claude", `${home}/.local/bin/claude`]);

  // LanguageModelV3 compatible local CLI wrapper (local CLI execution + AI SDK retry/repair stack)
  const model: any = {
    specificationVersion: "v3",
    provider: "vour-high",
    modelId: kind,
    supportedUrls: {},
    async doGenerate(options: any) {
      if (kind === "local-freebuff") {
        throw new Error("Freebuff CLI is an interactive TUI without headless text output. Use Claude, OpenCode, Antigravity, or Codex.");
      }
      if (!bin) throw new Error(`${kind} CLI is not installed on this computer.`);
      const promptText = formatPromptMessages(options.prompt ?? []);
      const text =
        kind === "local-codex"
          ? await runCli(bin, ["exec", "-"], promptText)
          : kind === "local-opencode"
            ? await runCli(bin, ["run", "--auto", promptText], null)
            : kind === "local-antigravity"
              ? await runCli(bin, ["--output-format=text", "--mode=plan", `-p=${promptText}`], null)
              : await runCli(bin, ["-p", "--output-format", "text"], promptText);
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

export function createAIProvider(kind: AIProviderKind = "local-claude"): AIProvider {
  const providers = detectProviders();
  const entry = providers.find((p) => p.kind === kind) ?? providers[0];
  const model = resolveLanguageModel(entry.kind);

  return {
    kind: entry.kind,
    label: entry.label,
    available: entry.available,
    async generateText({ system, prompt }) {
      const res = await generateText({ model, system, prompt, maxRetries: 0 });
      return res.text;
    },
  };
}

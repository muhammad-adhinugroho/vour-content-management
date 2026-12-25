import {
  availableModels, detectProviders, freeOpenCodeModels, modelArgs, modelIdFor,
  ModelSelectionError, requireFreeModel,
} from "@vcm/carousel-engine";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { findCliBinary } from "./cli-bridge";

type Variant = { id: string; selection: string; description?: string };
type Option = {
  id: string; name: string; description: string; variants: Variant[];
  recommended?: string; requiresVariant?: boolean;
};
const efforts = ["none", "minimal", "low", "medium", "high", "xhigh", "max"];

function option(id: string, name: string, description: string, levels: string[] = []): Option {
  return {id, name, description, variants: levels.map(level => ({id: level, selection: id + "#" + level}))};
}

export function groupGemini(stdout: string): Option[] {
  const groups = new Map<string, Option>();
  for (const line of stdout.trim().split(/\r?\n/)) {
    const [raw, label] = line.split("\t");
    if (!/^[a-z0-9][a-z0-9._/-]*$/i.test(raw)) continue;
    const match = raw.match(/^(.+)-(low|medium|high|xhigh|max)$/);
    if (!match) {
      groups.set(raw, option(raw, label || raw, "Antigravity"));
      continue;
    }
    const [, base, level] = match;
    const item = groups.get(base) ?? option(base, label?.replace(/\s*\([^)]*\)$/, "") || base, "");
    item.requiresVariant = true;
    item.variants.push({id: level, selection: raw});
    item.variants.sort((a,b) => efforts.indexOf(a.id) - efforts.indexOf(b.id));
    item.description = item.variants.length + " effort levels";
    groups.set(base, item);
  }
  return [...groups.values()];
}

async function openCodeOptions(cwd?: string) {
  const bin = findCliBinary("opencode");
  if (!bin) throw new ModelSelectionError("OpenCode is not installed.");
  return freeOpenCodeModels(bin, cwd);
}

async function modelsFor(kind: string): Promise<Option[]> {
  if (kind === "omniroute") return availableModels().map(id => option(id, id, "Configured route"));
  if (kind === "local-claude") return [
    // By full name: the CLI's "opus" alias may still point at an older Opus.
    option("claude-opus-5-6", "Opus 5.6", "The newest Opus, for full edits", ["low","medium","high","xhigh","max"]),
    option("sonnet", "Sonnet", "Everyday editing, writing and code", ["low","medium","high"]),
    option("opus", "Opus", "Complex plans and multi-step changes", ["low","medium","high","xhigh","max"]),
    option("haiku", "Haiku", "Short requests and quick revisions"),
  ];
  if (kind === "local-codex") {
    const dir = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
    const cache = JSON.parse(await readFile(path.join(dir, "models_cache.json"), "utf8"));
    type Cached = {visibility: string; slug: string; display_name?: string; description?: string;
      supported_reasoning_levels?: {effort:string; description:string}[]; default_reasoning_level?:string};
    return (cache.models as Cached[]).filter(m => m.visibility === "list").map(m => {
      const id = modelIdFor(m.slug);
      const variants = (m.supported_reasoning_levels ?? []).filter(v => efforts.includes(v.effort))
        .map(v => ({id:v.effort, selection:id + "#" + v.effort, description:v.description}));
      return {id, name:m.display_name || id, description:m.description || "Codex", variants,
        recommended:m.default_reasoning_level};
    });
  }
  if (kind === "local-opencode") {
    return (await openCodeOptions()).map(m => option(m.id, m.name, m.description, m.variants));
  }
  if (kind !== "local-antigravity") return [];
  const bin = findCliBinary("antigravity");
  if (!bin) return [];
  const {stdout} = await promisify(execFile)(bin, ["models"], {timeout: 7500, env:{...process.env, NO_COLOR:"1"}});
  return groupGemini(stdout);
}

export async function checkedSelection(provider: string, raw: unknown, cwd?: string) {
  const id = modelIdFor(raw);
  modelArgs(id, provider);
  const kind = provider.replace(/^local-/, "");
  if (kind === "opencode") {
    requireFreeModel(id, await openCodeOptions(cwd));
  } else if (id.includes("#")) {
    const options = await modelsFor("local-" + kind).catch(() => [] as Option[]);
    if (!options.some(m => m.variants.some(v => v.selection === id)))
      throw new ModelSelectionError("Choose a supported thinking effort for this model.");
  }
  return id;
}

async function discoverProviders() {
  return Promise.all(detectProviders().map(async provider => {
    const {kind, available} = provider;
    const options = available ? await modelsFor(kind).catch(() => [] as Option[]) : [];
    const freeOnly = kind === "local-opencode";
    const source = kind === "local-freebuff" ? "Interactive terminal only"
      : !available ? (kind === "omniroute" ? "API not configured" : "CLI not found")
      : freeOnly ? (options.length ? "Free tier only" : "No verified free models · refresh to retry")
      : !options.length ? "No catalog · check CLI sign-in"
      : kind === "local-codex" ? "Local Codex cache"
      : kind === "local-claude" ? "Claude aliases"
      : kind === "omniroute" ? "Configured routes" : "CLI catalog";
    const models = options.flatMap(m => m.requiresVariant ? m.variants.map(v => v.selection) : [m.id]);
    return {...provider, available: available && (!freeOnly || options.length > 0), models, options, source, freeOnly};
  }));
}

let cached: { expires: number; result: ReturnType<typeof discoverProviders> } | undefined;

export function providerCatalog(refresh = false) {
  if (refresh || !cached || cached.expires <= Date.now()) {
    cached = { expires: Date.now() + 60_000, result: discoverProviders() };
  }
  return cached.result;
}

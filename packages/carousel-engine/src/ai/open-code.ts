import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";

export class ModelSelectionError extends Error {}

const zeroRate = z.object({
  input: z.literal(0), output: z.literal(0),
  cache: z.object({read: z.literal(0), write: z.literal(0)}).strict(),
}).strict();

const freeModel = z.object({
  providerID: z.literal("opencode"),
  id: z.string().regex(/^[a-z0-9][a-z0-9._-]*-free$/),
  modelID: z.string(), name: z.string(),
  type: z.literal("chat"), enabled: z.literal(true), status: z.enum(["active", "beta"]),
  cost: z.array(zeroRate).min(1),
  variants: z.array(z.object({
    id: z.string().regex(/^[a-z0-9_-]+$/),
    cost: z.array(zeroRate).min(1).optional(),
  })).default([]),
  capabilities: z.object({ input: z.array(z.string()), tools: z.boolean().optional() }),
  limit: z.object({ context: z.number() }).optional(),
}).refine(m => m.modelID === m.id);

export function parseFreeModels(raw: unknown) {
  const rows = z.object({data: z.array(z.unknown())}).parse(raw).data;
  return rows.flatMap(row => {
    const result = freeModel.safeParse(row);
    if (!result.success) return [];
    const m = result.data;
    // Never expose the CLI's settings, endpoint credentials or provider configuration.
    return [{
      id: "opencode/" + m.id, name: m.name,
      variants: m.variants.map(v => v.id),
      description: [
        m.status === "beta" && "Beta", m.capabilities.input.join(" + "), m.capabilities.tools && "tools",
        m.limit && Math.floor(m.limit.context / 1000) + "k context"
      ].filter(Boolean).join(" · "),
    }];
  });
}

export async function freeOpenCodeModels(bin: string, cwd?: string, env = process.env) {
  try {
    const {stdout} = await promisify(execFile)(bin, ["api", "GET", "/api/model"], {
      cwd, env: {...env, NO_COLOR: "1"}, timeout: 5000, maxBuffer: 8 * 1024 * 1024,
    });
    return parseFreeModels(JSON.parse(stdout));
  } catch {
    throw new ModelSelectionError("Cannot verify OpenCode pricing. Refresh the catalog before running.");
  }
}

export function requireFreeModel(id: string, models: ReturnType<typeof parseFreeModels>) {
  if (!models.some(m => m.id === id || m.variants.some(v => m.id + "#" + v === id))) {
    throw new ModelSelectionError("Select a verified free OpenCode model and a listed variant.");
  }
}

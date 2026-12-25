// The app runs the bundled server, not the TypeScript sources, so this suite builds and starts that bundle.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import os from "node:os";
import path from "node:path";
import { resolveFfmpegBin, resolvePythonBin } from "../src/paths";

const engineDir = path.resolve(import.meta.dirname, "..");
const repoRoot = path.resolve(engineDir, "../..");
const temp = mkdtempSync(path.join(os.tmpdir(), "vcm-bundle-"));
// Inside node_modules so the bundle still resolves its external packages, without touching dist/.
const cache = path.join(engineDir, "node_modules", ".cache");
mkdirSync(cache, { recursive: true });
const outDir = mkdtempSync(path.join(cache, "bundle-"));
const python = resolvePythonBin();
const ref = path.join(temp, "ref.mp4");
let server: ChildProcess;
let base = "";

const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as { port: number };
    probe.close(() => resolve(port));
  });
});

async function until<T>(check: () => Promise<T | undefined>, ms: number): Promise<T> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const value = await check().catch(() => undefined);
    if (value !== undefined) return value;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("Timed out");
}

async function study(body: Record<string, unknown>) {
  const res = await fetch(base + "/api/reverse-engineer", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refs: [ref], baseEngine: "graphite", showPlanFirst: false, ...body }),
  });
  const { job } = await res.json();
  return until(async () => {
    const current = (await (await fetch(`${base}/api/reverse-engineer/${job.id}`)).json()).job;
    return current.status === "running" ? undefined : current;
  }, 40_000);
}

describe("bundled engine", () => {
  beforeAll(async () => {
    execFileSync("node", [path.join(engineDir, "build.mjs"), outDir], { cwd: engineDir });
    execFileSync(resolveFfmpegBin(), ["-v", "error", "-f", "lavfi", "-i", "testsrc=d=2:s=180x320:r=30",
      "-f", "lavfi", "-i", "sine=d=2", "-shortest", ref]);
    const library = "video-skills/Skills-editing-type/library/graphite/SKILL.md";
    cpSync(path.join(repoRoot, library), path.join(temp, library), { recursive: true });
    const port = await freePort();
    base = `http://127.0.0.1:${port}`;
    server = spawn("node", [path.join(outDir, "server.js")], {
      stdio: "ignore",
      env: {
        ...process.env, HOME: path.join(temp, "home"), VOUR_EDITOR_PY: python, VCM_ROOT: temp,
        VCM_DB_PATH: path.join(temp, "test.db"), VCM_SKIP_AI_STUDY: "1", VCM_ENGINE_PORT: String(port),
      },
    });
    await until(async () => ((await fetch(base + "/health")).ok ? true : undefined), 15_000);
  }, 60_000);

  afterAll(() => {
    server?.kill();
    rmSync(outDir, { recursive: true, force: true });
    rmSync(temp, { recursive: true, force: true });
  });

  it("builds a style from a reference and leaves it unscored without a test take", async () => {
    const job = await study({ styleName: "No Take" });
    expect(job.status, job.logs.at(-1)).toBe("completed");
    expect(existsSync(path.join(temp, "video-skills/Skills-editing-type/library/no-take/SKILL.md"))).toBe(true);
    expect(job.scorecard).toEqual({});
    expect(job.logs.join("\n")).toMatch(/not scored/i);
  }, 45_000);

  it("scores the supplied test take", async () => {
    const job = await study({ styleName: "With Take", testTakePath: ref });
    expect(job.status, job.logs.at(-1)).toBe("completed");
    expect(job.scorecard.total).toBe(5);
  }, 45_000);
});

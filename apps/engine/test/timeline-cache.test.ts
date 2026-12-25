import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolveFfmpegBin } from "../src/paths";
import { buildTimelineData } from "../src/video/project";

describe("the timeline after an agent renders an edit again", () => {
  let root: string;
  /** A twelve-second video in one colour, loud in its first or its second half. */
  const render = (colour: string, loud: string, minutesFromNow: number) => {
    const file = path.join(root, "out", "final.mp4");
    execFileSync(resolveFfmpegBin(), ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=${colour}:s=108x192:r=30:d=12`, "-f", "lavfi", "-i", `aevalsrc='sin(2*PI*60*t)*(0.05+0.9*${loud})':s=44100:d=12`, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", file]);
    const at = Date.now() / 1000 + minutesFromNow * 60;
    utimesSync(file, at, at);
  };
  const strip = (files: string[]) => readFileSync(path.join(root, files[0])).toString("base64");
  const half = (peaks: number[], from: number) => Math.max(...peaks.slice(from * peaks.length + 8, (from + 0.5) * peaks.length - 8));

  beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "vcm-timeline-")); mkdirSync(path.join(root, "out")); });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("shows the frames and the sound of the new render, and keeps them while nothing changes", async () => {
    render("black", "lt(t,6)", -5);
    const first = await buildTimelineData(root), frame = strip(first.filmstrip), made = () => statSync(path.join(root, first.filmstrip[0])).mtimeMs, before = made();
    expect(half(first.waveform, 0)).toBeGreaterThan(half(first.waveform, 0.5) * 3);
    expect(strip((await buildTimelineData(root)).filmstrip)).toBe(frame);
    expect(made()).toBe(before);

    render("white", "gte(t,6)", 1);
    const second = await buildTimelineData(root);
    expect(strip(second.filmstrip)).not.toBe(frame);
    expect(half(second.waveform, 0.5)).toBeGreaterThan(half(second.waveform, 0) * 3);
  });
});

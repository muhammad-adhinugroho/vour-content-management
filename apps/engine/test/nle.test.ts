import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { resolveFfmpegBin } from "../src/paths";
import { mkdtempSync, symlinkSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { clampEvenDimension, resolveAspectDimensions, loadOrInitNLEState, saveNLEState } from "../src/video/nle";

const tmp = mkdtempSync(path.join(os.tmpdir(), "vcm-nle-"));
process.env.VCM_DB_PATH = path.join(tmp, "test.db");

import { getDb, initSchema } from "../src/db/schema";
import { app } from "../src/server";

describe("NLE state, zero-double-mix seeding, and 71 SFX API", () => {
  beforeAll(async () => {
    await initSchema();
    const dir = path.join(tmp, "edit");
    mkdirSync(dir);
    await getDb().execute({
      sql: "INSERT INTO edits (id,title,mode,style_slug,project_dir,created_at,updated_at) VALUES ('fixture','Test','footage','graphite',?,1,1)",
      args: [dir],
    });
  });
  afterAll(() => {
    rmSync(tmp, { recursive: true, force: true });
  });

  it("clamps custom aspect dimensions to even integers in 240..3840", () => {
    expect(clampEvenDimension(1081)).toBe(1082);
    expect(clampEvenDimension(50)).toBe(240);
    expect(clampEvenDimension(9000)).toBe(3840);
    expect(resolveAspectDimensions("16:9")).toEqual({ width: 1920, height: 1080 });
    expect(resolveAspectDimensions("4:3")).toEqual({ width: 1440, height: 1080 });
    expect(resolveAspectDimensions("custom", 1081, 1351)).toEqual({ width: 1082, height: 1352 });
  });

  it("seeds cues.json into sfxClips for raw vo.wav projects but NOT for pre-mixed mix.wav projects", () => {
    const rawProj = path.join(tmp, "proj-raw");
    mkdirSync(path.join(rawProj, "assets", "media"), { recursive: true });
    mkdirSync(path.join(rawProj, "work"), { recursive: true });
    mkdirSync(path.join(rawProj, "out"), { recursive: true });
    writeFileSync(path.join(rawProj, "out", "final.mp4"), "stub");
    writeFileSync(path.join(rawProj, "assets", "media", "vo.wav"), "stub");
    writeFileSync(path.join(rawProj, "work", "cues.json"), JSON.stringify([{ file: "Whoosh.wav", at: 1.25 }]));

    const s1 = loadOrInitNLEState(rawProj, { duration: 12, width: 1080, height: 1920 });
    expect(s1.voiceClips[0]?.source).toBe("assets/media/vo.wav");
    expect(s1.sfxClips).toHaveLength(1);
    expect(s1.sfxClips[0]?.timelineStart).toBe(1.25);

    const mixProj = path.join(tmp, "proj-mix");
    mkdirSync(path.join(mixProj, "work"), { recursive: true });
    writeFileSync(path.join(mixProj, "work", "mix.wav"), "stub");
    writeFileSync(path.join(mixProj, "work", "cues.json"), JSON.stringify([{ file: "Pop.wav", at: 2.0 }]));

    const s2 = loadOrInitNLEState(mixProj, { duration: 16.7, width: 1080, height: 1920 });
    expect(s2.voiceClips[0]?.source).toBe("work/mix.wav");
    expect(s2.sfxClips).toHaveLength(0);
  });

  it("re-seeds an untouched timeline when the agent's output changes, but never a timeline the user edited", async () => {
    const { projectNLE } = await import("../src/video/project");
    const proj = path.join(tmp, "proj-reseed");
    mkdirSync(path.join(proj, "raw"), { recursive: true });
    mkdirSync(path.join(proj, "work"), { recursive: true });
    const take = path.join(proj, "raw", "take.mp4");
    execFileSync(resolveFfmpegBin(), ["-v", "error", "-f", "lavfi", "-i", "color=s=64x112:r=30:d=2", "-f", "lavfi", "-i", "sine=d=2",
      "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", take]);
    // scaffold time: only the raw take exists
    const first = await projectNLE(proj);
    expect(first.videoClips[0]?.source).toBe("raw/take.mp4");
    expect(first.sfxClips).toHaveLength(0);

    // the agent finishes: a render, a voice stem and SFX cues appear
    await new Promise((r) => setTimeout(r, 20));
    mkdirSync(path.join(proj, "out"), { recursive: true });
    execFileSync("cp", [take, path.join(proj, "out", "final.mp4")]);
    execFileSync(resolveFfmpegBin(), ["-v", "error", "-f", "lavfi", "-i", "sine=d=2", path.join(proj, "work", "voice.wav")]);
    writeFileSync(path.join(proj, "work", "cues.json"), JSON.stringify({ cues: [{ file: "camera-shutter-6305.mp3", at: 0.5, gain: 0.4, max_dur: 0.8 }] }));
    const second = await projectNLE(proj);
    expect(second.videoClips[0]?.source).toBe(".final-phase-lite/original.mp4");
    expect(second.voiceClips[0]?.source).toBe("work/voice.wav");
    expect(second.sfxClips.map((c) => c.timelineStart)).toEqual([0.5]);

    // the user edits the timeline: later agent output must not overwrite it
    const edited = saveNLEState(proj, { ...second, autoDuckMusic: false });
    await new Promise((r) => setTimeout(r, 20));
    writeFileSync(path.join(proj, "work", "cues.json"), JSON.stringify({ cues: [] }));
    const third = await projectNLE(proj);
    expect(third.autoDuckMusic).toBe(false);
    expect(third.sfxClips).toHaveLength(edited.sfxClips.length);
  });

  it("serves GET/PUT /api/edits/:id/nle and GET /api/studio/sfx", async () => {
    const getRes = await app.request("/api/edits/fixture/nle");
    expect(getRes.status).toBe(200);
    const { nle } = await getRes.json();
    expect(nle.aspectRatio.width).toBe(1080);

    const putRes = await app.request("/api/edits/fixture/nle", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...nle, aspectRatio: { preset: "16:9", width: 1920, height: 1080, fitMode: "fit" } }),
    });
    expect(putRes.status).toBe(200);
    const updated = await putRes.json();
    expect(updated.nle.aspectRatio).toEqual({ preset: "16:9", width: 1920, height: 1080, fitMode: "fit" });

    const sfxRes = await app.request("/api/studio/sfx");
    expect(sfxRes.status).toBe(200);
    const sfxBody = await sfxRes.json();
    expect(sfxBody.sfx.length).toBeGreaterThanOrEqual(50);
    const range = await app.request(sfxBody.sfx[0].url, { headers: { Range: "bytes=0-31" } });
    expect(range.status).toBe(206);
    expect((await range.arrayBuffer()).byteLength).toBe(32);
    const invalid = await app.request(sfxBody.sfx[0].url, { headers: { Range: "bytes=500000000-" } });
    expect(invalid.status).toBe(416);
  });

  it("rejects escaping links, traversals and invalid trims", () => {
    const root = path.join(tmp, "sandbox");
    mkdirSync(root);
    symlinkSync(tmp, path.join(root, "outside"));
    const state = loadOrInitNLEState(root, { duration: 1, width: 1080, height: 1920 });
    for (const source of ["outside/private.wav", "../private.wav", "sfx/../private.wav", "/tmp/private.wav"]) {
      expect(() =>
        saveNLEState(root, {
          ...state,
          voiceClips: [{ id: "x", source, sourceIn: 0, sourceOut: 1, timelineStart: 0, gain: 1 }],
        }),
      ).toThrow();
    }
    expect(() =>
      saveNLEState(root, {
        ...state,
        videoClips: [{ id: "x", source: "take.mp4", sourceIn: 1, sourceOut: 1, timelineStart: 0 }],
      }),
    ).toThrow();
  });

  it("uploads audio, serving 120 waveform peaks and seekable project media", async () => {
    const data = execFileSync(resolveFfmpegBin(), [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=220:duration=1",
      "-f",
      "wav",
      "-",
    ]);
    const body = new FormData();
    body.append("kind", "voice");
    body.append("file", new File([new Uint8Array(data)], "sample.wav"));
    const res = await app.request("/api/edits/fixture/audio", { method: "POST", body });
    expect(res.status).toBe(200);
    const info = await res.json();
    expect(info.relPath).toMatch(/^work\/audio\/voice-/);
    expect(info.duration).toBeCloseTo(1);
    expect(info.waveform).toHaveLength(120);
    expect(Math.max(...info.waveform)).toBeGreaterThan(0);
    const preview = await app.request("/api/edits/fixture/media/" + info.relPath, { headers: { Range: "bytes=-128" } });
    expect(preview.status).toBe(206);
    expect(Buffer.from(await preview.arrayBuffer())).toEqual(data.subarray(-128));
  });
});

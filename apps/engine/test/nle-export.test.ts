import { describe, expect, it, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { computeWhatsAppDimensions, renderNLEMasterAndWhatsApp, type NLEState } from "../src/video/nle";
import { saveNLEState } from "../src/video/nle";
import { exportDualMp4, projectNLE, probeVideoMeta } from "../src/video/project";
import { resolveFfmpegBin } from "../src/paths";

const tmp = mkdtempSync(path.join(os.tmpdir(), "vcm-exp-"));

describe("Aspect-ratio multi-clip NLE FFmpeg export & proportional WhatsApp scaling", () => {
  afterAll(() => {
    rmSync(tmp, { recursive: true, force: true });
  });

  it("computes aspect-preserving even WhatsApp dimensions capped at 1280px", () => {
    expect(computeWhatsAppDimensions(1080, 1920)).toEqual({ width: 720, height: 1280 });
    expect(computeWhatsAppDimensions(1920, 1080)).toEqual({ width: 1280, height: 720 });
    expect(computeWhatsAppDimensions(1080, 1080)).toEqual({ width: 1080, height: 1080 });
    expect(computeWhatsAppDimensions(1440, 1080)).toEqual({ width: 1280, height: 960 });
  });

  it("renders trimmed multi-clip 16:9 master + proportional 1280x720 WhatsApp MP4 with ducked BGM", async () => {
    const proj = path.join(tmp, "p1");
    mkdirSync(path.join(proj, "raw"), { recursive: true });
    mkdirSync(path.join(proj, "work"), { recursive: true });
    mkdirSync(path.join(proj, "out"), { recursive: true });
    const ff = resolveFfmpegBin();

    const rawVid = path.join(proj, "raw", "take.mp4");
    const voWav = path.join(proj, "work", "voice.wav");
    const bgmWav = path.join(proj, "work", "bgm.wav");
    execFileSync(ff, [
      "-v",
      "error",
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=navy:s=1080x1920:d=3",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      rawVid,
    ]);
    execFileSync(ff, ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=2", voWav]);
    execFileSync(ff, ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=220:duration=3", bgmWav]);

    const nle: NLEState = {
      aspectRatio: { preset: "16:9", width: 1920, height: 1080, fitMode: "fit" },
      videoClips: [
        { id: "v1", source: "raw/take.mp4", sourceIn: 0, sourceOut: 1.0, timelineStart: 0 },
        { id: "v2", source: "raw/take.mp4", sourceIn: 1.5, sourceOut: 2.5, timelineStart: 1.0 },
      ],
      voiceClips: [
        {
          id: "vo1",
          source: "work/voice.wav",
          sourceIn: 0,
          sourceOut: 0.8,
          timelineStart: 0.6,
          gain: 1.0,
          muted: false,
        },
      ],
      musicClips: [
        {
          id: "m1",
          source: "work/bgm.wav",
          sourceIn: 0,
          sourceOut: 2.0,
          timelineStart: 0,
          gain: 0.4,
          fadeIn: 0.2,
          fadeOut: 0.2,
        },
      ],
      sfxClips: [],
      autoDuckMusic: true,
      duckAmountDb: -12,
    };

    const res = await renderNLEMasterAndWhatsApp({
      projectDir: proj,
      sourceVideoPath: rawVid,
      nle,
      outFinalPath: path.join(proj, "out", "final.mp4"),
      outWaPath: path.join(proj, "out", "final-wa.mp4"),
    });

    expect(existsSync(path.join(proj, res.finalPath))).toBe(true);
    expect(existsSync(path.join(proj, res.waPath))).toBe(true);
    const masterMeta = await probeVideoMeta(path.join(proj, res.finalPath));
    const waMeta = await probeVideoMeta(path.join(proj, res.waPath));
    expect(masterMeta.width).toBe(1920);
    expect(masterMeta.height).toBe(1080);
    expect(Math.round(masterMeta.duration)).toBe(2);
    expect(waMeta.width).toBe(1280);
    expect(waMeta.height).toBe(720);

    // Project the decoded signal onto the 220 Hz music tone so the
    // simultaneous 440 Hz dialogue does not affect the measurement.
    const pcm = execFileSync(ff, [
      "-v",
      "error",
      "-i",
      path.join(proj, res.finalPath),
      "-vn",
      "-ar",
      "48000",
      "-ac",
      "1",
      "-f",
      "f32le",
      "-",
    ]);
    function musicLevel(start: number) {
      let re = 0,
        im = 0;
      for (let i = 0; i < 9600; i++) {
        const sample = pcm.readFloatLE(4 * (start * 48000 + i));
        const phase = (2 * Math.PI * 220 * i) / 48000;
        re += sample * Math.cos(phase);
        im += sample * Math.sin(phase);
      }
      return 20 * Math.log10(Math.hypot(re, im));
    }
    const before = musicLevel(0.3);
    expect(Math.abs(musicLevel(0.9) - before + 12)).toBeLessThan(1);
    expect(Math.abs(musicLevel(1.6) - before)).toBeLessThan(1);
  }, 30000);

  it("re-exports from an immutable source, preserving gaps and supplying silent audio", async () => {
    const proj = path.join(tmp, "legacy");
    mkdirSync(path.join(proj, "out"), { recursive: true });
    const source = path.join(proj, "out", "final.mp4");
    const ff = resolveFfmpegBin();
    execFileSync(ff, ["-v", "error", "-f", "lavfi", "-i", "color=c=white:s=360x240:d=3", "-c:v", "libx264", source]);
    const state = await projectNLE(proj);
    expect(state.voiceClips).toHaveLength(0);
    expect(state.videoClips[0].source).not.toBe("out/final.mp4");
    state.videoClips[0].sourceIn = 2;
    state.videoClips[0].timelineStart = 0.5;
    saveNLEState(proj, state);
    for (let i = 0; i < 2; i++) {
      expect((await exportDualMp4(proj)).finalPath).toBe("out/final.mp4");
      expect((await probeVideoMeta(source)).duration).toBeCloseTo(1.5, 1);
      const sample = execFileSync(ff, ["-v", "error", "-i", source, "-map", "0:a", "-f", "s16le", "-"]);
      expect(sample.length).toBeGreaterThan(0);
      expect(sample.some((b) => b !== 0)).toBe(false);
    }
  }, 30000);
});

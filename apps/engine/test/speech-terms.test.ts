// The speech model mishears tool names ("CCPD" for ChatGPT) unless it is given the user's own list.
import { afterAll, describe, expect, it, vi } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { startAgentRun } from "../src/agents/cli-bridge";
import { speechEnv } from "../src/agents/speech-terms";

const shipped = path.resolve(import.meta.dirname, "../../../video-skills/speech-terms.txt");
const temp = mkdtempSync(path.join(os.tmpdir(), "vcm-terms-"));
const list = path.join(temp, "speech-terms.txt");
const terms = (text: string) => { writeFileSync(list, text); return speechEnv(list).SPEECH_TERMS; };

describe("speech terms", () => {
  afterAll(() => rmSync(temp, { recursive: true, force: true }));

  it("detects the language in every style that would assume English", () => {
    expect(speechEnv(list)).toMatchObject({ GRAPHITE_LANG: "auto", LB_LANG: "auto", EDIT_LANG: "auto" });
  });

  it("reads one term per line and skips notes and blank lines", () => {
    expect(terms("# my notes\r\n\r\n  Claude Code \nNext.js\n")).toBe("Claude Code Next.js");
  });

  it("keeps the top of a list that is too long for the model, in whole terms", () => {
    const long = terms(["Repo Baru", ...Array.from({ length: 200 }, (_, i) => `Tool${i}`)].join("\n"));
    expect(long.startsWith("Repo Baru Tool0 ")).toBe(true);
    expect(long.length).toBeLessThanOrEqual(600);
    expect(long).toMatch(/ Tool\d+$/);
  });

  it("passes nothing when there is no list", () => {
    expect(speechEnv(path.join(temp, "missing.txt")).SPEECH_TERMS).toBe("");
  });

  it("reaches the agent, whose commands run the transcribers", async () => {
    const bin = path.join(temp, "claude");
    const seen = path.join(temp, "seen");
    writeFileSync(bin, `#!/bin/sh\necho "$EDIT_LANG|$SPEECH_TERMS" > "${seen}.part"\nmv "${seen}.part" "${seen}"\n`, { mode: 0o755 });
    process.env.LITE_CLAUDE_BIN = bin;
    await startAgentRun({ editId: "speech-terms", agent: "claude", prompt: "Edit", cwd: temp });
    await vi.waitFor(() => expect(existsSync(seen)).toBe(true), 5000);
    expect(readFileSync(seen, "utf8").trim()).toBe(`auto|${speechEnv(shipped).SPEECH_TERMS}`);
  });

  it("uses the whole list that ships with the app", () => {
    const lines = readFileSync(shipped, "utf8").split("\n").filter((l) => l && !l.startsWith("#"));
    expect(speechEnv(shipped).SPEECH_TERMS).toBe(lines.join(" "));
    expect(lines).toContain("Claude Code");
  });
});

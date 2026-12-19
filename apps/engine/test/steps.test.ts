import { describe, expect, it } from "vitest";
import { describeStep } from "../src/agents/steps";

describe("describeStep", () => {
  it("names file tools by file for every agent's spelling", () => {
    for (const tool of ["Read", "read", "view_file", "read_file"]) {
      expect(describeStep(tool, { file_path: "/p/edit/comp/assets/plan.js" })).toMatchObject({ type: "read", label: "Reading plan.js", detail: "/p/edit/comp/assets/plan.js" });
    }
    expect(describeStep("edit", { filePath: "/p/index.html" })).toMatchObject({ type: "write", label: "Editing index.html" });
    expect(describeStep("Write", { file_path: "/p/PLAN.md" })).toMatchObject({ type: "write", label: "Writing PLAN.md" });
    expect(describeStep("write_to_file", { path: "/p/x.css" })).toMatchObject({ type: "write", label: "Writing x.css" });
    expect(describeStep("apply_patch", {})).toMatchObject({ type: "write", label: "Editing files" });
  });

  it("describes searches", () => {
    expect(describeStep("Grep", { pattern: "register" })).toMatchObject({ type: "search", label: "Searching for “register”" });
    expect(describeStep("glob", { pattern: "**/*.js" })).toMatchObject({ type: "search", label: "Finding **/*.js" });
  });

  it("turns shell commands into what they do", () => {
    expect(describeStep("shell", { command: "node ~/.claude/skills/vour-adaptive/scripts/va.mjs build /p/edit" })).toMatchObject({ type: "run", label: "Building the plan (va build)" });
    expect(describeStep("bash", { command: "node va.mjs finish /p" })).toMatchObject({ type: "render", label: "Rendering and mixing the final video (va finish)" });
    expect(describeStep("Bash", { command: "npx hyperframes render comp -q delivery" })).toMatchObject({ type: "render", label: "Rendering with HyperFrames" });
    expect(describeStep("Bash", { command: "npx hyperframes snapshot comp --at 1,2" })).toMatchObject({ type: "check", label: "Taking preview snapshots" });
    expect(describeStep("Bash", { command: "python transcribe.py /p --src work/voice.wav" })).toMatchObject({ type: "run", label: "Transcribing the voice" });
    expect(describeStep("Bash", { command: "ffmpeg -i a.mp4 b.mp4" })).toMatchObject({ type: "run", label: "Processing media with ffmpeg" });
    expect(describeStep("Bash", { command: "ls -la /tmp/x" })).toMatchObject({ type: "run", label: "Running: ls -la /tmp/x" });
    expect(describeStep("Bash", { command: "ls", description: "List the project" })).toMatchObject({ label: "List the project" });
  });

  it("falls back to a readable name for unknown tools", () => {
    expect(describeStep("todowrite", {})).toMatchObject({ type: "plan", label: "Updating the to-do list" });
    expect(describeStep("Skill", { skill: "vour-adaptive" })).toMatchObject({ type: "skill", label: "Loading the vour-adaptive skill" });
    expect(describeStep("some_new_tool", {})).toMatchObject({ type: "run", label: "Some new tool" });
    expect(describeStep("", undefined)).toMatchObject({ label: "Working" });
  });

  it("never throws on odd input and keeps labels short", () => {
    expect(describeStep("bash", { command: "x".repeat(500) }).label.length).toBeLessThanOrEqual(96);
    expect(() => describeStep("read", "not-an-object")).not.toThrow();
    expect(() => describeStep("read", null)).not.toThrow();
  });
});

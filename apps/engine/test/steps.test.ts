import { describe, expect, it } from "vitest";
import { describeStep, progressStep, styleCommand } from "../src/agents/steps";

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
    expect(describeStep("shell", { command: 'node "/s/graphite/scripts/graphite.mjs" build "/p/edit" v' })).toMatchObject({ type: "run", label: "Building the page (graphite build)" });
    expect(describeStep("bash", { command: "GRAPHITE_LANG=id node graphite.mjs listen /p --take a.mp4" })).toMatchObject({ type: "run", label: "Transcribing the voice (graphite listen)" });
    expect(describeStep("bash", { command: "node lb.mjs final /p final" })).toMatchObject({ type: "render", label: "Rendering and mixing the final video (lb final)" });
    expect(describeStep("Bash", { command: 'node "/s/slab/scripts/slab.mjs" voice /p' })).toMatchObject({ type: "run", label: "Transcribing the voice (slab voice)" });
    expect(describeStep("Bash", { command: 'node "/s/life/scripts/life.mjs" build /p' })).toMatchObject({ type: "run", label: "Building the page (life build)" });
    expect(describeStep("Bash", { command: "npx hyperframes render comp -q delivery" })).toMatchObject({ type: "render", label: "Rendering with HyperFrames" });
    expect(describeStep("Bash", { command: "npx hyperframes snapshot comp --at 1,2" })).toMatchObject({ type: "check", label: "Taking preview snapshots" });
    expect(describeStep("Bash", { command: "python transcribe.py /p --src work/voice.wav" })).toMatchObject({ type: "run", label: "Transcribing the voice" });
    expect(describeStep("Bash", { command: "ffmpeg -i a.mp4 b.mp4" })).toMatchObject({ type: "run", label: "Processing media with ffmpeg" });
    expect(describeStep("Bash", { command: "ls -la /tmp/x" })).toMatchObject({ type: "run", label: "Running: ls -la /tmp/x" });
    expect(describeStep("Bash", { command: "ls", description: "List the project" })).toMatchObject({ label: "List the project" });
  });

  it("moves the progress list on work done, not on reading or looking around", () => {
    const run = (command: string, description = "") => describeStep("Bash", { command, description });
    const steps = [
      describeStep("Read", { file_path: "/s/graphite/SKILL.md" }),
      run("ls -la raw; ls assets", "List project and render folders"),
      run('node "/s/graphite.mjs" doctor'),
      run("node lb.mjs words /p"),
      describeStep("Write", { file_path: "/p/comp/assets/plan.js" }),
      run("node lb.mjs matte /p 0-2"),
      run("node graphite.mjs build /p v"),
      run("node graphite.mjs snap /p v 1,2"),
      run("node graphite.mjs render /p v"),
      run("node lb.mjs sheet /p out/final.mp4"),
    ];
    expect(steps.map(progressStep)).toEqual([1, 1, 1, 2, 2, 3, 4, 4, 5, 6]);
    expect(["new", "voice", "draft", "build", "look", "final", "sheet"].map((c) => progressStep(run(`SL="node /s/slab.mjs"; $SL ${c} /p`)))).toEqual([1, 2, 2, 4, 4, 5, 6]);
    expect(styleCommand("node build.mjs /p")).toBeNull();
  });

  it("follows an agent that wraps the style's tool in a shell function, as the guide shows it", () => {
    const step = (command: string, description = "") => describeStep("Bash", { command: `SL() { node /s/slab/scripts/slab.mjs "$@"; }; ${command}`, description });
    expect(["SL fix . a=b", "SL pictures hub", "SL read .", "SL build . 2>&1 | tail -50", "SL look .", "SL final . 2>&1 | tail -15"].map((c) => progressStep(step(c)))).toEqual([2, 1, 2, 4, 4, 5]);
    const life = (command: string) => describeStep("Bash", { command: `LF() { node /s/life/scripts/life.mjs "$@"; }; ${command}` });
    expect(["LF voice .", "LF draft .", "LF build . | tail -30", "LF look .", "LF final ."].map((c) => progressStep(life(c)))).toEqual([2, 2, 4, 4, 5]);
    expect(step("SL final .", "Render final video with sound")).toMatchObject({ type: "render", label: "Render final video with sound" });
    expect(progressStep(step("SL kit logos \"build a page\""))).toBe(1);
    expect(progressStep(step("cat work/words.txt; echo build done"))).toBe(1);
    expect(progressStep(step("SL final . 2>&1 | tail -8 && SL sheet . | tail -2"))).toBe(5); // the render is what takes the time
  });

  it("follows an agent that chains the style's commands through a variable", () => {
    const L = 'V="/p/edit"; G="/s/graphite/scripts/graphite.mjs"\n';
    const step = (command: string, description: string) => describeStep("Bash", { command, description });
    const cut = step(`${L}node "$G" prep "$V" --take raw/take.mp4 --from 0 --to 22\nnode "$G" words "$V"`, "Cut the voice, time the words");
    const plan = step(`${L}cat > "$V/comp/assets/plan.js" <<'E'\n${"x".repeat(900)}\nE\nnode "$G" build "$V" v && node "$G" snap "$V" v 1,2`, "Write the plan, then build and snapshot");
    const final = step(`${L}node "$G" build "$V" v\nnode "$G" render "$V" v && node "$G" mix "$V" && node "$G" finish "$V" v`, "Render, mix and master");
    expect([cut, plan, final].map(progressStep)).toEqual([2, 4, 5]);
    expect(final).toMatchObject({ type: "render", label: "Render, mix and master" });
    expect(progressStep(step('LB="node /s/lb.mjs"; $LB matte . 0-3', "Start the cut-out"))).toBe(3);
    expect(progressStep(step('echo "$NAME" words; ls', "List files"))).toBe(1);
  });

  it("falls back to a readable name for unknown tools", () => {
    expect(describeStep("todowrite", {})).toMatchObject({ type: "plan", label: "Updating the to-do list" });
    expect(describeStep("Skill", { skill: "graphite" })).toMatchObject({ type: "skill", label: "Loading the graphite skill" });
    expect(describeStep("some_new_tool", {})).toMatchObject({ type: "run", label: "Some new tool" });
    expect(describeStep("", undefined)).toMatchObject({ label: "Working" });
  });

  it("never throws on odd input and keeps labels short", () => {
    expect(describeStep("bash", { command: "x".repeat(500) }).label.length).toBeLessThanOrEqual(96);
    expect(() => describeStep("read", "not-an-object")).not.toThrow();
    expect(() => describeStep("read", null)).not.toThrow();
  });
});

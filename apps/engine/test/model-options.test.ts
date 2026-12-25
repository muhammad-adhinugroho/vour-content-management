import { describe, expect, it } from "vitest";
import { modelArgs, parseFreeModels, requireFreeModel } from "@vcm/carousel-engine";
import { checkedSelection, groupGemini } from "../src/agents/models";

const rate = {input:0, output:0, cache:{read:0, write:0}};
const chat = {
  providerID:"opencode", type:"chat", id:"sample-free", modelID:"sample-free", name:"Sample",
  status:"active", enabled:true, cost:[rate], variants:[{id:"low"}],
  capabilities:{input:["text"]}, settings:{apiKey:"secret"},
};

describe("Model choices", () => {
  it("only accepts explicit free routes with zero prices across all bands", () => {
    const models = parseFreeModels({data:[
      chat,
      {...chat, id:"paid", modelID:"paid"},
      {...chat, enabled:false},
      {...chat, providerID:"other"},
      {...chat, cost:[]},
      {...chat, cost:[rate, {...rate, input:1}]},
      {...chat, cost:[{...rate,cache:{read:0,write:1}}]},
      {...chat, variants:[{id:"high",cost:[{...rate,output:5}]}]},
      {...chat, modelID:"paid"},
    ]});
    expect(models).toHaveLength(1);
    expect(JSON.stringify(models)).not.toContain("secret");
    expect(() => requireFreeModel("opencode/sample-free#low",models)).not.toThrow();
    for (const id of ["", "opencode/paid", "opencode/unknown-free", "opencode/sample-free#paid"]) {
      expect(() => requireFreeModel(id,models)).toThrow();
    }
    expect(() => requireFreeModel("opencode/sample-free",[])).toThrow();
  });

  it("translates the chosen variant to the provider's command", async () => {
    expect(modelArgs("opus#xhigh","claude")).toEqual(["--model","opus","--effort","xhigh"]);
    expect(modelArgs("test#high","local-codex")).toEqual(["--model","test","-c",'model_reasoning_effort="high"']);
    expect(modelArgs("opencode/sample-free#low","opencode")).toEqual(["--model","opencode/sample-free#low"]);
    await expect(checkedSelection("claude","haiku#max")).rejects.toThrow();
    expect(() => modelArgs("","local-opencode")).toThrow();
  });

  it("keeps real Antigravity IDs while grouping detected effort levels", () => {
    const rows = groupGemini("gemini-a-xhigh\tGemini A (XHigh)\ngemini-a-low\tGemini A (Low)\nother\tOther");
    expect(rows.map(m => m.name)).toEqual(["Gemini A","Other"]);
    expect(rows[0].variants.map(v => v.selection)).toEqual(["gemini-a-low","gemini-a-xhigh"]);
  });

  it("offers Opus 5.6 by its own name: the CLI's \"opus\" alias can mean an older model", async () => {
    const id = await checkedSelection("claude", "claude-opus-5-6#high");
    expect(modelArgs(id, "claude")).toEqual(["--model", "claude-opus-5-6", "--effort", "high"]);
  });
});

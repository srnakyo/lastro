import { describe, expect, it } from "bun:test";
import { projectConfigSchema, suggestTests } from "@lastro/shared";

const config = projectConfigSchema.parse({ project: "p", types: { ui: { tests: { levels: ["unit", "e2e"] } }, content: {} } });

describe("the tests Lastro suggests (REQ-T3D5V)", () => {
  it("suggests one line per criterion without a test, at a level its type still asks, with a name that links it", () => {
    const lines = suggestTests({ code: "REQ-K7Q2M", type: "ui", criteria: [{ code: "AC-1", tests: [] }, { code: "AC-2", tests: [] }] }, config);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toStartWith("AC-1: a unit test in ");
    expect(lines[0]).toEndWith('named "<what it checks> (REQ-K7Q2M AC-1)"');
    expect(lines[1]).toStartWith("AC-2: a e2e test in ");
  });

  it("names the level a type asks that no test covers yet, and nothing once every criterion and level is covered", () => {
    const unitOnly = { code: "REQ-K7Q2M", type: "ui", criteria: [{ code: "AC-1", tests: ["tests/unit/total.test.ts::sums"] }] };
    expect(suggestTests(unitOnly, config)).toEqual([expect.stringMatching(/^e2e: the ui type asks for one e2e test in .+, named after the criterion it checks$/)]);
    const both = { ...unitOnly, criteria: [{ code: "AC-1", tests: ["tests/unit/total.test.ts::sums", "tests/e2e/checkout.spec.ts::total"] }] };
    expect(suggestTests(both, config)).toEqual([]);
  });

  it("falls back to a unit test for a type that asks no level", () => {
    expect(suggestTests({ code: "REQ-K7Q2M", type: "content", criteria: [{ code: "AC-1", tests: [] }] }, config)[0]).toStartWith("AC-1: a unit test");
  });
});

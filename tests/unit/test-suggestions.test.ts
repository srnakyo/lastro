import { describe, expect, it } from "bun:test";
import { missingTests, projectConfigSchema, suggestTests } from "@lastro/shared";

const config = projectConfigSchema.parse({ project: "p", types: { ui: { tests: { levels: ["unit", "e2e"] } }, content: {} } });

describe("the tests Lastro suggests (REQ-T3D5V)", () => {
  it("suggests one line per criterion without a test, at a level its type still asks, with a name that links it", () => {
    const lines = suggestTests({ code: "REQ-K7Q2M", type: "ui", criteria: [{ code: "AC-1", tests: [] }, { code: "AC-2", tests: [] }] }, config);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toStartWith("AC-1: a unit test in ");
    expect(lines[0]).toContain('named "<what it checks> (REQ-K7Q2M AC-1)"');
    expect(lines[0]).toEndWith("(say where it shows: checks screen, rule or data)");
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

describe("criteria written as a script (REQ-S8CR1)", () => {
  const script = (checks: "screen" | "rule" | "data", tests: string[] = []) => ({
    code: "REQ-K7Q2M", type: "ui",
    criteria: [{ code: "AC-1", does: "open the invoice of 60 seats", shows: "the 8% discount line", checks, tests }],
  });

  it("says which test, where and with which name, from where the criterion shows", () => {
    const [line] = suggestTests(script("screen"), config);
    expect(line).toBe('AC-1 (screen): a browser test in tests/e2e/** named "the 8% discount line (REQ-K7Q2M AC-1)": do "open the invoice of 60 seats", expect "the 8% discount line"');
    expect(suggestTests(script("rule"), config)[0]).toStartWith("AC-1 (rule): a unit test in tests/unit/**");
    expect(suggestTests(script("data"), config)[0]).toStartWith("AC-1 (data): an integration test in tests/integration/**");
  });

  it("asks the criterion's level even when it has tests at another one, and nothing once it has one there", () => {
    const [line] = suggestTests(script("screen", ["tests/unit/total.test.ts::sums"]), config);
    expect(line).toEndWith("(its tests are not e2e tests)");
    expect(suggestTests(script("screen", ["tests/e2e/invoice.spec.ts::the 8% discount line (REQ-K7Q2M AC-1)"]), config)).toEqual([]);
  });

  it("does not ask the type's levels of a criterion that says where it shows", () => {
    const lines = suggestTests(script("rule", ["tests/unit/total.test.ts::sums"]), config);
    expect(lines).toEqual([]);
  });

  it("maps where it shows to the levels lastro.yml gives", () => {
    const custom = projectConfigSchema.parse({ project: "p", tests: { by_check: { screen: "e2e", rule: "unit", data: "unit" } } });
    expect(missingTests(script("data"), custom)).toEqual([{ criterion: "AC-1", level: "unit", hasTests: false }]);
  });
});

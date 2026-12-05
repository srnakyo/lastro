import { describe, expect, it } from "bun:test";
import { starterProjectConfig, type ProjectConfig } from "@lastro/shared";
import { loosenings } from "../../packages/core/src/projects/loosening";

/** A project as configured before 0.17: red first on, the stop held, the ui type asking unit and e2e tests. */
const base = () => {
  const c = starterProjectConfig("freight-app");
  c.tests.red_first = true;
  c.gate.block_agent_stop = true;
  type(c, "ui").tests.levels = ["unit", "e2e"];
  return c;
};
/** A type of the config, which the starter always has. */
function type(c: ProjectConfig, name: string) {
  const t = c.types[name];
  if (!t) throw new Error(`no type ${name}`);
  return t;
}
const change = (edit: (c: ProjectConfig) => void) => {
  const next = structuredClone(base());
  edit(next);
  return loosenings(base(), next);
};

describe("what a QA configuration change loosens, named in the audit", () => {
  it("names nothing for setting up and tightening: commands, conditions, flow stages, more levels, higher coverage", () => {
    expect(
      change((c) => {
        c.commands.unit = { run: "bun test --reporter=junit", report: { junit: "out/unit.xml" } };
        c.conditions.phone = { env: { E2E_VIEWPORT: "390x844" } };
        type(c, "ui").flow.push({ run: "e2e", conditions: ["phone"] });
        c.global_flow.push("lint");
        type(c, "calculation").tests.levels.push("integration");
        type(c, "behavior").tests.coverage = { functions: 100, lines: 95 };
        c.tests.levels.e2e = [...(c.tests.levels.e2e ?? []), "app/**/*.e2e.ts"];
        // Describing the repository: Go tests that hit the database are integration tests, and the entry point
        // runs in another process, out of the coverage report's reach.
        c.tests.levels.unit = (c.tests.levels.unit ?? []).filter((glob) => !glob.includes("_test.go"));
        c.tests.levels.integration = ["backend/**/*_test.go", ...(c.tests.levels.integration ?? [])];
        c.tests.coverage_exclude = ["backend/cmd/**", "front/**/*.config.*", "scripts/**"];
        c.gate.max_stop_blocks = 2;
      }),
    ).toEqual([]);
  });

  it("names every rule it would loosen", () => {
    expect(change((c) => { c.tests.red_first = false; c.tests.examples_in_tests = false; c.tests.coverage_report = undefined; })).toEqual([
      "tests.red_first off", "tests.examples_in_tests off", "tests.coverage_report removed",
    ]);
    expect(change((c) => { delete c.types.calculation; type(c, "ui").tests.levels = ["unit"]; type(c, "behavior").tests.coverage = { functions: 80 }; type(c, "ui").required = []; })).toEqual([
      "behavior coverage of functions from 100% to 80", "behavior coverage of lines from 90% to none", "type calculation removed", "ui no longer requires where", "ui no longer asks for e2e tests",
    ]);
    expect(change((c) => { c.gate.block_agent_stop = false; c.gate.max_stop_blocks = 9; c.gate.ci = "off"; })).toEqual([
      "gate.block_agent_stop off", "gate.max_stop_blocks raised", "gate.ci from required to off",
    ]);
  });

  it("counts removed stages and conditions", () => {
    const prev = structuredClone(base());
    prev.global_flow = ["lint"];
    type(prev, "ui").flow = [{ run: "e2e", conditions: ["phone"] }];
    prev.conditions.phone = { note: "390 px" };
    const next = structuredClone(prev);
    next.global_flow = [];
    type(next, "ui").flow = [];
    next.conditions = {};
    expect(loosenings(prev, next)).toEqual([
      "a stage of the ui flow removed",
      "a stage of the global flow removed",
      "condition phone removed",
    ]);
  });
});

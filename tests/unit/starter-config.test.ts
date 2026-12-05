import { describe, expect, it } from "bun:test";
import { starterProjectConfig } from "@lastro/shared";

describe("how a new project starts, in the dashboard and with lastro init", () => {
  it("asks each criterion's test by where it shows, no level per type, red first as advice, coverage measured (REQ-S8CR1)", () => {
    const config = starterProjectConfig("freight-app");
    expect(config.project).toBe("freight-app");
    expect(config.server?.project).toBe("freight-app");
    expect(config.tests).toMatchObject({ red_first: false, strict: false, examples_in_tests: true, coverage_report: "coverage/lcov.info", by_check: { screen: "e2e", rule: "unit", data: "integration" } });
    expect(Object.values(config.types).every((t) => t.tests.levels.length === 0)).toBe(true);
    expect(config.types.behavior?.tests.coverage).toEqual({ functions: 100, lines: 90 });
    expect(config.types.calculation?.tests.coverage).toEqual({ functions: 100, lines: 100 });
  });

  it("says a red gate while building and holds it at the merge (REQ-F4ST2)", () => {
    expect(starterProjectConfig("freight-app").gate).toMatchObject({ block_agent_stop: false, merge_branches: ["main", "master"] });
  });
});

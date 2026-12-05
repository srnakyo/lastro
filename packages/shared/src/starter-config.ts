import { projectConfigSchema, type ProjectConfig } from "./config";

/**
 * How every new project starts, whether a person creates it in the dashboard or `lastro init` does. Each
 * criterion says where it shows (screen, rule, data) and so the test it needs: a browser test, a unit test, an
 * integration test. Nothing asks a level per type, and red first is advice, not a rule: what holds a
 * requirement is a passing test for each criterion. Coverage of the touched files is measured and suggested.
 */
export function starterProjectConfig(key: string): ProjectConfig {
  return projectConfigSchema.parse({
    version: 1,
    project: key,
    language: "en",
    tests: { red_first: false, examples_in_tests: true, coverage_report: "coverage/lcov.info" },
    approval: { spec: ["dev"] },
    commands: {},
    conditions: {},
    types: {
      behavior: { required: ["where"], flow: [], tests: { coverage: { functions: 100, lines: 90 } } },
      calculation: { required: ["examples"], flow: [], tests: { coverage: { functions: 100, lines: 100 } } },
      // Screens are proven on screen: unit coverage does not measure them.
      ui: { required: ["where"], flow: [] },
    },
    global_flow: [],
    server: { project: key },
  });
}

import { TEST_QUALITY_STAGE, type ProjectConfig } from "@lastro/shared";
import type { FileCoverage } from "./lcov";
import { coverageFindings } from "./quality/coverage";
import { examplesFindings } from "./quality/examples";
import type { QualityTarget } from "./quality/target";

export { coverageFindings, readCoverage } from "./quality/coverage";
export { exampleNumbers, examplesFindings, hasNumber } from "./quality/examples";
export type { QualityTarget } from "./quality/target";

/** The test-quality stage of one requirement: the examples in its tests and the coverage of what it touches. */
export function qualityStage(cwd: string, config: ProjectConfig, target: QualityTarget, report: FileCoverage[] | null, measured = true) {
  const started = Date.now();
  // Coverage not measured in this run (tests.strict off, outside CI): nothing to say about it.
  const found = [...(config.tests.examples_in_tests ? examplesFindings(cwd, target) : []), ...(measured ? coverageFindings(config, target, report) : [])];
  // Not strict: what is missing is a suggestion (a warning), and the stage passes.
  const findings = config.tests.strict ? found : found.map((f) => ({ ...f, level: "warning" as const }));
  const failed = config.tests.strict && findings.length > 0;
  return {
    stage: TEST_QUALITY_STAGE,
    condition: null,
    command: null,
    exitCode: null,
    status: failed ? ("failed" as const) : ("passed" as const),
    durationMs: Date.now() - started,
    output: findings.length ? findings.map((f) => `${config.tests.strict ? "" : "suggestion: "}${f.file ? `${f.file}: ` : ""}${f.message}`).join("\n") : measured ? "examples and coverage as the type asks" : "examples as the type asks; coverage is measured in CI or with --coverage",
    env: {},
    results: [],
    findings,
  };
}

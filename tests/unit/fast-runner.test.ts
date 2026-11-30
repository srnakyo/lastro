import { describe, expect, it } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseLcov, qualityStage, selectionWarnings, verify } from "@lastro/runner";
import { projectConfigSchema } from "@lastro/shared";

/** Writes a report with a passing case for each file it is given, and what it was given. */
const RUNNER = `echo "files=$* coverage=$LASTRO_COVERAGE" >> calls.txt
out='<testsuites>'
for f in "$@"; do out="$out<testsuite name=\\"$f\\" file=\\"$f\\"><testcase name=\\"works\\"/></testsuite>"; done
echo "$out</testsuites>" > junit.xml
`;

const config = projectConfigSchema.parse({
  project: "p",
  commands: { unit: { run: "sh run.sh {files}", report: { junit: "junit.xml" } } },
  types: { calculation: { flow: ["unit"] } },
});

describe("the runner of a fast verify", () => {
  it("leaves the slow tests out of the command and reports them skipped, so their last pass stands", async () => {
    const dir = mkdtempSync(join(tmpdir(), "lastro-fast-"));
    writeFileSync(join(dir, "run.sh"), RUNNER);
    const req = { code: "REQ-A", type: "calculation", touches: [], tests: ["fast.test.ts::works", "load.test.ts::works"] };
    const report = await verify(dir, config, [req], "dev", { leaveOut: new Map([["load.test.ts::works", 45]]), coverage: false });
    expect(readFileSync(join(dir, "calls.txt"), "utf8")).toBe("files=fast.test.ts coverage=0\n");
    const results = report.stages[0]?.results ?? [];
    expect(results.map((r) => [r.ref, r.status])).toEqual([["fast.test.ts::works", "passed"], ["load.test.ts::works", "skipped"]]);
    expect(results[1]?.message).toBe("slow test (45 s): left out of this verify, its last pass stands; lastro verify --slow runs it");
  });

  it("does not run the command when every test it would run is slow, and still reports them", async () => {
    const dir = mkdtempSync(join(tmpdir(), "lastro-fast-"));
    writeFileSync(join(dir, "run.sh"), RUNNER);
    const req = { code: "REQ-A", type: "calculation", touches: [], tests: ["load.test.ts::works"] };
    const report = await verify(dir, config, [req], "dev", { leaveOut: new Map([["load.test.ts::works", 300]]), coverage: true });
    expect(report.stages[0]).toMatchObject({ status: "passed", command: null, results: [{ ref: "load.test.ts::works", status: "skipped" }] });
  });

  it("names the test commands that run more than the requirement's tests", () => {
    const withSuites = projectConfigSchema.parse({
      project: "p",
      commands: {
        all: { run: "go test ./...", report: { junit: "a.xml" } },
        folders: { run: "go test {dirs}", report: { junit: "b.xml" } },
        named: { run: "go test {dirs} -run '^({names})$'", report: { junit: "c.xml" } },
        lint: { run: "eslint ." },
      },
    });
    const warnings = selectionWarnings(withSuites, ["all", "folders", "named", "lint", "all"]);
    expect(warnings).toEqual([
      "commands.all runs every test of the project on each verify: give its run {files} or {names} (and {dirs}) so it runs only the requirement's tests",
      "commands.folders names folders ({dirs}) but not tests: every test in them runs; add {names} (go test -run '^({names})$') or {files}",
    ]);
  });

  it("checks no coverage when the run did not measure it", () => {
    const covered = projectConfigSchema.parse({ project: "p", types: { calculation: { flow: [], tests: { levels: [], coverage: { functions: 100 } } } } });
    const target = { code: "REQ-A", type: "calculation", touches: ["src/rate.ts"], testFiles: [] };
    const report = parseLcov("SF:src/rate.ts\nFNF:2\nFNH:1\nLF:4\nLH:2\nend_of_record\n");
    expect(qualityStage("/tmp", covered, target, report, false)).toMatchObject({ findings: [], output: "examples as the type asks; coverage is measured in CI or with --coverage" });
    expect(qualityStage("/tmp", covered, target, report).findings).toHaveLength(1);
  });
});

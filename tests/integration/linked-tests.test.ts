import { beforeEach, describe, expect, it } from "bun:test";
import { criteriaService, lifecycleService, overviewService, requirementsService, runsService, testsPage } from "@lastro/core";
import type { RunReportInput } from "@lastro/shared";
import { resetDatabase } from "../helpers/db";
import { agent, createBriefSource, createProject, discountRequirement } from "../helpers/fixtures";

beforeEach(resetDatabase);

const LINE = "tests/discount.test.ts::shows the 8% line for 60 seats";
const OLD = "tests/discount.test.ts::rounds the old way";
const STRAY = "tests/scratch.test.ts::a test no criterion ever had";

const result = (ref: string, status: "passed" | "failed") => {
  const [file = "", name = ""] = ref.split("::");
  return { ref, file, name, status, durationMs: 1, message: status === "failed" ? "expected 8, got 7" : null };
};

const run = (code: string): RunReportInput => ({
  trigger: "agent", commit: "abc1234", branch: "feat/discount", dirty: false, environment: {}, startedAt: new Date().toISOString(), durationMs: 10,
  trees: { [code]: "sha256:a" },
  stages: [{ requirement: code, stage: "unit", condition: null, command: "bun test", exitCode: 1, status: "failed", durationMs: 5, output: "", results: [result(LINE, "passed"), result(OLD, "failed"), result(STRAY, "failed")], findings: [] }],
});

describe("the project's test numbers count the tests a criterion links today", () => {
  it("leaves out a test no criterion links, and one taken out of its requirement, red or not", async () => {
    const { project, actor } = await createProject();
    const source = await createBriefSource(project.id, actor);
    const input = discountRequirement(source.code);
    const req = await requirementsService.create(project.id, actor, { ...input, criteria: [{ code: "AC-1", text: input.criteria[0]?.text ?? "", tests: [LINE, OLD] }] });
    await lifecycleService.start(project.id, agent, req.code, "feat/discount");
    await runsService.record(project.id, agent, run(req.code));

    const before = await overviewService.project(project.id);
    expect(before.tests).toMatchObject({ tests: 2, passed: 1, failed: 1 });

    await criteriaService.unlinkTest(project.id, actor, req.code, "AC-1", OLD);
    const after = await overviewService.project(project.id);
    expect(after.tests).toMatchObject({ tests: 1, passed: 1, failed: 0 });

    const page = await testsPage(project.id, { filter: "failing" });
    expect(page.counts).toMatchObject({ all: 3, passing: 1, failing: 0, orphan: 2 });
    const orphans = await testsPage(project.id, { filter: "orphan" });
    expect(orphans.items.map((t) => [t.ref, t.last])).toEqual([[OLD, "failed"], [STRAY, "failed"]]);
  });
});

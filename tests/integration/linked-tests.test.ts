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

const run = (code: string, results = [result(LINE, "passed"), result(OLD, "failed"), result(STRAY, "failed")], startedAt = new Date(), proof?: RunReportInput["proof"]): RunReportInput => ({
  trigger: "agent", commit: "abc1234", branch: "feat/discount", dirty: false, environment: {}, startedAt: startedAt.toISOString(), durationMs: 10, ...(proof ? { proof } : {}),
  trees: { [code]: "sha256:a" },
  stages: [{ requirement: code, stage: "unit", condition: null, command: "bun test", exitCode: 1, status: "failed", durationMs: 5, output: "", results, findings: [] }],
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

describe("each test keeps its latest result, so the numbers never rank the whole history", () => {
  it("takes the newest run's result, keeps it when an older run is sent later, and ignores a proof run", async () => {
    const { project, actor } = await createProject();
    const source = await createBriefSource(project.id, actor);
    const input = discountRequirement(source.code);
    const req = await requirementsService.create(project.id, actor, { ...input, criteria: [{ code: "AC-1", text: input.criteria[0]?.text ?? "", tests: [LINE] }] });
    await lifecycleService.start(project.id, agent, req.code, "feat/discount");
    const now = Date.now();
    const numbers = async () => (await overviewService.project(project.id)).tests;

    await runsService.record(project.id, agent, run(req.code, [result(LINE, "failed")], new Date(now - 60_000)));
    expect(await numbers()).toMatchObject({ tests: 1, passed: 0, failed: 1 });
    await runsService.record(project.id, agent, run(req.code, [result(LINE, "passed")], new Date(now)));
    expect(await numbers()).toMatchObject({ tests: 1, passed: 1, failed: 0 });

    // A run kept offline and sent after the newer one: older, it does not replace the latest result.
    await runsService.record(project.id, agent, run(req.code, [result(LINE, "failed")], new Date(now - 30_000)));
    expect(await numbers()).toMatchObject({ passed: 1, failed: 0 });
    // A proof run is nobody's evidence: it does not change the latest result either.
    await runsService.record(project.id, agent, run(req.code, [result(LINE, "failed")], new Date(now + 60_000), { requirement: req.code, criterion: "AC-1", at: "abc1234", without: [] }));
    expect(await numbers()).toMatchObject({ passed: 1, failed: 0 });
    expect((await testsPage(project.id, { filter: "all" })).items.map((t) => [t.ref, t.last])).toEqual([[LINE, "passed"]]);
  });
});

import { beforeEach, describe, expect, it } from "bun:test";
import { lifecycleService, requirementsService, runsService } from "@lastro/core";
import { database } from "@lastro/database";
import { projectConfigSchema, type RunReportInput } from "@lastro/shared";
import { resetDatabase } from "../helpers/db";
import { agent, createBriefSource, createProject, discountRequirement } from "../helpers/fixtures";

beforeEach(resetDatabase);

const DONE = "tests/discount.test.ts::60 seats";
const OTHER = "tests/annual.test.ts::annual plan";

type Status = "passed" | "failed" | "skipped";
const result = (ref: string, status: Status) => ({ ref, file: ref.split("::")[0] ?? ref, name: ref.split("::")[1] ?? ref, status, durationMs: 1, message: status === "failed" ? "boom" : null });

/** One run of the unit stage for `code`, with these results. */
const run = (code: string, results: ReturnType<typeof result>[], proof = false, commit = "abc1234"): RunReportInput => ({
  trigger: "agent", commit, branch: "main", dirty: false, environment: {}, startedAt: new Date().toISOString(), durationMs: 10,
  trees: { [code]: "sha256:a" },
  ...(proof ? { proof: { requirement: code, criterion: null, at: "0abc123" } } : {}),
  stages: [{ requirement: code, stage: "unit", condition: null, command: "bun test", exitCode: 0, status: "passed", durationMs: 5, output: "", results, findings: [] }],
});

/** A requirement verified on DONE, and another one being built on OTHER. */
async function setup() {
  const ctx = await createProject();
  const config = projectConfigSchema.parse({ project: "billing", commands: { unit: { run: "bun test" } }, types: { calculation: { required: [], flow: ["unit"] } } });
  await database().project.update({ where: { id: ctx.project.id }, data: { config } });
  const source = await createBriefSource(ctx.project.id, ctx.actor);
  const input = discountRequirement(source.code);
  const done = await requirementsService.create(ctx.project.id, ctx.actor, { ...input, criteria: [{ code: "AC-1", text: "8% at 60 seats", tests: [DONE] }] });
  const other = await requirementsService.create(ctx.project.id, ctx.actor, { ...input, title: "Annual plan", criteria: [{ code: "AC-1", text: "the annual plan too", tests: [OTHER] }] });
  for (const code of [done.code, other.code]) await lifecycleService.start(ctx.project.id, agent, code, null);
  await runsService.record(ctx.project.id, agent, run(done.code, [result(DONE, "passed")]));
  expect((await requirementsService.get(ctx.project.id, done.code)).status).toBe("verified");
  return { ...ctx, done: done.code, other: other.code };
}

describe("a test of a requirement already done that fails again", () => {
  it("takes that requirement back to building, even in another requirement's run, with the test and the run as the reason", async () => {
    const { project, done, other } = await setup();
    const res = await runsService.record(project.id, agent, run(other, [result(OTHER, "passed"), result(DONE, "failed")]));
    expect(res.reopened).toEqual([done]);
    const view = await requirementsService.get(project.id, done);
    expect(view.status).toBe("building");
    expect(view.history.at(-1)?.reason).toBe(`regression: AC-1 ${DONE} failed in run ${res.runId}`);
  });

  it("takes nothing back for a skipped test, nor for a proof run", async () => {
    const { project, done, other } = await setup();
    expect((await runsService.record(project.id, agent, run(other, [result(OTHER, "passed"), result(DONE, "skipped")]))).reopened).toEqual([]);
    expect((await runsService.record(project.id, agent, run(other, [result(DONE, "failed")], true))).reopened).toEqual([]);
    expect((await requirementsService.get(project.id, done)).status).toBe("verified");
  });
});

describe("a test only skipped in a run (a load test without its environment)", () => {
  it("keeps the gate on its latest real result, passed on an earlier commit", async () => {
    const { project, done } = await setup();
    const res = await runsService.record(project.id, agent, run(done, [result(DONE, "skipped")], false, "def5678"));
    expect(res.gates[done]?.pass).toBe(true);
    expect((await requirementsService.get(project.id, done)).status).toBe("verified");
  });
});

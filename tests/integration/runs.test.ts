import { beforeEach, describe, expect, it } from "bun:test";
import { criteriaService, decisionsService, glossaryService, incidentsService, lifecycleService, questionsService, requirementsService, runsService, sourcesService, testCatalog, verifyPlan } from "@lastro/core";
import { database } from "@lastro/database";
import { projectConfigSchema, type RunReportInput } from "@lastro/shared";
import { resetDatabase } from "../helpers/db";
import { agent, createBriefSource, createProject, discountRequirement, lockCriteria } from "../helpers/fixtures";

beforeEach(resetDatabase);

const TEST_REF = "tests/discount.test.ts::60 seats";

async function building(flow: unknown[] = ["unit"]) {
  const ctx = await createProject();
  const config = projectConfigSchema.parse({
    project: "billing",
    commands: { unit: { run: "bun test", report: { junit: "junit.xml" } } },
    types: { calculation: { required: [], flow } },
  });
  await database().project.update({ where: { id: ctx.project.id }, data: { config } });
  const source = await createBriefSource(ctx.project.id, ctx.actor, true);
  const input = discountRequirement(source.code);
  const req = await requirementsService.create(ctx.project.id, ctx.actor, { ...input, criteria: [{ code: "AC-1", text: input.criteria[0]?.text ?? "", tests: [TEST_REF] }] });
  await sourcesService.markFinal(ctx.project.id, ctx.actor, source.code).catch(() => undefined);
  await lifecycleService.approve(ctx.project.id, ctx.actor, req.code);
  await lifecycleService.start(ctx.project.id, agent, req.code, "feat/discount");
  return { ...ctx, code: req.code };
}

/** A run of one stage of the requirement that reports these tests, as a suite that runs every test does. */
function withResults(code: string, results: [string, "passed" | "failed"][]): RunReportInput {
  const r = report(code, "passed");
  const stage = r.stages[0];
  if (!stage) throw new Error("no stage");
  const result = ([ref, status]: [string, "passed" | "failed"]) => ({ ref, file: ref.split("::")[0] ?? ref, name: ref.split("::")[1] ?? ref, status, durationMs: 1, message: null });
  return { ...r, stages: [{ ...stage, status: results.some(([, s]) => s === "failed") ? "failed" : "passed", results: results.map(result) }] };
}

const report = (code: string, status: "passed" | "failed", tree = "sha256:a"): RunReportInput => ({
  trigger: "agent",
  commit: "abc1234",
  branch: "feat/discount",
  dirty: false,
  environment: { node: "v22" },
  startedAt: new Date().toISOString(),
  durationMs: 1200,
  trees: { [code]: tree },
  stages: [
    {
      requirement: code, stage: "unit", condition: null, command: "bun test", exitCode: status === "passed" ? 0 : 1, status, durationMs: 1100, output: "",
      results: [{ ref: TEST_REF, file: "tests/discount.test.ts", name: "60 seats", status, durationMs: 12, message: status === "failed" ? "expected 8%" : null }],
      findings: [],
    },
  ],
});

describe("runs and the gate", () => {
  it("moves building to verified only on a run where every stage and linked test passed", async () => {
    const { project, code } = await building();
    const failed = await runsService.record(project.id, agent, report(code, "failed"));
    expect(failed.gates[code]?.pass).toBe(false);
    expect(failed.gates[code]?.agentCanFix.join(" ")).toContain("unit failed");
    expect((await requirementsService.get(project.id, code)).status).toBe("building");

    const passed = await runsService.record(project.id, agent, report(code, "passed"));
    expect(passed.gates[code]?.pass).toBe(true);
    expect((await requirementsService.get(project.id, code)).status).toBe("verified");
  });

  it("sends verified back to building when the touched files change (stale evidence)", async () => {
    const { project, code } = await building();
    await runsService.record(project.id, agent, report(code, "passed", "sha256:a"));
    expect((await runsService.gate(project.id, { [code]: "sha256:a" })).pass).toBe(true);
    const stale = await runsService.gate(project.id, { [code]: "sha256:b" });
    expect(stale.pass).toBe(false);
    expect((await requirementsService.get(project.id, code)).status).toBe("building");
  });

  it("holds a manual stage until it is signed, by the agent after checking it as by a person", async () => {
    const { project, code } = await building(["unit", { check: "preview", manual: true, by: "client" }]);
    const run = await runsService.record(project.id, agent, report(code, "passed"));
    expect(run.gates[code]?.agentCanFix).toEqual(["manual stage preview not signed: check it, then lastro check <requirement> preview --pass --ref <where you checked>"]);
    expect(run.gates[code]?.askDev).toEqual([]);
    const signed = await runsService.signManual(project.id, agent, code, { stage: "preview", status: "passed", reference: "client's ok in the chat, msg 42" });
    expect(signed.pass).toBe(true);
    expect((await requirementsService.get(project.id, code)).status).toBe("verified");
  });

  it("builds the test catalog with flaky and orphan tests and compares a run with the previous one", async () => {
    const { project, code } = await building();
    const first = await runsService.record(project.id, agent, report(code, "failed"));
    const extra = report(code, "passed");
    extra.stages[0]?.results.push({ ref: "tests/other.test.ts::x", file: "tests/other.test.ts", name: "x", status: "passed", durationMs: 1, message: null });
    const second = await runsService.record(project.id, agent, extra);
    const catalog = await testCatalog(project.id);
    // Failed then passed with the same fingerprint of the bound files: nothing changed, so it is flaky.
    expect(catalog.find((t) => t.ref === TEST_REF)).toMatchObject({ flaky: true, orphan: false, last: "passed" });
    expect(catalog.find((t) => t.ref === "tests/other.test.ts::x")?.orphan).toBe(true);
    const detail = await runsService.get(project.id, second.runId);
    expect(detail.comparisons).toEqual([{ requirement: code, previousId: first.runId, previousCommit: "abc1234", newlyFailing: [], newlyPassing: [TEST_REF] }]);
  });
});

describe("gate rules beyond stages and tests", () => {
  it("fails naming a locked test whose file changed after it was sealed, until it is unlocked", async () => {
    const { project, actor, code } = await building();
    await lockCriteria(project.id, code);
    const sealed = { ...report(code, "passed"), testFiles: { "tests/discount.test.ts": "sha256:one" } };
    expect((await runsService.record(project.id, agent, sealed)).gates[code]?.pass).toBe(true);
    const edited = await runsService.gate(project.id, { [code]: "sha256:a" }, { testFiles: { "tests/discount.test.ts": "sha256:two" } });
    expect(edited.requirements[code]?.agentCanFix.join(" ")).toContain("locked test changed: tests/discount.test.ts (AC-1)");
    await criteriaService.unlock(project.id, actor, code);
    const after = await runsService.gate(project.id, { [code]: "sha256:a" }, { testFiles: { "tests/discount.test.ts": "sha256:two" } });
    expect(after.requirements[code]?.agentCanFix.join(" ")).not.toContain("locked test changed");
  });

  it("names the stale evidence with exactly that reason", async () => {
    const { project, code } = await building();
    await runsService.record(project.id, agent, report(code, "passed", "sha256:a"));
    await runsService.gate(project.id, { [code]: "sha256:b" });
    const view = await requirementsService.get(project.id, code);
    expect(view.history.at(-1)?.reason).toBe("stale evidence");
  });

  it("requires the invariant tests that run in the requirement's stages to pass", async () => {
    const { project, actor, code } = await building();
    await glossaryService.upsertInvariant(project.id, actor, { code: "INV-1", text: "Totals are never negative", testRefs: ["tests/totals.test.ts::never negative", "tests/other.test.ts::not in this suite"] });
    const base = report(code, "passed");
    const stage = base.stages[0];
    if (!stage) throw new Error("no stage");
    const failing = { ...base, stages: [{ ...stage, results: [...stage.results, { ref: "tests/totals.test.ts::never negative", file: "tests/totals.test.ts", name: "never negative", status: "failed" as const, durationMs: 1, message: "-1" }] }] };
    const result = await runsService.record(project.id, agent, failing);
    expect(result.gates[code]?.agentCanFix).toEqual(["invariant INV-1: tests/totals.test.ts::never negative failed"]);
  });

  it("requires the regression test of an incident on the requirement", async () => {
    const { project, actor, code } = await building();
    await runsService.record(project.id, agent, report(code, "passed"));
    const incident = await incidentsService.report(project.id, actor, { reported: "8% missing on the annual plan", requirement: code });
    await incidentsService.triage(project.id, actor, incident.code, { triage: "bug", cause: "implementation", billing: "fix", regressionTest: "tests/discount.test.ts::annual plan" });
    await lifecycleService.start(project.id, agent, code, null);
    const result = await runsService.record(project.id, agent, report(code, "passed"));
    expect(result.gates[code]?.agentCanFix).toEqual([`regression test of ${incident.code}: tests/discount.test.ts::annual plan not run`]);
  });

  it("puts the regression test of an incident in the verify plan, so the verify runs it and keeps its result", async () => {
    const { project, actor, code } = await building();
    const incident = await incidentsService.report(project.id, actor, { reported: "8% missing on the annual plan", requirement: code });
    const regression = "tests/annual.test.ts::annual plan (INC-1)";
    await incidentsService.triage(project.id, actor, incident.code, { triage: "bug", cause: "implementation", billing: "fix", regressionTest: regression });
    const planned = (await verifyPlan(project.id, code)).requirements.find((r) => r.code === code);
    expect(planned?.tests).toEqual([TEST_REF, regression].sort());
    expect(planned?.testFiles).toEqual(["tests/annual.test.ts", "tests/discount.test.ts"]);

    await lifecycleService.start(project.id, agent, code, null);
    const base = report(code, "passed");
    const stage = base.stages[0];
    if (!stage) throw new Error("no stage");
    const ran = { ...base, stages: [{ ...stage, results: [...stage.results, { ref: regression, file: "tests/annual.test.ts", name: "annual plan (INC-1)", status: "passed" as const, durationMs: 1, message: null }] }] };
    expect((await runsService.record(project.id, agent, ran)).gates[code]?.pass).toBe(true);
  });

  it("counts only results of the commit under evaluation for what is still building", async () => {
    const { project, code } = await building(["unit", { check: "preview", manual: true }]);
    await runsService.record(project.id, agent, report(code, "passed"));
    const other = await runsService.gate(project.id, {}, { commit: "def5678" });
    expect(other.requirements[code]?.agentCanFix).toContain("unit not run");
  });
});

describe("evidence per condition (REQ-8X1MF)", () => {
  it("stores each condition's run with its env and result", async () => {
    const { project, code } = await building([{ run: "unit", conditions: ["dark", "light"] }]);
    const base = report(code, "passed");
    const stage = base.stages[0];
    if (!stage) throw new Error("no stage");
    await runsService.record(project.id, agent, { ...base, stages: [{ ...stage, condition: "dark", env: { THEME: "dark" } }, { ...stage, condition: "light", env: { THEME: "light" }, status: "failed" }] });
    const stages = await database().runStage.findMany({ where: { requirement: { code } }, orderBy: { condition: "asc" }, select: { condition: true, env: true, status: true } });
    expect(stages).toEqual([{ condition: "dark", env: { THEME: "dark" }, status: "passed" }, { condition: "light", env: { THEME: "light" }, status: "failed" }]);
  });
});

describe("flaky tests (REQ-Q3W6Z)", () => {
  it("flags a test that failed and passed on two commits when its files did not change, and not when they did", async () => {
    const { project, code } = await building();
    await runsService.record(project.id, agent, { ...report(code, "failed", "sha256:same"), commit: "1111111" });
    await runsService.record(project.id, agent, { ...report(code, "passed", "sha256:same"), commit: "2222222" });
    expect((await testCatalog(project.id)).find((t) => t.ref === TEST_REF)?.flaky).toBe(true);
    await resetDatabase();
    const again = await building();
    await runsService.record(again.project.id, agent, { ...report(again.code, "failed", "sha256:before"), commit: "1111111" });
    await runsService.record(again.project.id, agent, { ...report(again.code, "passed", "sha256:after"), commit: "2222222" });
    expect((await testCatalog(again.project.id)).find((t) => t.ref === TEST_REF)?.flaky).toBe(false);
  });
});

describe("automatic checks and run comparison", () => {
  it("passes the examples check only when every example of the requester has a passing linked test", async () => {
    const { project, code } = await building(["unit", { check: "examples" }]);
    const result = await runsService.record(project.id, agent, report(code, "passed"));
    expect(result.gates[code]?.pass).toBe(true);
  });

  it("holds a check Lastro does not know as a configuration to fix, instead of passing it silently", async () => {
    const unknown = await building(["unit", { check: "screenshot_diff" }]);
    const held = await runsService.record(unknown.project.id, agent, report(unknown.code, "passed"));
    expect(held.gates[unknown.code]?.agentCanFix).toEqual(["check screenshot_diff has no automatic implementation: make it manual (signed) or a command"]);
  });

  it("lists the tests that started failing and those passing again in separate lists (REQ-S9A2B)", async () => {
    const { project, code } = await building();
    const two = (a: "passed" | "failed", b: "passed" | "failed") => withResults(code, [[TEST_REF, a], ["tests/discount.test.ts::annual plan", b]]);
    await runsService.record(project.id, agent, two("passed", "failed"));
    const second = await runsService.record(project.id, agent, two("failed", "passed"));
    const detail = await runsService.get(project.id, second.runId);
    expect(detail.comparisons[0]).toMatchObject({ newlyFailing: [TEST_REF], newlyPassing: ["tests/discount.test.ts::annual plan"] });
  });

  it("leaves out of a requirement's comparison a test that only another requirement links (REQ-S9A2B)", async () => {
    const { project, actor, code } = await building();
    const source = await database().source.findFirstOrThrow({ where: { projectId: project.id } });
    const input = discountRequirement(source.code);
    const other = "tests/discount.test.ts::annual plan";
    await requirementsService.create(project.id, actor, { ...input, criteria: [{ code: "AC-1", text: input.criteria[0]?.text ?? "", tests: [other] }] });
    await runsService.record(project.id, agent, withResults(code, [[TEST_REF, "passed"], [other, "passed"]]));
    const second = await runsService.record(project.id, agent, withResults(code, [[TEST_REF, "passed"], [other, "failed"]]));
    const detail = await runsService.get(project.id, second.runId);
    expect(detail.comparisons[0]).toMatchObject({ requirement: code, newlyFailing: [], newlyPassing: [] });
  });
});

describe("tests under several conditions", () => {
  it("passes a test that passed under one condition and was skipped where it does not apply", async () => {
    const { project, code } = await building([{ run: "unit", conditions: ["desktop", "phone"] }]);
    const base = report(code, "passed");
    const stage = base.stages[0];
    const passed = stage?.results[0];
    if (!stage || !passed) throw new Error("no stage");
    const result = await runsService.record(project.id, agent, {
      ...base,
      stages: [{ ...stage, condition: "desktop" }, { ...stage, condition: "phone", results: [{ ...passed, status: "skipped" }] }],
    });
    expect(result.gates[code]?.pass).toBe(true);
  });
});

describe("what holds the gate besides tests", () => {
  it("holds a requirement whose decision was overturned, for the agent to rebuild", async () => {
    const { project, actor, code } = await building();
    const decision = await decisionsService.record(project.id, actor, { kind: "decision", text: "M-2 only", decidedBy: "dev", requirements: [code] });
    await decisionsService.overturn(project.id, actor, decision.code, "client changed their mind");
    const held = await runsService.record(project.id, agent, report(code, "passed"));
    expect(held.gates[code]?.agentCanFix).toEqual([`decision_overturned ${decision.code}: rebuild on the decision that replaces it, then name it with lastro decision overturn ${decision.code} --by <DEC> --reason <why>`]);
    expect(held.gates[code]?.askDev).toEqual([]);
  });

  it("asks the dev only a blocking question: everything else is the agent's to fix", async () => {
    const { project, code } = await building();
    const question = await questionsService.ask(project.id, agent, { text: "Per tenant or per chip?", blocks: true, askedTo: "dev", requirements: [code] });
    const held = await runsService.record(project.id, agent, report(code, "passed"));
    expect(held.gates[code]?.askDev).toEqual([`open_question ${question.code}`]);
    expect(held.gates[code]?.pass).toBe(false);
  });

  it("names each finding of a failing stage with its file, line and rule", async () => {
    const { project, code } = await building();
    const run = report(code, "failed");
    const stage = run.stages[0];
    if (!stage) throw new Error("the report has a stage");
    stage.findings = [{ tool: "eslint", level: "error", file: "src/discount.ts", line: 12, ruleId: "no-var", message: "Unexpected var" }, { tool: "eslint", level: "error", file: null, line: null, ruleId: "custom", message: "Something else" }];
    const result = await runsService.record(project.id, agent, run);
    expect(result.gates[code]?.agentCanFix).toContain("unit: src/discount.ts:12 no-var Unexpected var");
    expect(result.gates[code]?.agentCanFix).toContain("unit: ? custom Something else");
  });
});

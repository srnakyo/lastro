import { beforeEach, describe, expect, it } from "bun:test";
import { deliveriesService, lifecycleService, requirementsService, runsService, verifyPlan } from "@lastro/core";
import { database } from "@lastro/database";
import { projectConfigSchema, type RunReportInput } from "@lastro/shared";
import { resetDatabase } from "../helpers/db";
import { agent, createBriefSource, createProject, discountRequirement } from "../helpers/fixtures";

beforeEach(resetDatabase);

const TEST = "tests/e2e/invoice.spec.ts::the 8% discount line (REQ-AAAAA AC-1)";

/** A project with one approved requirement whose criterion is a script, ready to be delivered. */
async function ready() {
  const ctx = await createProject();
  const config = projectConfigSchema.parse({ project: "billing", commands: { e2e: { run: "bunx playwright test", report: { junit: "junit.xml" } } }, types: { calculation: { required: [], flow: ["e2e"] } } });
  await database().project.update({ where: { id: ctx.project.id }, data: { config } });
  const source = await createBriefSource(ctx.project.id, ctx.actor, true);
  const input = discountRequirement(source.code);
  const req = await requirementsService.create(ctx.project.id, ctx.actor, {
    ...input,
    criteria: [{ code: "AC-1", does: "open the annual invoice of 60 seats", shows: "the 8% discount line", checks: "screen", tests: [TEST] }],
  });
  return { ...ctx, code: req.code };
}

const report = (code: string, status: "passed" | "failed", review = false): RunReportInput => ({
  trigger: "agent", commit: "abc1234", branch: "feat/discount", dirty: false, environment: {}, startedAt: new Date().toISOString(), durationMs: 10, trees: { [code]: "sha256:a" }, review,
  stages: [{ requirement: code, stage: "e2e", condition: null, command: "bunx playwright test", exitCode: status === "passed" ? 0 : 1, status, durationMs: 9, output: "", results: [{ ref: TEST, file: "tests/e2e/invoice.spec.ts", name: "the 8% discount line (REQ-AAAAA AC-1)", status, durationMs: 5, message: null }], findings: [] }],
});

const ANSWERS = [
  { question: "problem", answer: "Annual customers do not see their discount and call support." },
  { question: "scope", answer: "The invoice screen; not the PDF." },
  { question: "rules", answer: "8% above 50 seats." },
  { question: "trust", answer: "Only the account owner sees invoices." },
  { question: "size", answer: "One screen, one rule." },
] as const;

type View = Awaited<ReturnType<typeof deliveriesService.get>>;

/** From a new delivery to its build: the scope answered, the criteria approved, one wave planned. */
async function scopeToBuild(p: string, code: string): Promise<View> {
  let d = await deliveriesService.create(p, agent, { title: "Discount on the annual invoice", goal: "Customers see their discount", requirements: [code] });
  expect(d).toMatchObject({ stage: "scope", loop: 1, ready: false });
  expect(d.missing.map((m) => m.key)).toEqual(["scope.problem", "scope.scope", "scope.rules", "scope.trust", "scope.size"]);
  await expect(deliveriesService.next(p, agent, d.code)).rejects.toMatchObject({ code: "BLOCKED" });

  for (const a of ANSWERS) d = await deliveriesService.answer(p, agent, d.code, a);
  expect(d.ready).toBe(true);
  d = await deliveriesService.next(p, agent, d.code);
  expect(d.stage).toBe("requirements");
  d = await deliveriesService.next(p, agent, d.code);
  expect(d.stage).toBe("plan");
  d = await deliveriesService.plan(p, agent, d.code, { waves: [[code]] });
  d = await deliveriesService.next(p, agent, d.code);
  expect(d).toMatchObject({ stage: "build", now: { stage: "build", wave: 1, items: [code] }, waves: [{ wave: 1, items: [code], built: 0, total: 1 }] });
  return d;
}

/** The local test fails a step: the next loop starts from the plan, and the work goes back to building. */
async function failedLocalTest(p: string, d: View, code: string): Promise<View> {
  await lifecycleService.start(p, agent, code, null);
  await runsService.record(p, agent, report(code, "passed"));
  d = await deliveriesService.get(p, d.code);
  expect(d.ready).toBe(true);
  d = await deliveriesService.next(p, agent, d.code);
  expect(d.stage).toBe("local_test");
  expect(d.script).toEqual([expect.objectContaining({ requirement: code, criterion: "AC-1", does: "open the annual invoice of 60 seats", shows: "the 8% discount line", checks: "screen", local: null })]);

  d = await deliveriesService.check(p, { type: "user", id: "dev" }, d.code, { requirement: code, criterion: "AC-1", passed: false, note: "no line on the annual plan" });
  expect(d.rejected).toBe(true);
  d = await deliveriesService.next(p, agent, d.code);
  expect(d).toMatchObject({ stage: "plan", loop: 2 });
  expect((await requirementsService.get(p, code)).status).toBe("building");
  expect(d.script[0]?.local).toBeNull();
  return d;
}

/** Loop 2 built and checked, reviewed, merged (delivered and locked), then checked in production: done. */
async function secondLoopToDone(p: string, d: View, code: string): Promise<View> {
  d = await deliveriesService.next(p, agent, d.code);
  await runsService.record(p, agent, report(code, "passed"));
  d = await deliveriesService.next(p, agent, d.code);
  d = await deliveriesService.check(p, agent, d.code, { requirement: code, criterion: "AC-1", passed: true, via: TEST });
  d = await deliveriesService.next(p, agent, d.code);
  expect(d.stage).toBe("review");
  expect(d.missing.map((m) => m.key)).toEqual(["review.run", "review.verdict"]);

  await runsService.record(p, agent, report(code, "passed", true));
  d = await deliveriesService.verdict(p, agent, d.code, { approved: true, note: "reads well", commit: "abc1234" });
  expect(d.ready).toBe(true);
  d = await deliveriesService.next(p, agent, d.code);
  expect(d.stage).toBe("merge");
  d = await deliveriesService.next(p, agent, d.code, { commit: "abc1234", reference: "PR #12" });
  expect(d.stage).toBe("production");
  const delivered = await requirementsService.get(p, code);
  expect(delivered.status).toBe("delivered");
  expect(delivered.criteria.every((c) => c.lockedHash?.startsWith("sha256:"))).toBe(true);

  d = await deliveriesService.checkAll(p, agent, d.code, { via: "smoke test" });
  return deliveriesService.next(p, agent, d.code);
}

describe("a delivery, stage by stage and loop by loop (REQ-D3PV1)", () => {
  it("goes from the scope to production, opening a new loop when the local test fails, and the merge delivers and locks", async () => {
    const { project, code } = await ready();
    const p = project.id;
    const built = await scopeToBuild(p, code);
    const loop2 = await failedLocalTest(p, built, code);
    const d = await secondLoopToDone(p, loop2, code);
    expect(d.stage).toBe("done");
    expect(d.closedAt).not.toBeNull();
    expect(d.events.map((e) => e.kind)).toContain("merged");
    expect(await database().auditEvent.count({ where: { projectId: p, action: "delivery.loop" } })).toBe(1);
  });

  it("opens the next loop when the review asks for changes, sending the requirements back to building", async () => {
    const { project, code } = await ready();
    const p = project.id;
    let d = await deliveriesService.create(p, agent, { title: "Discount", requirements: [code], answers: ANSWERS.map((a) => ({ ...a })) });
    for (let i = 0; i < 2; i++) d = await deliveriesService.next(p, agent, d.code);
    await deliveriesService.plan(p, agent, d.code, { waves: [[code]] });
    await lifecycleService.start(p, agent, code, null);
    await runsService.record(p, agent, report(code, "passed"));
    await database().delivery.update({ where: { projectId_code: { projectId: p, code: d.code } }, data: { stage: "review" } });
    d = await deliveriesService.verdict(p, agent, d.code, { approved: false, note: "the total ignores taxes" });
    expect(d.rejected).toBe(true);
    d = await deliveriesService.next(p, agent, d.code);
    expect(d).toMatchObject({ stage: "plan", loop: 2 });
    expect((await requirementsService.get(p, code)).status).toBe("building");
  });

  it("goes back with a reason, and refuses a check outside the test stages", async () => {
    const { project, code } = await ready();
    const p = project.id;
    let d = await deliveriesService.create(p, agent, { title: "Discount", requirements: [code], answers: ANSWERS.map((a) => ({ ...a })) });
    await expect(deliveriesService.check(p, agent, d.code, { requirement: code, criterion: "AC-1", passed: true })).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
    d = await deliveriesService.next(p, agent, d.code);
    d = await deliveriesService.back(p, agent, d.code, { reason: "the scope changed" });
    expect(d).toMatchObject({ stage: "scope", loop: 1 });
    await expect(deliveriesService.back(p, agent, d.code, { reason: "x", to: "build" })).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
  });

  it("adds and takes out requirements, refuses one unknown or dropped, plans only its own, and orders the board", async () => {
    const { project, actor, code } = await ready();
    const p = project.id;
    const first = await deliveriesService.create(p, agent, { title: "Discount" });
    await deliveriesService.items(p, agent, first.code, { add: [code] });
    // Adding it again changes nothing.
    let d = await deliveriesService.items(p, agent, first.code, { add: [code] });
    expect(d.items.map((i) => i.code)).toEqual([code]);
    await expect(deliveriesService.items(p, agent, first.code, { add: ["REQ-ZZZZZ"] })).rejects.toMatchObject({ code: "NOT_FOUND" });

    const source = await createBriefSource(p, actor, true);
    const other = await requirementsService.create(p, actor, { ...discountRequirement(source.code), title: "Discount on the e-mail" });
    await lifecycleService.drop(p, actor, other.code, "the e-mail is out of scope");
    await expect(deliveriesService.items(p, agent, first.code, { add: [other.code] })).rejects.toMatchObject({ code: "VALIDATION", message: expect.stringContaining("was dropped") });
    await expect(deliveriesService.plan(p, agent, first.code, { waves: [[code, "REQ-ZZZZZ"]] })).rejects.toMatchObject({ code: "VALIDATION", message: expect.stringContaining("is not in") });

    d = await deliveriesService.items(p, agent, first.code, { remove: [code] });
    expect(d.items).toEqual([]);
    expect(d.events.map((e) => e.kind)).toContain("items");

    const second = await deliveriesService.create(p, agent, { title: "Invoice e-mail" });
    await deliveriesService.reorder(p, [second.code, first.code]);
    expect((await deliveriesService.list(p, { open: true })).map((x) => x.code)).toEqual([second.code, first.code]);
  });

  it("lists open deliveries first, each with its stage and what it misses", async () => {
    const { project, code } = await ready();
    const first = await deliveriesService.create(project.id, agent, { title: "One", requirements: [code] });
    await deliveriesService.create(project.id, agent, { title: "Two" });
    const list = await deliveriesService.list(project.id, { open: true });
    expect(list.map((d) => d.title)).toEqual(["One", "Two"]);
    expect(list[0]).toMatchObject({ code: first.code, stage: "scope", stages: expect.any(Array) });
    expect(list[0]).not.toHaveProperty("script");
  });

  it("holds the agent's stop only for requirements whose delivery is in review or merge", async () => {
    const { project, code } = await ready();
    const d = await deliveriesService.create(project.id, agent, { title: "Discount", requirements: [code] });
    expect((await verifyPlan(project.id)).mergeHolds).toEqual([]);
    await database().delivery.update({ where: { projectId_code: { projectId: project.id, code: d.code } }, data: { stage: "merge" } });
    expect((await verifyPlan(project.id)).mergeHolds).toEqual([code]);
  });
});

import { expect } from "bun:test";
import { deliveriesService, lifecycleService, requirementsService, runsService } from "@lastro/core";
import { database } from "@lastro/database";
import { projectConfigSchema, type RunReportInput } from "@lastro/shared";
import { agent, createBriefSource, createProject, discountRequirement } from "./fixtures";

export const TEST = "tests/e2e/invoice.spec.ts::the 8% discount line (REQ-AAAAA AC-1)";

/** A project with one approved requirement whose criterion is a script, ready to be delivered. */
export async function ready(extra: { app?: Record<string, string>; where?: string } = {}) {
  const ctx = await createProject();
  const config = projectConfigSchema.parse({ project: "billing", commands: { e2e: { run: "bunx playwright test", report: { junit: "junit.xml" } } }, types: { calculation: { required: [], flow: ["e2e"] } }, ...(extra.app ? { app: extra.app } : {}) });
  await database().project.update({ where: { id: ctx.project.id }, data: { config } });
  const source = await createBriefSource(ctx.project.id, ctx.actor, true);
  const input = discountRequirement(source.code);
  const req = await requirementsService.create(ctx.project.id, ctx.actor, {
    ...input,
    ...(extra.where ? { where: extra.where } : {}),
    criteria: [{ code: "AC-1", does: "open the annual invoice of 60 seats", shows: "the 8% discount line", checks: "screen", tests: [TEST] }],
  });
  return { ...ctx, code: req.code };
}

export const report = (code: string, status: "passed" | "failed", review = false): RunReportInput => ({
  trigger: "agent", commit: "abc1234", branch: "feat/discount", dirty: false, environment: {}, startedAt: new Date().toISOString(), durationMs: 10, trees: { [code]: "sha256:a" }, review,
  stages: [{ requirement: code, stage: "e2e", condition: null, command: "bunx playwright test", exitCode: status === "passed" ? 0 : 1, status, durationMs: 9, output: "", results: [{ ref: TEST, file: "tests/e2e/invoice.spec.ts", name: "the 8% discount line (REQ-AAAAA AC-1)", status, durationMs: 5, message: null }], findings: [] }],
});

export const ANSWERS = [
  { question: "problem", answer: "Annual customers do not see their discount and call support." },
  { question: "scope", answer: "The invoice screen; not the PDF." },
  { question: "rules", answer: "8% above 50 seats." },
  { question: "trust", answer: "Only the account owner sees invoices." },
  { question: "size", answer: "One screen, one rule." },
] as const;

export type View = Awaited<ReturnType<typeof deliveriesService.get>>;

/** From a new delivery to its build: the scope answered, the criteria approved, one wave planned. */
export async function scopeToBuild(p: string, code: string): Promise<View> {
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

/** From the build to the merge: built, checked on the local build, reviewed at a commit and approved. */
export async function buildToMerge(p: string, d: View, code: string, commit = "abc1234"): Promise<View> {
  await lifecycleService.start(p, agent, code, null);
  await runsService.record(p, agent, report(code, "passed"));
  d = await deliveriesService.next(p, agent, d.code);
  d = await deliveriesService.check(p, agent, d.code, { requirement: code, criterion: "AC-1", passed: true, via: TEST });
  d = await deliveriesService.next(p, agent, d.code);
  await runsService.record(p, agent, report(code, "passed", true));
  d = await deliveriesService.verdict(p, agent, d.code, { approved: true, note: "reads well", commit });
  d = await deliveriesService.next(p, agent, d.code);
  expect(d.stage).toBe("merge");
  return d;
}

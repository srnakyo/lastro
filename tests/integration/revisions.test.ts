import { beforeEach, describe, expect, it } from "bun:test";
import { criteriaService, lifecycleService, requirementsService, runsService } from "@lastro/core";
import { database } from "@lastro/database";
import { projectConfigSchema, type RunReportInput } from "@lastro/shared";
import { resetDatabase } from "../helpers/db";
import { agent, createBriefSource, createProject, deliver, discountRequirement } from "../helpers/fixtures";

beforeEach(resetDatabase);

const TEST = "tests/discount.test.ts::60 seats";

async function approved() {
  const ctx = await createProject();
  const config = projectConfigSchema.parse({ project: "billing", commands: { unit: { run: "bun test", report: { junit: "junit.xml" } } }, types: { calculation: { required: [], flow: ["unit"] } } });
  await database().project.update({ where: { id: ctx.project.id }, data: { config } });
  const source = await createBriefSource(ctx.project.id, ctx.actor, true);
  const input = discountRequirement(source.code);
  const req = await requirementsService.create(ctx.project.id, ctx.actor, { ...input, criteria: [{ code: "AC-1", text: "Given 60 seats, the invoice shows 8%.", tests: [TEST] }] });
  return { ...ctx, code: req.code };
}

const passing = (code: string): RunReportInput => ({
  trigger: "agent", commit: "abc", branch: "feat", dirty: false, environment: {}, startedAt: new Date().toISOString(), durationMs: 5, trees: { [code]: "sha256:a" },
  stages: [{ requirement: code, stage: "unit", condition: null, command: "bun test", exitCode: 0, status: "passed", durationMs: 4, output: "", results: [{ ref: TEST, file: "tests/discount.test.ts", name: "60 seats", status: "passed", durationMs: 1, message: null }], findings: [] }],
});

const changeCriterion = (text: string, reason?: string) => ({ criteria: [{ code: "AC-1", text, tests: [TEST] }], ...(reason ? { reason } : {}) });

describe("changing a requirement is a revision, not an unlock (REQ-R3V1S)", () => {
  it("approves without locking, and records when it was approved", async () => {
    const { project, code } = await approved();
    const view = await requirementsService.get(project.id, code);
    expect(view.status).toBe("approved");
    expect(view.criteria.every((c) => c.lockedHash === null && c.approvedAt !== null)).toBe(true);
    expect(view.hallmark.acceptance).toBe("ok");
  });

  it("quotes another passage of the source as a revision, the old quote kept in it", async () => {
    const { project, code } = await approved();
    const before = await requirementsService.get(project.id, code);
    const source = before.citations[0]?.source.code ?? "";
    const after = await requirementsService.update(project.id, agent, code, {
      citations: [{ source, anchor: "@brief.md#volume-discount", quote: "Above 50 seats the discount is 8%." }],
      reason: "the rule is in the second line",
    });
    expect(after.status).toBe("approved");
    expect(after.citations.map((c) => c.quote)).toEqual(["Above 50 seats the discount is 8%."]);
    const { revisions } = await requirementsService.get(project.id, code);
    expect(revisions).toEqual([expect.objectContaining({ number: 2, reason: "the rule is in the second line", changes: ["citations"] })]);
    expect(JSON.stringify(revisions[0]?.before)).toContain("including the annual plan");
  });

  it("keeps an approved or building requirement where it is, as a revision with its reason and what it was", async () => {
    const { project, code } = await approved();
    await lifecycleService.start(project.id, agent, code, null);
    const changed = await requirementsService.update(project.id, agent, code, changeCriterion("Given 60 seats, the invoice shows an 8% line under the total.", "the requester wants it under the total"));
    expect(changed.status).toBe("building");
    expect(changed.revision).toBe(2);
    const view = await requirementsService.get(project.id, code);
    expect(view.revisions).toEqual([expect.objectContaining({ number: 2, reason: "the requester wants it under the total", changes: ["criteria"], fromStatus: "building", actorType: "agent" })]);
    expect((view.revisions[0]?.before as { criteria: { text: string }[] }).criteria[0]?.text).toBe("Given 60 seats, the invoice shows 8%.");
    expect(view.criteria[0]?.approvedAt).not.toBeNull();
  });

  it("sends a verified requirement back to building, and a delivered one unlocked", async () => {
    const { project, code } = await approved();
    await lifecycleService.start(project.id, agent, code, null);
    await runsService.record(project.id, agent, passing(code));
    expect((await requirementsService.get(project.id, code)).status).toBe("verified");
    await requirementsService.update(project.id, agent, code, changeCriterion("Given 61 seats, the invoice shows 8%.", "61 seats too"));
    expect((await requirementsService.get(project.id, code)).status).toBe("building");

    await runsService.record(project.id, agent, passing(code));
    await deliver(project.id, code);
    expect((await requirementsService.get(project.id, code)).criteria[0]?.lockedHash).not.toBeNull();
    const reopened = await requirementsService.update(project.id, agent, code, changeCriterion("Given 62 seats, the invoice shows 8%.", "62 seats"));
    expect(reopened.status).toBe("building");
    expect(reopened.criteria[0]?.lockedHash).toBeNull();
    expect(reopened.revision).toBe(3);
  });

  it("is not a revision while the spec is still written, and nothing for an unlock before delivery", async () => {
    const ctx = await createProject();
    const source = await createBriefSource(ctx.project.id, ctx.actor);
    const input = discountRequirement(source.code);
    const req = await requirementsService.create(ctx.project.id, ctx.actor, { ...input, criteria: [{ code: "AC-1", text: "Given 60 seats, 8%." }] });
    expect(req.status).toBe("specified");
    const changed = await requirementsService.update(ctx.project.id, agent, req.code, { criteria: [{ code: "AC-1", text: "Given 61 seats, 8%." }] });
    expect(changed.revision).toBe(1);
    expect(await criteriaService.unlock(ctx.project.id, agent, req.code)).toEqual({ revision: null });
  });

  it("opens a revision of a delivered requirement on unlock", async () => {
    const { project, code } = await approved();
    await lifecycleService.start(project.id, agent, code, null);
    await runsService.record(project.id, agent, passing(code));
    await deliver(project.id, code);
    expect(await criteriaService.unlock(project.id, agent, code, "the requester changed the rule")).toEqual({ revision: 2 });
    const view = await requirementsService.get(project.id, code);
    expect(view.status).toBe("building");
    expect(view.criteria[0]?.lockedHash).toBeNull();
  });

  it("writes a criterion from its script when it has no text, and refuses one with neither", async () => {
    const ctx = await createProject();
    const source = await createBriefSource(ctx.project.id, ctx.actor);
    const input = discountRequirement(source.code);
    const req = await requirementsService.create(ctx.project.id, ctx.actor, { ...input, criteria: [{ code: "AC-1", does: "open the invoice of 60 seats", shows: "the 8% line", checks: "screen" }] });
    expect(req.criteria[0]).toMatchObject({ text: "open the invoice of 60 seats → the 8% line", does: "open the invoice of 60 seats", shows: "the 8% line", checks: "screen" });
    await expect(requirementsService.update(ctx.project.id, agent, req.code, { criteria: [{ code: "AC-1", does: "only this" }] })).rejects.toMatchObject({ code: "VALIDATION" });
  });
});

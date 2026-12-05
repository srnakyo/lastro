import { beforeEach, describe, expect, it } from "bun:test";
import { criteriaService, lifecycleService, requirementsService, sourcesService } from "@lastro/core";
import { criterionHash } from "@lastro/shared";
import { database } from "@lastro/database";
import { resetDatabase } from "../helpers/db";
import { agent, createBriefSource, createProject, deliver, discountRequirement } from "../helpers/fixtures";

beforeEach(resetDatabase);

/** A complete requirement on a draft source: Lastro approves it by itself as it is created. */
async function specified(tests?: string[]) {
  const ctx = await createProject();
  const source = await createBriefSource(ctx.project.id, ctx.actor);
  const input = discountRequirement(source.code);
  const criteria = tests ? input.criteria.map((c) => ({ ...c, tests })) : input.criteria;
  const req = await requirementsService.create(ctx.project.id, ctx.actor, { ...input, criteria });
  return { ...ctx, source, code: req.code };
}

describe("approval", () => {
  it("approves a complete requirement by itself, on a draft source, without locking its criteria (REQ-R3V1S)", async () => {
    const { project, code } = await specified();
    const view = await requirementsService.get(project.id, code);
    expect(view.status).toBe("approved");
    expect(view.criteria.every((c) => c.lockedHash === null && c.approvedAt !== null)).toBe(true);
  });

  it("lets the agent approve and mark a source final, as a person can", async () => {
    const { project, source, code } = await specified();
    await asSpecified(project.id, code);
    await lifecycleService.approve(project.id, agent, code);
    expect((await requirementsService.get(project.id, code)).status).toBe("approved");
    expect(await database().stateEvent.count({ where: { toStatus: "approved", actorType: "agent" } })).toBe(1);
    await sourcesService.markFinal(project.id, agent, source.code);
    expect((await database().sourceVersion.findFirstOrThrow({ where: { source: { code: source.code } }, orderBy: { version: "desc" } })).final).toBe(true);
  });
});

/** A requirement read back as specified (as an import of one brings it), so a person or the agent approves it. */
const asSpecified = (projectId: string, code: string) => database().requirement.update({ where: { projectId_code: { projectId, code } }, data: { status: "specified" } });

describe("locks, on delivery (REQ-R3V1S)", () => {
  it("lets the agent add one more test to a delivered criterion, sealed into the lock; unlocking opens a revision", async () => {
    const { project, code } = await specified();
    await deliver(project.id, code);
    const before = await database().criterion.findFirstOrThrow({ where: { code: "AC-1", requirement: { projectId: project.id, code } } });
    await criteriaService.linkTest(project.id, agent, code, "AC-1", "integration/discount.test.ts::60 seats on the invoice");
    const after = await database().criterion.findFirstOrThrow({ where: { id: before.id }, include: { tests: true } });
    expect(after.lockedHash).not.toBe(before.lockedHash);
    expect(after.lockedHash).toBe(await criterionHash(after.text, after.tests.map((t) => t.testRef)));
    expect(after.lockedAt?.toISOString()).toBe(before.lockedAt?.toISOString());
    expect((await requirementsService.get(project.id, code)).status).toBe("delivered");
    const audit = await database().auditEvent.findFirstOrThrow({ where: { projectId: project.id, action: "criterion.link_test" }, orderBy: { createdAt: "desc" } });
    expect(audit.data).toMatchObject({ criterion: "AC-1", resealed: true });

    expect(await criteriaService.unlock(project.id, agent, code, "the rule changed")).toEqual({ revision: 2 });
    const view = await requirementsService.get(project.id, code);
    expect(view.status).toBe("building");
    expect(view.criteria[0]?.lockedHash).toBeNull();
    expect(view.revisions[0]).toMatchObject({ number: 2, reason: "the rule changed", fromStatus: "delivered" });
  });

  it("keeps an approved requirement approved when its spec changes: a revision, not a new approval", async () => {
    const { project, code } = await specified();
    const before = await database().criterion.findFirstOrThrow({ where: { code: "AC-1", requirement: { projectId: project.id, code } } });
    await requirementsService.update(project.id, agent, code, { statement: "Now it also shows on the e-mail.", reason: "the e-mail too" });
    const view = await requirementsService.get(project.id, code);
    expect(view.status).toBe("approved");
    expect(view.history.map((h) => h.toStatus)).toEqual(["captured", "specified", "approved"]);
    expect(view.revisions.map((r) => [r.number, r.reason, r.changes])).toEqual([[2, "the e-mail too", ["statement"]]]);
    const after = await database().criterion.findFirstOrThrow({ where: { code: "AC-1", requirement: { projectId: project.id, code } } });
    expect(after.approvedAt?.getTime()).toBe(before.approvedAt?.getTime());
  });
});

describe("transitions", () => {
  it("starts a specified requirement nothing holds, approving it first, and says what holds one that cannot start", async () => {
    const { project, code } = await specified();
    await asSpecified(project.id, code);
    await lifecycleService.start(project.id, agent, code, "feat/discount");
    const view = await requirementsService.get(project.id, code);
    expect(view.status).toBe("building");
    expect(view.history.slice(-2).map((h) => [h.toStatus, h.actorType])).toEqual([["approved", "agent"], ["building", "agent"]]);
    expect(view.criteria.every((c) => c.approvedAt !== null && c.lockedHash === null)).toBe(true);

    const input = discountRequirement((await database().source.findFirstOrThrow({ where: { projectId: project.id } })).code);
    const untested = await requirementsService.create(project.id, agent, { ...input, title: "Untested", criteria: input.criteria.map((c) => ({ ...c, tests: [] })) });
    await expect(lifecycleService.start(project.id, agent, untested.code, null)).rejects.toThrow(`${untested.code} is specified and cannot start yet (criterion_without_test AC-1)`);
  });

  it("lets the agent start building but never skip to verified", async () => {
    const { project, code } = await specified([]);
    await expect(lifecycleService.start(project.id, agent, code, null)).rejects.toThrow("cannot start yet");
    await criteriaService.linkTest(project.id, agent, code, "AC-1", "tests/discount.test.ts::shows the 8% line for 60 seats");
    await lifecycleService.start(project.id, agent, code, "main");
    expect((await requirementsService.get(project.id, code)).status).toBe("building");
  });

  it("needs a reason to drop", async () => {
    const { project, actor, code } = await specified([]);
    await expect(lifecycleService.drop(project.id, actor, code, " ")).rejects.toThrow("needs a reason");
    await lifecycleService.drop(project.id, actor, code, "client removed it");
    expect((await requirementsService.get(project.id, code)).status).toBe("dropped");
  });
});

describe("accepting a delivery", () => {
  async function delivered() {
    const ctx = await specified();
    await database().requirement.updateMany({ where: { code: ctx.code }, data: { status: "delivered" } });
    return ctx;
  }

  it("records the reference where the requester accepted it", async () => {
    const { project, actor, code } = await delivered();
    await lifecycleService.accept(project.id, actor, code, "e-mail from the client, 2026-11-20");
    const view = await requirementsService.get(project.id, code);
    expect(view.status).toBe("accepted");
    expect(view.history.at(-1)?.reason).toBe("e-mail from the client, 2026-11-20");
  });

  it("needs a reference", async () => {
    const { project, actor, code } = await delivered();
    await expect(lifecycleService.accept(project.id, actor, code, "  ")).rejects.toThrow("needs a reference");
  });

  it("is recorded by the agent too, with the requester's reference", async () => {
    const { project, code } = await delivered();
    await lifecycleService.accept(project.id, agent, code, "client's message in the chat, 2026-11-29");
    expect((await requirementsService.get(project.id, code)).status).toBe("accepted");
  });
});

describe("confirming a transcribed quote", () => {
  async function transcribed() {
    const ctx = await createProject();
    const source = await sourcesService.create(ctx.project.id, ctx.actor, {
      kind: "audio", title: "call.m4a", from: "client", hash: "sha256:call", final: false, machineTranscript: true,
      passages: [{ anchor: "@call.m4a#t=0:10", text: "The volume discount has to show on the invoice, including the annual plan." }],
    });
    const input = discountRequirement(source.code);
    const citations = input.citations.map((c) => ({ ...c, anchor: "@call.m4a#t=0:10" }));
    const req = await requirementsService.create(ctx.project.id, ctx.actor, { ...input, citations });
    return { ...ctx, code: req.code };
  }

  it("holds the requirement in captured until the quote is confirmed", async () => {
    const { project, actor, code } = await transcribed();
    expect((await requirementsService.get(project.id, code)).blockers.map((b) => b.kind)).toContain("unconfirmed_transcript");
    await criteriaService.confirmQuote(project.id, actor, code, 0);
    const view = await requirementsService.get(project.id, code);
    expect(view.blockers.map((b) => b.kind)).not.toContain("unconfirmed_transcript");
    expect(view.status).toBe("approved");
  });

  it("refuses a citation position the requirement does not have", async () => {
    const { project, actor, code } = await transcribed();
    await expect(criteriaService.confirmQuote(project.id, actor, code, 9)).rejects.toThrow("not found");
  });

  it("is done by the agent too", async () => {
    const { project, code } = await transcribed();
    await criteriaService.confirmQuote(project.id, agent, code, 0);
    expect((await requirementsService.get(project.id, code)).blockers.map((b) => b.kind)).not.toContain("unconfirmed_transcript");
  });
});

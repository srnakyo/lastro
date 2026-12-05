import { agentEventsService, deliveriesService } from "@lastro/core";
import { database } from "@lastro/database";
import { SCOPE_QUESTIONS, type Actor } from "@lastro/shared";

const ANSWERS: Record<(typeof SCOPE_QUESTIONS)[number], string> = {
  problem: "Customers with many seats do not see their discount on the PDF.",
  scope: "The discount line on the PDF. The e-mail is left for another delivery.",
  rules: "8% above 50 seats; the total never goes negative.",
  trust: "The PDF of an invoice with 60 seats shows the 8% line.",
  size: "One requirement, one wave.",
};

/** A delivery of one requirement taken to its local test: scope answered, criteria approved, one wave, built. */
async function builtDelivery(projectId: string, actor: Actor, code: string, title: string, requirement: string) {
  await deliveriesService.create(projectId, actor, {
    code, title, goal: "Customers see the discount they get.", requirements: [requirement],
    answers: SCOPE_QUESTIONS.map((question) => ({ question, answer: ANSWERS[question] })),
  });
  await deliveriesService.next(projectId, actor, code); // scope → criteria
  await deliveriesService.next(projectId, actor, code); // criteria → plan
  await deliveriesService.plan(projectId, actor, code, { waves: [[requirement]] });
  await deliveriesService.next(projectId, actor, code); // plan → build
  // The agent built it and its tests pass.
  await database().requirement.update({ where: { projectId_code: { projectId, code: requirement } }, data: { status: "verified" } });
  await deliveriesService.next(projectId, actor, code); // build → local test
}

/** Moves a delivery to a stage as the work would have, for a seed: what is checked there is seeded after. */
const placeAt = (projectId: string, code: string, stage: "review" | "merge" | "production") =>
  database().delivery.update({ where: { projectId_code: { projectId, code } }, data: { stage } });

/** At the merge: reviewed at abc1234 and approved, its critics ok, a clean pull request at that head, without the OK yet. */
async function atMerge(projectId: string, actor: Actor) {
  await builtDelivery(projectId, actor, "DLV-E2E05", "Volume discount on the monthly PDF", "REQ-E2E05");
  await deliveriesService.checkAll(projectId, actor, "DLV-E2E05", { via: "tests/e2e/invoice.spec.ts" });
  await placeAt(projectId, "DLV-E2E05", "review");
  await deliveriesService.critique(projectId, actor, "DLV-E2E05", { critic: "review-critic", verdict: "changes", note: "The total is computed twice." });
  await deliveriesService.critique(projectId, actor, "DLV-E2E05", { critic: "review-critic", verdict: "ok", note: "Computed once now." });
  await deliveriesService.verdict(projectId, actor, "DLV-E2E05", { approved: true, note: "Reads well.", commit: "abc1234" });
  await placeAt(projectId, "DLV-E2E05", "merge");
  await deliveriesService.pullRequest(projectId, actor, "DLV-E2E05", { url: "https://git.example.com/acme/billing/pull/42", number: 42, head: "abc1234def", mergeable: "clean", ci: "passed", rollback: "git revert -m 1 <merge commit>, then deploy again" });
}

/** In production: the automated check running as the test account, its step not recorded yet. */
async function inProduction(projectId: string, actor: Actor) {
  await builtDelivery(projectId, actor, "DLV-E2E06", "Volume discount on the quarterly PDF", "REQ-E2E06");
  await placeAt(projectId, "DLV-E2E06", "production");
  await deliveriesService.production(projectId, actor, "DLV-E2E06", { action: "start", account: "qa-owner", commit: "abc1234" });
}

/**
 * An agent at work on e2e-demo, on a machine with three agent slots. Its last sign is put an hour ahead, so it
 * stays among what runs now for the whole end-to-end run (a session goes quiet 15 minutes after its last sign).
 */
async function agentAtWork(projectId: string) {
  const session = { agent: "claude-code", externalId: "e2e-session" };
  await agentEventsService.record(projectId, session, "session.prompt", { machine: { name: "e2e-runner", cpus: 8, memoryMb: 16384, freeMb: 9216, load: 1.2, slots: 3 } });
  const ahead = new Date(Date.now() + 60 * 60_000);
  await database().agentSession.update({ where: { projectId_externalId: { projectId, externalId: session.externalId } }, data: { lastEventAt: ahead } });
  const workspace = await database().project.findUniqueOrThrow({ where: { id: projectId }, select: { workspaceId: true } });
  await database().machine.update({ where: { workspaceId_name: { workspaceId: workspace.workspaceId, name: "e2e-runner" } }, data: { seenAt: ahead } });
}

/**
 * The deliveries of e2e-demo: DLV-E2E01 and DLV-E2E03 built and waiting for their local test (DLV-E2E03 is
 * the one an end-to-end test sends to a second loop), DLV-E2E02 just created, in its scope, DLV-E2E05 at the
 * merge and DLV-E2E06 in production; and an agent at work on the project.
 */
export async function seedDeliveries(projectId: string, actor: Actor) {
  await builtDelivery(projectId, actor, "DLV-E2E01", "Volume discount on the PDF", "REQ-E2E03");
  await deliveriesService.create(projectId, actor, { code: "DLV-E2E02", title: "Discount on the billing e-mail", requirements: [], answers: [] });
  await builtDelivery(projectId, actor, "DLV-E2E03", "Volume discount on the annual PDF", "REQ-E2E04");
  await atMerge(projectId, actor);
  await inProduction(projectId, actor);
  await agentAtWork(projectId);
}

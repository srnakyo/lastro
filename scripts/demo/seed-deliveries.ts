import { deliveriesService } from "@lastro/core";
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

/**
 * The deliveries of e2e-demo: DLV-E2E01 and DLV-E2E03 built and waiting for their local test (DLV-E2E03 is
 * the one an end-to-end test sends to a second loop), and DLV-E2E02 just created, in its scope.
 */
export async function seedDeliveries(projectId: string, actor: Actor) {
  await builtDelivery(projectId, actor, "DLV-E2E01", "Volume discount on the PDF", "REQ-E2E03");
  await deliveriesService.create(projectId, actor, { code: "DLV-E2E02", title: "Discount on the billing e-mail", requirements: [], answers: [] });
  await builtDelivery(projectId, actor, "DLV-E2E03", "Volume discount on the annual PDF", "REQ-E2E04");
}

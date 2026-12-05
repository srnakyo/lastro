import { deliveriesService } from "@lastro/core";
import { database } from "@lastro/database";
import type { Actor } from "@lastro/shared";
import { answered, CART, CHECKOUT, DARK, STOCK, type Answers } from "./shop-answers";

const PR = "https://git.example.com/shop/storefront/pull";

/** Moves a delivery to a stage as the work would have, where the seed has no review run to show for it. */
const placeAt = (projectId: string, code: string, stage: "merge") => database().delivery.update({ where: { projectId_code: { projectId, code } }, data: { stage } });

/** Created with its scope answered, its criteria approved and one wave planned: it starts building. */
async function planned(projectId: string, agent: Actor, code: string, title: string, goal: string, requirement: string, answers: Answers) {
  await deliveriesService.create(projectId, agent, { code, title, goal, requirements: [requirement], answers: answered(answers) });
  for (let i = 0; i < 2; i++) await deliveriesService.next(projectId, agent, code); // scope → criteria → plan
  await deliveriesService.plan(projectId, agent, code, { waves: [[requirement]] });
  await deliveriesService.next(projectId, agent, code); // plan → build
}

/** Reviewed at a commit, with its critic back to ok, and at the merge with a clean pull request at that head. */
async function reviewedAtMerge(projectId: string, agent: Actor, code: string, review: { commit: string; head: string; number: number; changes: string; ok: string }) {
  await deliveriesService.critique(projectId, agent, code, { critic: "review-critic", verdict: "changes", note: review.changes });
  await deliveriesService.critique(projectId, agent, code, { critic: "review-critic", verdict: "ok", note: review.ok });
  await deliveriesService.verdict(projectId, agent, code, { approved: true, note: "Reads well.", commit: review.commit });
  await placeAt(projectId, code, "merge");
  await deliveriesService.pullRequest(projectId, agent, code, { url: `${PR}/${review.number}`, number: review.number, head: review.head, base: "main", mergeable: "clean", ci: "passed", rollback: "git revert -m 1 <merge commit>, then deploy the previous image" });
}

/** The cart: tested locally, reviewed, merged with a person's OK, and checked in production right now (AC-2 running). */
async function cartInProduction(projectId: string, agent: Actor, person: Actor) {
  await planned(projectId, agent, "DLV-CRT01", "Cart that keeps the items for 7 days", "Customers find what they picked when they come back.", "REQ-CRT01", CART);
  await deliveriesService.next(projectId, agent, "DLV-CRT01"); // build → local test
  await deliveriesService.checkAll(projectId, agent, "DLV-CRT01", { via: "tests/e2e/cart.spec.ts::cart survives sign-out" });
  await deliveriesService.next(projectId, agent, "DLV-CRT01"); // local test → review
  await reviewedAtMerge(projectId, agent, "DLV-CRT01", { commit: "5d2e8f1", head: "5d2e8f1a9c", number: 121, changes: "The 7 days count from the sign-out, not from when the item was added.", ok: "Counted from when it was added now." });
  await deliveriesService.mergeOk(projectId, person, "DLV-CRT01", { commit: "5d2e8f1a9c" });
  await deliveriesService.next(projectId, agent, "DLV-CRT01", { commit: "9b1c4e7", reference: `${PR}/121` }); // merge → production
  const steps = ["AC-1", "AC-2"].map((criterion) => ({ requirement: "REQ-CRT01", criterion }));
  await deliveriesService.production(projectId, agent, "DLV-CRT01", { action: "start", account: "qa-buyer", commit: "9b1c4e7", auto: steps });
  await deliveriesService.check(projectId, agent, "DLV-CRT01", { requirement: "REQ-CRT01", criterion: "AC-1", passed: true, via: "tests/cart.test.ts::keeps items for 7 days" });
}

/** The checkout: three requirements in two waves, building the first, its critics heard at the scope and the plan. */
async function checkoutBuilding(projectId: string, agent: Actor) {
  await deliveriesService.create(projectId, agent, { code: "DLV-CHK01", title: "Checkout: free shipping, coupon and payment", goal: "Fewer carts dropped at the checkout.", requirements: ["REQ-CPN01", "REQ-SHP01", "REQ-PAY01"], answers: answered(CHECKOUT) });
  await deliveriesService.critique(projectId, agent, "DLV-CHK01", { critic: "scope-critic", verdict: "changes", note: "Free shipping and the coupon both touch the total: which comes first?" });
  await deliveriesService.critique(projectId, agent, "DLV-CHK01", { critic: "scope-critic", verdict: "ok", note: "The coupon applies first (DEC-CPN01)." });
  for (let i = 0; i < 2; i++) await deliveriesService.next(projectId, agent, "DLV-CHK01");
  await deliveriesService.plan(projectId, agent, "DLV-CHK01", { waves: [["REQ-CPN01", "REQ-SHP01"], ["REQ-PAY01"]] });
  await deliveriesService.critique(projectId, agent, "DLV-CHK01", { critic: "plan-critic", verdict: "ok", note: "The prices come first: the payment step shows their total." });
  await deliveriesService.next(projectId, agent, "DLV-CHK01");
}

/** The dark theme: built, tested locally, reviewed, and waiting at the merge for a person's OK. */
async function darkThemeAtMerge(projectId: string, agent: Actor) {
  await planned(projectId, agent, "DLV-DRK01", "Every screen in the dark theme and on the phone", "Prices readable at night, on any screen.", "REQ-DRK01", DARK);
  // The agent built it and its tests pass.
  await database().requirement.update({ where: { projectId_code: { projectId, code: "REQ-DRK01" } }, data: { status: "verified" } });
  await deliveriesService.next(projectId, agent, "DLV-DRK01"); // build → local test
  await deliveriesService.checkAll(projectId, agent, "DLV-DRK01", { via: "tests/e2e/a11y.spec.ts::dark theme contrast" });
  await deliveriesService.next(projectId, agent, "DLV-DRK01"); // local test → review
  await reviewedAtMerge(projectId, agent, "DLV-DRK01", { commit: "7c41e9a", head: "7c41e9a3f0", number: 128, changes: "Two labels fall below 4.5:1 on the cart drawer.", ok: "Contrast fixed: 4.8:1 at the lowest." });
}

/**
 * The deliveries of shop-demo, one at each kind of stage: the product page in its scope, the checkout building
 * its first wave, the dark theme waiting at the merge for a person's OK, and the cart checked in production now.
 */
export async function seedShopDeliveries(projectId: string, agent: Actor, person: Actor) {
  await cartInProduction(projectId, agent, person);
  await checkoutBuilding(projectId, agent);
  await deliveriesService.create(projectId, agent, { code: "DLV-STK01", title: "Stock per size on the product page", requirements: ["REQ-STK01"], answers: answered(STOCK) });
  await darkThemeAtMerge(projectId, agent);
}

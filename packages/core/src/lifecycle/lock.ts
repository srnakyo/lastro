import { criterionHash, type Actor } from "@lastro/shared";
import type { Tx } from "../db";

export { criterionHash };

/**
 * Locks a delivered requirement's criteria with their tests: what was merged stays as it was proven. A later
 * change opens a revision, which unlocks them.
 */
export async function lockDelivered(tx: Tx, requirementId: string, actor: Actor) {
  const criteria = await tx.criterion.findMany({ where: { requirementId }, select: { id: true, text: true, tests: { select: { testRef: true } } } });
  for (const c of criteria) {
    const hash = await criterionHash(c.text, c.tests.map((t) => t.testRef));
    await tx.criterion.update({ where: { id: c.id }, data: { lockedHash: hash, lockedAt: new Date(), lockedById: actor.type === "user" ? actor.id : null } });
  }
}

/** Takes the locks and the test seals off a requirement's criteria, for a revision of what was delivered. */
export async function unlockCriteria(tx: Tx, requirementId: string) {
  await tx.criterion.updateMany({ where: { requirementId }, data: { lockedHash: null, lockedAt: null, lockedById: null } });
  await tx.criterionTest.updateMany({ where: { criterion: { requirementId } }, data: { lockedHash: null, sealedLines: [] } });
}

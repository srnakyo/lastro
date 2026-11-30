import { plainTestRef } from "@lastro/shared";
import { transaction, type Tx } from "../db";
import { criterionHash } from "../lifecycle/lock";

/** Tests stored under a reporter's second escape: renamed to the plain name, or merged into the test already under it. */
async function repairTests(tx: Tx) {
  const escaped = await tx.test.findMany({ where: { ref: { contains: "&" } }, select: { id: true, projectId: true, ref: true, name: true } });
  let renamed = 0;
  let merged = 0;
  for (const t of escaped) {
    const ref = plainTestRef(t.ref);
    if (ref === t.ref) continue;
    const twin = await tx.test.findUnique({ where: { projectId_ref: { projectId: t.projectId, ref } }, select: { id: true } });
    if (twin) {
      await tx.testResult.updateMany({ where: { testId: t.id }, data: { testId: twin.id } });
      await tx.test.delete({ where: { id: t.id } });
      merged += 1;
    } else {
      await tx.test.update({ where: { id: t.id }, data: { ref, name: plainTestRef(t.name) } });
      renamed += 1;
    }
  }
  return { renamed, merged };
}

/** Links under the escaped name: moved to the plain one, or dropped when the criterion already links it. */
async function repairLinks(tx: Tx) {
  const escaped = await tx.criterionTest.findMany({ where: { testRef: { contains: "&" } }, select: { criterionId: true, testRef: true } });
  const criteria = new Set<string>();
  for (const l of escaped) {
    const testRef = plainTestRef(l.testRef);
    if (testRef === l.testRef) continue;
    const key = { criterionId_testRef: { criterionId: l.criterionId, testRef: l.testRef } };
    const twin = await tx.criterionTest.findUnique({ where: { criterionId_testRef: { criterionId: l.criterionId, testRef } }, select: { criterionId: true } });
    if (twin) await tx.criterionTest.delete({ where: key });
    else await tx.criterionTest.update({ where: key, data: { testRef } });
    criteria.add(l.criterionId);
  }
  // The same tests under their plain names: a locked criterion is sealed again over them.
  for (const id of criteria) {
    const c = await tx.criterion.findUniqueOrThrow({ where: { id }, select: { text: true, lockedHash: true, tests: { select: { testRef: true } } } });
    if (c.lockedHash) await tx.criterion.update({ where: { id }, data: { lockedHash: await criterionHash(c.text, c.tests.map((t) => t.testRef)) } });
  }
  return { links: criteria.size };
}

/**
 * Test names stored with a JUnit reporter's second escape (Vitest's `&apos;`), from before Lastro undid it when
 * reading reports and links: they get the name written in the test file, so a link and the runs meet again.
 */
export async function repairEscapedTestRefs() {
  return transaction(async (tx) => ({ ...(await repairTests(tx)), ...(await repairLinks(tx)) }), { timeout: 120_000 });
}

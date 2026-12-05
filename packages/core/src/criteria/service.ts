import { plainTestRef, type Actor } from "@lastro/shared";
import { auditService } from "../audit/service";
import { transaction, type Tx } from "../db";
import { LastroError, notFound } from "../errors";
import { criterionHash } from "../lifecycle/lock";
import { noteElsewhere } from "./elsewhere";
import { markPreexisting } from "./preexisting";
import { unlockCriteria } from "../lifecycle/lock";
import { reevaluate } from "../requirements/evaluate";
import { loadGraph } from "../requirements/graph";
import { recordRevision } from "../requirements/revise";
import { findRequirement } from "../requirements/service";
import { loadScope, type ProjectScope } from "../scope/project-scope";

async function findCriterion(tx: Tx, requirementId: string, code: string) {
  const criterion = await tx.criterion.findUnique({ where: { requirementId_code: { requirementId, code } } });
  if (!criterion) throw notFound(`criterion ${code}`);
  return criterion;
}

/**
 * Links a test inside a transaction; false when it was already linked. On a locked criterion the lock is sealed
 * again with it. `extra` goes into the audit (a link made from a test's name says so).
 */
export async function linkTestTx(tx: Tx, scope: ProjectScope, actor: Actor, requirementCode: string, criterionCode: string, asked: string, extra: Record<string, unknown> = {}) {
  // The name as written in the test file, whatever escaping it came with: the one runs report.
  const testRef = plainTestRef(asked);
  const requirement = await findRequirement(tx, scope.id, requirementCode);
  const criterion = await findCriterion(tx, requirement.id, criterionCode);
  // Linking a test that is already linked changes nothing, so a locked criterion lets it through.
  if (await tx.criterionTest.findUnique({ where: { criterionId_testRef: { criterionId: criterion.id, testRef } } })) return false;
  await tx.criterionTest.create({ data: { criterionId: criterion.id, testRef } });
  const resealed = criterion.lockedHash !== null;
  if (resealed) {
    const tests = (await tx.criterionTest.findMany({ where: { criterionId: criterion.id }, select: { testRef: true } })).map((t) => t.testRef);
    await tx.criterion.update({ where: { id: criterion.id }, data: { lockedHash: await criterionHash(criterion.text, tests) } });
  }
  await auditService.record(tx, { workspaceId: scope.workspaceId, projectId: scope.id, actor, action: "criterion.link_test", entity: "requirement", entityId: requirementCode, data: { criterion: criterionCode, testRef, ...(resealed ? { resealed: true } : {}), ...extra } });
  // The last missing test may be the one that lets the requirement be approved.
  await reevaluate(tx, scope, requirement.id);
  return true;
}

/**
 * Takes a test off a criterion, as long as the criterion keeps a test (link the new one first). A locked
 * criterion is sealed again with the tests that stay; the audit records who took it off.
 */
export async function unlinkTestTx(tx: Tx, scope: ProjectScope, actor: Actor, requirementCode: string, criterionCode: string, asked: string) {
  const requirement = await findRequirement(tx, scope.id, requirementCode);
  const criterion = await findCriterion(tx, requirement.id, criterionCode);
  const links = await tx.criterionTest.findMany({ where: { criterionId: criterion.id }, select: { testRef: true } });
  const testRef = links.some((l) => l.testRef === asked) ? asked : plainTestRef(asked);
  if (!links.some((l) => l.testRef === testRef)) throw notFound(`${testRef} on ${requirementCode} ${criterionCode}`);
  if (links.length === 1) throw new LastroError("CONFLICT", `${requirementCode} ${criterionCode} would have no test left: link the new one first`);
  await tx.criterionTest.delete({ where: { criterionId_testRef: { criterionId: criterion.id, testRef } } });
  const resealed = criterion.lockedHash !== null;
  if (resealed) await tx.criterion.update({ where: { id: criterion.id }, data: { lockedHash: await criterionHash(criterion.text, links.map((l) => l.testRef).filter((r) => r !== testRef)) } });
  await auditService.record(tx, { workspaceId: scope.workspaceId, projectId: scope.id, actor, action: "criterion.unlink_test", entity: "requirement", entityId: requirementCode, data: { criterion: criterionCode, testRef, ...(resealed ? { resealed: true } : {}) } });
  await reevaluate(tx, scope, requirement.id);
}

export const criteriaService = {
  async unlinkTest(projectId: string, actor: Actor, requirementCode: string, criterionCode: string, testRef: string) {
    return transaction(async (tx) => unlinkTestTx(tx, await loadScope(tx, projectId), actor, requirementCode, criterionCode, testRef));
  },

  markPreexisting,

  noteElsewhere,

  /**
   * Links a test ("file::test name") to a criterion. On a locked (delivered) criterion one more test only makes
   * it stricter: Lastro seals the lock again with it.
   */
  async linkTest(projectId: string, actor: Actor, requirementCode: string, criterionCode: string, testRef: string) {
    return transaction(async (tx) => linkTestTx(tx, await loadScope(tx, projectId), actor, requirementCode, criterionCode, testRef));
  },

  /**
   * Opens a revision of a delivered requirement so its criteria and tests can change: they were locked when it
   * was merged. Before delivery nothing is locked and this changes nothing: change the spec directly.
   */
  async unlock(projectId: string, actor: Actor, requirementCode: string, reason = "criteria unlocked") {
    return transaction(async (tx) => {
      const scope = await loadScope(tx, projectId);
      const requirement = await findRequirement(tx, projectId, requirementCode);
      const graph = await loadGraph(tx, requirement.id);
      const locked = graph.criteria.some((c) => c.lockedHash !== null || c.tests.some((t) => t.lockedHash !== null));
      if (!locked) return { revision: null };
      const revision = await recordRevision(tx, scope, { graph, changes: ["locks"], reason, actor });
      // Whatever its status (delivered, or reopened by an incident and built again), the locks go.
      await unlockCriteria(tx, requirement.id);
      return { revision };
    });
  },

  /** Confirms that a quote taken from a machine transcript says what was said. */
  async confirmQuote(projectId: string, actor: Actor, requirementCode: string, position: number) {
    return transaction(async (tx) => {
      const scope = await loadScope(tx, projectId);
      const requirement = await findRequirement(tx, projectId, requirementCode);
      const updated = await tx.citation.updateMany({ where: { requirementId: requirement.id, position }, data: { confirmed: true } });
      if (updated.count === 0) throw notFound(`citation ${position} of ${requirementCode}`);
      await reevaluate(tx, scope, requirement.id);
    });
  },
};

import { elsewhereSchema, type Actor } from "@lastro/shared";
import { auditService } from "../audit/service";
import { transaction } from "../db";
import { notFound } from "../errors";
import { findRequirement } from "../requirements/service";
import { loadScope } from "../scope/project-scope";

/**
 * Notes, in one line, how to check a criterion outside dev (staging, production, a real device): the dev's to
 * run, with their own expertise. The criterion's tests run in dev; the note blocks nothing and leaves the lock
 * as it is. A null note removes it.
 */
export async function noteElsewhere(projectId: string, actor: Actor, requirementCode: string, criterionCode: string, note: string | null) {
  const text = note === null ? null : elsewhereSchema.parse(note);
  return transaction(async (tx) => {
    const scope = await loadScope(tx, projectId);
    const requirement = await findRequirement(tx, projectId, requirementCode);
    const criterion = await tx.criterion.findUnique({ where: { requirementId_code: { requirementId: requirement.id, code: criterionCode } }, select: { id: true } });
    if (!criterion) throw notFound(`criterion ${criterionCode}`);
    await tx.criterion.update({ where: { id: criterion.id }, data: { elsewhere: text } });
    await auditService.record(tx, { workspaceId: scope.workspaceId, projectId, actor, action: "criterion.elsewhere", entity: "requirement", entityId: requirementCode, data: { criterion: criterionCode, elsewhere: text } });
    return { criterion: criterionCode, elsewhere: text };
  });
}

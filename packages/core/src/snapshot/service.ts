import { snapshotSchema, type Actor, type SnapshotInput } from "@lastro/shared";
import { auditService } from "../audit/service";
import { systemDiagramsService } from "../diagrams/service";
import { transaction } from "../db";
import { reevaluate } from "../requirements/evaluate";
import { loadScope } from "../scope/project-scope";
import { applyHumanActions } from "./apply-human";
import { applyRecords, applyRequirements, applySources } from "./apply-spec";
import { planImport, type HumanAction, type ImportPlan } from "./plan";
import { restoreCriterionNotes } from "./criterion-notes";
import { restoreLockDates } from "./lock-dates";

export interface ImportReport {
  plan: ImportPlan;
  applied: HumanAction[];
  refused: (HumanAction & { reason: string })[];
  dryRun: boolean;
}

export const snapshotService = {
  /**
   * Loads a .lastro/ snapshot into a project through the same services as the API, for whoever imports: the
   * spec, then the actions (approve, final source, answers, decision status, QA configuration, triage). With
   * dryRun nothing changes: the plan says what would.
   */
  async import(projectId: string, actor: Actor, raw: SnapshotInput, options: { dryRun?: boolean } = {}): Promise<ImportReport> {
    const snapshot = snapshotSchema.parse(raw);
    const plan = await planImport(projectId, snapshot);
    if (options.dryRun) return { plan, applied: [], refused: [], dryRun: true };
    await applySources(projectId, snapshot);
    await applyRequirements(projectId, actor, snapshot, plan);
    await applyRecords(projectId, actor, snapshot, plan);
    for (const d of snapshot.diagrams.filter((x) => plan.diagrams.includes(x.slug))) await systemDiagramsService.put(projectId, actor, d);
    const human = await applyHumanActions(projectId, actor, snapshot, plan.human);
    await transaction(async (tx) => {
      const scope = await loadScope(tx, projectId);
      for (const { id } of await tx.requirement.findMany({ where: { projectId, status: { in: ["captured", "specified"] } }, select: { id: true } })) await reevaluate(tx, scope, id);
      // A lock kept with the same hash gets its first date back (red first counts from it); the import is audited.
      await restoreLockDates(tx, projectId, snapshot);
      await restoreCriterionNotes(tx, projectId, snapshot);
      await auditService.record(tx, { workspaceId: scope.workspaceId, projectId, actor, action: "snapshot.import", entity: "project", entityId: projectId, data: { requirements: plan.requirements.length, applied: human.applied.length, refused: human.refused.length } });
    }, { timeout: 60_000 });
    return { plan, ...human, dryRun: false };
  },
};

import type { Actor, RequirementStatus } from "@lastro/shared";
import type { Prisma } from "@lastro/database";
import { auditService } from "../audit/service";
import type { Tx } from "../db";
import { LastroError } from "../errors";
import { unlockCriteria } from "../lifecycle/lock";
import { recordTransition } from "../lifecycle/record";
import { systemActor } from "../scope/actor";
import type { ProjectScope } from "../scope/project-scope";
import { currentSpec } from "./diff";
import type { RequirementGraph } from "./graph";

/** Still being written: a change is part of writing it, not a revision. */
const DRAFT: RequirementStatus[] = ["captured", "specified"];
/** Proven or delivered: a change sends the work back to building. */
const PROVEN: RequirementStatus[] = ["verified", "previewed", "delivered", "accepted"];
/** Delivered: its criteria were locked when merged, and a change unlocks them. */
const LOCKED: RequirementStatus[] = ["delivered", "accepted"];

export interface Revision {
  graph: RequirementGraph;
  changes: string[];
  reason: string | null;
  actor: Actor;
}

/** Whether a change of spec is a revision: the requirement was approved, so the change has to be kept and said. */
export const isRevision = (status: RequirementStatus) => !DRAFT.includes(status);

/** A requirement that can no longer change: dropped. */
export function assertChangeable(code: string, status: RequirementStatus) {
  if (status === "dropped") throw new LastroError("INVALID_TRANSITION", `${code} was dropped; create a new requirement instead`);
}

/**
 * Records a change made after approval as the requirement's next revision, with what the changed fields were.
 * The work goes on: an approved or building requirement stays where it is; a verified or delivered one goes
 * back to building (a delivered one is unlocked first). Nobody has to unlock or approve it again.
 */
export async function recordRevision(tx: Tx, scope: ProjectScope, { graph, changes, reason, actor }: Revision) {
  const spec = currentSpec(graph) as Record<string, unknown>;
  const before = Object.fromEntries(changes.map((field) => [field, spec[field] ?? null]));
  const number = graph.revision + 1;
  const why = reason ?? "spec changed";
  await tx.requirementRevision.create({
    data: { projectId: scope.id, requirementId: graph.id, number, reason: why, changes, before: before as Prisma.InputJsonValue, fromStatus: graph.status, actorType: actor.type, actorId: actor.id },
  });
  await tx.requirement.update({ where: { id: graph.id }, data: { revision: number } });
  if (LOCKED.includes(graph.status)) await unlockCriteria(tx, graph.id);
  if (PROVEN.includes(graph.status)) await recordTransition(tx, scope, { id: graph.id, code: graph.code, status: graph.status }, "building", systemActor, `revision ${number}: ${why}`);
  await auditService.record(tx, { workspaceId: scope.workspaceId, projectId: scope.id, actor, action: "requirement.revise", entity: "requirement", entityId: graph.code, data: { revision: number, reason: why, changes } });
  return number;
}

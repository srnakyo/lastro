import type { Actor } from "@lastro/shared";
import type { Tx } from "../db";
import type { loadGraph } from "../requirements/graph";
import type { ProjectScope } from "../scope/project-scope";
import { recordTransition } from "./record";

/**
 * Moves a specified requirement to approved, inside a transaction. Nothing is locked: criteria and tests keep
 * changing freely while the requirement is built, each change a revision; they lock when it is delivered.
 */
export async function approveSpec(tx: Tx, scope: ProjectScope, graph: Awaited<ReturnType<typeof loadGraph>>, actor: Actor, reason: string | null) {
  await recordTransition(tx, scope, { id: graph.id, code: graph.code, status: graph.status }, "approved", actor, reason);
  // Red first counts from here: a test must fail on a run after the approval before it passes.
  await tx.criterion.updateMany({ where: { requirementId: graph.id }, data: { approvedAt: new Date() } });
}

import type { Actor } from "@lastro/shared";
import type { Tx } from "../db";
import { lockDelivered } from "../lifecycle/lock";
import { recordTransition } from "../lifecycle/record";
import { systemActor } from "../scope/actor";
import type { ProjectScope } from "../scope/project-scope";
import type { DeliveryRef } from "./events";

/**
 * The merge delivers the requirements: each verified one becomes delivered, and its criteria lock with their
 * tests, as they were proven. A later change of one of them opens a revision.
 */
export async function deliverRequirements(tx: Tx, scope: ProjectScope, delivery: DeliveryRef, actor: Actor, codes: string[], where: string | null) {
  for (const code of codes) {
    const r = await tx.requirement.findUnique({ where: { projectId_code: { projectId: scope.id, code } }, select: { id: true, code: true, status: true } });
    if (!r || (r.status !== "verified" && r.status !== "previewed")) continue;
    await recordTransition(tx, scope, r, "delivered", systemActor, `${delivery.code} merged${where ? ` (${where})` : ""}`);
    await lockDelivered(tx, r.id, actor);
  }
}

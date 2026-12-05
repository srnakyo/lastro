import type { Actor, DeliveryStage } from "@lastro/shared";
import type { Tx } from "../db";
import { unlockCriteria } from "../lifecycle/lock";
import { recordTransition } from "../lifecycle/record";
import { systemActor } from "../scope/actor";
import type { ProjectScope } from "../scope/project-scope";
import { moveTo, recordEvent, type DeliveryRef } from "./events";
import { BUILT } from "./stages";

/** Requirements whose work starts again in the next loop, each with why. */
export type Sendback = Map<string, string>;

/**
 * Opens the next loop: the delivery goes back (to the plan, unless said), its loop number grows, and the
 * requirements the rejection is about go back to building (a delivered one is unlocked first). The checks and
 * the verdict of the loop before stay in its history; the new loop starts with none.
 */
export async function openNextLoop(tx: Tx, scope: ProjectScope, delivery: DeliveryRef, actor: Actor, reason: string, sendback: Sendback, to: DeliveryStage = "plan") {
  for (const [code, why] of sendback) {
    const r = await tx.requirement.findUnique({ where: { projectId_code: { projectId: scope.id, code } }, select: { id: true, code: true, status: true } });
    if (!r || !(BUILT as readonly string[]).includes(r.status)) continue;
    if (r.status === "delivered" || r.status === "accepted") await unlockCriteria(tx, r.id);
    await recordTransition(tx, scope, r, "building", systemActor, `${delivery.code} loop ${delivery.loop}: ${why}`);
  }
  const from = delivery.stage;
  await moveTo(tx, scope, delivery, actor, to, reason, { data: { sentBack: [...sendback.keys()] } });
  const loop = delivery.loop + 1;
  await tx.delivery.update({ where: { id: delivery.id }, data: { loop } });
  delivery.loop = loop;
  await recordEvent(tx, scope, delivery, actor, { kind: "loop", from, to, reason, data: { sentBack: [...sendback.keys()] } });
}

import type { Actor, DeliveryCheckInput } from "@lastro/shared";
import type { Tx } from "../db";
import { LastroError, notFound } from "../errors";
import type { DeliveryRef } from "./events";

/** The stages where the script is walked through: locally, then live. */
const CHECKED = ["local_test", "production"] as const;
type CheckedStage = (typeof CHECKED)[number];

/** The stage a check is recorded in: the delivery's current one, which must be a checked stage. */
export function checkedStage(delivery: DeliveryRef): CheckedStage {
  if (!(CHECKED as readonly string[]).includes(delivery.stage)) throw new LastroError("INVALID_TRANSITION", `${delivery.code} is in ${delivery.stage}: the script is checked in local_test and production`);
  return delivery.stage as CheckedStage;
}

/** Records one step of the script, for this loop: a new check of the same step replaces the last. */
export async function recordCheck(tx: Tx, delivery: DeliveryRef, actor: Actor, input: DeliveryCheckInput) {
  const stage = checkedStage(delivery);
  const item = await tx.deliveryItem.findFirst({ where: { deliveryId: delivery.id, requirement: { code: input.requirement } }, select: { requirementId: true, requirement: { select: { criteria: { select: { code: true } } } } } });
  if (!item) throw notFound(`${input.requirement} in ${delivery.code}`);
  if (!item.requirement.criteria.some((c) => c.code === input.criterion)) throw notFound(`${input.requirement} ${input.criterion}`);
  const data = { passed: input.passed, note: input.note ?? null, via: input.via ?? null, actorType: actor.type, actorId: actor.id, checkedAt: new Date() };
  await tx.deliveryCheck.upsert({
    where: { deliveryId_loop_stage_requirementId_criterion: { deliveryId: delivery.id, loop: delivery.loop, stage, requirementId: item.requirementId, criterion: input.criterion } },
    create: { deliveryId: delivery.id, loop: delivery.loop, stage, requirementId: item.requirementId, criterion: input.criterion, ...data },
    update: data,
  });
}

/** Every step of the script, passed at once: a smoke test that covers it, a person who walked all of it. */
export async function recordAllPassed(tx: Tx, delivery: DeliveryRef, actor: Actor, via: string | null, note: string | null) {
  checkedStage(delivery);
  const items = await tx.deliveryItem.findMany({ where: { deliveryId: delivery.id }, select: { requirement: { select: { code: true, criteria: { select: { code: true } } } } } });
  for (const i of items) {
    for (const c of i.requirement.criteria) {
      await recordCheck(tx, delivery, actor, { requirement: i.requirement.code, criterion: c.code, passed: true, ...(via ? { via } : {}), ...(note ? { note } : {}) });
    }
  }
}

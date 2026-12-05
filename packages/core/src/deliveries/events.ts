import type { Actor, DeliveryStage } from "@lastro/shared";
import type { Prisma } from "@lastro/database";
import { auditService } from "../audit/service";
import type { Tx } from "../db";
import type { ProjectScope } from "../scope/project-scope";

export interface DeliveryRef {
  id: string;
  code: string;
  stage: DeliveryStage;
  loop: number;
}

export interface EventInput {
  kind: string;
  from?: DeliveryStage | null;
  to?: DeliveryStage | null;
  reason?: string | null;
  commit?: string | null;
  reference?: string | null;
  data?: Record<string, unknown>;
}

/** Records what happened to a delivery, in its history and in the audit. */
export async function recordEvent(tx: Tx, scope: ProjectScope, delivery: DeliveryRef, actor: Actor, e: EventInput) {
  await tx.deliveryEvent.create({
    data: {
      deliveryId: delivery.id, loop: delivery.loop, kind: e.kind, fromStage: e.from ?? null, toStage: e.to ?? null, reason: e.reason ?? null,
      commit: e.commit ?? null, reference: e.reference ?? null, data: (e.data ?? {}) as Prisma.InputJsonValue, actorType: actor.type, actorId: actor.id,
    },
  });
  await auditService.record(tx, { workspaceId: scope.workspaceId, projectId: scope.id, actor, action: `delivery.${e.kind}`, entity: "delivery", entityId: delivery.code, data: { loop: delivery.loop, ...(e.to ? { to: e.to } : {}), ...(e.reason ? { reason: e.reason } : {}) } });
}

/** Moves a delivery to a stage, with the event. */
export async function moveTo(tx: Tx, scope: ProjectScope, delivery: DeliveryRef, actor: Actor, to: DeliveryStage, reason: string | null, extra: Omit<EventInput, "kind" | "from" | "to" | "reason"> = {}) {
  await tx.delivery.update({ where: { id: delivery.id }, data: { stage: to, ...(to === "done" ? { closedAt: new Date() } : {}) } });
  await recordEvent(tx, scope, delivery, actor, { kind: "stage", from: delivery.stage, to, reason, ...extra });
  delivery.stage = to;
}

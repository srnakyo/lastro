import { db } from "../db";
import { loadDelivery } from "./load";
import { toDeliveryView } from "./view";

/** The open delivery being worked on: the one that moved last, else the first on the board. */
async function currentCode(projectId: string) {
  const moved = await db().deliveryEvent.findFirst({ where: { delivery: { projectId, closedAt: null } }, orderBy: { createdAt: "desc" }, select: { delivery: { select: { code: true } } } });
  if (moved) return moved.delivery.code;
  const first = await db().delivery.findFirst({ where: { projectId, closedAt: null }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { code: true } });
  return first?.code ?? null;
}

/** Where the project's current delivery is, in short: its stage, how far, what it misses. Null without one open. */
export async function currentDelivery(projectId: string) {
  const code = await currentCode(projectId);
  if (!code) return null;
  const v = toDeliveryView(await loadDelivery(db(), projectId, code));
  return { code: v.code, title: v.title, stage: v.stage, loop: v.loop, progress: v.progress, missing: v.missing.length, ready: v.ready, rejected: v.rejected, wave: v.now.wave };
}

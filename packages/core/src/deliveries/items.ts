import type { Tx } from "../db";
import { LastroError, notFound } from "../errors";

/** The ids of requirements by code, in this project; a code not found or dropped is refused. */
export async function requirementIds(tx: Tx, projectId: string, codes: string[]): Promise<Map<string, string>> {
  if (codes.length === 0) return new Map();
  const found = await tx.requirement.findMany({ where: { projectId, code: { in: codes } }, select: { id: true, code: true, status: true } });
  const missing = codes.filter((c) => !found.some((r) => r.code === c));
  if (missing.length) throw notFound(`requirement ${missing.join(", ")}`);
  const dropped = found.filter((r) => r.status === "dropped").map((r) => r.code);
  if (dropped.length) throw new LastroError("VALIDATION", `${dropped.join(", ")} was dropped: it cannot be delivered`);
  return new Map(found.map((r) => [r.code, r.id]));
}

/** Adds requirements to a delivery (in its current loop, not planned yet) and takes others out. */
export async function changeItems(tx: Tx, projectId: string, delivery: { id: string; loop: number }, add: string[], remove: string[]) {
  const adding = await requirementIds(tx, projectId, add);
  const count = await tx.deliveryItem.count({ where: { deliveryId: delivery.id } });
  let position = count;
  for (const [, requirementId] of adding) {
    await tx.deliveryItem.upsert({
      where: { deliveryId_requirementId: { deliveryId: delivery.id, requirementId } },
      create: { deliveryId: delivery.id, requirementId, loop: delivery.loop, position: position++ },
      update: {},
    });
  }
  if (remove.length) await tx.deliveryItem.deleteMany({ where: { deliveryId: delivery.id, requirement: { code: { in: remove } } } });
}

/** Places requirements in the waves of the plan; one not in the delivery is refused. */
export async function planWaves(tx: Tx, delivery: { id: string; code: string }, waves: string[][]) {
  const items = await tx.deliveryItem.findMany({ where: { deliveryId: delivery.id }, select: { id: true, requirement: { select: { code: true } } } });
  const byCode = new Map(items.map((i) => [i.requirement.code, i.id]));
  const outside = waves.flat().filter((c) => !byCode.has(c));
  if (outside.length) throw new LastroError("VALIDATION", `${outside.join(", ")} is not in ${delivery.code}: add it first`);
  for (const [w, codes] of waves.entries()) {
    for (const [position, code] of codes.entries()) await tx.deliveryItem.update({ where: { id: byCode.get(code) as string }, data: { wave: w + 1, position } });
  }
}

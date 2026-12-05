import type { Snapshot } from "@lastro/shared";
import type { Tx } from "../db";

/**
 * An import approves again what the export says is approved, as of now. Each criterion gets back the date it was
 * first approved (red first counts from it), from the export (approved_at, or locked_at from before approval
 * stopped locking); a lock kept with the same hash gets its first date back too.
 */
export async function restoreLockDates(tx: Tx, projectId: string, snapshot: Snapshot) {
  for (const r of snapshot.requirements) {
    for (const c of r.criteria) {
      const where = { code: c.code, requirement: { projectId, code: r.code } };
      const approved = c.approvedAt ?? c.lockedAt;
      if (approved) await tx.criterion.updateMany({ where: { ...where, approvedAt: { not: null } }, data: { approvedAt: new Date(approved) } });
      if (c.locked && c.lockedAt) await tx.criterion.updateMany({ where: { ...where, lockedHash: c.locked }, data: { lockedAt: new Date(c.lockedAt) } });
    }
  }
}

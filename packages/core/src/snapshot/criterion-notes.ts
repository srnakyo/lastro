import type { Snapshot } from "@lastro/shared";
import type { Tx } from "../db";

/**
 * The note of each criterion for another environment (elsewhere) is not part of the spec's diff: a changed
 * note neither reopens nor unlocks anything. The import writes it as the snapshot has it.
 */
export async function restoreCriterionNotes(tx: Tx, projectId: string, snapshot: Snapshot) {
  for (const r of snapshot.requirements) {
    for (const c of r.criteria) {
      await tx.criterion.updateMany({ where: { code: c.code, requirement: { projectId, code: r.code }, NOT: { elsewhere: c.elsewhere ?? null } }, data: { elsewhere: c.elsewhere ?? null } });
    }
  }
}

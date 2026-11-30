import { db } from "../db";

export interface PlanTrees {
  /** The fingerprint of its files on its latest run, passed or failed. */
  lastTree: string | null;
  /** The fingerprint its latest evidence (its latest pass to verified) is bound to. */
  evidenceTree: string | null;
}

/**
 * For each requirement, the fingerprint of its files on its latest run and on its latest evidence: a verify on
 * another machine, or one without memory of its own, tells by them what changed since.
 */
export async function planTrees(requirementIds: string[]): Promise<Map<string, PlanTrees>> {
  const out = new Map<string, PlanTrees>(requirementIds.map((id) => [id, { lastTree: null, evidenceTree: null }]));
  if (requirementIds.length === 0) return out;
  const [ran, proven] = await Promise.all([
    db().$queryRaw<{ id: string; tree: string }[]>`
      select distinct on (rs."requirementId") rs."requirementId"::text as id, rs."treeHash" as tree
      from "RunStage" rs join "Run" r on r.id = rs."runId"
      where rs."requirementId" = any(${requirementIds}::uuid[]) and rs."treeHash" is not null and not r.proof
      order by rs."requirementId", r."startedAt" desc`,
    db().$queryRaw<{ id: string; tree: string }[]>`
      select distinct on (e."requirementId") e."requirementId"::text as id, e."treeHash" as tree
      from "Evidence" e where e."requirementId" = any(${requirementIds}::uuid[])
      order by e."requirementId", e."verifiedAt" desc`,
  ]);
  for (const r of ran) out.set(r.id, { ...(out.get(r.id) as PlanTrees), lastTree: r.tree });
  for (const e of proven) out.set(e.id, { ...(out.get(e.id) as PlanTrees), evidenceTree: e.tree || null });
  return out;
}

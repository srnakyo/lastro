import { db } from "../db";

export interface TestTotals {
  tests: number;
  passed: number;
  failed: number;
  skipped: number;
}

/**
 * The latest result of each test a criterion links today. A test taken out of its requirement (unlinked, or the
 * requirement dropped) is no longer run by Lastro: its last result, red or green, does not count in the numbers.
 * Reads the result kept on each test (keepLatestResults), one row per test, never the whole history.
 */
export async function linkedTestResults(projectId: string): Promise<{ ref: string; last: string }[]> {
  return db().$queryRaw<{ ref: string; last: string }[]>`
    select t.ref, t."lastStatus"::text as last
    from "Test" t
    where t."projectId" = ${projectId}::uuid and t."lastStatus" is not null
      and exists (
        select 1 from "CriterionTest" ct
        join "Criterion" c on c.id = ct."criterionId"
        join "Requirement" q on q.id = c."requirementId"
        where q."projectId" = ${projectId}::uuid and q.status <> 'dropped' and ct."testRef" = t.ref
      )
    order by t.ref`;
}

export function totals(latest: { last: string | null }[]): TestTotals {
  return {
    tests: latest.length,
    passed: latest.filter((v) => v.last === "passed").length,
    failed: latest.filter((v) => v.last === "failed" || v.last === "error").length,
    skipped: latest.filter((v) => v.last === "skipped").length,
  };
}

export async function latestRuns(projectId: string, take = 6) {
  return db().run.findMany({
    where: { projectId },
    orderBy: { startedAt: "desc" },
    take,
    select: { id: true, trigger: true, commit: true, branch: true, status: true, startedAt: true, durationMs: true },
  });
}

import { db } from "../db";
import { testSummaries } from "../runs/test-summaries";

export interface TestTotals {
  tests: number;
  passed: number;
  failed: number;
  skipped: number;
}

/**
 * The latest result of each test a criterion links today. A test taken out of its requirement (unlinked, or the
 * requirement dropped) is no longer run by Lastro: its last result, red or green, does not count in the numbers.
 */
export async function linkedTestResults(projectId: string) {
  return (await testSummaries(projectId)).filter((s) => s.covered && s.last !== null);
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

import type { RunReportData } from "@lastro/shared";
import type { Tx } from "../db";
import { recordTransition } from "../lifecycle/record";
import { systemActor } from "../scope/actor";
import type { ProjectScope } from "../scope/project-scope";

/** Where a requirement already done goes when one of its tests fails again. */
const BACK: Partial<Record<string, "building" | "reopened">> = { verified: "building", delivered: "reopened", accepted: "reopened" };

/**
 * A test that failed in this run takes back every requirement already done that it proves, even one this run
 * was not verifying: a requirement whose test fails is not done. Its own tests often run in another
 * requirement's verify (a shared package), so waiting for its own next verify would hide the regression.
 * A skipped test tells nothing new and takes nothing back. Returns the codes it took back.
 */
export async function reopenRegressions(tx: Tx, scope: ProjectScope, report: RunReportData, runId: string, verifying: string[]): Promise<string[]> {
  if (report.proof) return [];
  const failing = new Set(report.stages.flatMap((s) => s.results.filter((r) => r.status === "failed" || r.status === "error").map((r) => r.ref)));
  if (failing.size === 0) return [];
  const links = await tx.criterionTest.findMany({
    where: { testRef: { in: [...failing] }, criterion: { requirement: { projectId: scope.id, code: { notIn: verifying }, status: { in: Object.keys(BACK) as never[] } } } },
    select: { testRef: true, criterion: { select: { code: true, requirement: { select: { id: true, code: true, status: true } } } } },
  });
  const byRequirement = new Map<string, { requirement: (typeof links)[number]["criterion"]["requirement"]; tests: string[] }>();
  for (const l of links) {
    const entry = byRequirement.get(l.criterion.requirement.code) ?? { requirement: l.criterion.requirement, tests: [] };
    entry.tests.push(`${l.criterion.code} ${l.testRef}`);
    byRequirement.set(l.criterion.requirement.code, entry);
  }
  for (const { requirement, tests } of byRequirement.values()) {
    const to = BACK[requirement.status] ?? "building";
    const more = tests.length > 1 ? ` and ${tests.length - 1} more` : "";
    await recordTransition(tx, scope, requirement, to, systemActor, `regression: ${tests[0]} failed in run ${runId}${more}`);
  }
  return [...byRequirement.keys()].sort();
}

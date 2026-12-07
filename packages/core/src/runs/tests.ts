import { projectConfigSchema } from "@lastro/shared";
import { db } from "../db";
import { planTrees } from "./plan-trees";
import { slowTests } from "./slow-tests";

/**
 * The test catalog: every test seen in a run, with its history, whether it is flaky (it passed and failed
 * while the files its requirement is bound to did not change) and whether any criterion points to it.
 */
export async function testCatalog(projectId: string) {
  const [tests, links] = await Promise.all([
    db().test.findMany({
      where: { projectId },
      orderBy: { ref: "asc" },
      include: { results: { where: { runStage: { run: { proof: false } } }, orderBy: [{ runStage: { run: { startedAt: "desc" } } }, { runStage: { startedAt: "desc" } }], take: 20, select: { status: true, durationMs: true, runStage: { select: { condition: true, startedAt: true, treeHash: true, run: { select: { id: true, commit: true } } } } } } },
    }),
    db().criterionTest.findMany({ where: { criterion: { requirement: { projectId } } }, select: { testRef: true, criterion: { select: { code: true, requirement: { select: { code: true } } } } } }),
  ]);
  const coversOf = new Map<string, string[]>();
  for (const l of links) coversOf.set(l.testRef, [...(coversOf.get(l.testRef) ?? []), `${l.criterion.requirement.code} ${l.criterion.code}`]);
  return tests.map((t) => {
    // Same fingerprint of the covered files (or, for a test no requirement covers, the same commit) and both
    // outcomes: nothing changed, yet the result did.
    const byTree = new Map<string, Set<string>>();
    for (const r of t.results) {
      const key = r.runStage.treeHash ?? `commit:${r.runStage.run.commit ?? ""}`;
      byTree.set(key, (byTree.get(key) ?? new Set()).add(r.status));
    }
    const flaky = [...byTree.values()].some((s) => s.has("passed") && (s.has("failed") || s.has("error")));
    const covers = coversOf.get(t.ref) ?? [];
    return { id: t.id, ref: t.ref, file: t.file, name: t.name, last: t.results[0]?.status ?? null, history: t.results, flaky, orphan: covers.length === 0, covers };
  });
}

/**
 * What `lastro verify` and `lastro gate` need to run on a machine: the flows and the active requirements, or the
 * ones named, whatever their status (a specified one is verified for its first, red run).
 */
export async function verifyPlan(projectId: string, code?: string | string[]) {
  const codes = Array.isArray(code) ? code : code ? [code] : [];
  const project = await db().project.findUniqueOrThrow({ where: { id: projectId }, select: { config: true } });
  const requirements = await db().requirement.findMany({
    where: { projectId, ...(codes.length ? { code: { in: codes } } : { status: { in: ["building", "reopened", "verified"] } }) },
    select: {
      id: true, code: true, type: true, touches: true, status: true, examples: true,
      criteria: { select: { tests: { select: { testRef: true } } } },
      incidents: { where: { regressionTest: { not: null } }, select: { regressionTest: true } },
    },
    orderBy: { code: "asc" },
  });
  // Each requirement carries the files of its linked tests: their hashes guard the locks, and with no touched
  // files recorded yet they are what the evidence is bound to. The regression tests of its incidents go with
  // them: the gate always asks for them, so the verify runs them and keeps their results for the requirement.
  const trees = await planTrees(requirements.map((r) => r.id));
  const planned = requirements.map(({ id, criteria, incidents, examples, ...r }) => {
    const refs = [...criteria.flatMap((c) => c.tests.map((t) => t.testRef)), ...incidents.flatMap((i) => (i.regressionTest ? [i.regressionTest] : []))];
    return {
      ...r,
      ...(trees.get(id) ?? { lastTree: null, evidenceTree: null }),
      examples: Array.isArray(examples) ? examples : [],
      testFiles: [...new Set(refs.map((ref) => ref.split("::")[0] ?? ref))].sort(),
      tests: [...new Set(refs)].sort(),
    };
  });
  const seconds = projectConfigSchema.parse(project.config).tests.slow_seconds;
  return { config: project.config, requirements: planned, slowTests: await slowTests(projectId, [...new Set(planned.flatMap((r) => r.tests))], seconds), mergeHolds: await mergeHolds(projectId) };
}

/** Requirements whose delivery is in review or merge: there a red gate holds the agent's stop. */
async function mergeHolds(projectId: string): Promise<string[]> {
  const items = await db().deliveryItem.findMany({ where: { delivery: { projectId, closedAt: null, stage: { in: ["review", "merge"] } } }, select: { requirement: { select: { code: true } } } });
  return [...new Set(items.map((i) => i.requirement.code))].sort();
}

/** Criteria of live requirements that no test points to. */
export function uncoveredCriteria(projectId: string) {
  return db().criterion.findMany({
    where: { requirement: { projectId, status: { not: "dropped" } }, tests: { none: {} } },
    select: { code: true, text: true, requirement: { select: { code: true, title: true } } },
    orderBy: [{ requirement: { code: "asc" } }, { code: "asc" }],
  });
}

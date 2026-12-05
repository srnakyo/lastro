import type { RequirementStatus } from "@lastro/shared";
import { db } from "../db";
import { PENDING_STATUSES } from "../lifecycle/transitions";

export type ProjectGate = "failing" | "passing" | "no_runs";

/** One project on the projects page: what it holds, what is pending, its tests and its gate. */
export interface ProjectSummary {
  id: string;
  key: string;
  name: string;
  description: string | null;
  language: string;
  requirements: number;
  pending: number;
  coverage: number;
  tests: { tests: number; passed: number; failed: number; skipped: number; pending: number };
  lastRun: { startedAt: Date; status: string } | null;
  gate: ProjectGate;
}

interface SpecRow {
  projectId: string;
  requirements: number;
  pending: number;
  covered: number;
  untested: number;
}

/** Per project: its requirements (dropped left out), the pending ones, the covered ones and the criteria without a test. */
function specCounts(ids: string[]) {
  return db().$queryRaw<SpecRow[]>`
    with reqs as (
      select r."projectId", r.status::text as status, count(c.id)::int as criteria,
             (count(c.id) filter (where exists (select 1 from "CriterionTest" ct where ct."criterionId" = c.id)))::int as tested
      from "Requirement" r
      left join "Criterion" c on c."requirementId" = r.id
      where r."projectId" = any(${ids}::uuid[]) and r.status <> 'dropped'
      group by r."projectId", r.id, r.status
    )
    select "projectId",
           count(*)::int as requirements,
           (count(*) filter (where status = any(${[...PENDING_STATUSES] as RequirementStatus[]}::text[])))::int as pending,
           (count(*) filter (where criteria > 0 and tested = criteria))::int as covered,
           coalesce(sum(criteria - tested), 0)::int as untested
    from reqs group by "projectId"`;
}

/** Per project and status: the tests a criterion links today, by the latest result each one keeps. */
function testCounts(ids: string[]) {
  return db().$queryRaw<{ projectId: string; status: string; n: number }[]>`
    select t."projectId", t."lastStatus"::text as status, count(*)::int as n
    from "Test" t
    where t."projectId" = any(${ids}::uuid[]) and t."lastStatus" is not null
      and exists (
        select 1 from "CriterionTest" ct
        join "Criterion" c on c.id = ct."criterionId"
        join "Requirement" q on q.id = c."requirementId"
        where q."projectId" = t."projectId" and q.status <> 'dropped' and ct."testRef" = t.ref
      )
    group by t."projectId", t."lastStatus"`;
}

/** Per project: its latest run. */
function lastRuns(ids: string[]) {
  return db().$queryRaw<{ projectId: string; startedAt: Date; status: string }[]>`
    select distinct on ("projectId") "projectId", "startedAt", status::text as status
    from "Run" where "projectId" = any(${ids}::uuid[])
    order by "projectId", "startedAt" desc`;
}

function testsOf(rows: { status: string; n: number }[], untested: number) {
  const n = (...statuses: string[]) => rows.filter((r) => statuses.includes(r.status)).reduce((sum, r) => sum + r.n, 0);
  return { tests: rows.reduce((sum, r) => sum + r.n, 0), passed: n("passed"), failed: n("failed", "error"), skipped: n("skipped"), pending: untested };
}

/**
 * Every project of a workspace (archived ones left out) with its numbers, the same as its overview shows, read in
 * four queries whatever the number of projects: the projects page searches, filters and sorts over them.
 */
export async function workspaceSummaries(workspaceId: string): Promise<ProjectSummary[]> {
  const projects = await db().project.findMany({ where: { workspaceId, archivedAt: null }, orderBy: { name: "asc" }, select: { id: true, key: true, name: true, description: true, language: true } });
  const ids = projects.map((p) => p.id);
  if (ids.length === 0) return [];
  const [spec, tests, runs] = await Promise.all([specCounts(ids), testCounts(ids), lastRuns(ids)]);
  const specOf = new Map(spec.map((s) => [s.projectId, s]));
  const runOf = new Map(runs.map((r) => [r.projectId, r]));
  return projects.map((p) => {
    const s = specOf.get(p.id);
    const requirements = s?.requirements ?? 0;
    const t = testsOf(tests.filter((row) => row.projectId === p.id), s?.untested ?? 0);
    const run = runOf.get(p.id);
    const lastRun = run ? { startedAt: run.startedAt, status: run.status } : null;
    return {
      ...p,
      requirements,
      pending: s?.pending ?? 0,
      coverage: requirements === 0 ? 0 : Math.round(((s?.covered ?? 0) / requirements) * 100),
      tests: t,
      lastRun,
      gate: t.failed > 0 ? "failing" : lastRun ? "passing" : "no_runs",
    };
  });
}

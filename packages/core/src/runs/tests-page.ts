import { db } from "../db";

export const TEST_FILTERS = ["all", "passing", "failing", "flaky", "orphan"] as const;
export type TestFilter = (typeof TEST_FILTERS)[number];

/** How many results of each test the history and the flaky check look at. */
const HISTORY = 20;

interface Summary {
  id: string;
  ref: string;
  last: string | null;
  flaky: boolean;
  covered: boolean;
}

/**
 * One line per test of the project, computed in the database over all its results: the latest result, whether
 * it is flaky (both outcomes on the same fingerprint of the covered files, or the same commit, within its last
 * results) and whether a criterion covers it. Cheap enough for thousands of tests and hundreds of thousands
 * of results, where loading every result would freeze the page.
 */
async function summaries(projectId: string): Promise<Summary[]> {
  return db().$queryRaw<Summary[]>`
    with ranked as (
      select tr."testId", tr.status::text as status, coalesce(rs."treeHash", 'commit:' || coalesce(r.commit, '')) as fingerprint,
             row_number() over (partition by tr."testId" order by r."startedAt" desc, rs."startedAt" desc) as n
      from "TestResult" tr
      join "RunStage" rs on rs.id = tr."runStageId"
      join "Run" r on r.id = rs."runId"
      where r."projectId" = ${projectId}::uuid and not r.proof
    ),
    latest as (select "testId", status from ranked where n = 1),
    flaky as (
      select distinct "testId" from ranked where n <= ${HISTORY} group by "testId", fingerprint
      having bool_or(status = 'passed') and bool_or(status in ('failed', 'error'))
    ),
    covered as (
      select distinct ct."testRef" from "CriterionTest" ct
      join "Criterion" c on c.id = ct."criterionId"
      join "Requirement" q on q.id = c."requirementId"
      where q."projectId" = ${projectId}::uuid
    )
    select t.id, t.ref, latest.status as last, flaky."testId" is not null as flaky, covered."testRef" is not null as covered
    from "Test" t
    left join latest on latest."testId" = t.id
    left join flaky on flaky."testId" = t.id
    left join covered on covered."testRef" = t.ref
    where t."projectId" = ${projectId}::uuid
    order by t.ref`;
}

const MATCHES: Record<TestFilter, (s: Summary) => boolean> = {
  all: () => true,
  passing: (s) => s.last === "passed",
  failing: (s) => s.last === "failed" || s.last === "error",
  flaky: (s) => s.flaky,
  orphan: (s) => !s.covered,
};

/** The full detail of the tests on one page: their recent history and the criteria they cover. */
async function details(projectId: string, page: Summary[]) {
  const ids = page.map((s) => s.id);
  const [tests, links] = await Promise.all([
    db().test.findMany({
      where: { id: { in: ids } },
      include: { results: { where: { runStage: { run: { proof: false } } }, orderBy: [{ runStage: { run: { startedAt: "desc" } } }, { runStage: { startedAt: "desc" } }], take: HISTORY, select: { status: true, durationMs: true, runStage: { select: { condition: true, startedAt: true, run: { select: { id: true, commit: true } } } } } } },
    }),
    db().criterionTest.findMany({ where: { testRef: { in: page.map((s) => s.ref) }, criterion: { requirement: { projectId } } }, select: { testRef: true, criterion: { select: { code: true, requirement: { select: { code: true } } } } } }),
  ]);
  const covers = new Map<string, string[]>();
  for (const l of links) covers.set(l.testRef, [...(covers.get(l.testRef) ?? []), `${l.criterion.requirement.code} ${l.criterion.code}`]);
  const byId = new Map(tests.map((t) => [t.id, t]));
  return page.flatMap((s) => {
    const t = byId.get(s.id);
    return t ? [{ id: t.id, ref: t.ref, file: t.file, name: t.name, last: s.last, flaky: s.flaky, orphan: !s.covered, covers: covers.get(t.ref) ?? [], history: t.results }] : [];
  });
}

/**
 * The tests screen, one page at a time: the counts of each filter over every test, and the tests of the page
 * asked (filtered, searched by name or file) with their history.
 */
export async function testsPage(projectId: string, options: { filter?: TestFilter; q?: string; page?: number; size?: number } = {}) {
  const filter = options.filter ?? "all";
  const size = Math.min(Math.max(options.size ?? 50, 1), 200);
  const all = await summaries(projectId);
  const counts = Object.fromEntries(TEST_FILTERS.map((f) => [f, all.filter(MATCHES[f]).length])) as Record<TestFilter, number>;
  const q = options.q?.trim().toLowerCase() ?? "";
  const shown = all.filter(MATCHES[filter]).filter((s) => !q || s.ref.toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(shown.length / size));
  const page = Math.min(Math.max(options.page ?? 1, 1), pages);
  return { counts, total: shown.length, page, pages, size, items: await details(projectId, shown.slice((page - 1) * size, page * size)) };
}

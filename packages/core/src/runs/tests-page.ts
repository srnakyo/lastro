import { db } from "../db";
import { HISTORY, testSummaries, type TestSummary as Summary } from "./test-summaries";

export const TEST_FILTERS = ["all", "passing", "failing", "flaky", "orphan"] as const;
export type TestFilter = (typeof TEST_FILTERS)[number];

const MATCHES: Record<TestFilter, (s: Summary) => boolean> = {
  all: () => true,
  // Passing and failing are the tests a criterion links today; a test unlinked keeps its last result under orphan.
  passing: (s) => s.covered && s.last === "passed",
  failing: (s) => s.covered && (s.last === "failed" || s.last === "error"),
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
  const all = await testSummaries(projectId);
  const counts = Object.fromEntries(TEST_FILTERS.map((f) => [f, all.filter(MATCHES[f]).length])) as Record<TestFilter, number>;
  const q = options.q?.trim().toLowerCase() ?? "";
  const shown = all.filter(MATCHES[filter]).filter((s) => !q || s.ref.toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(shown.length / size));
  const page = Math.min(Math.max(options.page ?? 1, 1), pages);
  return { counts, total: shown.length, page, pages, size, items: await details(projectId, shown.slice((page - 1) * size, page * size)) };
}

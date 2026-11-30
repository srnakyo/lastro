import { db } from "../db";

/** How many results of each test the history and the flaky check look at. */
export const HISTORY = 20;

export interface TestSummary {
  id: string;
  ref: string;
  last: string | null;
  flaky: boolean;
  /** A criterion of a requirement still in the project links this test today. */
  covered: boolean;
}

/**
 * One line per test of the project, computed in the database over all its results: the latest result, whether
 * it is flaky (both outcomes on the same fingerprint of the covered files, or the same commit, within its last
 * results) and whether a criterion links it today. Cheap enough for thousands of tests and hundreds of thousands
 * of results, where loading every result would freeze the page.
 */
export async function testSummaries(projectId: string): Promise<TestSummary[]> {
  return db().$queryRaw<TestSummary[]>`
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
      where q."projectId" = ${projectId}::uuid and q.status <> 'dropped'
    )
    select t.id, t.ref, latest.status as last, flaky."testId" is not null as flaky, covered."testRef" is not null as covered
    from "Test" t
    left join latest on latest."testId" = t.id
    left join flaky on flaky."testId" = t.id
    left join covered on covered."testRef" = t.ref
    where t."projectId" = ${projectId}::uuid
    order by t.ref`;
}

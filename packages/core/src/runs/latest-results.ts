import type { Tx } from "../db";

/**
 * Keeps on each test the latest of its results in this run (the last stage that ran it) and how long it took, unless the test already
 * holds a later one: a run kept offline and sent after a newer one does not replace it. One statement per run.
 * Proof runs keep only their criterion's tests and are nobody's evidence, so they never change it.
 */
export async function keepLatestResults(tx: Tx, runId: string) {
  await tx.$executeRaw`
    update "Test" t
    set "lastStatus" = x.status, "lastRunAt" = x.run_at, "lastStageAt" = x.stage_at, "lastDurationMs" = x.duration
    from (
      select distinct on (tr."testId") tr."testId", tr.status, tr."durationMs" as duration, r."startedAt" as run_at, rs."startedAt" as stage_at
      from "TestResult" tr
      join "RunStage" rs on rs.id = tr."runStageId"
      join "Run" r on r.id = rs."runId"
      where r.id = ${runId}::uuid and not r.proof
      order by tr."testId", rs."startedAt" desc
    ) x
    where t.id = x."testId" and (t."lastRunAt" is null or (t."lastRunAt", t."lastStageAt") <= (x.run_at, x.stage_at))`;
}

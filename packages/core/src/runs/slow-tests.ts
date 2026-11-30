import { db } from "../db";

export interface SlowTest {
  ref: string;
  seconds: number;
}

/**
 * Among these tests, those whose latest real result passed and took at least `seconds`: a load or soak test. A
 * verify leaves them out and their last pass stands; one that failed last, or never ran, is not slow yet: it
 * still has to pass once.
 */
export async function slowTests(projectId: string, refs: string[], seconds: number): Promise<SlowTest[]> {
  if (seconds <= 0 || refs.length === 0) return [];
  const rows = await db().$queryRaw<{ ref: string; ms: number | null; status: string }[]>`
    select distinct on (t.id) t.ref, tr."durationMs" as ms, tr.status::text as status
    from "TestResult" tr
    join "Test" t on t.id = tr."testId"
    join "RunStage" rs on rs.id = tr."runStageId"
    join "Run" r on r.id = rs."runId"
    where t."projectId" = ${projectId}::uuid and t.ref = any(${refs}) and not r.proof and tr.status <> 'skipped'
    order by t.id, r."startedAt" desc, rs."startedAt" desc`;
  return rows
    .filter((r) => r.status === "passed" && (r.ms ?? 0) >= seconds * 1000)
    .map((r) => ({ ref: r.ref, seconds: Math.round((r.ms ?? 0) / 1000) }))
    .sort((a, b) => a.ref.localeCompare(b.ref));
}

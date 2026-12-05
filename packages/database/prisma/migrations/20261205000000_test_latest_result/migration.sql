-- Each test keeps its latest result (outside proof runs), so the project's numbers read one row per test
-- instead of ranking every result it ever had.
-- AlterTable
ALTER TABLE "Test" ADD COLUMN     "lastRunAt" TIMESTAMP(3),
ADD COLUMN     "lastStageAt" TIMESTAMP(3),
ADD COLUMN     "lastStatus" "TestStatus";

-- The latest result of each test from the history already recorded.
UPDATE "Test" t
SET "lastStatus" = x.status, "lastRunAt" = x.run_at, "lastStageAt" = x.stage_at
FROM (
  SELECT DISTINCT ON (tr."testId") tr."testId", tr.status, r."startedAt" AS run_at, rs."startedAt" AS stage_at
  FROM "TestResult" tr
  JOIN "RunStage" rs ON rs.id = tr."runStageId"
  JOIN "Run" r ON r.id = rs."runId"
  WHERE NOT r.proof
  ORDER BY tr."testId", r."startedAt" DESC, rs."startedAt" DESC
) x
WHERE t.id = x."testId";

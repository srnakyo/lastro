-- The machines where agents run, each session's machine and latest event (what is running now), and each
-- test's latest duration (what is left of a test script).

-- CreateTable
CREATE TABLE "Machine" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "cpus" INTEGER NOT NULL,
    "memoryMb" INTEGER NOT NULL,
    "freeMb" INTEGER NOT NULL,
    "load" DOUBLE PRECISION NOT NULL,
    "slots" INTEGER NOT NULL,
    "seenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Machine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Machine_workspaceId_name_key" ON "Machine"("workspaceId", "name");

-- AddForeignKey
ALTER TABLE "Machine" ADD CONSTRAINT "Machine_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "AgentSession" ADD COLUMN "host" TEXT,
ADD COLUMN "lastEventAt" TIMESTAMP(3),
ADD COLUMN "lastKind" TEXT;

-- CreateIndex
CREATE INDEX "AgentSession_lastEventAt_idx" ON "AgentSession"("lastEventAt");

-- The latest event of each session from the events already recorded.
UPDATE "AgentSession" s
SET "lastEventAt" = x."createdAt", "lastKind" = x.kind
FROM (
  SELECT DISTINCT ON (e."sessionId") e."sessionId", e."createdAt", e.kind
  FROM "AgentEvent" e
  ORDER BY e."sessionId", e."createdAt" DESC
) x
WHERE s.id = x."sessionId";

-- AlterTable
ALTER TABLE "Test" ADD COLUMN "lastDurationMs" INTEGER;

-- The duration of the latest result each test keeps.
UPDATE "Test" t
SET "lastDurationMs" = x."durationMs"
FROM (
  SELECT DISTINCT ON (tr."testId") tr."testId", tr."durationMs"
  FROM "TestResult" tr
  JOIN "RunStage" rs ON rs.id = tr."runStageId"
  JOIN "Run" r ON r.id = rs."runId"
  WHERE NOT r.proof
  ORDER BY tr."testId", r."startedAt" DESC, rs."startedAt" DESC
) x
WHERE t.id = x."testId";

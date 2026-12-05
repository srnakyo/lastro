-- Deliveries followed stage by stage, requirement revisions instead of unlocking, criteria written as a script,
-- and review runs. Locks move from approval to delivery: criteria and tests change freely while they are built.
-- CreateEnum
CREATE TYPE "DeliveryStage" AS ENUM ('scope', 'requirements', 'plan', 'build', 'local_test', 'review', 'merge', 'production', 'done');

-- AlterTable
ALTER TABLE "Criterion" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "checks" TEXT,
ADD COLUMN     "does" TEXT,
ADD COLUMN     "shows" TEXT;

-- AlterTable
ALTER TABLE "Requirement" ADD COLUMN     "revision" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Run" ADD COLUMN     "review" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "RequirementRevision" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "requirementId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "changes" TEXT[],
    "before" JSONB NOT NULL,
    "fromStatus" "RequirementStatus" NOT NULL,
    "actorType" "ActorType" NOT NULL,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RequirementRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Delivery" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "goal" TEXT,
    "stage" "DeliveryStage" NOT NULL DEFAULT 'scope',
    "loop" INTEGER NOT NULL DEFAULT 1,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "Delivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryAnswer" (
    "id" UUID NOT NULL,
    "projectId" UUID,
    "deliveryId" UUID NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "actorType" "ActorType" NOT NULL,
    "actorId" TEXT,
    "answeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliveryAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryItem" (
    "id" UUID NOT NULL,
    "projectId" UUID,
    "deliveryId" UUID NOT NULL,
    "requirementId" UUID NOT NULL,
    "wave" INTEGER NOT NULL DEFAULT 0,
    "loop" INTEGER NOT NULL DEFAULT 1,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DeliveryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryCheck" (
    "id" UUID NOT NULL,
    "projectId" UUID,
    "deliveryId" UUID NOT NULL,
    "loop" INTEGER NOT NULL,
    "stage" "DeliveryStage" NOT NULL,
    "requirementId" UUID NOT NULL,
    "criterion" TEXT NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "note" TEXT,
    "via" TEXT,
    "actorType" "ActorType" NOT NULL,
    "actorId" TEXT,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliveryCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryEvent" (
    "id" UUID NOT NULL,
    "projectId" UUID,
    "deliveryId" UUID NOT NULL,
    "loop" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "fromStage" "DeliveryStage",
    "toStage" "DeliveryStage",
    "reason" TEXT,
    "commit" TEXT,
    "reference" TEXT,
    "data" JSONB NOT NULL DEFAULT '{}',
    "actorType" "ActorType" NOT NULL,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliveryEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RequirementRevision_projectId_createdAt_idx" ON "RequirementRevision"("projectId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RequirementRevision_requirementId_number_key" ON "RequirementRevision"("requirementId", "number");

-- CreateIndex
CREATE INDEX "Delivery_projectId_closedAt_idx" ON "Delivery"("projectId", "closedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Delivery_projectId_code_key" ON "Delivery"("projectId", "code");

-- CreateIndex
CREATE INDEX "DeliveryAnswer_projectId_idx" ON "DeliveryAnswer"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryAnswer_deliveryId_question_key" ON "DeliveryAnswer"("deliveryId", "question");

-- CreateIndex
CREATE INDEX "DeliveryItem_projectId_idx" ON "DeliveryItem"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryItem_deliveryId_requirementId_key" ON "DeliveryItem"("deliveryId", "requirementId");

-- CreateIndex
CREATE INDEX "DeliveryCheck_projectId_idx" ON "DeliveryCheck"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryCheck_deliveryId_loop_stage_requirementId_criterion_key" ON "DeliveryCheck"("deliveryId", "loop", "stage", "requirementId", "criterion");

-- CreateIndex
CREATE INDEX "DeliveryEvent_deliveryId_createdAt_idx" ON "DeliveryEvent"("deliveryId", "createdAt");

-- CreateIndex
CREATE INDEX "DeliveryEvent_projectId_idx" ON "DeliveryEvent"("projectId");

-- AddForeignKey
ALTER TABLE "RequirementRevision" ADD CONSTRAINT "RequirementRevision_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementRevision" ADD CONSTRAINT "RequirementRevision_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "Requirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryAnswer" ADD CONSTRAINT "DeliveryAnswer_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "Delivery"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryItem" ADD CONSTRAINT "DeliveryItem_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "Delivery"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryItem" ADD CONSTRAINT "DeliveryItem_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "Requirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryCheck" ADD CONSTRAINT "DeliveryCheck_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "Delivery"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryCheck" ADD CONSTRAINT "DeliveryCheck_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "Requirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryEvent" ADD CONSTRAINT "DeliveryEvent_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "Delivery"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- The children of a delivery answer "which project?" on their own, like every project-scoped table.
CREATE TRIGGER delivery_answer_project BEFORE INSERT ON "DeliveryAnswer" FOR EACH ROW EXECUTE FUNCTION lastro_fill_project_id('Delivery', 'deliveryId');
CREATE TRIGGER delivery_item_project BEFORE INSERT ON "DeliveryItem" FOR EACH ROW EXECUTE FUNCTION lastro_fill_project_id('Delivery', 'deliveryId');
CREATE TRIGGER delivery_check_project BEFORE INSERT ON "DeliveryCheck" FOR EACH ROW EXECUTE FUNCTION lastro_fill_project_id('Delivery', 'deliveryId');
CREATE TRIGGER delivery_event_project BEFORE INSERT ON "DeliveryEvent" FOR EACH ROW EXECUTE FUNCTION lastro_fill_project_id('Delivery', 'deliveryId');

-- Approval no longer locks: the date the criteria were locked on approval becomes their approval date (red first
-- counts from it), and what is not delivered yet is unlocked, its tests unsealed.
UPDATE "Criterion" SET "approvedAt" = "lockedAt" WHERE "lockedAt" IS NOT NULL;
UPDATE "CriterionTest" SET "lockedHash" = NULL, "sealedLines" = '{}'
  WHERE "criterionId" IN (SELECT c."id" FROM "Criterion" c JOIN "Requirement" r ON r."id" = c."requirementId" WHERE r."status" NOT IN ('delivered', 'accepted'));
UPDATE "Criterion" SET "lockedHash" = NULL, "lockedAt" = NULL, "lockedById" = NULL
  WHERE "requirementId" IN (SELECT "id" FROM "Requirement" WHERE "status" NOT IN ('delivered', 'accepted'));

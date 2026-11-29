-- The check of a criterion that needs another environment (staging, production): one line for the dev.
ALTER TABLE "Criterion" ADD COLUMN "elsewhere" TEXT;

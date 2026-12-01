ALTER TABLE "CreatorSubmission"
  ADD COLUMN "thumbnailUrl" TEXT,
  ADD COLUMN "requirementsVersion" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "deliveryMethod" TEXT NOT NULL DEFAULT 'DIRECT',
  ADD COLUMN "assistanceRequestedAt" TIMESTAMP(3),
  ADD COLUMN "assistanceStatus" TEXT,
  ADD COLUMN "assistanceContact" TEXT,
  ADD COLUMN "assistanceNote" TEXT,
  ADD COLUMN "assistanceLinks" JSONB,
  ADD COLUMN "assistanceHandledBy" BIGINT;
ALTER TABLE "CreatorSubmission" ALTER COLUMN "requirementsVersion" SET DEFAULT 2;
CREATE INDEX "CreatorSubmission_assistanceStatus_idx" ON "CreatorSubmission"("assistanceStatus");

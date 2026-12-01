-- Manual WhatsApp outreach tracking on filmmaker leads (additive only).
-- Existing rows become NEW; nothing is dropped or rewritten.

-- CreateEnum
CREATE TYPE "LeadOutreachStatus" AS ENUM ('NEW', 'CLAIMED', 'CONTACTED', 'REPLIED', 'NOT_INTERESTED', 'DO_NOT_CONTACT', 'WRONG_NUMBER');

-- AlterTable
ALTER TABLE "FilmmakerLead"
  ADD COLUMN "outreachStatus" "LeadOutreachStatus" NOT NULL DEFAULT 'NEW',
  ADD COLUMN "claimedById" BIGINT,
  ADD COLUMN "claimedAt" TIMESTAMP(3),
  ADD COLUMN "contactedAt" TIMESTAMP(3),
  ADD COLUMN "contactedById" BIGINT,
  ADD COLUMN "contactedByName" TEXT,
  ADD COLUMN "outreachNote" TEXT;

-- CreateIndex
CREATE INDEX "FilmmakerLead_contactType_outreachStatus_idx" ON "FilmmakerLead"("contactType", "outreachStatus");
CREATE INDEX "FilmmakerLead_contactedById_contactedAt_idx" ON "FilmmakerLead"("contactedById", "contactedAt");

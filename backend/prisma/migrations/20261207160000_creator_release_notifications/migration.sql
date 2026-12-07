ALTER TABLE "CreatorSubmission" ADD COLUMN "releaseReadyAt" TIMESTAMP(3), ADD COLUMN "firstPublishedAt" TIMESTAMP(3);
ALTER TABLE "MailSuiteSend" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "nextAttemptAt" TIMESTAMP(3), ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX "MailSuiteSend_status_nextAttemptAt_idx" ON "MailSuiteSend"("status", "nextAttemptAt");
-- Already-public films must never acquire creator permission to undo a staff takedown.
UPDATE "CreatorSubmission" s SET "firstPublishedAt" = t."updatedAt" FROM "Title" t WHERE s."linkedTitleId"=t.id AND s.status='APPROVED' AND t.archived=false AND t."pendingReview"=false;

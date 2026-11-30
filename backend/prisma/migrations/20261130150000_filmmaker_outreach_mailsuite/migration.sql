CREATE TABLE "FilmmakerOutreachSettings" (
  "id" TEXT NOT NULL DEFAULT 'intro', "enabled" BOOLEAN NOT NULL DEFAULT false,
  "dailyTarget" INTEGER NOT NULL DEFAULT 50, "startHour" INTEGER NOT NULL DEFAULT 9,
  "endHour" INTEGER NOT NULL DEFAULT 17, "templates" JSONB NOT NULL, "lastError" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FilmmakerOutreachSettings_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "FilmmakerOutreachDelivery" (
  "id" TEXT NOT NULL, "leadId" BIGINT, "email" TEXT NOT NULL, "name" TEXT NOT NULL,
  "variantId" TEXT NOT NULL, "subject" TEXT NOT NULL, "body" TEXT NOT NULL,
  "day" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "scheduledAt" TIMESTAMP(3) NOT NULL, "claimedAt" TIMESTAMP(3), "sentAt" TIMESTAMP(3),
  "messageId" TEXT, "error" TEXT, "unsubscribeToken" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FilmmakerOutreachDelivery_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "FilmmakerOutreachDelivery_leadId_fkey" FOREIGN KEY ("leadId")
    REFERENCES "FilmmakerLead"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "FilmmakerOutreachDelivery_leadId_key" ON "FilmmakerOutreachDelivery"("leadId");
CREATE UNIQUE INDEX "FilmmakerOutreachDelivery_email_key" ON "FilmmakerOutreachDelivery"("email");
CREATE UNIQUE INDEX "FilmmakerOutreachDelivery_unsubscribeToken_key" ON "FilmmakerOutreachDelivery"("unsubscribeToken");
CREATE INDEX "FilmmakerOutreachDelivery_day_status_scheduledAt_idx" ON "FilmmakerOutreachDelivery"("day", "status", "scheduledAt");
CREATE INDEX "FilmmakerOutreachDelivery_messageId_idx" ON "FilmmakerOutreachDelivery"("messageId");
CREATE TABLE "MailSuiteState" (
  "id" TEXT NOT NULL DEFAULT 'inbox', "uidValidity" TEXT, "lastUid" INTEGER NOT NULL DEFAULT 0,
  "lastSyncAt" TIMESTAMP(3), "lastError" TEXT, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MailSuiteState_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "MailSuiteSend" (
  "id" TEXT NOT NULL, "to" TEXT NOT NULL, "subject" TEXT NOT NULL, "body" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'SENDING', "messageId" TEXT, "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "sentAt" TIMESTAMP(3),
  CONSTRAINT "MailSuiteSend_pkey" PRIMARY KEY ("id")
);

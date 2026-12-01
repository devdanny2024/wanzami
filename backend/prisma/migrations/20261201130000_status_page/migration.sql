-- Public status page: watchdog results, daily roll-ups and incidents (additive: new tables only).

CREATE TYPE "StatusLevel" AS ENUM ('OPERATIONAL', 'DEGRADED', 'DOWN');
CREATE TYPE "IncidentState" AS ENUM ('INVESTIGATING', 'IDENTIFIED', 'MONITORING', 'RESOLVED');
CREATE TYPE "IncidentImpact" AS ENUM ('MINOR', 'MAJOR', 'MAINTENANCE');

CREATE TABLE "StatusCheck" (
    "id" BIGSERIAL NOT NULL,
    "component" TEXT NOT NULL,
    "status" "StatusLevel" NOT NULL,
    "latencyMs" INTEGER,
    "detail" TEXT,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StatusCheck_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StatusCheck_component_checkedAt_idx" ON "StatusCheck"("component", "checkedAt");
CREATE INDEX "StatusCheck_checkedAt_idx" ON "StatusCheck"("checkedAt");

CREATE TABLE "StatusDaily" (
    "component" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "total" INTEGER NOT NULL DEFAULT 0,
    "operational" INTEGER NOT NULL DEFAULT 0,
    "degraded" INTEGER NOT NULL DEFAULT 0,
    "down" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "StatusDaily_pkey" PRIMARY KEY ("component", "day")
);

CREATE TABLE "StatusIncident" (
    "id" BIGSERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "state" "IncidentState" NOT NULL DEFAULT 'INVESTIGATING',
    "impact" "IncidentImpact" NOT NULL DEFAULT 'MINOR',
    "components" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "auto" BOOLEAN NOT NULL DEFAULT false,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StatusIncident_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StatusIncident_state_startedAt_idx" ON "StatusIncident"("state", "startedAt");

CREATE TABLE "StatusIncidentUpdate" (
    "id" BIGSERIAL NOT NULL,
    "incidentId" BIGINT NOT NULL,
    "state" "IncidentState" NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StatusIncidentUpdate_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StatusIncidentUpdate_incidentId_createdAt_idx" ON "StatusIncidentUpdate"("incidentId", "createdAt");
ALTER TABLE "StatusIncidentUpdate" ADD CONSTRAINT "StatusIncidentUpdate_incidentId_fkey"
  FOREIGN KEY ("incidentId") REFERENCES "StatusIncident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

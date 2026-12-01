import type { Request, Response } from "express";
import { z } from "zod";
import { IncidentImpact, IncidentState } from "@prisma/client";
import { prisma } from "../prisma.js";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { auditLog } from "../utils/audit.js";
import { COMPONENTS } from "../services/statusMonitor.js";
import { buildPublicStatus, clearStatusCache } from "../services/statusReport.js";

/** GET /api/status: public, cacheable for a few seconds at the edge. */
export const getPublicStatus = async (_req: Request, res: Response) => {
  try {
    res.setHeader("Cache-Control", "public, max-age=15, s-maxage=20, stale-while-revalidate=60");
    return res.status(200).json(await buildPublicStatus());
  } catch (err) {
    console.error("[status] public status failed", err);
    return res.status(503).json({ message: "Status is temporarily unavailable" });
  }
};

const KEYS = COMPONENTS.map((c) => c.key);

const IncidentCreate = z.object({
  title: z.string().trim().min(3).max(160),
  impact: z.nativeEnum(IncidentImpact),
  components: z.array(z.string()).min(1).refine((a) => a.every((k) => KEYS.includes(k)), "Unknown component"),
  body: z.string().trim().min(3).max(2000),
  state: z.nativeEnum(IncidentState).optional(),
});

const IncidentUpdate = z.object({
  state: z.nativeEnum(IncidentState),
  body: z.string().trim().min(3).max(2000),
});

/** GET /api/admin/status: what the watchdog sees, including the private detail. */
export const adminStatusOverview = async (_req: AuthenticatedRequest, res: Response) => {
  const [latest, incidents] = await Promise.all([
    Promise.all(
      COMPONENTS.map(async (c) => {
        const checks = await prisma.statusCheck.findMany({ where: { component: c.key }, orderBy: { checkedAt: "desc" }, take: 20 });
        return { key: c.key, name: c.name, checks: checks.map((k) => ({ ...k, id: k.id.toString() })) };
      })
    ),
    prisma.statusIncident.findMany({ orderBy: { startedAt: "desc" }, take: 30, include: { updates: { orderBy: { createdAt: "desc" } } } }),
  ]);
  return res.json({
    components: COMPONENTS.map((c) => ({ key: c.key, name: c.name })),
    latest,
    incidents: incidents.map((i) => ({ ...i, id: i.id.toString(), updates: i.updates.map((u) => ({ ...u, id: u.id.toString(), incidentId: u.incidentId.toString() })) })),
  });
};

/** POST /api/admin/status/incidents: post a notice by hand (maintenance, or something monitoring cannot see). */
export const adminCreateIncident = async (req: AuthenticatedRequest, res: Response) => {
  const parsed = IncidentCreate.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid payload", issues: parsed.error.issues });
  const { title, impact, components, body, state } = parsed.data;
  const incident = await prisma.statusIncident.create({
    data: {
      title, impact, components, auto: false,
      state: state ?? (impact === IncidentImpact.MAINTENANCE ? IncidentState.IDENTIFIED : IncidentState.INVESTIGATING),
      updates: { create: { state: state ?? IncidentState.INVESTIGATING, body } },
    },
  });
  clearStatusCache();
  void auditLog({ userId: req.user?.userId, action: "STATUS_INCIDENT_CREATE", resource: incident.id.toString(), detail: { title, impact } });
  return res.status(201).json({ id: incident.id.toString() });
};

/** POST /api/admin/status/incidents/:id/updates: add an update; RESOLVED closes it. */
export const adminAddIncidentUpdate = async (req: AuthenticatedRequest, res: Response) => {
  let id: bigint;
  try { id = BigInt(req.params.id); } catch { return res.status(400).json({ message: "Invalid incident id" }); }
  const parsed = IncidentUpdate.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid payload", issues: parsed.error.issues });
  const existing = await prisma.statusIncident.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ message: "Incident not found" });
  const { state, body } = parsed.data;
  await prisma.statusIncident.update({
    where: { id },
    data: {
      state,
      resolvedAt: state === IncidentState.RESOLVED ? new Date() : null,
      updates: { create: { state, body } },
    },
  });
  clearStatusCache();
  void auditLog({ userId: req.user?.userId, action: "STATUS_INCIDENT_UPDATE", resource: id.toString(), detail: { state } });
  return res.status(200).json({ ok: true });
};

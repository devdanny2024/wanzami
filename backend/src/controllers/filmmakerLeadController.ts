import { Request, Response } from "express";
import crypto from "crypto";
import { z } from "zod";
import { Prisma, LeadOutreachStatus } from "@prisma/client";
import { prisma } from "../prisma.js";
import { config } from "../config.js";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { auditLog } from "../utils/audit.js";

const LeadSchema = z.object({
  name: z.string().trim().min(1).max(300),
  domain: z.string().trim().max(255).optional().nullable(),
  siteUrl: z.string().trim().max(1000).optional().nullable(),
  contactType: z.enum(["EMAIL", "WHATSAPP"]),
  contactValue: z.string().trim().min(3).max(320),
  contactSource: z.string().trim().max(40),
  verification: z.string().trim().max(40),
  confidence: z.enum(["HIGH", "MEDIUM", "LOW"]),
  country: z.string().trim().length(2).optional().nullable(),
  sourceUrl: z.string().trim().max(1000).optional().nullable(),
  scrapedAt: z.string().datetime({ offset: true }).optional().nullable(),
});

const ImportSchema = z.object({
  leads: z.array(LeadSchema).min(1).max(1000),
});

/** Constant-time compare so the token can't be recovered by timing the response. */
const tokenMatches = (provided: string) => {
  const expected = config.filmmakerImportToken;
  if (!expected || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

/**
 * POST /api/admin/filmmaker-leads/import
 *
 * Bulk upsert from the filmmaker-scraper. Authenticated by a shared token
 * rather than an admin session, because the caller is a script, not a person.
 * Upserts on (contactType, contactValue) so re-running the scraper refreshes
 * existing rows instead of duplicating them.
 */
export const importFilmmakerLeads = async (req: Request, res: Response) => {
  const provided =
    (req.headers["x-import-token"] as string | undefined) ??
    (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");

  if (!tokenMatches(provided)) {
    return res.status(401).json({ message: "Invalid import token" });
  }

  const parsed = ImportSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid payload", issues: parsed.error.issues });
  }

  // Counting before and after costs two queries; checking each row's existence
  // would cost one per lead. Not transactional on purpose: upserts are
  // idempotent, so a partial import is simply re-runnable.
  const before = await prisma.filmmakerLead.count();

  for (const lead of parsed.data.leads) {
    const data = {
      name: lead.name,
      domain: lead.domain ?? null,
      siteUrl: lead.siteUrl ?? null,
      contactSource: lead.contactSource,
      verification: lead.verification,
      confidence: lead.confidence,
      country: lead.country ? lead.country.toUpperCase() : null,
      sourceUrl: lead.sourceUrl ?? null,
      scrapedAt: lead.scrapedAt ? new Date(lead.scrapedAt) : null,
    };

    await prisma.filmmakerLead.upsert({
      where: {
        contactType_contactValue: {
          contactType: lead.contactType,
          contactValue: lead.contactValue,
        },
      },
      create: { ...data, contactType: lead.contactType, contactValue: lead.contactValue },
      update: data,
    });
  }

  const total = await prisma.filmmakerLead.count();
  const created = total - before;
  return res.status(200).json({
    message: "Import complete",
    received: parsed.data.leads.length,
    created,
    refreshed: parsed.data.leads.length - created,
    total,
  });
};

// Every import touches updatedAt on the rows it sends, and nothing else edits
// them, so the newest updatedAt marks the last import. An import takes seconds
// and runs daily; this window groups one import's batches together.
const IMPORT_WINDOW_MS = 30 * 60 * 1000;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const ListQuerySchema = z.object({
  contactType: z.enum(["EMAIL", "WHATSAPP"]).optional(),
  confidence: z.enum(["HIGH", "MEDIUM", "LOW"]).optional(),
  outreachStatus: z.nativeEnum(LeadOutreachStatus).optional(),
  country: z.string().trim().length(2).optional(),
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(500).default(50),
});

/**
 * GET /api/admin/filmmaker-leads
 *
 * Paginated list for the admin table, plus the facet counts the UI needs to
 * render its filter chips without a second round trip.
 */
export const listFilmmakerLeads = async (req: Request, res: Response) => {
  const parsed = ListQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid query", issues: parsed.error.issues });
  }
  const { contactType, confidence, outreachStatus, country, search, page, pageSize } = parsed.data;

  const where: Prisma.FilmmakerLeadWhereInput = {
    ...(contactType ? { contactType } : {}),
    ...(confidence ? { confidence } : {}),
    ...(outreachStatus ? { outreachStatus } : {}),
    ...(country ? { country: country.toUpperCase() } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" as const } },
            { contactValue: { contains: search, mode: "insensitive" as const } },
            { domain: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [rows, total, byConfidence, byType, latest, addedLast7Days] = await Promise.all([
    prisma.filmmakerLead.findMany({
      where,
      include: { outreach: { select: { status: true, variantId: true, sentAt: true } } },
      // Newest first. Confidence-first pinned August's leads to the top, which
      // made the list look frozen. id breaks ties so pages stay stable.
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.filmmakerLead.count({ where }),
    prisma.filmmakerLead.groupBy({ by: ["confidence"], _count: true }),
    prisma.filmmakerLead.groupBy({ by: ["contactType"], _count: true }),
    prisma.filmmakerLead.aggregate({ _max: { updatedAt: true } }),
    prisma.filmmakerLead.count({ where: { createdAt: { gte: new Date(Date.now() - WEEK_MS) } } }),
  ]);

  const lastImportAt = latest._max.updatedAt;
  const addedLastImport = lastImportAt
    ? await prisma.filmmakerLead.count({
        where: { createdAt: { gte: new Date(lastImportAt.getTime() - IMPORT_WINDOW_MS) } },
      })
    : 0;

  return res.status(200).json({
    leads: rows.map(serializeLead),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    facets: {
      confidence: Object.fromEntries(byConfidence.map((r) => [r.confidence, r._count])),
      contactType: Object.fromEntries(byType.map((r) => [r.contactType, r._count])),
    },
    activity: {
      lastImportAt: lastImportAt?.toISOString() ?? null,
      addedLastImport,
      addedLast7Days,
    },
  });
};

/* ------------------------------------------------------------------ *
 * Manual WhatsApp outreach queue
 *
 * The product sends nothing. It hands a team member one lead at a time, opens
 * WhatsApp with the message filled in, and records what the person did. Every
 * message is sent by a human from their own WhatsApp, which keeps it personal
 * and keeps the sending number from being flagged for automation.
 * ------------------------------------------------------------------ */

const CLAIM_TTL_MS = 30 * 60 * 1000;
const DAILY_LIMIT = Math.max(1, Number(process.env.WHATSAPP_DAILY_LIMIT ?? 40) || 40);
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** Start of today in Lagos (UTC+1, no daylight saving), as a UTC instant. */
const lagosDayStart = (now = Date.now()) => new Date(Math.floor((now + HOUR_MS) / DAY_MS) * DAY_MS - HOUR_MS);

type LeadRow = Prisma.FilmmakerLeadGetPayload<object>;

const serializeLead = (r: LeadRow) => ({
  ...r,
  id: r.id.toString(),
  claimedById: r.claimedById?.toString() ?? null,
  contactedById: r.contactedById?.toString() ?? null,
});

const CLOSED: LeadOutreachStatus[] = ["CONTACTED", "REPLIED", "NOT_INTERESTED", "DO_NOT_CONTACT", "WRONG_NUMBER"];

/** NEW leads, plus claims that went stale because someone walked away. */
const claimable = (): Prisma.FilmmakerLeadWhereInput => ({
  contactType: "WHATSAPP",
  OR: [
    { outreachStatus: "NEW" },
    { outreachStatus: "CLAIMED", claimedAt: { lt: new Date(Date.now() - CLAIM_TTL_MS) } },
  ],
});

const currentClaim = (userId: bigint) =>
  prisma.filmmakerLead.findFirst({
    where: {
      contactType: "WHATSAPP",
      outreachStatus: "CLAIMED",
      claimedById: userId,
      claimedAt: { gte: new Date(Date.now() - CLAIM_TTL_MS) },
    },
  });

const sentTodayFor = (userId: bigint) =>
  prisma.filmmakerLead.count({
    where: { contactType: "WHATSAPP", contactedById: userId, contactedAt: { gte: lagosDayStart() } },
  });

/** GET /api/admin/filmmaker-leads/whatsapp-queue */
export const whatsappQueueStatus = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ message: "Not signed in" });

  const [sentToday, waiting, current, recent, byStatus] = await Promise.all([
    sentTodayFor(userId),
    prisma.filmmakerLead.count({ where: claimable() }),
    currentClaim(userId),
    prisma.filmmakerLead.findMany({
      where: { contactType: "WHATSAPP", outreachStatus: { in: CLOSED } },
      orderBy: [{ contactedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
      take: 25,
    }),
    prisma.filmmakerLead.groupBy({ by: ["outreachStatus"], where: { contactType: "WHATSAPP" }, _count: true }),
  ]);

  return res.status(200).json({
    dailyLimit: DAILY_LIMIT,
    sentToday,
    remainingToday: Math.max(0, DAILY_LIMIT - sentToday),
    waiting,
    current: current ? serializeLead(current) : null,
    recent: recent.map(serializeLead),
    totals: Object.fromEntries(byStatus.map((r) => [r.outreachStatus, r._count])),
  });
};

/** POST /api/admin/filmmaker-leads/whatsapp-queue/claim: take the next lead for yourself. */
export const claimNextWhatsappLead = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ message: "Not signed in" });

  const existing = await currentClaim(userId);
  if (existing) return res.status(200).json({ lead: serializeLead(existing) });

  const sentToday = await sentTodayFor(userId);
  if (sentToday >= DAILY_LIMIT) {
    return res.status(429).json({
      message: `Daily limit reached (${DAILY_LIMIT}). Pacing keeps the WhatsApp number in good standing. Come back tomorrow.`,
      dailyLimit: DAILY_LIMIT,
      sentToday,
    });
  }

  // Best leads first (HIGH, then MEDIUM, then LOW follows the enum order), newest first within a grade.
  // Another person can grab the same row between the read and the write, so the write is
  // conditional and we simply try the next candidate if it lost the race.
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = await prisma.filmmakerLead.findFirst({
      where: claimable(),
      orderBy: [{ confidence: "asc" }, { createdAt: "desc" }, { id: "desc" }],
    });
    if (!candidate) return res.status(404).json({ message: "No WhatsApp leads are waiting." });

    const won = await prisma.filmmakerLead.updateMany({
      where: {
        id: candidate.id,
        OR: [
          { outreachStatus: "NEW" },
          { outreachStatus: "CLAIMED", claimedAt: { lt: new Date(Date.now() - CLAIM_TTL_MS) } },
        ],
      },
      data: { outreachStatus: "CLAIMED", claimedById: userId, claimedAt: new Date() },
    });
    if (won.count === 1) {
      const lead = await prisma.filmmakerLead.findUniqueOrThrow({ where: { id: candidate.id } });
      return res.status(200).json({ lead: serializeLead(lead) });
    }
  }
  return res.status(409).json({ message: "Leads are being picked up by others. Try again." });
};

const OutcomeSchema = z.object({
  action: z.enum(["SENT", "REPLIED", "NOT_INTERESTED", "DO_NOT_CONTACT", "WRONG_NUMBER", "RELEASE"]),
  note: z.string().trim().max(500).optional().nullable(),
});

/** POST /api/admin/filmmaker-leads/:id/outreach: record what happened with a lead. */
export const recordLeadOutcome = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ message: "Not signed in" });

  let id: bigint;
  try {
    id = BigInt(req.params.id);
  } catch {
    return res.status(400).json({ message: "Invalid lead id" });
  }
  const parsed = OutcomeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid payload", issues: parsed.error.issues });
  const { action, note } = parsed.data;

  const lead = await prisma.filmmakerLead.findUnique({ where: { id } });
  if (!lead) return res.status(404).json({ message: "Lead not found" });

  const mine = lead.outreachStatus === "CLAIMED" && lead.claimedById === userId;
  const clearClaim = { claimedById: null, claimedAt: null };
  const noteData = note ? { outreachNote: note } : {};
  let where: Prisma.FilmmakerLeadWhereInput = { id };
  let data: Prisma.FilmmakerLeadUpdateManyMutationInput & Prisma.FilmmakerLeadUncheckedUpdateManyInput;

  switch (action) {
    case "SENT": {
      if (!mine) return res.status(409).json({ message: "This lead is not claimed by you." });
      const me = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
      where = { id, outreachStatus: "CLAIMED", claimedById: userId };
      data = {
        outreachStatus: "CONTACTED", contactedAt: new Date(), contactedById: userId,
        contactedByName: me?.name ?? null, ...clearClaim, ...noteData,
      };
      break;
    }
    case "RELEASE":
      if (!mine) return res.status(409).json({ message: "This lead is not claimed by you." });
      where = { id, outreachStatus: "CLAIMED", claimedById: userId };
      data = { outreachStatus: "NEW", ...clearClaim };
      break;
    case "REPLIED":
      if (lead.outreachStatus !== "CONTACTED" && lead.outreachStatus !== "REPLIED") {
        return res.status(409).json({ message: "Only a contacted lead can be marked as replied." });
      }
      where = { id, outreachStatus: { in: ["CONTACTED", "REPLIED"] } };
      data = { outreachStatus: "REPLIED", ...noteData };
      break;
    default: {
      // NOT_INTERESTED, DO_NOT_CONTACT, WRONG_NUMBER: from your own claim, or after contact.
      const allowed = mine || lead.outreachStatus === "CONTACTED" || lead.outreachStatus === "REPLIED";
      if (!allowed) return res.status(409).json({ message: "This lead is not open for that change." });
      where = { id, outreachStatus: { in: ["CLAIMED", "CONTACTED", "REPLIED"] } };
      data = { outreachStatus: action, ...clearClaim, ...noteData };
    }
  }

  const done = await prisma.filmmakerLead.updateMany({ where, data });
  if (done.count !== 1) return res.status(409).json({ message: "The lead changed while you were working. Reload and retry." });

  // Someone who asked us to stop is off every list: their other contacts for the same channel too.
  if (action === "DO_NOT_CONTACT" && lead.siteUrl) {
    await prisma.filmmakerLead.updateMany({
      where: { siteUrl: lead.siteUrl, id: { not: id }, outreachStatus: { in: ["NEW", "CLAIMED"] } },
      data: { outreachStatus: "DO_NOT_CONTACT", ...clearClaim },
    });
  }

  void auditLog({ userId, action: "LEAD_OUTREACH_" + action, resource: id.toString(), detail: { contactType: lead.contactType } });
  const updated = await prisma.filmmakerLead.findUniqueOrThrow({ where: { id } });
  return res.status(200).json({ lead: serializeLead(updated) });
};

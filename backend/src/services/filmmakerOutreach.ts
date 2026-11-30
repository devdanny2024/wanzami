import { randomBytes, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../prisma.js";
import { introVariants, IntroVariant, lagosClock, pickIntroVariant, renderIntro } from "../templates/filmmakerIntro.js";
import { sendEmail, smtpReady, mailboxAddress } from "../utils/mailer.js";

export const ensureOutreach = () => prisma.filmmakerOutreachSettings.upsert({ where: { id: "intro" }, create: { id: "intro", templates: introVariants }, update: {} });
const counted = ["QUEUED", "SENDING", "UNKNOWN"];
const charged = { OR: [{ sentAt: { not: null } }, { status: { in: counted } }] };
export const unsubscribeUrl = (token: string) => `${(process.env.API_PUBLIC_URL || "https://api.wanzami.tv").replace(/\/api\/?$/, "").replace(/\/$/, "")}/api/filmmaker-outreach/unsubscribe/${encodeURIComponent(token)}`;

export async function outreachStatus() {
  const settings = await ensureOutreach();
  const { day } = lagosClock(new Date());
  const [deliveries, totals, today, available, sync] = await Promise.all([
    prisma.filmmakerOutreachDelivery.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.filmmakerOutreachDelivery.groupBy({ by: ["status"], _count: true }),
    prisma.filmmakerOutreachDelivery.findMany({ where: { day }, select: { status: true, variantId: true, sentAt: true } }),
    prisma.$queryRaw<Array<{ count: bigint }>>`SELECT count(DISTINCT lower(trim(l."contactValue"))) AS count FROM "FilmmakerLead" l LEFT JOIN "FilmmakerOutreachDelivery" d ON d.email = lower(trim(l."contactValue")) WHERE l."contactType" = 'EMAIL' AND l.verification = 'mx_valid' AND l.confidence IN ('HIGH','MEDIUM') AND d.id IS NULL`,
    prisma.mailSuiteState.findUnique({ where: { id: "inbox" } }),
  ]);
  return { settings, timezone: "Africa/Lagos", day, sender: mailboxAddress(), smtpReady: smtpReady(), remainingEligible: Number(available[0]?.count || 0), totals: Object.fromEntries(totals.map(row => [row.status, row._count])), today: { sent: today.filter(row => row.sentAt).length, queued: today.filter(row => row.status === "QUEUED").length, uncertain: today.filter(row => row.status === "UNKNOWN" || row.status === "SENDING").length, failed: today.filter(row => row.status === "FAILED").length, variants: (settings.templates as IntroVariant[]).map(item => ({ id: item.id, label: item.label, sent: today.filter(row => row.variantId === item.id && row.sentAt).length, queued: today.filter(row => row.variantId === item.id && row.status === "QUEUED").length })) }, deliveries: deliveries.map(row => ({ ...row, leadId: row.leadId?.toString() || null, unsubscribeToken: undefined })), sync };
}

export async function saveOutreachSettings(data: { enabled: boolean; dailyTarget: number; startHour: number; endHour: number; templates: IntroVariant[] }) {
  await ensureOutreach();
  if (data.enabled && !smtpReady()) throw new Error("Configure SMTP before starting outreach");
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "FilmmakerOutreachSettings" WHERE id = 'intro' FOR UPDATE`;
    // Editing a plan invalidates unsent snapshots, not successful deliveries.
    // They stay reserved to the same email and will be replanned at the next tick.
    await tx.filmmakerOutreachDelivery.updateMany({ where: { status: "QUEUED" }, data: { day: "replan" } });
    return tx.filmmakerOutreachSettings.update({ where: { id: "intro" }, data: { ...data, templates: data.templates as unknown as Prisma.InputJsonValue, lastError: null } });
  });
}

let ticking = false;
export async function tickFilmmakerOutreach(now = new Date(), deliver: typeof sendEmail = sendEmail) {
  if (ticking) return;
  ticking = true;
  try {
    const clock = lagosClock(now);
    // Never retry an SMTP handoff whose acceptance may have happened before a
    // crash. A human checks Sent from MailSuite and resolves UNKNOWN explicitly.
    await prisma.filmmakerOutreachDelivery.updateMany({ where: { status: "SENDING", claimedAt: { lt: new Date(now.getTime() - 15 * 60_000) } }, data: { status: "UNKNOWN", error: "Worker interrupted during SMTP handoff. Check Sent before taking action." } });
    await prisma.mailSuiteSend.updateMany({ where: { status: "SENDING", createdAt: { lt: new Date(now.getTime() - 15 * 60_000) } }, data: { status: "UNKNOWN", error: "Send interrupted during SMTP handoff. Check the mailbox Sent folder." } });
    await prisma.$transaction(async tx => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM "FilmmakerOutreachSettings" WHERE id = 'intro' FOR UPDATE`;
      if (!locked.length) return;
      const settings = await tx.filmmakerOutreachSettings.findUniqueOrThrow({ where: { id: "intro" } });
      if (!settings.enabled || clock.minute < settings.startHour * 60 || clock.minute >= settings.endHour * 60) return;
      if (!smtpReady()) {
        await tx.filmmakerOutreachSettings.update({ where: { id: "intro" }, data: { enabled: false, lastError: "Paused: SMTP is not configured." } });
        return;
      }
      const templates = settings.templates as IntroVariant[];
      if (templates.length !== 10) throw new Error("Outreach requires ten introductory templates");
      const used = await tx.filmmakerOutreachDelivery.count({ where: { day: clock.day, ...charged } });
      const needed = Math.max(0, settings.dailyTarget - used);
      if (!needed) return;
      const old = await tx.filmmakerOutreachDelivery.findMany({ where: { status: "QUEUED", day: { not: clock.day } }, take: needed, orderBy: { scheduledAt: "asc" } });
      const fresh = await tx.$queryRaw<Array<{ id: bigint; name: string; email: string }>>`SELECT l.id, l.name, lower(trim(l."contactValue")) AS email FROM "FilmmakerLead" l LEFT JOIN "FilmmakerOutreachDelivery" d ON d.email = lower(trim(l."contactValue")) WHERE l."contactType" = 'EMAIL' AND l.verification = 'mx_valid' AND l.confidence IN ('HIGH','MEDIUM') AND d.id IS NULL ORDER BY CASE WHEN l.confidence = 'HIGH' THEN 0 ELSE 1 END, l."createdAt" DESC, l.id DESC LIMIT ${needed * 3}`;
      const rows = [...old.map(row => ({ id: row.leadId, email: row.email, name: row.name, oldId: row.id })), ...fresh.map(row => ({ ...row, oldId: null as string | null }))];
      const byVariant = await tx.filmmakerOutreachDelivery.groupBy({ by: ["variantId"], where: { day: clock.day, ...charged }, _count: true });
      const counts = Object.fromEntries(byVariant.map(row => [row.variantId, row._count]));
      const seen = new Set<string>();
      let planned = 0;
      // At least one minute between slots. Starting late may shorten today's
      // plan; the admin sees the shortfall rather than a misleading success.
      const remainingMs = (settings.endHour * 60 - clock.minute) * 60_000 - now.getSeconds() * 1000;
      const spacing = Math.max(60_000, Math.floor(remainingMs / needed));
      for (const row of rows) {
        if (planned >= needed || planned * spacing >= remainingMs) break;
        if (seen.has(row.email) || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(row.email)) continue;
        seen.add(row.email);
        const variant = pickIntroVariant(templates, counts);
        const data = { name: row.name, variantId: variant.id, subject: variant.subject, body: variant.body, day: clock.day, scheduledAt: new Date(now.getTime() + planned * spacing), status: "QUEUED" };
        const accepted = row.oldId ? await tx.filmmakerOutreachDelivery.updateMany({ where: { id: row.oldId, status: "QUEUED" }, data }) : await tx.filmmakerOutreachDelivery.createMany({ data: [{ ...data, id: randomUUID(), leadId: row.id, email: row.email, unsubscribeToken: randomBytes(24).toString("base64url") }], skipDuplicates: true });
        if (accepted.count) { counts[variant.id] = (counts[variant.id] || 0) + 1; planned++; }
      }
    }, { timeout: 20_000 });

    const delivery = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "FilmmakerOutreachSettings" WHERE id = 'intro' FOR UPDATE`;
      const settings = await tx.filmmakerOutreachSettings.findUnique({ where: { id: "intro" } });
      if (!settings?.enabled || clock.minute < settings.startHour * 60 || clock.minute >= settings.endHour * 60) return null;
      const row = await tx.filmmakerOutreachDelivery.findFirst({ where: { day: clock.day, status: "QUEUED", scheduledAt: { lte: now } }, orderBy: [{ scheduledAt: "asc" }, { id: "asc" }] });
      if (!row) return null;
      const claimed = await tx.filmmakerOutreachDelivery.updateMany({ where: { id: row.id, status: "QUEUED" }, data: { status: "SENDING", claimedAt: now } });
      return claimed.count ? row : null;
    });
    if (!delivery) return;
    // Opt-outs can arrive after planning; check the ledger again immediately
    // before handing the message to SMTP.
    const current = await prisma.filmmakerOutreachDelivery.findUnique({ where: { id: delivery.id } });
    if (current?.status !== "SENDING") return;
    const link = unsubscribeUrl(delivery.unsubscribeToken);
    const content = renderIntro(delivery.subject, delivery.body, delivery.name, link);
    const result = await deliver({ to: delivery.email, ...content, replyTo: mailboxAddress(), strict: true, headers: { "List-Unsubscribe": `<${link}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } });
    // Preserve an opt-out received while SMTP was in flight. sentAt records
    // acceptance without erasing the recipient's more important preference.
    await prisma.$transaction(async tx => {
      const row = await tx.filmmakerOutreachDelivery.findUniqueOrThrow({ where: { id: delivery.id } });
      await tx.filmmakerOutreachDelivery.update({ where: { id: row.id }, data: { status: row.status !== "SENDING" ? row.status : result.ok ? "SENT" : result.uncertain ? "UNKNOWN" : "FAILED", sentAt: result.ok ? new Date() : row.sentAt, messageId: result.messageId, error: result.error?.slice(0, 1000) || null } });
      if (!result.ok) {
        const recent = await tx.filmmakerOutreachDelivery.findMany({ where: { claimedAt: { not: null } }, orderBy: { claimedAt: "desc" }, take: 3 });
        if (recent.length === 3 && recent.every(item => ["FAILED", "UNKNOWN"].includes(item.status))) await tx.filmmakerOutreachSettings.update({ where: { id: "intro" }, data: { enabled: false, lastError: "Paused after three failed or uncertain SMTP handoffs. Check MailSuite and Sent before restarting." } });
      }
    });
  } finally { ticking = false; }
}

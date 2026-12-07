import { prisma } from "../prisma.js";
import { sendEmail } from "../utils/mailer.js";
import { creatorReadyEmail, creatorReleaseView } from "./creatorPublication.js";

export async function dispatchCreatorReleaseEmails(limit = 10, dependencies: { db?: typeof prisma; deliver?: typeof sendEmail } = {}) {
  const db = dependencies.db || prisma;
  const deliver = dependencies.deliver || sendEmail;
  const now = new Date();
  // An interrupted SMTP handoff may already have delivered. Never blindly resend it.
  await db.mailSuiteSend.updateMany({ where: { id: { startsWith: "creator-release-" }, status: "SENDING", updatedAt: { lt: new Date(now.getTime() - 15 * 60_000) } }, data: { status: "UNKNOWN", error: "Delivery was interrupted. Confirm Sent before retrying." } });
  const pending = await db.mailSuiteSend.findMany({ where: { id: { startsWith: "creator-release-" }, OR: [{ status: "PENDING" }, { status: "FAILED", attempts: { lt: 5 }, nextAttemptAt: { lte: now } }] }, orderBy: { createdAt: "asc" }, take: limit });
  const result = { sent: 0, failed: 0, unknown: 0 };
  for (const mail of pending) {
    const claimed = await db.mailSuiteSend.updateMany({ where: { id: mail.id, status: mail.status, updatedAt: mail.updatedAt }, data: { status: "SENDING", attempts: { increment: 1 }, nextAttemptAt: null } });
    if (!claimed.count) continue;
    try {
      const id = BigInt(mail.id.slice("creator-release-".length));
      const s = await db.creatorSubmission.findUnique({ where: { id }, include: { creator: true, linkedTitle: { include: { assetVersions: true, uploadJobs: { orderBy: { createdAt: "desc" }, take: 1 } } } } });
      if (!s?.releaseReadyAt || s.status !== "APPROVED" || s.creator.status !== "ACTIVE" || !s.linkedTitle || s.linkedTitle.uploadJobs[0]?.status !== "COMPLETED" || s.linkedTitle.assetVersions.some(a => a.status !== "READY" || !a.url)) {
        await db.mailSuiteSend.update({ where: { id: mail.id }, data: { status: "CANCELLED", error: "Film is no longer eligible for a release-ready email." } }); continue;
      }
      if (!creatorReleaseView(s).canPublish) {
        await db.mailSuiteSend.update({ where: { id: mail.id }, data: { status: "CANCELLED", error: "The film is no longer awaiting an eligible creator release." } }); continue;
      }
      const message = creatorReadyEmail({ id: s.id, title: s.title, creatorName: s.creator.name, isPpv: s.linkedTitle.isPpv, price: s.linkedTitle.ppvPriceNaira });
      const delivered = await deliver({ to: s.creator.email, subject: message.subject, html: message.html, text: message.body, strict: true });
      const attempts = mail.attempts + 1;
      await db.mailSuiteSend.update({ where: { id: mail.id }, data: { to: s.creator.email, subject: message.subject, body: message.body, status: delivered.ok ? "SENT" : delivered.uncertain ? "UNKNOWN" : "FAILED", sentAt: delivered.ok ? new Date() : null, messageId: delivered.messageId || null, error: delivered.error?.slice(0, 1000) || null, nextAttemptAt: !delivered.ok && !delivered.uncertain && attempts < 5 ? new Date(Date.now() + 60_000 * 2 ** (attempts - 1)) : null } });
      if (delivered.ok) result.sent++; else if (delivered.uncertain) result.unknown++; else result.failed++;
    } catch (error) {
      // Delivery could have succeeded before persistence failed. Require reconciliation.
      await db.mailSuiteSend.update({ where: { id: mail.id }, data: { status: "UNKNOWN", error: "Delivery could not be confirmed. Check Sent before retrying." } }).catch(() => {});
      result.unknown++;
    }
  }
  return result;
}

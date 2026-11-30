import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import sanitizeHtml from "sanitize-html";
import { prisma } from "../prisma.js";
import { sendEmail, mailboxAddress, smtpReady } from "../utils/mailer.js";
import { escapeEmailHtml } from "../templates/filmmakerIntro.js";

export type MailFolder = "inbox" | "sent";
const MAX_MESSAGE_BYTES = 10 * 1024 * 1024;
export const sanitiseMailboxHtml = (html: string) => sanitizeHtml(html, { allowedTags: sanitizeHtml.defaults.allowedTags, allowedAttributes: { a: ["href", "title"] }, allowedSchemes: ["http", "https", "mailto"] });
export const imapOptions = () => {
  const gmail = process.env.SMTP_HOST?.toLowerCase() === "smtp.gmail.com";
  const host = process.env.IMAP_HOST || (gmail ? "imap.gmail.com" : "");
  const user = process.env.IMAP_USER || (gmail ? process.env.SMTP_USER : "");
  const pass = process.env.IMAP_PASS || (gmail ? process.env.SMTP_PASS : "");
  if (!host || !user || !pass) throw new Error("IMAP is not configured for the Wanzami mailbox");
  return { host, port: Number(process.env.IMAP_PORT || 993), secure: true, auth: { user, pass }, logger: false as const, connectionTimeout: 12_000, greetingTimeout: 12_000, socketTimeout: 20_000, disableAutoIdle: true };
};

async function withMailbox<T>(folder: MailFolder | null, fn: (client: ImapFlow) => Promise<T>) {
  const client = new ImapFlow(imapOptions());
  // Protocol errors are returned through awaited calls; do not print credential
  // exchanges or untrusted email content to application logs.
  client.on("error", () => {});
  try {
    await client.connect();
    if (!folder) return await fn(client);
    const boxes = await client.list();
    const path = folder === "inbox" ? "INBOX" : boxes.find(box => box.specialUse === "\\Sent")?.path;
    if (!path) throw new Error("The connected mailbox has no Sent folder");
    const lock = await client.getMailboxLock(path);
    try { return await fn(client); } finally { lock.release(); }
  } finally { await client.logout().catch(() => client.close()); }
}

export async function mailboxStatus() {
  return withMailbox(null, async client => {
    const inbox = await client.status("INBOX", { messages: true, unseen: true });
    if (!inbox) throw new Error("Inbox status is unavailable");
    const folders = await client.list();
    return { connected: true, address: mailboxAddress(), smtpReady: smtpReady(), inbox: inbox.messages || 0, unread: inbox.unseen || 0, hasSent: folders.some(folder => folder.specialUse === "\\Sent"), sync: await prisma.mailSuiteState.findUnique({ where: { id: "inbox" } }) };
  });
}

export async function listMailboxMessages(folder: MailFolder, page: number, query = "") {
  return withMailbox(folder, async client => {
    const ids = await client.search(query ? { or: [{ from: query }, { to: query }, { subject: query }] } : { all: true }, { uid: true });
    const all = ids || [];
    const ordered = [...all].sort((a, b) => b - a);
    const selected = ordered.slice((page - 1) * 25, page * 25);
    const rows = selected.length ? await client.fetchAll(selected, { uid: true, envelope: true, flags: true, size: true }, { uid: true }) : [];
    const messages = rows.map(row => ({ uid: row.uid, subject: row.envelope?.subject || "(No subject)", from: row.envelope?.from || [], to: row.envelope?.to || [], date: row.envelope?.date || null, seen: row.flags?.has("\\Seen") || false, size: row.size || 0 })).sort((a, b) => b.uid - a.uid);
    return { folder, messages, total: all.length, page, totalPages: Math.max(1, Math.ceil(all.length / 25)), uidValidity: client.mailbox ? String(client.mailbox.uidValidity) : "" };
  });
}

async function readParsedMessage(client: ImapFlow, uid: number, validity?: string) {
  if (validity && client.mailbox && String(client.mailbox.uidValidity) !== validity) throw new Error("Mailbox changed. Refresh the message list before opening this email.");
  const meta = await client.fetchOne(uid, { size: true }, { uid: true });
  if (!meta) throw new Error("Message no longer exists in this folder");
  if ((meta.size || 0) > MAX_MESSAGE_BYTES) throw new Error("This message exceeds the 10 MB viewer limit. Open it in the connected email provider.");
  const source = await client.fetchOne(uid, { source: true }, { uid: true });
  if (!source || !source.source) throw new Error("Message body is unavailable");
  return simpleParser(source.source, { skipImageLinks: true });
}

export async function readMailboxMessage(folder: MailFolder, uid: number, validity?: string) {
  return withMailbox(folder, async client => {
    const message = await readParsedMessage(client, uid, validity);
    await client.messageFlagsAdd(uid, ["\\Seen"], { uid: true });
    // Remote images, scripts, forms and inline event handlers never enter the
    // admin page. HTML is additionally rendered in a sandboxed iframe.
    const html = message.html ? sanitiseMailboxHtml(message.html) : "";
    return { uid, subject: message.subject || "(No subject)", from: message.from?.value || [], to: Array.isArray(message.to) ? message.to.flatMap(item => item.value) : message.to?.value || [], replyTo: message.replyTo?.value || message.from?.value || [], date: message.date || null, messageId: message.messageId, references: typeof message.references === "string" ? [message.references] : message.references || [], text: (message.text || "").slice(0, 200_000), html, attachments: message.attachments.map((item, index) => ({ index, filename: item.filename || `Attachment ${index + 1}`, size: item.size, contentType: item.contentType })) };
  });
}

export async function mailboxAttachment(folder: MailFolder, uid: number, index: number, validity?: string) {
  return withMailbox(folder, async client => {
    const message = await readParsedMessage(client, uid, validity);
    const attachment = message.attachments[index];
    if (!attachment) throw new Error("Attachment not found");
    return { filename: attachment.filename || "attachment", content: attachment.content };
  });
}

export async function sendMailboxMessage(input: { id: string; to: string[]; subject: string; body: string; inReplyTo?: string; references?: string[] }, deliver: typeof sendEmail = sendEmail) {
  if (!smtpReady()) throw new Error("SMTP is not configured");
  const existing = await prisma.mailSuiteSend.findUnique({ where: { id: input.id } });
  if (existing) {
    if (existing.to !== input.to.join(", ") || existing.subject !== input.subject || existing.body !== input.body) throw new Error("This send key belongs to a different message. Start a new draft.");
    return existing;
  }
  try { await prisma.mailSuiteSend.create({ data: { id: input.id, to: input.to.join(", "), subject: input.subject, body: input.body } }); }
  catch (error: any) {
    if (error?.code === "P2002") return prisma.mailSuiteSend.findUniqueOrThrow({ where: { id: input.id } });
    throw error;
  }
  const result = await deliver({ to: input.to.join(", "), subject: input.subject, html: `<div style="font:16px/1.7 Arial,sans-serif">${escapeEmailHtml(input.body).replace(/\n/g, "<br/>")}</div>`, text: input.body, replyTo: mailboxAddress(), inReplyTo: input.inReplyTo, references: input.references, strict: true });
  return prisma.mailSuiteSend.update({ where: { id: input.id }, data: { status: result.ok ? "SENT" : result.uncertain ? "UNKNOWN" : "FAILED", sentAt: result.ok ? new Date() : null, messageId: result.messageId || null, error: result.error?.slice(0, 1000) || null } });
}

export function hardBounceRecipients(source: string): string[] {
  // A permanent DSN status is required. Temporary failures must not be
  // labelled hard bounces merely because a message mentions an email address.
  return source.split(/\r?\n\s*\r?\n/).flatMap(block => {
    if (!/^Status:\s*5\.\d+\.\d+/mi.test(block)) return [];
    const match = block.match(/^(?:Final|Original)-Recipient:\s*rfc822;\s*([^\s<>;]+)/mi);
    return match ? [match[1].trim().toLowerCase()] : [];
  });
}

export function isOutreachOptOut(text: string): boolean {
  const reply = text.split(/^(?:On .+wrote:|From:\s|>\s?|[- ]*Original Message[- ]*)/mi)[0].slice(0, 5000);
  return /^\s*(?:(?:please|kindly)\s+|I(?: would|'d) like to\s+)?(?:unsubscribe\b|remove me\b|stop (?:emailing|contacting|sending)\b|do not (?:contact|email)\b|don['’]t (?:contact|email)\b)/mi.test(reply);
}

let syncing = false;
export async function syncOutreachReplies() {
  if (syncing) return;
  syncing = true;
  try {
    await withMailbox("inbox", async client => {
      const validity = client.mailbox ? String(client.mailbox.uidValidity) : "";
      const state = await prisma.mailSuiteState.findUnique({ where: { id: "inbox" } });
      const lastUid = state?.uidValidity === validity ? state.lastUid : 0;
      const found = await client.search({ all: true }, { uid: true });
      // Initial sync considers the last 100 messages; following syncs consume
      // new UIDs in ascending batches so a busy mailbox never loses a page.
      const all = [...(found || [])].sort((a, b) => a - b);
      const fresh = lastUid ? all.filter(uid => uid > lastUid).slice(0, 100) : all.slice(-100);
      const rows = fresh.length ? await client.fetchAll(fresh, { uid: true, envelope: true, headers: ["auto-submitted", "content-type"], size: true }, { uid: true }) : [];
      for (const row of rows) {
        const from = row.envelope?.from?.map(address => address.address?.toLowerCase()).filter(Boolean) as string[] || [];
        const date = row.envelope?.date || new Date();
        const headers = row.headers?.toString() || "";
        if (/multipart\/report|delivery-status/i.test(headers) || from.some(address => /mailer-daemon|postmaster/.test(address))) {
          if ((row.size || 0) <= MAX_MESSAGE_BYTES) {
            const raw = await client.fetchOne(row.uid, { source: true }, { uid: true });
            const parsed = raw && raw.source ? await simpleParser(raw.source) : null;
            const decodedReports = parsed?.attachments.filter(item => item.contentType === "message/delivery-status").map(item => item.content.toString()).join("\n\n") || "";
            for (const email of hardBounceRecipients(`${raw && raw.source ? raw.source.toString() : ""}\n\n${decodedReports}`)) {
              await prisma.filmmakerOutreachDelivery.updateMany({ where: { email, sentAt: { lte: date }, status: { in: ["SENT", "REPLIED"] } }, data: { status: "BOUNCED", error: "Permanent delivery failure received by MailSuite" } });
            }
          }
        } else if (from.length && !/^(?:auto-submitted):\s*(?!no\s*$)\S+/mi.test(headers)) {
          const matched = await prisma.filmmakerOutreachDelivery.count({ where: { email: { in: from } } });
          let optedOut = false;
          if (matched && (row.size || 0) <= MAX_MESSAGE_BYTES) {
            const raw = await client.fetchOne(row.uid, { source: true }, { uid: true });
            const parsed = raw && raw.source ? await simpleParser(raw.source) : null;
            optedOut = isOutreachOptOut(parsed?.text || "");
          }
          if (optedOut) {
            await prisma.filmmakerOutreachDelivery.updateMany({ where: { email: { in: from } }, data: { status: "UNSUBSCRIBED" } });
          } else {
            await prisma.filmmakerOutreachDelivery.updateMany({ where: { email: { in: from }, sentAt: { lte: date }, status: "SENT" }, data: { status: "REPLIED" } });
          }
        }
      }
      const highest = fresh.length ? Math.max(...fresh) : lastUid;
      // A second worker may have already progressed farther; never regress its
      // cursor. UID validity is checked separately when a mailbox is rebuilt.
      await prisma.$transaction(async tx => {
        const current = await tx.mailSuiteState.findUnique({ where: { id: "inbox" } });
        await tx.mailSuiteState.upsert({ where: { id: "inbox" }, create: { id: "inbox", uidValidity: validity, lastUid: highest, lastSyncAt: new Date() }, update: { uidValidity: validity, lastUid: current?.uidValidity === validity ? Math.max(highest, current.lastUid) : highest, lastSyncAt: new Date(), lastError: null } });
      });
    });
  } catch {
    await prisma.mailSuiteState.upsert({ where: { id: "inbox" }, create: { id: "inbox", lastError: "Mailbox sync could not connect. Check MailSuite connection." }, update: { lastError: "Mailbox sync could not connect. Check MailSuite connection." } }).catch(() => {});
  } finally { syncing = false; }
}

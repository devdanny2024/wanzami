import { Router, Request, Response } from "express";
import { z } from "zod";
import { requireAdmin, requireAuth, requirePermission } from "../middleware/auth.js";
import { Permission } from "../auth/permissions.js";
import { prisma } from "../prisma.js";
import { mailboxAttachment, mailboxStatus, listMailboxMessages, readMailboxMessage, sendMailboxMessage, syncOutreachReplies } from "../services/mailSuite.js";

const router = Router();
router.use("/admin/mailsuite", requireAuth, requireAdmin, requirePermission(Permission.EMAIL_MANAGE));
const querySchema = z.object({ folder: z.enum(["inbox", "sent"]).default("inbox"), page: z.coerce.number().int().min(1).max(10000).default(1), search: z.string().trim().max(200).default(""), validity: z.string().max(50).optional() });
const safe = (handler: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response) => {
  void handler(req, res).catch((error: Error) => {
    const safeMessage = /^(Message no longer|Mailbox changed|This message exceeds|Attachment not found|This send key|SMTP is not configured)/.test(error.message) ? error.message : "The mailbox is temporarily unavailable. Check its connection and try again.";
    res.status(502).json({ message: safeMessage });
  });
};

router.get("/admin/mailsuite/status", safe(async (_req, res) => res.json(await mailboxStatus())));
router.get("/admin/mailsuite/messages", safe(async (req, res) => {
  const q = querySchema.safeParse(req.query);
  if (!q.success) return res.status(400).json({ message: "Invalid mailbox query" });
  return res.json(await listMailboxMessages(q.data.folder, q.data.page, q.data.search));
}));
router.get("/admin/mailsuite/messages/:uid", safe(async (req, res) => {
  const q = querySchema.safeParse(req.query), uid = z.coerce.number().int().positive().safeParse(req.params.uid);
  if (!q.success || !uid.success) return res.status(400).json({ message: "Invalid message reference" });
  return res.json(await readMailboxMessage(q.data.folder, uid.data, q.data.validity));
}));
router.get("/admin/mailsuite/attachment/:uid/:index", safe(async (req, res) => {
  const q = querySchema.safeParse(req.query), uid = z.coerce.number().int().positive().safeParse(req.params.uid), index = z.coerce.number().int().min(0).max(200).safeParse(req.params.index);
  if (!q.success || !uid.success || !index.success) return res.status(400).json({ message: "Invalid attachment reference" });
  const attachment = await mailboxAttachment(q.data.folder, uid.data, index.data, q.data.validity);
  res.setHeader("Content-Type", "application/octet-stream");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(attachment.filename.replace(/[\r\n]/g, ""))}`);
  return res.send(attachment.content);
}));
const messageId = z.string().max(998).regex(/^<[^<>\r\n]+>$/);
const sendSchema = z.object({ id: z.string().uuid(), to: z.array(z.string().trim().email().max(320)).min(1).max(20), subject: z.string().trim().min(1).max(200).regex(/^[^\r\n]+$/), body: z.string().trim().min(1).max(50000), inReplyTo: messageId.optional(), references: z.array(messageId).max(30).optional() });
router.post("/admin/mailsuite/send", safe(async (req, res) => {
  const input = sendSchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: "Provide valid recipients, a subject and message text.", issues: input.error.issues });
  const result = await sendMailboxMessage(input.data);
  return res.status(result.status === "SENT" ? 200 : result.status === "FAILED" ? 502 : 202).json(result);
}));
router.get("/admin/mailsuite/outbox", safe(async (_req, res) => res.json({ messages: await prisma.mailSuiteSend.findMany({ orderBy: { createdAt: "desc" }, take: 100 }) })));
router.post("/admin/mailsuite/sync", safe(async (_req, res) => {
  await syncOutreachReplies();
  return res.json({ sync: await prisma.mailSuiteState.findUnique({ where: { id: "inbox" } }) });
}));
export default router;

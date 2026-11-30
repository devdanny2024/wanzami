import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth.js";
import { Permission } from "../auth/permissions.js";
import { prisma } from "../prisma.js";
import { outreachStatus, saveOutreachSettings } from "../services/filmmakerOutreach.js";
import { escapeEmailHtml } from "../templates/filmmakerIntro.js";

const router = Router();
router.use("/admin/filmmaker-outreach", requireAuth, requireAdmin, requirePermission(Permission.EMAIL_MANAGE));
router.get("/admin/filmmaker-outreach", async (_req, res) => {
  try { return res.json(await outreachStatus()); }
  catch { return res.status(503).json({ message: "Outreach is unavailable. Check the database migration and worker." }); }
});
const variantSchema = z.object({ id: z.string().regex(/^intro-(0[1-9]|10)$/), label: z.string().trim().min(1).max(100), subject: z.string().trim().min(1).max(200).regex(/^[^\r\n]+$/), body: z.string().trim().min(1).max(10000) });
export const outreachSettingsSchema = z.object({ enabled: z.boolean(), dailyTarget: z.number().int().min(50).max(500), startHour: z.number().int().min(0).max(22), endHour: z.number().int().min(1).max(23), templates: z.array(variantSchema).length(10).refine(rows => new Set(rows.map(row => row.id)).size === 10, "Each template must have a unique ID") }).refine(value => value.endHour > value.startHour, "End time must follow start time").refine(value => value.dailyTarget <= (value.endHour - value.startHour) * 60, "Allow at least one minute per introductory email");
router.put("/admin/filmmaker-outreach", async (req, res) => {
  const input = outreachSettingsSchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: input.error.issues[0]?.message || "Invalid outreach settings" });
  try { return res.json({ settings: await saveOutreachSettings(input.data) }); }
  catch { return res.status(503).json({ message: "Could not save outreach. Confirm SMTP and database availability." }); }
});
const markSchema = z.object({ id: z.string().min(1).max(100), status: z.enum(["REPLIED", "BOUNCED", "SUPPRESSED", "UNSUBSCRIBED", "CONFIRMED_SENT", "CONFIRMED_UNSENT"]) });
router.post("/admin/filmmaker-outreach/recipient", async (req, res) => {
  const input = markSchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ message: "Invalid recipient update" });
  try {
    const row = await prisma.filmmakerOutreachDelivery.findUnique({ where: { id: input.data.id } });
    if (!row) return res.status(404).json({ message: "Recipient not found" });
    const resolving = input.data.status.startsWith("CONFIRMED_");
    if (resolving && row.status !== "UNKNOWN") return res.status(409).json({ message: "Only uncertain deliveries need resolution" });
    const status = input.data.status === "CONFIRMED_SENT" ? "SENT" : input.data.status === "CONFIRMED_UNSENT" ? "QUEUED" : input.data.status;
    const updated = await prisma.filmmakerOutreachDelivery.update({ where: { id: row.id }, data: { status, ...(input.data.status === "CONFIRMED_SENT" ? { sentAt: row.sentAt || new Date() } : {}), ...(input.data.status === "CONFIRMED_UNSENT" ? { day: "replan", claimedAt: null } : {}), error: resolving ? "SMTP result resolved by an admin after checking Sent." : null } });
    return res.json({ id: updated.id, status: updated.status });
  } catch { return res.status(503).json({ message: "Could not update this recipient" }); }
});

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{32}$/);
router.get("/filmmaker-outreach/unsubscribe/:token", async (req, res) => {
  if (!tokenSchema.safeParse(req.params.token).success) return res.status(404).send("Link not found");
  try {
    const row = await prisma.filmmakerOutreachDelivery.findUnique({ where: { unsubscribeToken: req.params.token } });
    if (!row) return res.status(404).send("Link not found");
    res.setHeader("Cache-Control", "no-store");res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'");
    return res.type("html").send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Wanzami email preferences</title><body style="background:#0c0d0f;color:#f4f2ed;font:16px/1.7 Arial;padding:12vw 24px"><main style="max-width:520px;margin:auto"><strong style="color:#fd7e14">WANZAMI</strong><h1>Email preferences</h1><p>${row.status === "UNSUBSCRIBED" ? "You have been removed from filmmaker outreach." : "Stop introductory filmmaker emails from Wanzami?"}</p>${row.status === "UNSUBSCRIBED" ? "" : `<form method="post" action="/api/filmmaker-outreach/unsubscribe/${escapeEmailHtml(req.params.token)}"><button style="background:#fd7e14;color:#1b1007;padding:14px 22px;border:0;border-radius:4px;font-size:16px">Unsubscribe</button></form>`}</main></body></html>`);
  } catch { return res.status(503).send("Email preferences are temporarily unavailable. Please try again."); }
});
// A POST, rather than a GET, prevents security scanners from opting recipients
// out just by previewing links. Also accepts RFC 8058 one-click requests.
router.post("/filmmaker-outreach/unsubscribe/:token", async (req, res) => {
  if (!tokenSchema.safeParse(req.params.token).success) return res.status(404).send("Link not found");
  try {
    const result = await prisma.filmmakerOutreachDelivery.updateMany({ where: { unsubscribeToken: req.params.token }, data: { status: "UNSUBSCRIBED" } });
    if (!result.count) return res.status(404).send("Link not found");
    res.setHeader("Cache-Control", "no-store");
    return res.type("html").send('<!doctype html><html lang="en"><meta charset="utf-8"><title>Unsubscribed - Wanzami</title><body style="background:#0c0d0f;color:#f4f2ed;font:18px/1.7 Arial;padding:15vw 24px;text-align:center"><h1>You’re unsubscribed.</h1><p>Wanzami will not send further filmmaker introductions to this address.</p></body></html>');
  } catch { return res.status(503).send("Please try again shortly."); }
});
export default router;

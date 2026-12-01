import { Router } from "express";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth.js";
import { Permission } from "../auth/permissions.js";
import {
  importFilmmakerLeads,
  listFilmmakerLeads,
  whatsappQueueStatus,
  claimNextWhatsappLead,
  recordLeadOutcome,
} from "../controllers/filmmakerLeadController.js";

const router = Router();

// Machine-to-machine: the scraper posts here with a shared token, not a session.
router.post("/admin/filmmaker-leads/import", importFilmmakerLeads);

// Human: reuses CREATORS_MANAGE because this list exists to recruit creators.
router.get(
  "/admin/filmmaker-leads",
  requireAuth,
  requireAdmin,
  requirePermission(Permission.CREATORS_MANAGE),
  listFilmmakerLeads
);

// Manual WhatsApp outreach queue. Same permission as the list: this work is creator recruiting.
const canWork = [requireAuth, requireAdmin, requirePermission(Permission.CREATORS_MANAGE)];
router.get("/admin/filmmaker-leads/whatsapp-queue", ...canWork, whatsappQueueStatus);
router.post("/admin/filmmaker-leads/whatsapp-queue/claim", ...canWork, claimNextWhatsappLead);
router.post("/admin/filmmaker-leads/:id/outreach", ...canWork, recordLeadOutcome);

export default router;

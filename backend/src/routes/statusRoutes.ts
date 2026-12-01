import { Router } from "express";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth.js";
import { Permission } from "../auth/permissions.js";
import { getPublicStatus, adminStatusOverview, adminCreateIncident, adminAddIncidentUpdate } from "../controllers/statusController.js";

const router = Router();

// Public: the page everyone can open.
router.get("/status", getPublicStatus);

// Team: raw watchdog detail and manual notices.
const canOps = [requireAuth, requireAdmin, requirePermission(Permission.OPS_MANAGE)];
router.get("/admin/status", ...canOps, adminStatusOverview);
router.post("/admin/status/incidents", ...canOps, adminCreateIncident);
router.post("/admin/status/incidents/:id/updates", ...canOps, adminAddIncidentUpdate);

export default router;

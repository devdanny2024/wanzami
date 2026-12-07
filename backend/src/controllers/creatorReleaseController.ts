import type { Response } from "express";
import type { CreatorAuthenticatedRequest } from "../middleware/creatorAuth.js";
import { auditLog } from "../utils/audit.js";
import { prisma } from "../prisma.js";
import { publishCreatorFilm, publishCreatorSchema } from "../services/creatorPublication.js";
import { FilmReviewError } from "../services/creatorFilmReview.js";
export async function publishCreatorSubmission(req: CreatorAuthenticatedRequest, res: Response) {
  if (!req.creator) return res.status(401).json({ message: "Unauthorized" });
  if (!/^\d+$/.test(req.params.id || "") || !publishCreatorSchema.safeParse(req.body).success) return res.status(400).json({ message: "Confirm that you want to make this film live." });
  try {
    const title = await prisma.$transaction(tx => publishCreatorFilm(tx, BigInt(req.params.id), req.creator!.creatorId));
    void auditLog({ action: "CREATOR_TITLE_PUBLISH", resource: title.id.toString(), detail: { creatorId: req.creator.creatorId.toString(), submissionId: req.params.id, priceNaira: title.ppvPriceNaira } });
    return res.json({ ok: true, publicationStatus: "LIVE", linkedTitleId: title.id.toString(), viewerUrl: `https://www.wanzami.tv/title/${title.id}`, isPpv: title.isPpv, ppvPriceNaira: title.ppvPriceNaira, ppvCurrency: title.ppvCurrency });
  } catch (error) {
    if (error instanceof FilmReviewError) return res.status(error.status).json({ message: error.message });
    console.error("Creator publication failed", { submissionId: req.params.id });
    return res.status(503).json({ message: "Could not publish your film. Refresh the page before trying again." });
  }
}

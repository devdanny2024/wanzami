import { z } from "zod";
import { Prisma, Rendition } from "@prisma/client";
import { LANGUAGE_SLUGS, COLLECTION_SLUGS, GENRE_SLUGS, parseLanguages } from "../utils/discoverTaxonomy.js";
import { missingDeliveryRequirements } from "./creatorDelivery.js";
import { config } from "../config.js";

export const RIGHTS_DOCUMENT_KINDS = ["copyright_certificate", "assignment_agreement", "licence_agreement"];
export class FilmReviewError extends Error { constructor(public status: number, message: string) { super(message); } }
export const approvalSchema = z.object({
  languages: z.array(z.enum(LANGUAGE_SLUGS)).min(1).max(11),
  genres: z.array(z.enum(GENRE_SLUGS)).min(1).max(10),
  collections: z.array(z.enum(COLLECTION_SLUGS)).min(1).max(12),
  rightsVerified: z.literal(true),
  reviewNote: z.string().trim().max(2000).optional(),
}).strict();
export const creatorRenditions: Rendition[] = ["R1080", "R720", "R360"];

// A row lock makes concurrent reviewers create exactly one catalogue entry/job.
export async function approveCreatorFilm(tx: Prisma.TransactionClient, id: bigint, reviewerId: bigint, input: z.infer<typeof approvalSchema>, bytes: number) {
  await tx.$queryRaw`SELECT id FROM "CreatorSubmission" WHERE id = ${id} FOR UPDATE`;
  const s = await tx.creatorSubmission.findUnique({ where: { id }, include: { documents: true, creator: true } });
  if (!s) throw new FilmReviewError(404, "Submission not found");
  if (!["SUBMITTED", "IN_REVIEW"].includes(s.status) || s.linkedTitleId) throw new FilmReviewError(409, "This submission cannot be approved again");
  if (s.creator.status !== "ACTIVE" || !s.creator.onboardedAt) throw new FilmReviewError(409, "Creator onboarding must be complete");
  if (!s.fileKey || !s.masterUploadedAt || !s.synopsis || !s.posterUrl || !s.rightsDeclared || !s.rightsDeclaredName || !s.documents.some(d => RIGHTS_DOCUMENT_KINDS.includes(d.kind))) throw new FilmReviewError(409, "Completed film, artwork and Film KYC evidence are required");
  const missing = missingDeliveryRequirements(s, s.requirementsVersion >= 2);
  if (missing.length) throw new FilmReviewError(409, `Complete the viewer release package: ${missing.join(", ")}`);
  const languages = parseLanguages(input.languages).values;
  const genres = [...new Set(input.genres)];
  const collections = [...new Set(input.collections)];
  const title = await tx.title.create({ data: {
    type: "MOVIE", name: s.title, description: s.synopsis, genres, languages, collections,
    language: languages[0], cast: s.cast, crew: s.crew, maturityRating: s.maturityRating,
    runtimeMinutes: s.runtimeMinutes, releaseDate: s.releaseDate, posterUrl: s.posterUrl,
    thumbnailUrl: s.thumbnailUrl,
    trailerUrl: s.trailerKey && s.trailerUploadedAt ? `s3://${config.s3.bucket}/${s.trailerKey}` : null,
    archived: true, pendingReview: true,
    // Preserve the submitted price when the review team approves the film.
    isPpv: (s.suggestedPpvPriceNaira ?? 0) > 0,
    ppvPriceNaira: (s.suggestedPpvPriceNaira ?? 0) > 0 ? s.suggestedPpvPriceNaira : null,
    ppvCurrency: "NGN",
  } });
  await tx.assetVersion.createMany({ data: creatorRenditions.map(rendition => ({ titleId: title.id, rendition, status: "PROCESSING" as const })) });
  const job = await tx.uploadJob.create({ data: {
    titleId: title.id, status: "PROCESSING", bytesTotal: BigInt(bytes), bytesUploaded: BigInt(bytes),
    payload: { key: s.fileKey, renditions: creatorRenditions, creatorSubmissionId: id.toString() },
  } });
  const updated = await tx.creatorSubmission.update({ where: { id }, data: {
    status: "APPROVED", linkedTitleId: title.id, languages, genres, collections,
    filmKycReviewedAt: new Date(), filmKycReviewerId: reviewerId, categoryReviewedAt: new Date(), reviewNote: input.reviewNote || null,
  } });
  return { submission: updated, job, key: s.fileKey };
}

export async function assertCreatorFilmPublishable(tx: Pick<Prisma.TransactionClient, "creatorSubmission" | "title" | "uploadJob">, titleId: bigint, changes?: { genres?: string[]; languages?: string[]; collections?: string[] }, allowLegacyLiveEdit = false) {
  const links = await tx.creatorSubmission.findMany({ where: { linkedTitleId: titleId }, include: { creator: { select: { status: true } } } });
  if (!links.length) return; // Existing staff-uploaded catalogue uses its established workflow.
  const title = await tx.title.findUnique({ where: { id: titleId }, include: { assetVersions: true } });
  if (!title) throw new FilmReviewError(404, "Title not found");
  // Existing live, manually linked films keep normal metadata editing. This
  // exception cannot expose a hidden film or bypass a new publish action.
  if (allowLegacyLiveEdit && !title.archived && !title.pendingReview && links.every(s => s.status === "APPROVED" && !s.filmKycReviewedAt && !s.categoryReviewedAt && !s.masterUploadedAt)) return;
  if (links.some(s => s.status !== "APPROVED" || !s.filmKycReviewedAt || !s.categoryReviewedAt || s.creator.status !== "ACTIVE")) throw new FilmReviewError(409, "Film KYC and category approval are required before publication");
  if (links.some(s => s.requirementsVersion >= 2) && (!title.thumbnailUrl || !title.trailerUrl || !title.posterUrl || !title.description || !title.runtimeMinutes || !title.releaseDate || !title.maturityRating || !title.cast.length || !title.crew.length)) throw new FilmReviewError(409, "Complete the trailer, artwork, credits and movie details before publication");
  const categories = { ...title, ...changes };
  if (!categories.languages.length || categories.languages.some(x => !(LANGUAGE_SLUGS as readonly string[]).includes(x)) || !categories.genres.length || categories.genres.some(x => !(GENRE_SLUGS as readonly string[]).includes(x)) || !categories.collections.length || categories.collections.some(x => !(COLLECTION_SLUGS as readonly string[]).includes(x))) throw new FilmReviewError(409, "Select valid language, genre and collection categories before publication");
  const latest = await tx.uploadJob.findFirst({ where: { titleId }, orderBy: { createdAt: "desc" } });
  if (latest?.status !== "COMPLETED" || !title.assetVersions.length || title.assetVersions.some(a => a.status !== "READY" || !a.url)) throw new FilmReviewError(409, "Video processing must complete before publication");
}

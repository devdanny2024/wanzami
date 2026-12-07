import type { Prisma, CreatorSubmission, Title, AssetVersion, UploadJob } from "@prisma/client";
import { z } from "zod";
import { assertCreatorFilmPublishable, FilmReviewError } from "./creatorFilmReview.js";
import { cinemaEmail, emailParagraph, emailGreeting, emailButton, emailNotice, emailSubject, escapeEmailHtml } from "../templates/cinemaEmail.js";

export const creatorOrigin = () => (process.env.CREATOR_ORIGIN || "https://creator.wanzami.tv").replace(/\/+$/, "");
export const publishCreatorSchema = z.object({ confirm: z.literal(true) }).strict();
export type ReleaseSubmission = CreatorSubmission & { linkedTitle?: (Title & { assetVersions?: AssetVersion[]; uploadJobs?: UploadJob[] }) | null };
export function creatorReleaseView(s: ReleaseSubmission) {
  const t = s.linkedTitle;
  const live = Boolean(t && !t.archived && !t.pendingReview);
  const jobStatus = t?.uploadJobs?.[0]?.status;
  let reason: string | null = null;
  if (!t || s.status !== "APPROVED") reason = "Film approval is required before publication.";
  else if (s.firstPublishedAt && !live || !t.pendingReview && !live) reason = "This release is held by the Wanzami team. Contact your representative.";
  else if (!s.filmKycReviewedAt || !s.categoryReviewedAt) reason = "Film KYC and category approval are required.";
  else if (jobStatus !== "COMPLETED" || !t.assetVersions?.length || t.assetVersions.some(a => a.status !== "READY" || !a.url)) reason = jobStatus === "FAILED" ? "Video processing needs the team’s attention." : "Your video is still processing.";
  else if (t.isPpv && (!Number.isInteger(t.ppvPriceNaira) || (t.ppvPriceNaira ?? 0) <= 0 || t.ppvCurrency !== "NGN")) reason = "The team must confirm the purchase price before release.";
  else if (t.availableFrom && t.availableFrom > new Date()) reason = "The approved release window has not started.";
  else if (t.leavingAt && t.leavingAt <= new Date()) reason = "The approved release window has ended.";
  else if (!s.releaseReadyAt) reason = "The team is preparing your release controls.";
  return {
    publicationStatus: live ? "LIVE" : !reason ? "READY" : jobStatus === "FAILED" ? "FAILED" : jobStatus === "COMPLETED" ? "HELD" : jobStatus || (t ? "PENDING" : null),
    canPublish: !live && !reason,
    publishBlockedReason: live ? null : reason,
    releaseReadyAt: s.releaseReadyAt,
    firstPublishedAt: s.firstPublishedAt,
    isPpv: t?.isPpv ?? false,
    ppvPriceNaira: t?.ppvPriceNaira ?? null,
    ppvCurrency: t?.ppvCurrency ?? "NGN",
    viewerUrl: t ? `https://www.wanzami.tv/title/${t.id}` : null,
  };
}

export function creatorReadyEmail(input: { id: bigint; title: string; creatorName: string; isPpv: boolean; price: number | null }) {
  const url = `${creatorOrigin()}/creators/submissions/${input.id}`;
  const price = input.isPpv ? `₦${input.price!.toLocaleString("en-NG")}` : "Free to watch";
  const subject = emailSubject(`${input.title} is approved and processed — ready when you are`);
  const body = `Hi ${input.creatorName},\n\n${input.title} has been approved and video processing is complete.\n\nViewer purchase price: ${price}.\n\nYour movie is ready, but it is not live yet. You choose the release time. Open your film in the Creator Hub and select “Make live” whenever you are ready.\n\nManage your release: ${url}\n\nThe Wanzami Team`;
  const html = cinemaEmail({ title: subject, label: "Your film is ready", heading: "Your story. Your opening night.", preheader: `${input.title} is approved and processed. Choose when to go live.`, homeUrl: creatorOrigin(),
    bodyHtml: emailGreeting(input.creatorName) + emailParagraph(`<strong>${escapeEmailHtml(input.title)}</strong> has been approved and video processing is complete.`) + emailNotice(`Viewer purchase price: <strong>${escapeEmailHtml(price)}</strong>`) + emailParagraph("Your movie is ready, but it is not live yet. You choose the release time. Open your film in the Creator Hub and select <strong>Make live</strong> whenever you are ready.") + emailButton("Manage your release", url) + emailParagraph("Need a hand? Contact your Wanzami representative through the Creator Hub."), footerNote: "This is an update about your film submission to Wanzami." });
  return { subject, body, html };
}

/** Called in the transaction which records transcode completion. No SMTP work here. */
export async function prepareCreatorRelease(tx: Prisma.TransactionClient, titleId: bigint) {
  const found = await tx.creatorSubmission.findFirst({ where: { linkedTitleId: titleId, status: "APPROVED" } });
  if (!found) return false;
  await tx.$queryRaw`SELECT id FROM "CreatorSubmission" WHERE id = ${found.id} FOR UPDATE`;
  const s = await tx.creatorSubmission.findUnique({ where: { id: found.id }, include: { creator: true, linkedTitle: { include: { assetVersions: true, uploadJobs: { orderBy: { createdAt: "desc" }, take: 1 } } } } });
  if (!s?.linkedTitle || s.status !== "APPROVED" || s.firstPublishedAt || !s.linkedTitle.archived || !s.linkedTitle.pendingReview) return false;
  try { await assertCreatorFilmPublishable(tx, titleId); }
  catch (e) { if (e instanceof FilmReviewError) return false; throw e; }
  if (s.linkedTitle.isPpv && (!(s.linkedTitle.ppvPriceNaira! > 0) || s.linkedTitle.ppvCurrency !== "NGN")) return false;
  const email = creatorReadyEmail({ id: s.id, title: s.title, creatorName: s.creator.name, isPpv: s.linkedTitle.isPpv, price: s.linkedTitle.ppvPriceNaira });
  const id = `creator-release-${s.id}`;
  const exists = await tx.mailSuiteSend.findUnique({ where: { id } });
  if (!s.releaseReadyAt) await tx.creatorSubmission.update({ where: { id: s.id }, data: { releaseReadyAt: new Date() } });
  if (!exists) {
    await tx.mailSuiteSend.create({ data: { id, to: s.creator.email, subject: email.subject, body: email.body, status: "PENDING" } });
    await tx.creatorNotification.create({ data: { creatorId: s.creatorId, submissionId: s.id, type: "SUBMISSION_APPROVED", title: "Your film is ready to publish", body: `“${s.title}” is approved and processed. Open your film and choose Make live whenever you are ready.` } });
  }
  return true;
}

export async function publishCreatorFilm(tx: Prisma.TransactionClient, submissionId: bigint, creatorId: bigint) {
  const owned = await tx.creatorSubmission.findFirst({ where: { id: submissionId, creatorId } });
  if (!owned?.linkedTitleId) throw new FilmReviewError(404, "Approved film not found");
  // Every publication path locks the title before touching its submission.
  await tx.$queryRaw`SELECT id FROM "Title" WHERE id = ${owned.linkedTitleId} FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM "CreatorSubmission" WHERE id = ${submissionId} FOR UPDATE`;
  const s = await tx.creatorSubmission.findFirst({ where: { id: submissionId, creatorId }, include: { linkedTitle: { include: { assetVersions: true, uploadJobs: { orderBy: { createdAt: "desc" }, take: 1 } } } } });
  if (!s?.linkedTitle) throw new FilmReviewError(404, "Approved film not found");
  await assertCreatorFilmPublishable(tx, s.linkedTitle.id);
  if (!s.linkedTitle.archived && !s.linkedTitle.pendingReview) return s.linkedTitle;
  const view = creatorReleaseView(s);
  if (!view.canPublish) throw new FilmReviewError(409, view.publishBlockedReason || "This film cannot be published");
  const title = await tx.title.update({ where: { id: s.linkedTitle.id }, data: { archived: false, pendingReview: false, availability: "LIVE" } });
  await tx.creatorSubmission.update({ where: { id: s.id }, data: { firstPublishedAt: s.firstPublishedAt || new Date() } });
  return title;
}

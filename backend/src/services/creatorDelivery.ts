import { z } from "zod";
import type { CreatorSubmission, CreatorDocument } from "@prisma/client";

export const deliveryLink = z.string().trim().max(2048).url().refine(value => {
  const u = new URL(value);
  return u.protocol === "https:" && !u.username && !u.password && u.hostname.includes(".") && !/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/i.test(u.hostname) && !u.hostname.endsWith(".local");
}, "Use an HTTPS sharing link without sign-in credentials");
export const assistanceSchema = z.object({
  contactMethod: z.enum(["EMAIL", "WHATSAPP", "PHONE"]),
  contact: z.string().trim().max(120).default(""),
  note: z.string().trim().max(2000).default(""),
  links: z.object({ master: deliveryLink.optional(), trailer: deliveryLink.optional(), artwork: deliveryLink.optional(), other: deliveryLink.optional() }).strict(),
}).strict().superRefine((v, ctx) => {
  if (!Object.values(v.links).length) ctx.addIssue({ code: "custom", path: ["links"], message: "Share at least one film or asset link" });
  if (v.contactMethod === "EMAIL" && v.contact && !z.string().email().safeParse(v.contact).success) ctx.addIssue({ code: "custom", path: ["contact"], message: "Enter a valid email address" });
  if (v.contactMethod !== "EMAIL" && !/^\+?[\d ()-]{7,30}$/.test(v.contact)) ctx.addIssue({ code: "custom", path: ["contact"], message: "Enter a phone number with country code" });
});

export function missingDeliveryRequirements(s: Pick<CreatorSubmission, "title" | "synopsis" | "fileKey" | "masterUploadedAt" | "trailerKey" | "trailerUploadedAt" | "posterUrl" | "thumbnailUrl" | "language" | "genres" | "cast" | "crew" | "runtimeMinutes" | "maturityRating" | "releaseDate" | "rightsDeclared" | "rightsDeclaredName"> & { documents: Pick<CreatorDocument, "kind">[] }, full = true) {
  const missing: string[] = [];
  if (!s.title.trim() || s.title === "Untitled film") missing.push("film title");
  if (!s.synopsis?.trim()) missing.push("synopsis");
  if (!s.fileKey || !s.masterUploadedAt) missing.push("completed master film upload");
  if (!s.posterUrl) missing.push("poster");
  if (!s.language?.trim() || !s.genres.length) missing.push("spoken language and genre");
  if (!s.rightsDeclared || !s.rightsDeclaredName?.trim()) missing.push("creator’s rights declaration");
  if (!s.documents.some(d => ["copyright_certificate", "assignment_agreement", "licence_agreement"].includes(d.kind))) missing.push("copyright or distribution rights evidence");
  if (full) {
    if (!s.trailerKey || !s.trailerUploadedAt) missing.push("completed MP4 trailer upload");
    if (!s.thumbnailUrl) missing.push("landscape movie still");
    if (!s.runtimeMinutes) missing.push("runtime");
    if (!s.releaseDate) missing.push("original release date");
    if (!s.maturityRating) missing.push("age rating");
    if (!s.cast.length || !s.crew.length) missing.push("cast and crew credits");
  }
  return missing;
}

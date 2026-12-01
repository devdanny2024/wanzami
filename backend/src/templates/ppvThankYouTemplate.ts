import { cinemaEmail, emailButton, emailDate, emailFilmCard, emailGreeting, emailNotice, emailParagraph, emailSubject, escapeEmailHtml, frontendBase } from "./cinemaEmail.js";

type Rec = { title: string; posterUrl?: string | null; thumbnailUrl?: string | null; priceNaira?: number | null; url: string };
export function buildPpvThankYouEmail(params: {
  userName?: string | null;
  purchasedTitle: { id: string | number | bigint; name: string; posterUrl?: string | null; thumbnailUrl?: string | null };
  accessExpiresAt: Date; recs?: Rec[];
}) {
  const { purchasedTitle, accessExpiresAt } = params;
  const watchUrl = `${frontendBase}/title/${purchasedTitle.id}`;
  return { subject: emailSubject(`${purchasedTitle.name} is ready to watch`), html: cinemaEmail({
    title: "Your Wanzami purchase", label: "Purchase confirmed", heading: "Your film is ready.",
    preheader: `Your purchase of ${purchasedTitle.name} is confirmed.`,
    bodyHtml: emailGreeting(params.userName) + emailParagraph(`Your purchase of <strong style="color:#f4f2ed;">${escapeEmailHtml(purchasedTitle.name)}</strong> is confirmed. Settle in whenever you’re ready.`) + emailFilmCard({ name: purchasedTitle.name, url: watchUrl, imageUrl: purchasedTitle.thumbnailUrl }) + emailNotice(`Your viewing access lasts until <strong style="color:#f4f2ed;">${emailDate(accessExpiresAt)}</strong>. Sign in with the account you used to make this purchase.`) + emailButton("Watch your film", watchUrl) + ((params.recs?.length || 0) > 0 ? emailParagraph("More stories to explore") + params.recs!.slice(0, 3).map(r => emailFilmCard({ name: r.title, url: r.url, imageUrl: r.thumbnailUrl, detail: r.priceNaira ? `₦${r.priceNaira.toLocaleString("en-NG")}` : undefined })).join("") : ""),
    footerNote: "You received this because you purchased viewing access on Wanzami.",
  }) };
}

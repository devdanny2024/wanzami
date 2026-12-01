import { cinemaEmail, emailButton, emailFilmCard, emailGreeting, emailParagraph, emailSubject, frontendBase } from "./cinemaEmail.js";

export function buildPpvPendingReminderEmail(params: {
  userName?: string | null;
  title: { id: string | number | bigint; name: string; posterUrl?: string | null; thumbnailUrl?: string | null; ppvPriceNaira?: number | null; ppvCurrency?: string | null };
}) {
  const { title } = params, watchUrl = `${frontendBase}/title/${title.id}`;
  const price = title.ppvPriceNaira != null ? `${!title.ppvCurrency || title.ppvCurrency === "NGN" ? "₦" : title.ppvCurrency + " "}${title.ppvPriceNaira.toLocaleString("en-NG")}` : undefined;
  return { subject: emailSubject(`Still thinking about ${title.name}?`), html: cinemaEmail({
    title: "Your Wanzami checkout", label: "Your next watch", heading: "Pick up where you left off.",
    preheader: `Revisit ${title.name} and check your viewing options.`,
    bodyHtml: emailGreeting(params.userName) + emailParagraph("You started a checkout on Wanzami. If you’d still like to watch, revisit the film to see its current viewing options.") + emailFilmCard({ name: title.name, url: watchUrl, imageUrl: title.thumbnailUrl, detail: price }) + emailButton("Return to the film", watchUrl) + emailParagraph("Already completed your purchase? Sign in to your account to check your access."),
    footerNote: "You received this because you started a purchase on Wanzami.",
  }) };
}

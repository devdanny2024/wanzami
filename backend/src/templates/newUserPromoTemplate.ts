import { cinemaEmail, emailButton, emailFilmCard, emailGreeting, emailParagraph, frontendBase } from "./cinemaEmail.js";

type PromoTitle = { id: string | number | bigint; name: string; posterUrl?: string | null; thumbnailUrl?: string | null; priceNaira?: number | null; ppvPriceNaira?: number | null };
export function buildNewUserPromoEmail(params: { userName?: string | null; titles: PromoTitle[] }) {
  return { subject: "Find your first Wanzami film", html: cinemaEmail({
    title: "Your first Wanzami movie night", label: "Find your next story", heading: "What are you in the mood for?",
    preheader: "Discover a few films to start your Wanzami story.",
    bodyHtml: emailGreeting(params.userName) + emailParagraph("A laugh, a little suspense, or a story that stays with you. Explore these films and choose your next movie night.") + params.titles.slice(0, 6).map(t => emailFilmCard({ name: t.name, url: `${frontendBase}/title/${t.id}`, imageUrl: t.thumbnailUrl, detail: (t.priceNaira ?? t.ppvPriceNaira) != null ? `₦${(t.priceNaira ?? t.ppvPriceNaira)!.toLocaleString("en-NG")}` : undefined })).join("") + emailButton("Explore the films", frontendBase + "/movies"),
    footerNote: "You received this because you joined Wanzami and haven’t made your first purchase.",
  }) };
}

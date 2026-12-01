import { cinemaEmail, emailButton, emailFilmCard, emailGreeting, emailNotice, emailParagraph, frontendBase } from "./cinemaEmail.js";

export function buildPlatformRefreshEmailTemplate(params?: {
  name?: string | null; ctaUrl?: string; unsubscribeUrl?: string; privacyUrl?: string; helpUrl?: string;
}) {
  return { subject: "Your next story. A new Wanzami experience.", html: cinemaEmail({
    title: "The new Wanzami experience", label: "This is Wanzami", heading: "Rooted here. Felt everywhere.",
    preheader: "Explore a new look, profiles that feel like you, and African stories in focus.",
    bodyHtml: emailGreeting(params?.name || "{{name}}") + emailParagraph("Your Wanzami experience has a new look. A cinema-inspired home for the stories, voices and places that feel close to you.") + emailFilmCard({ name: "Ruin", url: frontendBase + "/movies", imageUrl: frontendBase + "/stills/ruin-hero.webp", detail: "Some stories stay with you." }) + emailNotice("A clearer way to explore films and series.<br/><br/>Guided account setup, with room to find your taste.<br/><br/>Profiles with original Wanzami avatars to make your own.") + emailButton("Experience Wanzami", params?.ctaUrl || frontendBase) + emailParagraph("Come in, look around, and find your next story.<br/>The Wanzami team"),
    unsubscribeUrl: params?.unsubscribeUrl || frontendBase + "/unsubscribe", privacyUrl: params?.privacyUrl, helpUrl: params?.helpUrl,
    footerNote: "You received this update because you have a Wanzami account.",
  }) };
}

import { cinemaEmail, emailButton, emailGreeting, emailParagraph, frontendBase } from "./cinemaEmail.js";

export const welcomeEmailTemplate = (params: { name: string }) => cinemaEmail({
  title: "Welcome to Wanzami", label: "Welcome to Wanzami", heading: "Some stories feel like home.",
  preheader: "African stories. A place to make them yours.",
  bodyHtml: emailGreeting(params.name) + emailParagraph("The laugh you recognise. The place you grew up. The character who reminds you of someone. Welcome to a home for African stories.") + emailParagraph("Once you’ve verified your email, sign in, choose your profile and find a film that speaks to you.") + emailButton("Explore Wanzami", frontendBase + "/movies") + emailParagraph("See you at the movies,<br/>The Wanzami team"),
  footerNote: "You received this because you joined Wanzami.",
});

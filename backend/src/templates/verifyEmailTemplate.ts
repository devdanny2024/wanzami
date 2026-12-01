import { cinemaEmail, emailButton, emailFallback, emailGreeting, emailNotice, emailParagraph } from "./cinemaEmail.js";

export const verifyEmailTemplate = (params: { name: string; verifyUrl: string }) => cinemaEmail({
  title: "Verify your Wanzami email", label: "Your Wanzami account", heading: "Your next story starts here.",
  preheader: "Confirm your email to finish setting up your Wanzami account.",
  bodyHtml: emailGreeting(params.name) + emailParagraph("Welcome to Wanzami. Confirm your email to finish setting up your account and discover African stories that stay with you.") + emailButton("Verify email", params.verifyUrl) + emailFallback(params.verifyUrl, "Open verification link") + emailNotice("This link expires in 24 hours. If you didn’t create this account, you can ignore this email."),
  footerNote: "You received this because a Wanzami account was created with this email address.",
});

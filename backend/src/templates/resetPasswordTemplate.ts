import { cinemaEmail, emailButton, emailFallback, emailGreeting, emailNotice, emailParagraph } from "./cinemaEmail.js";

export const resetPasswordTemplate = (params: { name: string; resetUrl: string }) => cinemaEmail({
  title: "Reset your Wanzami password", label: "Account security", heading: "Let’s get you back in.",
  preheader: "Your password reset link expires in 1 hour.",
  bodyHtml: emailGreeting(params.name) + emailParagraph("We received a request to reset your Wanzami password. Use the button below to choose a new one.") + emailButton("Reset password", params.resetUrl) + emailFallback(params.resetUrl, "Open password reset link") + emailNotice("This link expires in 1 hour. If you didn’t request a reset, you can ignore this email. Your password will stay the same."),
  footerNote: "This is a security email about your Wanzami account. Keep this link private.",
});

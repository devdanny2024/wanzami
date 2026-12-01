import { cinemaEmail, emailButton, emailFallback, emailGreeting, emailNotice, emailParagraph } from "./cinemaEmail.js";

export function buildAccountVerificationReminderEmail(params: { userName?: string | null; verifyUrl: string }) {
  return {
    subject: "Finish setting up your Wanzami account",
    html: cinemaEmail({ title: "Verify your Wanzami account", label: "One more step", heading: "Your stories are waiting.",
      preheader: "Confirm your email to finish joining Wanzami.",
      bodyHtml: emailGreeting(params.userName) + emailParagraph("You started creating a Wanzami account. Confirm your email and take the next step towards your first watch.") + emailButton("Verify email", params.verifyUrl) + emailFallback(params.verifyUrl, "Open verification link") + emailNotice("This fresh link expires in 24 hours. If you didn’t start this account, you can ignore this email."),
      footerNote: "You received this because an unverified Wanzami account uses this email address.",
    }),
  };
}

import { cinemaEmail, emailButton, emailNotice, emailParagraph, emailSubject, escapeEmailHtml, frontendBase } from "./cinemaEmail.js";

const messageHtml = (message: string) => escapeEmailHtml(message).replace(/\r?\n/g, "<br/>");
export function supportTicketEmail(params: { email: string; subject: string; message: string; adminOrigin: string }) {
  return cinemaEmail({ title: "New Wanzami support request", label: "Team notification", heading: "Someone needs a hand.",
    preheader: `A new support request: ${emailSubject(params.subject)}`, homeUrl: params.adminOrigin,
    bodyHtml: emailParagraph(`A new support request arrived from ${escapeEmailHtml(params.email)}.`) + emailNotice(`<strong style="color:#f4f2ed;">${escapeEmailHtml(params.subject)}</strong><br/><br/>${messageHtml(params.message)}`) + emailButton("Open support inbox", params.adminOrigin + "/#support"),
    footerNote: "Internal Wanzami support notification. Treat the customer’s details as private.",
  });
}
export function supportReplyEmail(params: { subject: string; message: string }) {
  return cinemaEmail({ title: "A reply from Wanzami support", label: "Here to help", heading: "You’ve got a reply.",
    preheader: `An update on your support request: ${emailSubject(params.subject)}`,
    bodyHtml: emailParagraph(`Our support team has replied to your request about <strong style="color:#f4f2ed;">${escapeEmailHtml(params.subject)}</strong>.`) + emailNotice(messageHtml(params.message)) + emailButton("Visit Wanzami support", frontendBase + "/contact"),
    footerNote: "You received this because the Wanzami team replied to your support request.",
  });
}

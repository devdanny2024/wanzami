import { cinemaEmail, emailButton, emailDate, emailFallback, emailNotice, emailParagraph, escapeEmailHtml } from "./cinemaEmail.js";

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  CONTENT_MANAGER: "Content Manager",
  BLOG_EDITOR: "Blog Editor",
  MODERATOR: "Moderator",
  SUPPORT: "Support",
  FINANCE: "Finance",
  ANALYTICS: "Analytics",
  OPS: "Ops",
};

const ROLE_BLURBS: Record<string, string> = {
  SUPER_ADMIN:
    "Full control of the platform: content, revenue, users, roles and settings.",
  CONTENT_MANAGER:
    "Upload and manage movies, series and live events across the catalogue.",
  BLOG_EDITOR: "Write, edit and publish posts on the Wanzami blog.",
  MODERATOR: "Review reports, moderate comments and keep the platform clean.",
  SUPPORT: "Answer support tickets and help viewers with their accounts.",
  FINANCE: "Track payments, payouts, invoices and pay-per-view revenue.",
  ANALYTICS: "Read viewership, engagement and revenue reporting.",
  OPS: "Run day-to-day operations: uploads, transcoding and platform health.",
};

export const roleLabel = (role: string) =>
  ROLE_LABELS[role] ?? role.replace(/_/g, " ");

export const adminInviteTemplate = (params: {
  email: string; role: string; acceptUrl: string; expiresAt: Date;
  invitedByName?: string | null; invitedByEmail?: string | null; adminOrigin: string;
}) => {
  const inviter = params.invitedByName?.trim() || params.invitedByEmail?.trim() || "The Wanzami team";
  const inviterLine = escapeEmailHtml(inviter) + (params.invitedByEmail && params.invitedByEmail !== inviter ? ` (${escapeEmailHtml(params.invitedByEmail)})` : "");
  const expiry = emailDate(params.expiresAt) + " at " + params.expiresAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }) + " (Lagos time)";
  return cinemaEmail({
    title: "Your Wanzami team invitation", label: "Team workspace", heading: "A place behind the stories.",
    preheader: `${inviter} invited you to join Wanzami as ${roleLabel(params.role)}.`, homeUrl: params.adminOrigin,
    bodyHtml: emailParagraph(`${inviterLine} invited you to join the Wanzami admin workspace.`) + emailNotice(`<strong style="color:#f4f2ed;font-size:18px;">${escapeEmailHtml(roleLabel(params.role))}</strong><br/>${escapeEmailHtml(ROLE_BLURBS[params.role] || "Access to the Wanzami admin dashboard.")}<br/><br/>Invited email: ${escapeEmailHtml(params.email)}<br/>Expires: ${escapeEmailHtml(expiry)}`) + emailParagraph("Accept your invitation to set up your name and password, then enter your team workspace.") + emailButton("Accept invitation", params.acceptUrl) + emailFallback(params.acceptUrl, "Open your invitation") + emailParagraph("If you weren’t expecting this invitation, you can ignore it. If the link expires, ask your Wanzami admin for a new one."),
    footerNote: "This invitation is for the named recipient. Keep it private and do not forward it.",
  });
};

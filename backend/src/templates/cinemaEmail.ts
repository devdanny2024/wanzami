// Wanzami Cinema email system. Inline/table layout remains readable without
// images, web fonts, media queries, or client support for rounded corners.
export const frontendBase = (process.env.APP_ORIGIN || process.env.FRONTEND_URL || "https://www.wanzami.tv").replace(/\/+$/, "");
export const emailColors = { background: "#0c0d0f", panel: "#17191c", text: "#f4f2ed", muted: "#bfc3ba", orange: "#fd7e14", line: "#35383b" };
export const emailFont = "Inter,Arial,Helvetica,sans-serif";
export const escapeEmailHtml = (value: unknown) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
export const emailSubject = (value: string) => value.replace(/[\r\n]+/g, " ");
export function emailUrl(value: string, fallback = frontendBase): string {
  try { const url = new URL(value, frontendBase); if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return escapeEmailHtml(url.href); } catch { /* Use a safe destination. */ }
  return escapeEmailHtml(fallback);
}
export const emailDate = (value: Date) => value.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
export const emailParagraph = (content: string) => `<p style="margin:0 0 20px;font-size:16px;line-height:26px;color:${emailColors.muted};">${content}</p>`;
export const emailGreeting = (name?: string | null) => emailParagraph(`Hi ${escapeEmailHtml(name?.trim() || "there")},`);
export const emailNotice = (content: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;"><tr><td style="padding:20px;background:#202327;border:1px solid ${emailColors.line};border-radius:6px;font-size:14px;line-height:23px;color:${emailColors.muted};word-wrap:break-word;overflow-wrap:anywhere;">${content}</td></tr></table>`;
export function emailButton(label: string, url: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0;"><tr><td align="center" bgcolor="${emailColors.orange}" style="border-radius:5px;mso-padding-alt:16px 28px;"><a href="${emailUrl(url)}" style="display:inline-block;padding:16px 28px;border:1px solid ${emailColors.orange};border-radius:5px;font-family:${emailFont};font-size:16px;font-weight:600;line-height:20px;color:#1b1007;text-decoration:none;text-align:center;mso-padding-alt:0;">${escapeEmailHtml(label)}</a></td></tr></table>`;
}
export const emailFallback = (url: string, label: string) => `<p style="margin:0 0 24px;font-size:13px;line-height:21px;color:${emailColors.muted};">Button not opening? <a href="${emailUrl(url)}" style="color:${emailColors.text};text-decoration:underline;">${escapeEmailHtml(label)}</a>.</p>`;

export function cinemaEmail(params: { title: string; label: string; heading: string; preheader: string; bodyHtml: string; footerNote: string; homeUrl?: string; unsubscribeUrl?: string; privacyUrl?: string; helpUrl?: string }) {
  const home = params.homeUrl || frontendBase;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><meta name="color-scheme" content="dark"/><meta name="supported-color-schemes" content="dark"/><title>${escapeEmailHtml(params.title)}</title>
<style>@media only screen and (max-width:480px){.email-outer{padding:16px 12px!important}.email-pad{padding-left:24px!important;padding-right:24px!important}.email-heading{font-size:30px!important}.email-brand{font-size:23px!important}}</style></head>
<body style="margin:0;padding:0;background:${emailColors.background};color:${emailColors.text};font-family:${emailFont};-webkit-text-size-adjust:100%;">
<div style="display:none!important;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapeEmailHtml(params.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${emailColors.background}"><tr><td align="center" class="email-outer" style="padding:40px 16px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;table-layout:fixed;background:${emailColors.panel};border:1px solid ${emailColors.line};border-radius:8px;">
<tr><td height="4" bgcolor="${emailColors.orange}" style="height:4px;font-size:0;line-height:0;">&nbsp;</td></tr>
<tr><td class="email-pad" style="padding:32px 36px;border-bottom:1px solid ${emailColors.line};"><a href="${emailUrl(home)}" style="display:inline-block;color:${emailColors.text};text-decoration:none;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="36" style="vertical-align:middle;"><img src="${emailUrl(frontendBase + "/media/mark.png")}" width="32" height="32" alt="" style="display:block;width:32px;height:32px;border:0;"/></td><td class="email-brand" style="padding-left:10px;font-size:25px;line-height:32px;font-weight:700;letter-spacing:2px;color:${emailColors.text};">WANZAMI</td></tr></table></a></td></tr>
<tr><td class="email-pad" style="padding:36px 36px 12px;word-wrap:break-word;overflow-wrap:anywhere;"><p style="margin:0 0 16px;font-size:12px;line-height:18px;font-weight:600;letter-spacing:1.6px;text-transform:uppercase;color:${emailColors.orange};">${escapeEmailHtml(params.label)}</p><h1 class="email-heading" style="margin:0 0 26px;font-family:${emailFont};font-size:36px;line-height:1.15;letter-spacing:-1px;font-weight:600;color:${emailColors.text};">${escapeEmailHtml(params.heading)}</h1>${params.bodyHtml}</td></tr>
<tr><td class="email-pad" style="padding:24px 36px 30px;border-top:1px solid ${emailColors.line};"><p style="margin:0 0 12px;font-size:13px;line-height:21px;color:${emailColors.muted};">${escapeEmailHtml(params.footerNote)}</p><p style="margin:0 0 18px;font-size:13px;line-height:22px;"><a href="${emailUrl(params.helpUrl || frontendBase + "/contact")}" style="display:inline-block;padding:6px 0;color:${emailColors.text};text-decoration:underline;">Get help</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;<a href="${emailUrl(params.privacyUrl || frontendBase + "/policy#privacy")}" style="display:inline-block;padding:6px 0;color:${emailColors.text};text-decoration:underline;">Privacy</a>${params.unsubscribeUrl ? `&nbsp;&nbsp;&middot;&nbsp;&nbsp;<a href="${emailUrl(params.unsubscribeUrl)}" style="display:inline-block;padding:6px 0;color:${emailColors.text};text-decoration:underline;">Unsubscribe</a>` : ""}</p><p style="margin:0;font-size:12px;line-height:20px;color:${emailColors.muted};">African stories. Global stage.<br/>Wanzami &middot; ${new Date().getFullYear()}</p></td></tr>
</table><!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>`;
}

export function emailFilmCard(params: { name: string; url: string; imageUrl?: string | null; detail?: string }) {
  // A missing still becomes a text card; never substitute unrelated stock art.
  const image = params.imageUrl && emailUrl(params.imageUrl, "");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;table-layout:fixed;border:1px solid ${emailColors.line};border-radius:6px;">${image ? `<tr><td><a href="${emailUrl(params.url)}"><img src="${image}" alt="A scene from ${escapeEmailHtml(params.name)}" width="526" style="display:block;width:100%;max-width:526px;height:auto;border:0;"/></a></td></tr>` : ""}<tr><td style="padding:20px;"><p style="margin:0 0 8px;font-size:20px;line-height:27px;font-weight:600;color:${emailColors.text};">${escapeEmailHtml(params.name)}</p>${params.detail ? `<p style="margin:0 0 12px;font-size:14px;line-height:22px;color:${emailColors.muted};">${escapeEmailHtml(params.detail)}</p>` : ""}<a href="${emailUrl(params.url)}" style="display:inline-block;padding:6px 0;font-size:14px;line-height:22px;color:${emailColors.text};text-decoration:underline;">Explore the film</a></td></tr></table>`;
}

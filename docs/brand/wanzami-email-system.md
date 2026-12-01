# Wanzami Cinema email system

Updated 1 December 2026. Shared renderer: `backend/src/templates/cinemaEmail.ts`.

The email system carries the current website identity into account and team communication: ink `#0C0D0F`, raised charcoal `#17191C`, Wanzami orange `#FD7E14`, warm white `#F4F2ED`, and muted text `#BFC3BA`. Use the real orange Wanzami mark and a readable text wordmark. Inter falls back to Arial/Helvetica in email clients. Headlines use sentence case; copy is warm, direct, and specific to the action.

Use a single 600px column, generous vertical spacing, 16px body text, and orange buttons with 16px vertical / 28px horizontal padding. Avoid decorative arrows, stock portraits, hard shadows, film sprocket borders, and the retired paper/monospace Call Sheet treatment. Catalogue imagery uses movie thumbnails/stills; without a still, show a text card. Never invent recommendations.

## Notifications covered

- Email verification and verification reminders.
- Password reset.
- Welcome (including Google/Apple account creation).
- Admin team invitations for every existing role.
- Purchase confirmation and checkout reminders.
- First-film recommendations and the platform-update preset.
- Internal support requests and customer support replies.

The existing delivery triggers and SMTP configuration are retained. Reset links retain their one-hour expiry; verification retains 24 hours. Admin invitations preserve their actual token URL, recipient, inviter, role and expiry (labelled Lagos time). Do not add campaign opt-outs to account-security messages. Existing platform campaign opt-out links remain descriptive links.

## Implementation

Compose new notifications with `cinemaEmail`, `emailParagraph`, `emailButton`, `emailNotice`, and `emailFallback`. Escape names, film titles and user messages through `escapeEmailHtml`; use `emailUrl` for link attributes. Preserve complete token query strings. Keep user input out of raw HTML and subject header lines.

Use inline styles and presentation tables, a fluid width, a hidden preheader, image alt text, and text content that remains useful with images blocked. Do not rely on web fonts, animation or JavaScript. Outlook gets a fixed-width conditional wrapper and button cell padding. The mailer supplies a plain-text alternative when the caller does not already provide one. Both immediate and queued campaign personalization escape replacement values.

## Verification

The backend build passes. Automated tests cover all eleven template types, reset/verification expiry text, token URLs, all eight admin roles, escaping, safe links, movie stills/prices and multipart HTML/text generation without contacting SMTP. Backend suite: 39 passed, 2 existing database-dependent integrations skipped. Browser layout checks passed at 1440px, 390px and 320px and with images blocked. Browser checks do not replace rendering tests in every version of Outlook, Gmail or Apple Mail.

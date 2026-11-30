# Filmmaker outreach and MailSuite

The Admin **Community → MailSuite** screen opens the Wanzami mailbox. **Community → Daily Outreach** manages the introductory campaign. Filmmaker Leads links directly to the campaign and shows each lead's outreach status. Both new sections require `email:manage`; existing lead browsing retains `creators:manage`.

## Daily campaign

The default target is 50 introductions every day, distributed between 09:00 and 17:00 in Africa/Lagos. Ten editable variants use the company's/channel's lead name. At each allocation, one of the least-used variants is chosen randomly: a fresh 50-recipient plan gives five slots to each variant. Every variant asks for a 15-minute conversation and a convenient day/time. The introduction does not request trailers, screeners or submission materials. No viewing, revenue or partnership terms are fabricated in the introductory copy.

Only `EMAIL` leads with `mx_valid` verification and HIGH/MEDIUM confidence qualify. WhatsApp contacts and invalid domains are excluded. A unique normalised email ledger prevents a second introduction to the same address, including differently cased scraper imports. Leads remain separate from platform User records.

The existing server cron worker plans and processes the PostgreSQL outbox every minute. It sends at most one due handoff per worker tick, respects the Lagos window, and does not require a browser or a running personal computer. A pause holds unsent deliveries. Editing templates or schedule replans unsent snapshots. Unsent reservations from an interrupted day are eligible for replanning; previously accepted introductions are never reenrolled.

The target is a send target, not a delivery guarantee. Insufficient leads, a late start, provider rejection or downtime can cause a visible shortfall. `SENT` means SMTP acceptance. The dashboard separates queued, failed and uncertain handoffs. A DATA timeout or interrupted handoff becomes `UNKNOWN`, is never automatically resent, and must be resolved after checking Sent. Three consecutive failed/uncertain handoffs pause the campaign.

Each introduction has a unique opt-out token and `List-Unsubscribe` / `List-Unsubscribe-Post` headers. GET opens a confirmation page without changing preferences; POST suppresses further introductions. Opt-out state survives a concurrent SMTP acceptance. HTML displays an Unsubscribe label instead of a raw URL. The plain-text footer offers reply-to-unsubscribe, and inbox sync recognises explicit opt-out requests without treating a quoted footer as a request.

## MailSuite

Inbox and Sent are read from the connected IMAP mailbox, not from fake local messages. Search matches sender, recipient or subject; pages use stable UIDs and validate UID validity when opening messages. Opening a message marks it seen. Replies retain Message-ID references. Manual sends use an idempotency UUID so a proxy retry cannot send the same request twice. Outbox shows requests made in MailSuite; Sent shows all provider-stored outgoing mail, including outreach and transactional mail.

Plain text is the default viewer. Formatted content is sanitised and sandboxed; scripts, forms and remote images are blocked. Attachments download as binary, with a 10 MB whole-message viewer limit. Larger mail must be opened in the provider.

Inbox synchronisation runs every five minutes. New human replies mark matching accepted introductions REPLIED. Permanent delivery-status reports mark matching records BOUNCED; temporary 4.x failures do not. Auto-responses are excluded from human reply classification. The dashboard shows sync time and connection failures.

## Configuration

Existing SMTP credentials are reused; nothing is stored in the browser. For Gmail SMTP, IMAP defaults to `imap.gmail.com:993` and the same account/app password. Other providers require `IMAP_HOST`, `IMAP_USER`, `IMAP_PASS`; `IMAP_PORT` defaults to 993 with TLS. SMTP uses existing `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM`. `API_PUBLIC_URL` builds opt-out links and defaults to the Wanzami API origin.

The VPS image uses Node 22 to support the maintained mail HTML sanitizer. Apply `20261130150000_filmmaker_outreach_mailsuite` before starting the new backend/cron image. The migration is additive: it adds outreach settings/delivery and mailbox send/sync tables, with no existing user or payment mutations. Back up the database and retain the previous app image before rollout. Preserve the server-owned Caddyfile and environment file.

The initial campaign is disabled until explicitly configured. This task authorises enabling the requested 50/day campaign after deployment and validation. Inbox sync and SMTP verification can be tested without sending an email. Do not use real lead addresses for QA.

## Validation

Run `npm run typecheck` in Admin and backend, build Admin, and run `node --import tsx --test src/templates/filmmakerIntro.test.ts` in backend. The integration test is opt-in: `OUTREACH_TEST_DATABASE` must begin with `wanzami_outreach_qa_`, and the test redirects its datasource to that separate database before importing Prisma. Its SMTP handoffs are injected fixtures; no real mail is sent. It covers balanced allocation, case-insensitive uniqueness, eligible channels, pause/resume, daily caps, ambiguous SMTP acceptance, concurrent manual-send idempotency and opt-out races.

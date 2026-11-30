import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { introVariants, pickIntroVariant, personaliseIntro, renderIntro, lagosClock } from "./filmmakerIntro.js";
import { hardBounceRecipients, sanitiseMailboxHtml, isOutreachOptOut } from "../services/mailSuite.js";
import mailRoutes from "../routes/mailSuiteRoutes.js";
import outreachRoutes, { outreachSettingsSchema } from "../routes/filmmakerOutreachRoutes.js";
import { signAccessToken } from "../auth/jwt.js";

test("50 randomised slots give every intro five allocations", () => {
  assert.equal(new Set(introVariants.map(item => item.id)).size, 10);
  const counts: Record<string, number> = {};
  for (let i = 0; i < 50; i++) { const item = pickIntroVariant(introVariants, counts, size => (i * 7) % size); counts[item.id] = (counts[item.id] || 0) + 1; }
  assert.deepEqual(Object.values(counts), Array(10).fill(5));
});
test("intro personalisation escapes content and cannot inject subject headers", () => {
  assert.equal(personaliseIntro("Hello {{name}}", "Studio\r\nBcc: other@test.test"), "Hello Studio Bcc: other@test.test");
  const rendered = renderIntro("Hello {{name}}", "Hello {{name}}\n\nA film conversation.", '<img src=x onerror="alert(1)">', "https://api.wanzami.tv/api/filmmaker-outreach/unsubscribe/example");
  assert.ok(rendered.html.includes("&lt;img"));assert.ok(!rendered.html.includes('<img src=x'));
  assert.ok(rendered.text.includes('Reply "unsubscribe"'));
  assert.ok(!rendered.text.includes("/filmmaker-outreach/unsubscribe/"));
  assert.ok(rendered.html.includes('href="https://api.wanzami.tv/api/filmmaker-outreach/unsubscribe/example">Unsubscribe</a>'));
});
test("all ten introductions ask for a 15-minute conversation without requesting film materials", () => {
  for (const item of introVariants) {
    assert.match(item.body, /15-minute conversation/);
    assert.doesNotMatch(item.body, /trailer|screener|synopsis|send.*film/i);
  }
});
test("reply opt-outs work without interpreting a quoted footer as an opt-out", () => {
  for (const text of ["Unsubscribe", "Please unsubscribe me.", "Please remove me from this list.", "Hi,\nPlease unsubscribe me.", "Stop emailing me."]) assert.ok(isOutreachOptOut(text));
  assert.ok(!isOutreachOptOut('Tuesday works.\n\nOn Monday, Wanzami wrote:\n> Prefer no further introductions? Reply "unsubscribe" to opt out.'));
  assert.ok(!isOutreachOptOut('Yes, happy to speak.\n\nPrefer no further introductions? Reply "unsubscribe" to opt out.'));
});
test("day and schedule follow Lagos across midnight", () => {
  assert.deepEqual(lagosClock(new Date("2026-11-30T23:30:00Z")), { day: "2026-12-01", minute: 30 });
});
test("settings reject duplicate templates, header injection and impossible quotas", () => {
  const base = { enabled: true, dailyTarget: 50, startHour: 9, endHour: 17, templates: introVariants };
  assert.ok(outreachSettingsSchema.safeParse(base).success);
  assert.ok(!outreachSettingsSchema.safeParse({ ...base, templates: Array(10).fill(introVariants[0]) }).success);
  assert.ok(!outreachSettingsSchema.safeParse({ ...base, endHour: 9 }).success);
  assert.ok(!outreachSettingsSchema.safeParse({ ...base, dailyTarget: 500 }).success);
  assert.ok(!outreachSettingsSchema.safeParse({ ...base, templates: introVariants.map((item,i) => i ? item : { ...item, subject: "A\r\nBcc: fake@test.test" }) }).success);
});
test("permanent DSNs are detected without confusing temporary delays", () => {
  const source = "Final-Recipient: rfc822; Film@Studio.test\r\nAction: failed\r\nStatus: 5.1.1\r\n\r\nFinal-Recipient: rfc822; other@studio.test\r\nStatus: 4.2.2";
  assert.deepEqual(hardBounceRecipients(source), ["film@studio.test"]);
});
test("mail previews strip active content and remote tracking images", () => {
  const value = sanitiseMailboxHtml('<p onclick="alert(1)">A real message</p><script>alert(1)</script><img src="https://tracker.test/a"><a href="javascript:alert(1)">Bad link</a><iframe src="https://tracker.test"></iframe>');
  assert.ok(value.includes("A real message"));
  assert.ok(!/onclick|<script|<img|javascript:|<iframe/i.test(value));
});
test("mailbox and outreach routes reject anonymous and unprivileged users", async () => {
  const app = express();app.use(express.json(), mailRoutes, outreachRoutes);
  const server = app.listen(0, "127.0.0.1");await new Promise<void>(resolve => server.once("listening", resolve));
  const port = (server.address() as { port: number }).port;
  try {
    const token = signAccessToken({ userId: 1n, email: "qa@example.test", role: "ANALYTICS", permissions: [], deviceId: "test" });
    for (const path of ["/admin/mailsuite/status", "/admin/mailsuite/messages", "/admin/mailsuite/messages/1", "/admin/mailsuite/attachment/1/0", "/admin/mailsuite/outbox", "/admin/filmmaker-outreach"]) {
      assert.equal((await fetch(`http://127.0.0.1:${port}${path}`)).status, 401);
      assert.equal((await fetch(`http://127.0.0.1:${port}${path}`, { headers: { Authorization: `Bearer ${token}` } })).status, 403);
    }
    for (const path of ["/admin/mailsuite/send", "/admin/filmmaker-outreach/recipient"]) assert.equal((await fetch(`http://127.0.0.1:${port}${path}`, { method: "POST", headers: { Authorization: `Bearer ${token}` } })).status, 403);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); }
});

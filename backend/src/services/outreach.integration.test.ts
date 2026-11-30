import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Deliberately opt-in, and impossible to run against the production DB name.
const database = process.env.OUTREACH_TEST_DATABASE || "";
test("persistent scheduling, exclusions, daily quota, pause, uncertainty and send idempotency", { skip: !database.startsWith("wanzami_outreach_qa_") }, async () => {
  const url = new URL(process.env.DATABASE_URL || "");url.pathname = `/${database}`;process.env.DATABASE_URL = url.toString();
  process.env.SMTP_HOST = "smtp.invalid";process.env.SMTP_USER = "qa@example.test";process.env.SMTP_PASS = "not-real";
  const { prisma } = await import("../prisma.js");
  const { tickFilmmakerOutreach, ensureOutreach, saveOutreachSettings } = await import("./filmmakerOutreach.js");
  const { sendMailboxMessage } = await import("./mailSuite.js");
  const { introVariants } = await import("../templates/filmmakerIntro.js");
  const calls: string[] = [];
  const deliver = async (input: { to: string }) => { calls.push(input.to); return { ok: true, messageId: `<${randomUUID()}@test.invalid>` }; };
  try {
    await prisma.filmmakerLead.createMany({ data: [
      ...Array.from({ length: 120 }, (_,i) => ({ name: `Studio ${i}`, contactType: "EMAIL" as const, contactValue: `studio${i}@example.test`, contactSource: "mailto", verification: "mx_valid", confidence: "MEDIUM" as const })),
      { name: "Casing duplicate", contactType: "EMAIL", contactValue: "STUDIO1@EXAMPLE.TEST", contactSource: "mailto", verification: "mx_valid", confidence: "HIGH" },
      { name: "Dead address", contactType: "EMAIL", contactValue: "dead@example.test", contactSource: "text", verification: "mx_invalid", confidence: "LOW" },
      { name: "Phone contact", contactType: "WHATSAPP", contactValue: "+234000000000", contactSource: "wa_link", verification: "format_valid", confidence: "MEDIUM" },
    ] });
    await ensureOutreach();
    const settings = { enabled: true, dailyTarget: 50, startHour: 9, endHour: 17, templates: introVariants };
    await saveOutreachSettings(settings);
    const morning = new Date("2026-11-30T08:00:00Z");
    await tickFilmmakerOutreach(morning, deliver);
    assert.equal(await prisma.filmmakerOutreachDelivery.count(), 50);
    assert.equal(calls.length, 1);
    const counts = await prisma.filmmakerOutreachDelivery.groupBy({ by: ["variantId"], _count: true });
    assert.ok(counts.every(row => row._count === 5));
    await Promise.all([tickFilmmakerOutreach(morning, deliver), tickFilmmakerOutreach(morning, deliver)]);
    assert.equal(calls.length, 1, "same due slot is not sent twice");
    await saveOutreachSettings({ ...settings, enabled: false });
    await tickFilmmakerOutreach(new Date("2026-11-30T10:00:00Z"), deliver);
    assert.equal(calls.length, 1, "pause holds queued messages");
    await saveOutreachSettings(settings);
    await tickFilmmakerOutreach(morning, deliver);
    for (let i = 0; i < 55; i++) await tickFilmmakerOutreach(new Date("2026-11-30T15:59:00Z"), deliver);
    assert.equal(calls.length, 50, "daily quota never overflows");
    assert.equal(new Set(calls).size, 50, "case-insensitive email identity is unique");
    assert.ok(!calls.includes("dead@example.test"));assert.ok(calls.every(value => value.includes("@")));
    await tickFilmmakerOutreach(new Date("2026-11-30T20:00:00Z"), deliver);assert.equal(calls.length, 50);
    let uncertainCalls = 0;
    const uncertain = async () => { uncertainCalls++;return { ok: false, uncertain: true, error: "Test timeout after SMTP DATA" }; };
    const nextDay = new Date("2026-12-01T08:00:00Z");
    await tickFilmmakerOutreach(nextDay, uncertain);await tickFilmmakerOutreach(nextDay, uncertain);
    assert.equal(uncertainCalls, 1, "uncertain SMTP handoffs are never retried automatically");
    assert.equal(await prisma.filmmakerOutreachDelivery.count({ where: { status: "UNKNOWN" } }), 1);
    let manualCalls = 0;
    const request = { id: randomUUID(), to: ["manual@example.test"], subject: "Test", body: "Fixture body" };
    const manual = async () => { manualCalls++;return { ok: true, messageId: "<manual@test.invalid>" }; };
    await Promise.all([sendMailboxMessage(request, manual), sendMailboxMessage(request, manual)]);
    await sendMailboxMessage(request, manual);assert.equal(manualCalls, 1);
    // An opt-out arriving during SMTP must remain an opt-out after acceptance.
    await prisma.filmmakerOutreachSettings.update({ where: { id: "intro" }, data: { enabled: true } });
    const optOutDuringSend = async (input: { to: string }) => { await prisma.filmmakerOutreachDelivery.update({ where: { email: input.to }, data: { status: "UNSUBSCRIBED" } });return { ok: true, messageId: "<race@test.invalid>" }; };
    await tickFilmmakerOutreach(new Date("2026-12-01T08:11:00Z"), optOutDuringSend);
    const optedOut = await prisma.filmmakerOutreachDelivery.findFirst({ where: { status: "UNSUBSCRIBED" } });assert.ok(optedOut?.sentAt);
  } finally { await prisma.$disconnect(); }
});

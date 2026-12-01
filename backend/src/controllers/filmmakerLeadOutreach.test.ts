import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../prisma.js";

process.env.WHATSAPP_DAILY_LIMIT = "3";
const { claimNextWhatsappLead, recordLeadOutcome, whatsappQueueStatus } = await import("./filmmakerLeadController.js");

/* ---- a tiny in-memory FilmmakerLead table, just enough where-clause support for the controller ---- */
type Row = Record<string, any>;
let rows: Row[] = [];
let stealNext = false; // simulate losing a claim race once

const matchField = (v: any, cond: any): boolean => {
  if (cond && typeof cond === "object" && !(cond instanceof Date) && typeof cond !== "bigint") {
    if ("in" in cond) return cond.in.includes(v);
    if ("not" in cond) return v !== cond.not;
    if ("lt" in cond) return v != null && v < cond.lt;
    if ("gte" in cond) return v != null && v >= cond.gte;
  }
  return v === cond;
};
const match = (r: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([k, c]) => (k === "OR" ? (c as Row[]).some((w) => match(r, w)) : matchField(r[k], c)));

const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 } as any;
const lead = (id: number, over: Row = {}): Row => ({
  id: BigInt(id), name: `Channel ${id}`, contactType: "WHATSAPP", contactValue: `+23480000${id}`, confidence: "MEDIUM",
  siteUrl: `https://yt/c${id}`, outreachStatus: "NEW", claimedById: null, claimedAt: null, contactedAt: null,
  contactedById: null, contactedByName: null, outreachNote: null, createdAt: new Date(2026, 11, id), ...over,
});

const db: any = prisma;
db.filmmakerLead = {
  findFirst: async ({ where, orderBy }: any) => {
    const hit = rows.filter((r) => match(r, where));
    if (orderBy) hit.sort((a, b) => rank[a.confidence] - rank[b.confidence] || +b.createdAt - +a.createdAt || Number(b.id - a.id));
    return hit[0] ?? null;
  },
  findUnique: async ({ where }: any) => rows.find((r) => r.id === where.id) ?? null,
  findUniqueOrThrow: async ({ where }: any) => rows.find((r) => r.id === where.id)!,
  findMany: async ({ where }: any) => rows.filter((r) => match(r, where)),
  count: async ({ where }: any) => rows.filter((r) => match(r, where)).length,
  groupBy: async () => [],
  updateMany: async ({ where, data }: any) => {
    if (stealNext) { stealNext = false; return { count: 0 }; }
    const hit = rows.filter((r) => match(r, where));
    hit.forEach((r) => Object.assign(r, data));
    return { count: hit.length };
  },
};
db.user = { findUnique: async ({ where }: any) => ({ name: `User ${where.id}` }) };
db.adminAuditLog = { create: async () => ({}) };

const res = () => {
  const r: any = { statusCode: 200, body: undefined, status(c: number) { this.statusCode = c; return this; }, json(p: unknown) { this.body = p; return this; } };
  return r;
};
const as = (userId: number, extra: Row = {}) => ({ user: { userId: BigInt(userId) }, params: {}, body: {}, ...extra }) as any;
const claim = async (u: number) => { const r = res(); await claimNextWhatsappLead(as(u), r); return r; };
const outcome = async (u: number, id: number, action: string) => { const r = res(); await recordLeadOutcome(as(u, { params: { id: String(id) }, body: { action } }), r); return r; };

test("claims the best-graded, newest lead first, and never hands one lead to two people", async () => {
  rows = [lead(1, { confidence: "LOW" }), lead(2), lead(3, { confidence: "HIGH" }), lead(4, { contactType: "EMAIL" })];
  const a = await claim(10);
  assert.equal(a.body.lead.id, "3");                          // HIGH before MEDIUM/LOW
  const b = await claim(11);
  assert.equal(b.body.lead.id, "2");                          // next person gets a different lead
  assert.equal((await claim(10)).body.lead.id, "3");          // same person asking again keeps theirs
  assert.doesNotThrow(() => JSON.stringify(a.body));          // no BigInt leaks into the JSON
  assert.equal(rows.find((r) => r.id === 4n)!.outreachStatus, "NEW"); // email leads never enter the WhatsApp queue
});

test("a stale claim is reclaimable, a fresh one is not", async () => {
  rows = [lead(1)];
  assert.equal((await claim(10)).statusCode, 200);
  assert.equal((await claim(11)).statusCode, 404);            // held by 10 and still fresh
  rows[0].claimedAt = new Date(Date.now() - 31 * 60 * 1000);  // 10 walked away
  assert.equal((await claim(11)).body.lead.claimedById, "11");
});

test("losing a claim race moves on to the next lead", async () => {
  rows = [lead(1, { confidence: "HIGH" }), lead(2)];
  stealNext = true;
  assert.equal((await claim(10)).statusCode, 200);
  assert.ok(rows.some((r) => r.claimedById === 10n));
});

test("only the claimer can mark sent; sending counts toward today's limit; the limit stops new claims", async () => {
  rows = [lead(1), lead(2), lead(3), lead(4)];
  for (const id of [1, 2, 3]) {
    const c = await claim(10);
    assert.equal((await outcome(11, Number(c.body.lead.id), "SENT")).statusCode, 409); // not theirs
    const s = await outcome(10, Number(c.body.lead.id), "SENT");
    assert.equal(s.statusCode, 200); assert.equal(s.body.lead.outreachStatus, "CONTACTED");
    assert.equal(s.body.lead.contactedByName, "User 10");
    void id;
  }
  const blocked = await claim(10);
  assert.equal(blocked.statusCode, 429);                      // limit is 3 a day
  assert.equal((await claim(11)).statusCode, 200);            // another person has their own allowance
  const st = res(); await whatsappQueueStatus(as(10), st);
  assert.equal(st.body.sentToday, 3); assert.equal(st.body.remainingToday, 0);
});

test("release returns the lead to the pool; replied needs a contact first", async () => {
  rows = [lead(1)];
  const c = await claim(10);
  assert.equal((await outcome(10, 1, "REPLIED")).statusCode, 409);   // not contacted yet
  assert.equal((await outcome(10, 1, "RELEASE")).body.lead.outreachStatus, "NEW");
  await claim(10); await outcome(10, 1, "SENT");
  assert.equal((await outcome(12, 1, "REPLIED")).body.lead.outreachStatus, "REPLIED");
  void c;
});

test("do not contact removes the person's other contacts for the same channel, not ones already contacted", async () => {
  rows = [lead(1, { siteUrl: "https://yt/same", createdAt: new Date(2027, 0, 1) }),   // newest, so it is claimed first
          lead(2, { siteUrl: "https://yt/same", contactType: "EMAIL", contactValue: "a@x.com" }),
          lead(3, { siteUrl: "https://yt/same", contactType: "EMAIL", contactValue: "b@x.com", outreachStatus: "CONTACTED" }),
          lead(4)];
  await claim(10);
  const claimed = rows.find((r) => r.claimedById === 10n)!;
  assert.equal(claimed.id, 1n);
  const r = await outcome(10, Number(claimed.id), "DO_NOT_CONTACT");
  assert.equal(r.body.lead.outreachStatus, "DO_NOT_CONTACT");
  assert.equal(rows.find((x) => x.id === 2n)!.outreachStatus, "DO_NOT_CONTACT");
  assert.equal(rows.find((x) => x.id === 3n)!.outreachStatus, "CONTACTED");   // history is kept
  assert.equal(rows.find((x) => x.id === 4n)!.outreachStatus, "NEW");        // other channels untouched
  assert.equal((await outcome(10, Number(claimed.id), "SENT")).statusCode, 409); // can never be sent to afterwards
});

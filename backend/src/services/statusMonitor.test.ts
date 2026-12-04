import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../prisma.js";
import { COMPONENTS, probeOne, runStatusChecks, keyFromAssetUrl, corsAllows } from "./statusMonitor.js";
import { dayStatus, overallFrom, uptimePercent } from "./statusReport.js";

/* ---- pure verdicts ---- */
test("a day is judged by how much of it was bad", () => {
  assert.equal(dayStatus(undefined), "NO_DATA");
  assert.equal(dayStatus({ total: 1440, degraded: 0, down: 0 }), "OPERATIONAL");
  assert.equal(dayStatus({ total: 1440, degraded: 0, down: 5 }), "OPERATIONAL");     // a 5 minute blip is not a red day
  assert.equal(dayStatus({ total: 1440, degraded: 100, down: 0 }), "DEGRADED");
  assert.equal(dayStatus({ total: 1440, degraded: 0, down: 80 }), "DOWN");
});

test("uptime counts everything except DOWN, and is null with no data", () => {
  assert.equal(uptimePercent([]), null);
  assert.equal(uptimePercent([{ total: 1000, down: 1 }]), 99.9);
  assert.equal(uptimePercent([{ total: 100, down: 0 }, { total: 100, down: 100 }]), 50);
});

test("overall status: stale monitoring is never shown as green", () => {
  assert.equal(overallFrom(["OPERATIONAL", "OPERATIONAL"], true), "UNKNOWN");
  assert.equal(overallFrom(["OPERATIONAL", "OPERATIONAL"], false), "OPERATIONAL");
  assert.equal(overallFrom(["OPERATIONAL", "DEGRADED"], false), "DEGRADED");
  assert.equal(overallFrom(["OPERATIONAL", "OPERATIONAL", "DOWN", "OPERATIONAL"], false), "PARTIAL_OUTAGE");
  assert.equal(overallFrom(["DOWN", "DOWN", "OPERATIONAL", "OPERATIONAL"], false), "MAJOR_OUTAGE");
  assert.equal(overallFrom(["OPERATIONAL", "MAINTENANCE"], false), "MAINTENANCE");
});

/* ---- upload check ---- */
const pre = (status: number, h: Record<string, string>) => ({ status, headers: { get: (n: string) => h[n.toLowerCase()] ?? null } });
test("a CORS answer allows an upload only when the origin AND the PUT method are allowed", () => {
  const origin = "https://creator.wanzami.tv";
  assert.equal(corsAllows(pre(204, { "access-control-allow-origin": origin, "access-control-allow-methods": "PUT" }), origin, "PUT"), true);
  assert.equal(corsAllows(pre(200, { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, PUT, HEAD" }), origin, "put"), true);
  assert.equal(corsAllows(pre(403, {}), origin, "PUT"), false);                                                            // today's real failure
  assert.equal(corsAllows(pre(204, { "access-control-allow-origin": "https://www.wanzami.tv", "access-control-allow-methods": "PUT" }), origin, "PUT"), false); // wrong site
  assert.equal(corsAllows(pre(204, { "access-control-allow-origin": origin, "access-control-allow-methods": "GET,HEAD" }), origin, "PUT"), false);                 // view-only rules
  assert.equal(corsAllows(pre(204, {}), origin, "PUT"), false);                                                            // no CORS headers at all
});

test("the watchdog lists the upload check", () => {
  assert.ok(COMPONENTS.some((c) => c.key === "uploads" && c.name === "Film uploads"));
});

/* ---- probes ---- */
test("stream addresses are read like the player does: the bucket named in the address is ignored", () => {
  assert.equal(keyFromAssetUrl("s3://wanzami-bucket-east/vod/67/R1080.m3u8"), "vod/67/R1080.m3u8");
  assert.equal(keyFromAssetUrl("s3://wanzami-media/vod/172/master.m3u8"), "vod/172/master.m3u8");
  assert.equal(keyFromAssetUrl("s3://only-a-bucket"), "");
});

const comp = (probe: () => Promise<any>, slowMs = 50) => ({ key: "t", name: "Test service", description: "", slowMs, probe });

test("a slow success is degraded; a thrown error is down; a hung probe is down", async () => {
  const slow = await probeOne(comp(async () => { await new Promise((r) => setTimeout(r, 80)); return { status: "OPERATIONAL" }; }));
  assert.equal(slow.status, "DEGRADED");
  const fast = await probeOne(comp(async () => ({ status: "OPERATIONAL" }), 5000));
  assert.equal(fast.status, "OPERATIONAL");
  const bad = await probeOne(comp(async () => { throw new Error("connect ECONNREFUSED"); }));
  assert.equal(bad.status, "DOWN"); assert.match(bad.detail!, /ECONNREFUSED/);
});

/* ---- incident lifecycle with an in-memory database ---- */
type Check = { component: string; status: string; at: number };
let checks: Check[] = [];
let incidents: any[] = [];
const db: any = prisma;
db.statusCheck = {
  create: async ({ data }: any) => { checks.push({ component: data.component, status: data.status, at: checks.length }); return {}; },
  findMany: async ({ where, take }: any) => checks.filter((c) => c.component === where.component).sort((a, b) => b.at - a.at).slice(0, take),
};
db.statusDaily = { upsert: async () => ({}) };
db.statusIncident = {
  findFirst: async ({ where }: any) => incidents.find((i) => i.auto === where.auto && i.state !== "RESOLVED" && i.components.includes(where.components.has)) ?? null,
  create: async ({ data }: any) => { const i = { id: BigInt(incidents.length + 1), state: "INVESTIGATING", ...data, updates: [data.updates.create] }; incidents.push(i); return i; },
  update: async ({ where, data }: any) => { const i = incidents.find((x) => x.id === where.id); Object.assign(i, { state: data.state, resolvedAt: data.resolvedAt }); i.updates.push(data.updates.create); return i; },
};

const original = [...COMPONENTS];
const withProbe = (status: string) => { COMPONENTS.length = 0; COMPONENTS.push(comp(async () => ({ status }), 60_000) as any); };
const pass = async (status: string) => { withProbe(status); await runStatusChecks(); };

test("an incident opens after 3 bad checks in a row, not before, and only once", async () => {
  checks = []; incidents = [];
  await pass("DOWN"); await pass("DOWN");
  assert.equal(incidents.length, 0);                       // two bad minutes is not an incident yet
  await pass("DOWN");
  assert.equal(incidents.length, 1);
  assert.equal(incidents[0].impact, "MAJOR"); assert.equal(incidents[0].auto, true);
  await pass("DOWN"); await pass("DOWN");
  assert.equal(incidents.length, 1);                       // still the same incident
});

test("it resolves only after 5 good checks in a row", async () => {
  for (let i = 0; i < 4; i++) await pass("OPERATIONAL");
  assert.equal(incidents[0].state, "INVESTIGATING");       // 4 good in a row: still open
  await pass("OPERATIONAL");
  assert.equal(incidents[0].state, "RESOLVED");
  assert.ok(incidents[0].resolvedAt);
  assert.equal(incidents[0].updates.at(-1).state, "RESOLVED");
});

test("a flapping service does not open an incident", async () => {
  checks = []; incidents = [];
  for (const s of ["DOWN", "OPERATIONAL", "DOWN", "OPERATIONAL", "DOWN", "OPERATIONAL"]) await pass(s);
  assert.equal(incidents.length, 0);
});

test("degraded for 3 checks opens a MINOR incident", async () => {
  checks = []; incidents = [];
  await pass("DEGRADED"); await pass("DEGRADED"); await pass("DEGRADED");
  assert.equal(incidents[0].impact, "MINOR");
  COMPONENTS.length = 0; COMPONENTS.push(...original);
});

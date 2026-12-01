import { IncidentImpact, IncidentState, StatusLevel } from "@prisma/client";
import { prisma } from "../prisma.js";
import { COMPONENTS } from "./statusMonitor.js";

export type ComponentStatus = "OPERATIONAL" | "DEGRADED" | "DOWN" | "MAINTENANCE" | "UNKNOWN";
export type OverallStatus = "OPERATIONAL" | "DEGRADED" | "PARTIAL_OUTAGE" | "MAJOR_OUTAGE" | "MAINTENANCE" | "UNKNOWN";
export type DayStatus = "OPERATIONAL" | "DEGRADED" | "DOWN" | "NO_DATA";

/** If nothing has been recorded for this long, the watchdog itself is not running. */
const STALE_AFTER_MS = 5 * 60 * 1000;
const HISTORY_DAYS = 90;

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/** A day is judged by how much of it was bad, so one blip does not paint the whole day red. */
export const dayStatus = (d: { total: number; degraded: number; down: number } | undefined): DayStatus => {
  if (!d || d.total === 0) return "NO_DATA";
  if (d.down / d.total >= 0.05) return "DOWN";
  if ((d.down + d.degraded) / d.total >= 0.05) return "DEGRADED";
  return "OPERATIONAL";
};

export const uptimePercent = (days: Array<{ total: number; down: number }>): number | null => {
  const total = days.reduce((n, d) => n + d.total, 0);
  if (total === 0) return null;
  const up = days.reduce((n, d) => n + (d.total - d.down), 0);
  return Math.round((up / total) * 10000) / 100;
};

export const overallFrom = (statuses: ComponentStatus[], stale: boolean): OverallStatus => {
  if (stale) return "UNKNOWN";
  const downCount = statuses.filter((s) => s === "DOWN").length;
  if (downCount > 0 && downCount >= Math.ceil(statuses.length / 2)) return "MAJOR_OUTAGE";
  if (downCount > 0) return "PARTIAL_OUTAGE";
  if (statuses.includes("DEGRADED")) return "DEGRADED";
  if (statuses.includes("MAINTENANCE")) return "MAINTENANCE";
  return "OPERATIONAL";
};

const serializeIncident = (i: {
  id: bigint; title: string; state: IncidentState; impact: IncidentImpact; components: string[];
  startedAt: Date; resolvedAt: Date | null; updates: Array<{ state: IncidentState; body: string; createdAt: Date }>;
}) => ({
  id: i.id.toString(),
  title: i.title,
  state: i.state,
  impact: i.impact,
  components: i.components,
  startedAt: i.startedAt,
  resolvedAt: i.resolvedAt,
  updates: i.updates.map((u) => ({ state: u.state, body: u.body, createdAt: u.createdAt })),
});

let cache: { at: number; value: unknown } | null = null;

/** What the public page sees. Never includes probe details, only the verdicts. */
export const buildPublicStatus = async () => {
  if (cache && Date.now() - cache.at < 20_000) return cache.value;

  const now = new Date();
  const since = new Date(now.getTime() - (HISTORY_DAYS - 1) * 24 * 60 * 60 * 1000);
  const sinceDay = new Date(Date.UTC(since.getUTCFullYear(), since.getUTCMonth(), since.getUTCDate()));
  const keys = COMPONENTS.map((c) => c.key);

  const [daily, latest, active, recent] = await Promise.all([
    prisma.statusDaily.findMany({ where: { component: { in: keys }, day: { gte: sinceDay } } }),
    Promise.all(
      keys.map((k) =>
        prisma.statusCheck.findFirst({ where: { component: k }, orderBy: { checkedAt: "desc" }, select: { status: true, latencyMs: true, checkedAt: true } })
      )
    ),
    prisma.statusIncident.findMany({
      where: { state: { not: IncidentState.RESOLVED } },
      orderBy: { startedAt: "desc" },
      include: { updates: { orderBy: { createdAt: "desc" } } },
    }),
    prisma.statusIncident.findMany({
      where: { state: IncidentState.RESOLVED, resolvedAt: { gte: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000) } },
      orderBy: { resolvedAt: "desc" },
      take: 10,
      include: { updates: { orderBy: { createdAt: "desc" } } },
    }),
  ]);

  const newest = latest.reduce<Date | null>((n, c) => (c && (!n || c.checkedAt > n) ? c.checkedAt : n), null);
  const stale = !newest || now.getTime() - newest.getTime() > STALE_AFTER_MS;

  const days: string[] = [];
  for (let i = HISTORY_DAYS - 1; i >= 0; i--) days.push(dayKey(new Date(now.getTime() - i * 24 * 60 * 60 * 1000)));

  const components = COMPONENTS.map((c, idx) => {
    const rows = daily.filter((d) => d.component === c.key);
    const byDay = new Map(rows.map((d) => [dayKey(d.day), d]));
    const check = latest[idx];

    let status: ComponentStatus = stale || !check ? "UNKNOWN" : check.status;
    // An open incident on this component overrides a lucky green check.
    for (const inc of active.filter((i) => i.components.includes(c.key))) {
      if (inc.impact === IncidentImpact.MAINTENANCE) status = status === "OPERATIONAL" || status === "UNKNOWN" ? "MAINTENANCE" : status;
      else if (inc.impact === IncidentImpact.MAJOR) status = "DOWN";
      else if (status === "OPERATIONAL" || status === "UNKNOWN") status = "DEGRADED";
    }
    return {
      key: c.key,
      name: c.name,
      description: c.description,
      status,
      latencyMs: stale ? null : check?.latencyMs ?? null,
      uptime90d: uptimePercent(rows),
      days: days.map((date) => ({ date, status: dayStatus(byDay.get(date)) })),
    };
  });

  const value = {
    overall: overallFrom(components.map((c) => c.status), stale),
    stale,
    updatedAt: newest,
    components,
    incidents: { active: active.map(serializeIncident), recent: recent.map(serializeIncident) },
  };
  cache = { at: Date.now(), value };
  return value;
};

export const clearStatusCache = () => { cache = null; };
export type { StatusLevel };

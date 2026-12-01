const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ??
  process.env.AUTH_SERVICE_URL ??
  "https://api.wanzami.tv/api";

export type ComponentStatus = "OPERATIONAL" | "DEGRADED" | "DOWN" | "MAINTENANCE" | "UNKNOWN";
export type OverallStatus = "OPERATIONAL" | "DEGRADED" | "PARTIAL_OUTAGE" | "MAJOR_OUTAGE" | "MAINTENANCE" | "UNKNOWN";
export type DayStatus = "OPERATIONAL" | "DEGRADED" | "DOWN" | "NO_DATA";

export type StatusIncident = {
  id: string;
  title: string;
  state: "INVESTIGATING" | "IDENTIFIED" | "MONITORING" | "RESOLVED";
  impact: "MINOR" | "MAJOR" | "MAINTENANCE";
  components: string[];
  startedAt: string;
  resolvedAt: string | null;
  updates: Array<{ state: StatusIncident["state"]; body: string; createdAt: string }>;
};

export type StatusReport = {
  overall: OverallStatus;
  stale: boolean;
  updatedAt: string | null;
  components: Array<{
    key: string;
    name: string;
    description: string;
    status: ComponentStatus;
    uptime90d: number | null;
    days: Array<{ date: string; status: DayStatus }>;
  }>;
  incidents: { active: StatusIncident[]; recent: StatusIncident[] };
};

/** null means the status service itself could not be reached, which the page reports honestly. */
export async function fetchStatus(): Promise<StatusReport | null> {
  try {
    // Never cached here: a cached copy would keep saying "all good" through an outage.
    // The backend answers from a 20 second memory cache, so this stays cheap.
    const res = await fetch(`${API_BASE}/status`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    return (await res.json()) as StatusReport;
  } catch {
    return null;
  }
}

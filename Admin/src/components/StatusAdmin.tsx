import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CsBox, CsButton, CsPageHeader, CsSlug, CsTag } from "./cs/kit";

type Check = { id: string; status: "OPERATIONAL" | "DEGRADED" | "DOWN"; latencyMs: number | null; detail: string | null; checkedAt: string };
type Incident = {
  id: string;
  title: string;
  state: "INVESTIGATING" | "IDENTIFIED" | "MONITORING" | "RESOLVED";
  impact: "MINOR" | "MAJOR" | "MAINTENANCE";
  components: string[];
  auto: boolean;
  startedAt: string;
  resolvedAt: string | null;
  updates: Array<{ id: string; state: Incident["state"]; body: string; createdAt: string }>;
};
type Overview = {
  components: Array<{ key: string; name: string }>;
  latest: Array<{ key: string; name: string; checks: Check[] }>;
  incidents: Incident[];
};

const authHeaders = (): Record<string, string> => {
  const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const tone = (s: string): "good" | "bad" | "pending" => (s === "OPERATIONAL" || s === "RESOLVED" ? "good" : s === "DOWN" ? "bad" : "pending");
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const field: React.CSSProperties = {
  border: "2px solid var(--cs-ink)", background: "var(--cs-paper)", color: "var(--cs-ink)", fontSize: 13, padding: "8px 10px", width: "100%",
};

export function StatusAdmin() {
  const [data, setData] = useState<Overview | null>(null);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [impact, setImpact] = useState<Incident["impact"]>("MAINTENANCE");
  const [picked, setPicked] = useState<string[]>([]);
  const [body, setBody] = useState("");
  const [reply, setReply] = useState<Record<string, { state: Incident["state"]; body: string }>>({});

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/status", { headers: authHeaders() });
      if (!res.ok) throw new Error(String(res.status));
      setData(await res.json());
    } catch {
      toast.error("Could not load status");
    }
  }, []);

  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 30000);
    return () => clearInterval(id);
  }, [load]);

  const post = async (url: string, payload: unknown, ok: string) => {
    setBusy(true);
    try {
      const res = await fetch(url, { method: "POST", headers: { ...authHeaders(), "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) toast.error(out?.message ?? "Could not save");
      else { toast.success(ok); await load(); return true; }
    } finally {
      setBusy(false);
    }
    return false;
  };

  const create = async () => {
    const done = await post("/api/admin/status/incidents", { title, impact, components: picked, body }, "Notice posted");
    if (done) { setTitle(""); setBody(""); setPicked([]); }
  };

  const open = data?.incidents.filter((i) => i.state !== "RESOLVED") ?? [];
  const closed = data?.incidents.filter((i) => i.state === "RESOLVED") ?? [];

  const incidentCard = (i: Incident) => {
    const r = reply[i.id] ?? { state: i.state === "RESOLVED" ? "MONITORING" : i.state, body: "" };
    return (
      <CsBox key={i.id}>
        <div className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold">{i.title}</span>
            <CsTag label={i.state} tone={tone(i.state)} />
            <CsTag label={i.impact} tone={i.impact === "MAJOR" ? "bad" : "pending"} />
            <CsTag label={i.auto ? "Automatic" : "Posted by team"} />
            <span className="cs-mono" style={{ fontSize: 11, color: "var(--cs-muted)" }}>{when(i.startedAt)} · {i.components.join(", ")}</span>
          </div>
          <ul className="space-y-1" style={{ fontSize: 13 }}>
            {i.updates.map((u) => (
              <li key={u.id}><strong>{u.state}</strong> <span style={{ color: "var(--cs-muted)" }}>{when(u.createdAt)}</span> {u.body}</li>
            ))}
          </ul>
          {i.state !== "RESOLVED" ? (
            <div className="flex flex-wrap items-end gap-2">
              <select value={r.state} onChange={(e) => setReply({ ...reply, [i.id]: { ...r, state: e.target.value as Incident["state"] } })} style={{ ...field, width: 160 }}>
                {["INVESTIGATING", "IDENTIFIED", "MONITORING", "RESOLVED"].map((s) => <option key={s}>{s}</option>)}
              </select>
              <input value={r.body} onChange={(e) => setReply({ ...reply, [i.id]: { ...r, body: e.target.value } })} placeholder="Update for the public page" style={{ ...field, flex: 1, minWidth: 220 }} />
              <CsButton variant="ink" disabled={busy || r.body.trim().length < 3} onClick={() => post(`/api/admin/status/incidents/${i.id}/updates`, r, "Update posted")}>Post update</CsButton>
            </div>
          ) : null}
        </div>
      </CsBox>
    );
  };

  return (
    <div className="space-y-6">
      <CsPageHeader title="Status" slug="Public status page" chip={open.length ? `${open.length} open` : "All clear"} />
      <p className="cs-mono" style={{ fontSize: 12, color: "var(--cs-muted)" }}>
        Public page: wanzami.tv/status. The watchdog checks every minute. Incidents open by themselves after 3 bad checks in a row and close after 5 good ones.
      </p>

      <div>
        <div className="mb-2"><CsSlug>Watchdog: latest checks</CsSlug></div>
        <CsBox>
          <ul className="divide-y" style={{ borderColor: "var(--cs-line)" }}>
            {(data?.latest ?? []).map((c) => {
              const last = c.checks[0];
              return (
                <li key={c.key} className="flex flex-wrap items-center gap-3 p-3" style={{ fontSize: 13 }}>
                  <span className="font-bold" style={{ minWidth: 190 }}>{c.name}</span>
                  {last ? <CsTag label={last.status} tone={tone(last.status)} /> : <CsTag label="No data" />}
                  <span className="cs-mono" style={{ fontSize: 11, color: "var(--cs-muted)" }}>
                    {last ? `${last.latencyMs ?? "-"} ms · ${when(last.checkedAt)}${last.detail ? ` · ${last.detail}` : ""}` : "Waiting for the first check"}
                  </span>
                  <span className="ml-auto flex gap-[2px]" aria-label="Last 20 checks">
                    {[...c.checks].reverse().map((k) => (
                      <span key={k.id} title={`${k.status} ${when(k.checkedAt)}`} style={{ width: 6, height: 16, borderRadius: 1, background: k.status === "OPERATIONAL" ? "#4CAF7A" : k.status === "DEGRADED" ? "#E8B04A" : "#E5604B" }} />
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        </CsBox>
      </div>

      <CsBox>
        <div className="space-y-3 p-4">
          <CsSlug>Post a notice</CsSlug>
          <p style={{ fontSize: 12, color: "var(--cs-muted)" }}>For planned maintenance, or a problem the watchdog cannot see. It shows on the public page straight away.</p>
          <div className="grid gap-3 md:grid-cols-[1fr_180px]">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title, e.g. Payments maintenance tonight" style={field} />
            <select value={impact} onChange={(e) => setImpact(e.target.value as Incident["impact"])} style={field}>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="MINOR">Minor problem</option>
              <option value="MAJOR">Major problem</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-3">
            {(data?.components ?? []).map((c) => (
              <label key={c.key} className="flex items-center gap-2" style={{ fontSize: 13 }}>
                <input type="checkbox" checked={picked.includes(c.key)} onChange={(e) => setPicked(e.target.checked ? [...picked, c.key] : picked.filter((k) => k !== c.key))} />
                {c.name}
              </label>
            ))}
          </div>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder="What people should know. Plain words, no jargon." style={field} />
          <CsButton variant="rust" disabled={busy || title.trim().length < 3 || body.trim().length < 3 || picked.length === 0} onClick={create}>Post notice</CsButton>
        </div>
      </CsBox>

      <div className="space-y-3">
        <CsSlug>Open incidents</CsSlug>
        {open.length === 0 ? <p style={{ fontSize: 13, color: "var(--cs-muted)" }}>Nothing open.</p> : open.map(incidentCard)}
      </div>
      <div className="space-y-3">
        <CsSlug>Resolved</CsSlug>
        {closed.length === 0 ? <p style={{ fontSize: 13, color: "var(--cs-muted)" }}>None yet.</p> : closed.slice(0, 10).map(incidentCard)}
      </div>
    </div>
  );
}

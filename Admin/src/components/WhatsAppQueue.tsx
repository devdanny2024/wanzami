import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { CsBox, CsButton, CsPageHeader, CsSlug, CsStat, CsTag } from "./cs/kit";

type OutreachStatus =
  | "NEW" | "CLAIMED" | "CONTACTED" | "REPLIED" | "NOT_INTERESTED" | "DO_NOT_CONTACT" | "WRONG_NUMBER";

type QueueLead = {
  id: string;
  name: string;
  contactValue: string;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  country: string | null;
  siteUrl: string | null;
  outreachStatus: OutreachStatus;
  contactedAt: string | null;
  contactedByName: string | null;
};

type QueueState = {
  dailyLimit: number;
  sentToday: number;
  remainingToday: number;
  waiting: number;
  current: QueueLead | null;
  recent: QueueLead[];
  totals: Partial<Record<OutreachStatus, number>>;
};

// Each message is short, says who is writing and why, asks for a 15-minute chat, and gives an
// easy way out. No claims about money or ownership: the team confirms those before they are
// promised in writing. {channel} is the channel name as harvested; {sender} is the person sending.
const TEMPLATES = [
  {
    id: "intro",
    label: "Introduction",
    text:
      "Hi, this is {sender} from Wanzami, a streaming home for African films. I came across {channel} and thought it could be a good fit. Would you be open to a 15-minute chat about showing your films with us? If it is not for you, just say so and I will not message again.",
  },
  {
    id: "permission",
    label: "Ask first",
    text:
      "Hi, {sender} from Wanzami here. Is this the right number for {channel}? We are a streaming home for African films and I would like to share an idea in a 15-minute chat. If now is not a good time, just let me know.",
  },
  {
    id: "short",
    label: "Short",
    text:
      "Hello, {sender} from Wanzami. I watched some of {channel} and enjoyed it. We are building a streaming home for African stories for independent filmmakers. Could we have a quick 15-minute chat? Reply STOP and I will not contact you again.",
  },
] as const;

const SENDER_KEY = "wanzami.outreach.senderName";

const authHeaders = (): Record<string, string> => {
  const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const statusLabel: Record<OutreachStatus, string> = {
  NEW: "New",
  CLAIMED: "Open",
  CONTACTED: "Contacted",
  REPLIED: "Replied",
  NOT_INTERESTED: "Not interested",
  DO_NOT_CONTACT: "Do not contact",
  WRONG_NUMBER: "Wrong number",
};

const statusTone = (s: OutreachStatus): "good" | "bad" | "pending" | "neutral" =>
  s === "REPLIED" ? "good" : s === "DO_NOT_CONTACT" || s === "WRONG_NUMBER" ? "bad" : s === "CONTACTED" ? "pending" : "neutral";

const waLink = (number: string, text: string) =>
  `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function WhatsAppQueue() {
  const [state, setState] = useState<QueueState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState(false); // WhatsApp opened for the current lead
  const [sender, setSender] = useState("");
  const [templateId, setTemplateId] = useState<(typeof TEMPLATES)[number]["id"]>("intro");
  const [message, setMessage] = useState("");
  const [limitNote, setLimitNote] = useState<string | null>(null);

  useEffect(() => {
    try {
      setSender(localStorage.getItem(SENDER_KEY) ?? "");
    } catch {
      /* private mode: the name just will not be remembered */
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/filmmaker-leads/whatsapp-queue", { headers: authHeaders() });
      if (!res.ok) throw new Error(`Status ${res.status}`);
      setState(await res.json());
    } catch {
      toast.error("Could not load the WhatsApp queue");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const lead = state?.current ?? null;
  const senderName = sender.trim() || "the Wanzami team";

  // Rebuild the draft whenever the lead, template or sender changes. Edits made by hand are kept
  // until one of those changes, so a tweaked message is not wiped while typing.
  const leadId = lead?.id;
  const leadName = lead?.name;
  useEffect(() => {
    if (!leadId) return;
    const t = TEMPLATES.find((x) => x.id === templateId) ?? TEMPLATES[0];
    setMessage(t.text.replace("{sender}", senderName).replace("{channel}", leadName || "your channel"));
    setOpened(false);
  }, [leadId, leadName, templateId, senderName]);

  const call = async (url: string, body?: unknown) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { ...authHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  };

  const getNext = async () => {
    setBusy(true);
    setLimitNote(null);
    try {
      const r = await call("/api/admin/filmmaker-leads/whatsapp-queue/claim");
      if (r.status === 429 || r.status === 404) setLimitNote(r.data?.message ?? "Nothing to send right now.");
      else if (!r.ok) toast.error(r.data?.message ?? "Could not get the next lead");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const record = async (id: string, action: string, done: string) => {
    setBusy(true);
    try {
      const r = await call(`/api/admin/filmmaker-leads/${id}/outreach`, { action });
      if (!r.ok) toast.error(r.data?.message ?? "Could not save that");
      else toast.success(done);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const openWhatsApp = () => {
    if (!lead) return;
    window.open(waLink(lead.contactValue, message), "_blank", "noopener,noreferrer");
    setOpened(true);
  };

  const recent = useMemo(() => state?.recent ?? [], [state]);

  return (
    <div className="space-y-6">
      <CsPageHeader
        title="WhatsApp Outreach"
        slug="Creator acquisition"
        chip={state ? `${state.sentToday}/${state.dailyLimit} sent today` : undefined}
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <CsStat label="Sent by you today" value={String(state?.sentToday ?? 0)} hint={`Limit ${state?.dailyLimit ?? 40} a day`} />
        <CsStat label="Waiting" value={String(state?.waiting ?? 0)} hint="Not yet contacted" />
        <CsStat label="Contacted" value={String(state?.totals.CONTACTED ?? 0)} />
        <CsStat label="Replied" value={String(state?.totals.REPLIED ?? 0)} />
      </div>

      <CsBox>
        <div className="space-y-4 p-5">
          {loading ? (
            <p className="cs-mono" style={{ fontSize: 12 }}>Loading...</p>
          ) : lead ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <MessageCircle size={16} />
                <span className="text-lg font-bold">{lead.name || "Unknown channel"}</span>
                <CsTag label={lead.confidence} tone={lead.confidence === "HIGH" ? "good" : "pending"} />
                {lead.country ? <CsTag label={lead.country} /> : null}
                {lead.siteUrl ? (
                  <a href={lead.siteUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 underline" style={{ fontSize: 12 }}>
                    Channel <ExternalLink size={12} />
                  </a>
                ) : null}
              </div>
              <p className="cs-mono" style={{ fontSize: 12, color: "var(--cs-muted)" }}>{lead.contactValue}</p>

              <div className="grid gap-4 md:grid-cols-[220px_1fr]">
                <div className="space-y-3">
                  <label className="block">
                    <CsSlug>Your first name</CsSlug>
                    <input
                      value={sender}
                      onChange={(e) => {
                        setSender(e.target.value);
                        try { localStorage.setItem(SENDER_KEY, e.target.value); } catch { /* ignore */ }
                      }}
                      placeholder="Used as the sender"
                      className="cs-mono mt-1 w-full"
                      style={{ fontSize: 12, padding: "8px 10px", border: "2px solid var(--cs-ink)", background: "var(--cs-paper)", color: "var(--cs-ink)" }}
                    />
                  </label>
                  <div>
                    <CsSlug>Message style</CsSlug>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {TEMPLATES.map((t) => (
                        <button
                          key={t.id}
                          onClick={() => setTemplateId(t.id)}
                          className="cs-mono font-bold uppercase"
                          style={{
                            fontSize: 11, padding: "6px 10px", border: "2px solid var(--cs-ink)",
                            background: templateId === t.id ? "var(--cs-ink)" : "var(--cs-paper)",
                            color: templateId === t.id ? "#fff" : "var(--cs-ink)",
                          }}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <label className="block">
                  <CsSlug>Message (edit before sending)</CsSlug>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={6}
                    className="mt-1 w-full"
                    style={{ fontSize: 14, padding: "10px 12px", border: "2px solid var(--cs-ink)", background: "var(--cs-paper)", color: "var(--cs-ink)" }}
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <CsButton variant="rust" onClick={openWhatsApp} disabled={busy || !message.trim()}>
                  Open WhatsApp
                </CsButton>
                <CsButton variant="ink" disabled={busy || !opened} onClick={() => record(lead.id, "SENT", "Marked as sent")}>
                  I sent it
                </CsButton>
                <CsButton variant="outline" disabled={busy} onClick={() => record(lead.id, "WRONG_NUMBER", "Marked as wrong number")}>
                  Wrong number
                </CsButton>
                <CsButton variant="outline" disabled={busy} onClick={() => record(lead.id, "DO_NOT_CONTACT", "Added to do not contact")}>
                  Do not contact
                </CsButton>
                <CsButton variant="outline" disabled={busy} onClick={() => record(lead.id, "RELEASE", "Lead released")}>
                  Skip
                </CsButton>
              </div>
              <p className="cs-mono" style={{ fontSize: 11, color: "var(--cs-muted)" }}>
                WhatsApp opens with the message ready. You press send yourself, then come back and tap "I sent it". Nothing is sent from here.
              </p>
            </>
          ) : (
            <div className="space-y-3">
              <p style={{ fontSize: 14 }}>
                {limitNote ??
                  (state && state.remainingToday === 0
                    ? "Daily limit reached. Come back tomorrow."
                    : "Take the next lead, send a personal message from your own WhatsApp, and log it here.")}
              </p>
              <CsButton variant="rust" onClick={getNext} disabled={busy || (state?.remainingToday ?? 1) === 0}>
                Get next lead
              </CsButton>
            </div>
          )}
        </div>
      </CsBox>

      <div>
        <div className="mb-2"><CsSlug>Recent activity</CsSlug></div>
        {recent.length === 0 ? (
          <p className="cs-mono" style={{ fontSize: 12, color: "var(--cs-muted)" }}>Nothing sent yet.</p>
        ) : (
          <CsBox>
            <ul className="divide-y" style={{ borderColor: "var(--cs-line)" }}>
              {recent.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-3 p-3" style={{ fontSize: 13 }}>
                  <span className="font-bold">{l.name || "Unknown"}</span>
                  <span className="cs-mono" style={{ fontSize: 11, color: "var(--cs-muted)" }}>{l.contactValue}</span>
                  <CsTag label={statusLabel[l.outreachStatus]} tone={statusTone(l.outreachStatus)} />
                  <span className="cs-mono" style={{ fontSize: 11, color: "var(--cs-muted)" }}>
                    {l.contactedAt ? formatDateTime(l.contactedAt) : ""}{l.contactedByName ? ` · ${l.contactedByName}` : ""}
                  </span>
                  {l.outreachStatus === "CONTACTED" || l.outreachStatus === "REPLIED" ? (
                    <span className="ml-auto flex gap-2">
                      {l.outreachStatus === "CONTACTED" ? (
                        <CsButton variant="outline" disabled={busy} onClick={() => record(l.id, "REPLIED", "Marked as replied")}>Replied</CsButton>
                      ) : null}
                      <CsButton variant="outline" disabled={busy} onClick={() => record(l.id, "NOT_INTERESTED", "Marked as not interested")}>Not interested</CsButton>
                      <CsButton variant="outline" disabled={busy} onClick={() => record(l.id, "DO_NOT_CONTACT", "Added to do not contact")}>Do not contact</CsButton>
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </CsBox>
        )}
      </div>
    </div>
  );
}

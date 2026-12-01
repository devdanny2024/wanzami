import type { Metadata } from 'next';
import Link from 'next/link';
import { StatusAutoRefresh } from '@/components/StatusAutoRefresh';
import {
  fetchStatus,
  type ComponentStatus,
  type DayStatus,
  type OverallStatus,
  type StatusIncident,
  type StatusReport,
} from '@/lib/statusClient';

// Rendered fresh on every request. A cached page would keep saying "all good" through an outage.
export const dynamic = 'force-dynamic';

const STALE_AFTER_MS = 5 * 60 * 1000;

export const metadata: Metadata = {
  title: 'Wanzami Status',
  description: 'Is Wanzami working? Live status of streaming, sign in, payments and more.',
};

// Wanzami Cinema tokens. Status colours are paired with a text label everywhere,
// so colour never carries the meaning alone.
const C = {
  canvas: '#0C0D0F',
  surface: '#171B18',
  text: '#F4F2ED',
  muted: '#ACAEA9',
  line: '#2A2B2D',
  ok: '#4CAF7A',
  warn: '#E8B04A',
  bad: '#E5604B',
  info: '#7FA8C9',
  idle: '#3A3C3F',
};

const componentMeta: Record<ComponentStatus, { label: string; color: string }> = {
  OPERATIONAL: { label: 'Operational', color: C.ok },
  DEGRADED: { label: 'Slow or unreliable', color: C.warn },
  DOWN: { label: 'Not working', color: C.bad },
  MAINTENANCE: { label: 'Maintenance', color: C.info },
  UNKNOWN: { label: 'Checking', color: C.idle },
};

const overallMeta: Record<OverallStatus, { headline: string; sub: string; color: string }> = {
  OPERATIONAL: { headline: 'Everything is working', sub: 'All Wanzami services are running normally.', color: C.ok },
  DEGRADED: { headline: 'Some things are slow', sub: 'Wanzami is up, but a service is slower or less reliable than usual.', color: C.warn },
  PARTIAL_OUTAGE: { headline: 'Some services are down', sub: 'We know about it and are working on it.', color: C.bad },
  MAJOR_OUTAGE: { headline: 'Wanzami is having major problems', sub: 'Several services are down. We are working on it.', color: C.bad },
  MAINTENANCE: { headline: 'Planned maintenance', sub: 'Some services may be briefly unavailable.', color: C.info },
  UNKNOWN: { headline: 'We cannot confirm right now', sub: 'Our checks have not reported in the last few minutes. Wanzami may still be working. Please check back shortly.', color: C.idle },
};

const dayColor: Record<DayStatus, string> = {
  OPERATIONAL: C.ok,
  DEGRADED: C.warn,
  DOWN: C.bad,
  NO_DATA: C.idle,
};
const dayLabel: Record<DayStatus, string> = {
  OPERATIONAL: 'Operational',
  DEGRADED: 'Some issues',
  DOWN: 'Outage',
  NO_DATA: 'No data',
};

const stateLabel: Record<StatusIncident['state'], string> = {
  INVESTIGATING: 'Investigating',
  IDENTIFIED: 'Identified',
  MONITORING: 'Monitoring',
  RESOLVED: 'Resolved',
};

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
  }) + ' UTC';

// The site's global heading style is the older condensed uppercase. This page follows the Cinema
// system: Inter for headings, with the condensed face kept for the logo only.
const HEAD = { fontFamily: 'var(--font-sans)', textTransform: 'none', letterSpacing: '-0.01em' } as const;

function Dot({ color }: { color: string }) {
  return <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />;
}

function DayBars({ name, days }: { name: string; days: StatusReport['components'][number]['days'] }) {
  const bad = days.filter((d) => d.status === 'DOWN').length;
  const some = days.filter((d) => d.status === 'DEGRADED').length;
  return (
    <div
      role="img"
      aria-label={`${name}, last 90 days: ${bad} days with an outage, ${some} days with some issues`}
      className="mt-3 flex h-8 gap-[2px]"
    >
      {days.map((d) => (
        <span
          key={d.date}
          title={`${d.date}: ${dayLabel[d.status]}`}
          className="h-full min-w-0 flex-1 rounded-[2px]"
          style={{ background: dayColor[d.status] }}
        />
      ))}
    </div>
  );
}

function IncidentCard({ incident, name }: { incident: StatusIncident; name: (k: string) => string }) {
  const affected = incident.components.map(name).join(', ');
  const color = incident.state === 'RESOLVED' ? C.ok : incident.impact === 'MAINTENANCE' ? C.info : incident.impact === 'MAJOR' ? C.bad : C.warn;
  return (
    <article className="rounded p-5" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
      <div className="flex items-start gap-2.5">
        <span className="mt-[7px]"><Dot color={color} /></span>
        <div>
          <h3 style={HEAD} className="text-base font-semibold">{incident.title}</h3>
          <p className="text-xs" style={{ color: C.muted }}>
            {stateLabel[incident.state]}
            {incident.impact === 'MAINTENANCE' ? ' · Maintenance' : ''}
          </p>
        </div>
      </div>
      {affected ? <p className="mt-2 text-sm" style={{ color: C.muted }}>Affects: {affected}</p> : null}
      <ol className="mt-4 space-y-3">
        {incident.updates.map((u, i) => (
          <li key={i} className="text-sm leading-relaxed">
            <span className="font-medium">{stateLabel[u.state]}</span>
            <span style={{ color: C.muted }}> · {fmt(u.createdAt)}</span>
            <p className="mt-0.5">{u.body}</p>
          </li>
        ))}
      </ol>
    </article>
  );
}

export default async function StatusPage() {
  const fetched = await fetchStatus();
  // Second line of defence: even if the API answers, an old report is not shown as current.
  const age = fetched?.updatedAt ? Date.now() - Date.parse(fetched.updatedAt) : Infinity;
  const report = fetched && age > STALE_AFTER_MS ? { ...fetched, overall: 'UNKNOWN' as const, stale: true } : fetched;
  const nameOf = (key: string) => report?.components.find((c) => c.key === key)?.name ?? key;
  const overall = report ? overallMeta[report.overall] : null;

  return (
    <main className="min-h-screen" style={{ background: C.canvas, color: C.text }}>
      <StatusAutoRefresh />
      <div className="mx-auto max-w-3xl px-4 pb-20 pt-8 sm:px-6">
        <header className="flex items-center justify-between">
          <Link href="/" aria-label="Wanzami home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <span className="flex items-center gap-2">
              <img src="/wanzami-logo.png" alt="" className="h-7 w-auto" />
              <span className="text-xl tracking-wide" style={{ fontFamily: 'var(--font-heading)' }}>WANZAMI</span>
            </span>
          </Link>
          <Link href="/" className="text-sm underline-offset-4 hover:underline" style={{ color: C.muted }}>
            Back to Wanzami
          </Link>
        </header>

        <h1 style={HEAD} className="mt-12 text-3xl font-semibold tracking-tight sm:text-4xl">Wanzami status</h1>

        {report && overall ? (
          <section
            aria-live="polite"
            className="mt-6 rounded p-5 sm:p-6"
            style={{ background: C.surface, border: `1px solid ${C.line}`, borderLeft: `4px solid ${overall.color}` }}
          >
            <div className="flex items-center gap-3">
              <Dot color={overall.color} />
              <h2 style={HEAD} className="text-xl font-semibold">{overall.headline}</h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: C.muted }}>{overall.sub}</p>
            {report.updatedAt ? (
              <p className="mt-3 text-xs" style={{ color: C.muted }}>
                Last checked <time dateTime={report.updatedAt}>{fmt(report.updatedAt)}</time>. We check every minute.
              </p>
            ) : null}
          </section>
        ) : (
          <section
            aria-live="polite"
            className="mt-6 rounded p-5 sm:p-6"
            style={{ background: C.surface, border: `1px solid ${C.line}`, borderLeft: `4px solid ${C.bad}` }}
          >
            <h2 style={HEAD} className="text-xl font-semibold">We cannot load live status</h2>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: C.muted }}>
              The service that reports our status is not answering. That usually means Wanzami is having problems right now.
              We are working on it. Please check back in a few minutes.
            </p>
          </section>
        )}

        {report && report.incidents.active.length > 0 ? (
          <section className="mt-10">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest" style={{ ...HEAD, color: C.muted }}>Happening now</h2>
            <div className="space-y-4">
              {report.incidents.active.map((i) => <IncidentCard key={i.id} incident={i} name={nameOf} />)}
            </div>
          </section>
        ) : null}

        {report ? (
          <section className="mt-10">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest" style={{ ...HEAD, color: C.muted }}>Services</h2>
            <ul className="divide-y rounded" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
              {report.components.map((c) => {
                const meta = componentMeta[c.status];
                return (
                  <li key={c.key} className="p-5" style={{ borderColor: C.line }}>
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                      <div>
                        <h3 style={HEAD} className="text-base font-semibold">{c.name}</h3>
                        <p className="text-sm" style={{ color: C.muted }}>{c.description}</p>
                      </div>
                      <span className="flex items-center gap-2 text-sm font-medium">
                        <Dot color={meta.color} />
                        {meta.label}
                      </span>
                    </div>
                    <DayBars name={c.name} days={c.days} />
                    <div className="mt-2 flex justify-between text-xs" style={{ color: C.muted }}>
                      <span>90 days ago</span>
                      <span>{c.uptime90d === null ? 'Not enough data yet' : `${c.uptime90d}% uptime`}</span>
                      <span>Today</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {report ? (
          <section className="mt-10">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest" style={{ ...HEAD, color: C.muted }}>Past 14 days</h2>
            {report.incidents.recent.length === 0 ? (
              <p className="text-sm" style={{ color: C.muted }}>No incidents in the last 14 days.</p>
            ) : (
              <div className="space-y-4">
                {report.incidents.recent.map((i) => <IncidentCard key={i.id} incident={i} name={nameOf} />)}
              </div>
            )}
          </section>
        ) : null}

        <p className="mt-14 text-sm leading-relaxed" style={{ color: C.muted }}>
          {report ? 'Something not working for you, but everything here is green? ' : 'Something not working for you? '}
          <Link href="/contact" className="underline underline-offset-4" style={{ color: C.text }}>Contact support</Link>
          {report ? ' and tell us what you see.' : '.'}
        </p>
      </div>
    </main>
  );
}

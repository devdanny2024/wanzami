import { IncidentImpact, IncidentState, StatusLevel } from "@prisma/client";
import { prisma } from "../prisma.js";
import { config } from "../config.js";
import { getObjectResponse, presignPutObject } from "../upload/s3.js";
import { verifySmtp } from "../utils/mailer.js";

/**
 * Watchdog for the public status page.
 *
 * Only things a viewer or creator would notice are listed here. Each probe does what a real
 * user's request would do, so "operational" means the thing works, not that a server is up:
 * the playback probe, for example, fetches a real stream manifest from storage, which is what
 * broke when the media bucket was switched off.
 */

export type ProbeResult = { status: StatusLevel; detail?: string };
export type StatusComponent = {
  key: string;
  name: string;
  description: string;
  /** Slower than this counts as degraded even when the probe succeeds. */
  slowMs: number;
  probe: () => Promise<ProbeResult>;
};

const PROBE_TIMEOUT_MS = 8000;
const SITE_URL = process.env.STATUS_SITE_URL ?? "https://www.wanzami.tv/";
const API_URL = (process.env.STATUS_API_URL ?? "https://api.wanzami.tv").replace(/\/$/, "");

/** "s3://any-bucket/vod/1/R1080.m3u8" -> "vod/1/R1080.m3u8". Mirrors how the player reads these. */
export const keyFromAssetUrl = (url: string) => url.replace("s3://", "").split("/").slice(1).join("/");

/**
 * Would a browser be allowed to send `method` from `origin`, judging by a CORS preflight answer?
 * The same question the browser asks before it uploads a file part: if the answer is no, the
 * creator sees a bare "fetch failed" and nothing reaches our servers.
 */
export const corsAllows = (
  res: { status: number; headers: { get(name: string): string | null } },
  origin: string,
  method: string
) => {
  if (res.status < 200 || res.status >= 300) return false;
  const allowOrigin = res.headers.get("access-control-allow-origin");
  if (allowOrigin !== origin && allowOrigin !== "*") return false;
  const methods = (res.headers.get("access-control-allow-methods") ?? "").split(",").map((m) => m.trim().toUpperCase());
  return methods.includes(method.toUpperCase()) || methods.includes("*");
};

const UPLOAD_ORIGINS = ["https://creator.wanzami.tv", "https://admin.wanzami.tv"];

const OK: ProbeResult = { status: StatusLevel.OPERATIONAL };
const down = (detail: string): ProbeResult => ({ status: StatusLevel.DOWN, detail });
const degraded = (detail: string): ProbeResult => ({ status: StatusLevel.DEGRADED, detail });

const withTimeout = <T,>(work: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms);
    work.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); }
    );
  });

const get = (url: string, init: RequestInit = {}) =>
  fetch(url, { ...init, redirect: "follow", signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });

/** Rotate through a handful of recent items so one bad file is noticed within minutes. */
const rotate = <T,>(items: T[]): T | undefined => items[Math.floor(Date.now() / 60_000) % Math.max(1, items.length)];

export const COMPONENTS: StatusComponent[] = [
  {
    key: "website",
    name: "Website",
    description: "wanzami.tv pages load",
    slowMs: 4000,
    probe: async () => {
      const res = await get(SITE_URL);
      return res.ok ? OK : down(`HTTP ${res.status}`);
    },
  },
  {
    key: "accounts",
    name: "Sign in & accounts",
    description: "Creating accounts, signing in, profiles",
    slowMs: 2500,
    probe: async () => {
      // Through the public address, so DNS, TLS, the proxy and the API are all in the path.
      const res = await get(`${API_URL}/api/health`);
      if (!res.ok) return down(`health HTTP ${res.status}`);
      const body = (await res.json().catch(() => ({}))) as { status?: string; database?: string };
      return body.status === "ok" && body.database === "ok" ? OK : down(`health reported ${body.status}/${body.database}`);
    },
  },
  {
    key: "catalogue",
    name: "Browsing & search",
    description: "Home, movies, series and search results",
    slowMs: 3000,
    probe: async () => {
      const res = await get(`${API_URL}/api/titles?country=NG`);
      if (!res.ok) return down(`titles HTTP ${res.status}`);
      const data = await res.json().catch(() => null);
      return data ? OK : down("titles response was not JSON");
    },
  },
  {
    key: "playback",
    name: "Movie & series playback",
    description: "Pressing play on a film or episode",
    slowMs: 4000,
    probe: async () => {
      const assets = await prisma.assetVersion.findMany({
        where: { status: "READY", url: { startsWith: "s3://" } },
        orderBy: { id: "desc" },
        take: 20,
        select: { url: true },
      });
      const sample = rotate(assets);
      if (!sample?.url) return degraded("no ready stream to test");
      const key = keyFromAssetUrl(sample.url);
      if (!key) return degraded("stream address not understood");
      // The configured bucket, exactly like the player. The bucket named inside the address is
      // ignored: most stored addresses still name an old bucket, yet those titles play fine.
      const object = await getObjectResponse(key);
      const text = await (object.Body as { transformToString: () => Promise<string> }).transformToString();
      return text.startsWith("#EXTM3U") ? OK : down("stream manifest was not valid");
    },
  },
  {
    key: "media",
    name: "Posters & trailers",
    description: "Artwork and trailer previews",
    slowMs: 3500,
    probe: async () => {
      const titles = await prisma.title.findMany({
        where: { posterUrl: { not: null } },
        orderBy: { id: "desc" },
        take: 20,
        select: { posterUrl: true },
      });
      const url = rotate(titles)?.posterUrl;
      if (!url) return degraded("no poster to test");
      const res = await get(url, { headers: { Range: "bytes=0-0" } });
      return res.ok ? OK : down(`poster HTTP ${res.status}`);
    },
  },
  {
    key: "uploads",
    name: "Film uploads",
    description: "Uploading films and trailers in the Creator Hub",
    slowMs: 4000,
    probe: async () => {
      // Storage: browsers send file parts straight to the bucket, so the bucket must allow PUT from our
      // sites. Signing a URL is local and the preflight is read-only: nothing is created or stored.
      const signed = await presignPutObject(`status-probe/${Date.now()}`, "video/mp4", 120);
      for (const origin of UPLOAD_ORIGINS) {
        const res = await get(signed, {
          method: "OPTIONS",
          headers: { Origin: origin, "Access-Control-Request-Method": "PUT", "Access-Control-Request-Headers": "content-type" },
        });
        if (!corsAllows(res, origin, "PUT")) return down(`storage refuses uploads from ${origin} (HTTP ${res.status})`);
      }
      // API: the Creator Hub calls it from the browser to start and finish each upload.
      const creator = UPLOAD_ORIGINS[0];
      const api = await get(`${API_URL}/api/creators/submissions/0/master/start`, {
        method: "OPTIONS",
        headers: { Origin: creator, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "authorization,content-type" },
      });
      if (!corsAllows(api, creator, "POST")) return down(`API refuses the creator site (HTTP ${api.status})`);
      return OK;
    },
  },
  {
    key: "payments",
    name: "Payments",
    description: "Paying for pay-per-view films",
    slowMs: 4000,
    probe: async () => {
      const key = config.paystack.secretKey;
      const res = await get("https://api.paystack.co/bank?perPage=1", key ? { headers: { Authorization: `Bearer ${key}` } } : {});
      if (res.status >= 500) return down(`Paystack HTTP ${res.status}`);
      if (res.status === 401 || res.status === 403) return degraded("Paystack rejected our key");
      return res.ok ? OK : degraded(`Paystack HTTP ${res.status}`);
    },
  },
  {
    key: "email",
    name: "Email",
    description: "Verification, password reset and receipts",
    slowMs: 6000,
    probe: async () => {
      // Throws (and so reports DOWN) if the mail server refuses us or Redis is unreachable.
      const smtp = await verifySmtp();
      // Loaded here, not at the top: importing the queue opens a Redis connection.
      const { emailQueue } = await import("../queues/emailQueue.js");
      const counts = await emailQueue.getJobCounts("waiting", "failed");
      if ((counts.waiting ?? 0) > 500) return degraded(`${counts.waiting} emails waiting`);
      return smtp === null ? { status: StatusLevel.OPERATIONAL, detail: "SMTP not configured (mocked)" } : OK;
    },
  },
];

/* ------------------------------------------------------------------ *
 * Running the checks
 * ------------------------------------------------------------------ */

const utcDay = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

export const probeOne = async (c: StatusComponent): Promise<{ status: StatusLevel; latencyMs: number; detail?: string }> => {
  const started = Date.now();
  try {
    const result = await withTimeout(c.probe(), PROBE_TIMEOUT_MS + 1500);
    const latencyMs = Date.now() - started;
    if (result.status === StatusLevel.OPERATIONAL && latencyMs > c.slowMs) {
      return { status: StatusLevel.DEGRADED, latencyMs, detail: `slow: ${latencyMs}ms` };
    }
    return { ...result, latencyMs };
  } catch (err: any) {
    const name = err?.name === "TimeoutError" ? "timed out" : (err?.message ?? String(err));
    return { status: StatusLevel.DOWN, latencyMs: Date.now() - started, detail: String(name).slice(0, 300) };
  }
};

const worse = (a: StatusLevel, b: StatusLevel) => {
  const rank = { OPERATIONAL: 0, DEGRADED: 1, DOWN: 2 } as const;
  return rank[a] >= rank[b] ? a : b;
};

const OPEN_AFTER = 3;    // consecutive bad checks before an incident opens (about 3 minutes)
const CLOSE_AFTER = 5;   // consecutive good checks before it resolves

const evaluateIncident = async (c: StatusComponent) => {
  const recent = await prisma.statusCheck.findMany({
    where: { component: c.key },
    orderBy: { checkedAt: "desc" },
    take: CLOSE_AFTER,
    select: { status: true },
  });
  const open = await prisma.statusIncident.findFirst({
    where: { auto: true, state: { not: IncidentState.RESOLVED }, components: { has: c.key } },
  });

  const lastBad = recent.slice(0, OPEN_AFTER);
  if (!open && lastBad.length === OPEN_AFTER && lastBad.every((r) => r.status !== StatusLevel.OPERATIONAL)) {
    const allDown = lastBad.every((r) => r.status === StatusLevel.DOWN);
    await prisma.statusIncident.create({
      data: {
        title: allDown ? `${c.name} is not working` : `${c.name} is slow or unreliable`,
        impact: allDown ? IncidentImpact.MAJOR : IncidentImpact.MINOR,
        components: [c.key],
        auto: true,
        updates: {
          create: { state: IncidentState.INVESTIGATING, body: "Our monitoring detected a problem. We are looking into it." },
        },
      },
    });
    console.warn(`[status] incident opened for ${c.key}`);
  } else if (open && recent.length === CLOSE_AFTER && recent.every((r) => r.status === StatusLevel.OPERATIONAL)) {
    await prisma.statusIncident.update({
      where: { id: open.id },
      data: {
        state: IncidentState.RESOLVED,
        resolvedAt: new Date(),
        updates: { create: { state: IncidentState.RESOLVED, body: "This has recovered and is working normally." } },
      },
    });
    console.log(`[status] incident resolved for ${c.key}`);
  }
};

let running = false;

/** One pass over every component. Overlapping passes are skipped, never stacked. */
export const runStatusChecks = async () => {
  if (running) return { skipped: true };
  running = true;
  try {
    const results = await Promise.all(COMPONENTS.map(async (c) => ({ c, r: await probeOne(c) })));
    const day = utcDay();
    for (const { c, r } of results) {
      await prisma.statusCheck.create({
        data: { component: c.key, status: r.status, latencyMs: r.latencyMs, detail: r.detail ?? null },
      });
      const col = r.status === StatusLevel.OPERATIONAL ? "operational" : r.status === StatusLevel.DEGRADED ? "degraded" : "down";
      await prisma.statusDaily.upsert({
        where: { component_day: { component: c.key, day } },
        create: { component: c.key, day, total: 1, [col]: 1 },
        update: { total: { increment: 1 }, [col]: { increment: 1 } },
      });
      await evaluateIncident(c).catch((e) => console.error("[status] incident evaluation failed", c.key, e));
    }
    const worst = results.reduce<StatusLevel>((w, { r }) => worse(w, r.status), StatusLevel.OPERATIONAL);
    return { skipped: false, worst, results: results.map(({ c, r }) => ({ key: c.key, status: r.status, ms: r.latencyMs })) };
  } finally {
    running = false;
  }
};

/** Raw checks are only needed for the last few days; the daily table keeps the history. */
export const pruneStatusChecks = async () => {
  const cutoff = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  const res = await prisma.statusCheck.deleteMany({ where: { checkedAt: { lt: cutoff } } });
  return { deleted: res.count };
};

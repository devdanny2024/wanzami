// Client for the creator portal (creator.wanzami.tv). Uses its own token
// storage keys, deliberately separate from the viewer's accessToken/
// refreshToken, so someone can be logged into Wanzami as a viewer and as a
// creator in the same browser without either session clobbering the other.
//
// Unlike Admin, this talks to the API directly from the browser (no
// same-origin Next.js proxy), so anything sent as a custom header instead of
// a query param needs a matching CORS allowlist change on the backend.

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ??
  process.env.AUTH_SERVICE_URL ??
  "https://api.wanzami.tv/api";

const ACCESS_KEY = "creatorAccessToken";
const REFRESH_KEY = "creatorRefreshToken";

export type CreatorSignupInput = {
  name: string;
  email: string;
  password: string;
  bio?: string;
  reelUrl?: string;
};

export type CreatorProfile = {
  id: string;
  name: string;
  email: string;
  status: "ACTIVE" | "SUSPENDED";
  bio: string | null;
  reelUrl: string | null;
  avatarUrl: string | null;
  instagram: string | null;
  youtube: string | null;
  twitter: string | null;
  website: string | null;
  bankName: string | null;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  onboarded: boolean;
  createdAt: string;
};

export type CreatorSubmissionMetrics = {
  purchases: number;
  revenueNaira: number;
};

export type CreatorDocument = {
  id: string;
  kind: string;
  fileName: string;
  createdAt: string;
};

export type CreatorSubmissionStatus = "DRAFT" | "SUBMITTED" | "IN_REVIEW" | "APPROVED" | "REJECTED";

export type CreatorSubmission = {
  id: string;
  title: string;
  synopsis: string | null;
  genres: string[];
  cast: string[];
  crew: string[];
  language: string | null;
  maturityRating: string | null;
  runtimeMinutes: number | null;
  releaseDate: string | null;
  suggestedPpvPriceNaira: number | null;
  languages: string[];
  collections: string[];
  filmKycReviewedAt: string | null;
  categoryReviewedAt: string | null;
  publicationStatus: string | null;
  canPublish: boolean;
  publishBlockedReason: string | null;
  releaseReadyAt: string | null;
  firstPublishedAt: string | null;
  isPpv: boolean;
  ppvPriceNaira: number | null;
  ppvCurrency: string;
  viewerUrl: string | null;
  hasMasterFile: boolean;
  hasTrailer: boolean;
  posterUrl: string | null;
  thumbnailUrl: string | null;
  requirementsVersion: number;
  deliveryMethod: "DIRECT" | "ASSISTED";
  assistanceRequestedAt: string | null;
  assistanceStatus: string | null;
  assistanceContact: string | null;
  assistanceNote: string | null;
  assistanceLinks: Record<string, string> | null;
  rightsDeclared: boolean;
  rightsDeclaredName: string | null;
  rightsDeclaredAt: string | null;
  status: CreatorSubmissionStatus;
  reviewNote: string | null;
  linkedTitleId: string | null;
  submittedAt: string | null;
  createdAt: string;
  documents?: CreatorDocument[];
  metrics?: CreatorSubmissionMetrics | null;
};

export type CreatorNotification = {
  id: string;
  type: "SUBMISSION_RECEIVED" | "SUBMISSION_IN_REVIEW" | "SUBMISSION_APPROVED" | "SUBMISSION_REJECTED" | "PAYOUT_LOGGED";
  title: string;
  body: string;
  submissionId: string | null;
  isRead: boolean;
  createdAt: string;
};

export type CreatorEarnings = {
  totalEarnedNaira: number;
  totalPaidNaira: number;
  balanceNaira: number;
  byTitle: { submissionId: string; title: string; revenueNaira: number }[];
  payouts: { id: string; amountNaira: number; note: string | null; paidAt: string }[];
};

export type PublicCreatorProfile = {
  id: string;
  name: string;
  bio: string | null;
  avatarUrl: string | null;
  instagram: string | null;
  youtube: string | null;
  twitter: string | null;
  website: string | null;
  titles: { id: string; name: string; posterUrl: string | null; thumbnailUrl: string | null }[];
};

export function getCreatorTokens() {
  if (typeof window === "undefined") return { accessToken: null, refreshToken: null };
  return {
    accessToken: localStorage.getItem(ACCESS_KEY),
    refreshToken: localStorage.getItem(REFRESH_KEY),
  };
}

export function setCreatorTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(ACCESS_KEY, accessToken);
  localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearCreatorTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function request(path: string, init?: RequestInit) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

async function authedRequest(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: any }> {
  const { accessToken } = getCreatorTokens();
  const res = await request(path, {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, ...(init?.headers ?? {}) },
  });
  if (res.status !== 401) return res;

  const { refreshToken } = getCreatorTokens();
  if (!refreshToken) return res;
  const refreshed = await request("/creators/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
  if (!refreshed.ok || !refreshed.data?.accessToken) {
    clearCreatorTokens();
    return res;
  }
  setCreatorTokens(refreshed.data.accessToken, refreshed.data.refreshToken);
  return request(path, {
    ...init,
    headers: { Authorization: `Bearer ${refreshed.data.accessToken}`, ...(init?.headers ?? {}) },
  });
}

// Raw-body upload (poster/avatar/document): no "Content-Type: application/json"
// default, the file's own type goes through instead.
async function authedUpload(path: string, file: File | Blob, contentType: string) {
  const { accessToken } = getCreatorTokens();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": contentType },
    body: file,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export async function signup(input: CreatorSignupInput) {
  const res = await request("/creators/signup", { method: "POST", body: JSON.stringify(input) });
  if (!res.ok) {
    const message =
      res.data?.message ?? (res.data?.errors ? "Please check the form and try again" : "Could not create your account");
    throw new Error(message);
  }
  setCreatorTokens(res.data.accessToken, res.data.refreshToken);
  return res.data;
}

export async function login(email: string, password: string) {
  const res = await request("/creators/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(res.data?.message || "Invalid email or password");
  setCreatorTokens(res.data.accessToken, res.data.refreshToken);
  return res.data;
}

export function logout() {
  clearCreatorTokens();
}

export class CreatorRequestError extends Error {
  constructor(message: string, public status: number) { super(message); this.name = "CreatorRequestError"; }
}

export async function fetchMe(): Promise<CreatorProfile> {
  const res = await authedRequest("/creators/me");
  if (!res.ok) throw new CreatorRequestError(res.data?.message || "Not signed in", res.status);
  return res.data;
}

export async function completeOnboarding() {
  const res = await authedRequest("/creators/me/onboarding-complete", { method: "POST", body: JSON.stringify({ filmReviewAcknowledged: true }) });
  if (!res.ok) throw new Error(res.data?.message || "Could not save onboarding");
  return res.data;
}

export async function updateCredentials(input: {
  currentPassword: string;
  newEmail?: string;
  newPassword?: string;
}) {
  const res = await authedRequest("/creators/me/credentials", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(res.data?.message || "Could not update your account");
  return res.data;
}

export async function updateProfile(input: {
  name?: string;
  bio?: string;
  reelUrl?: string;
  instagram?: string;
  youtube?: string;
  twitter?: string;
  website?: string;
}): Promise<CreatorProfile> {
  const res = await authedRequest("/creators/me/profile", { method: "PATCH", body: JSON.stringify(input) });
  if (!res.ok) throw new Error(res.data?.message || "Could not update your profile");
  return res.data;
}

export async function updatePayoutDetails(input: {
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
}): Promise<CreatorProfile> {
  const res = await authedRequest("/creators/me/payout-details", { method: "PATCH", body: JSON.stringify(input) });
  if (!res.ok) throw new Error(res.data?.message || "Could not update payout details");
  return res.data;
}

export async function uploadAvatar(file: File): Promise<string> {
  const res = await authedUpload("/creators/me/avatar", file, file.type || "image/jpeg");
  if (!res.ok) throw new Error(res.data?.message || "Could not upload avatar");
  return res.data.avatarUrl;
}

export async function fetchEarnings(): Promise<CreatorEarnings> {
  const res = await authedRequest("/creators/me/earnings");
  if (!res.ok) throw new Error(res.data?.message || "Could not load earnings");
  return res.data;
}

export async function fetchNotifications(): Promise<{ unreadCount: number; notifications: CreatorNotification[] }> {
  const res = await authedRequest("/creators/notifications");
  if (!res.ok) throw new Error(res.data?.message || "Could not load notifications");
  return res.data;
}

export async function markNotificationRead(id: string) {
  await authedRequest(`/creators/notifications/${id}/read`, { method: "POST" });
}

export async function markAllNotificationsRead() {
  await authedRequest("/creators/notifications/read-all", { method: "POST" });
}

export async function fetchPublicCreatorProfile(id: string): Promise<PublicCreatorProfile> {
  const res = await request(`/creators/${id}/public`);
  if (!res.ok) throw new Error(res.data?.message || "Creator not found");
  return res.data;
}

export type TitleCreator = {
  id: string;
  name: string;
  bio: string | null;
  avatarUrl: string | null;
  instagram: string | null;
  youtube: string | null;
  twitter: string | null;
  website: string | null;
};

export async function fetchCreatorForTitle(titleId: string): Promise<TitleCreator | null> {
  const res = await request(`/creators/by-title/${titleId}/public`);
  if (!res.ok) return null;
  return res.data.creator;
}

// ---------------------------------------------------------------------------
// Submissions — draft-first wizard
// ---------------------------------------------------------------------------

export async function fetchSubmissions(): Promise<CreatorSubmission[]> {
  const res = await authedRequest("/creators/submissions");
  if (!res.ok) throw new CreatorRequestError(res.data?.message || "Could not load submissions", res.status);
  return res.data.submissions ?? [];
}

export async function fetchSubmission(id: string): Promise<CreatorSubmission> {
  const res = await authedRequest(`/creators/submissions/${id}`);
  if (!res.ok) throw new CreatorRequestError(res.data?.message || "Could not load submission", res.status);
  return res.data;
}

export async function createDraft(title: string, deliveryMethod: "DIRECT" | "ASSISTED" = "DIRECT"): Promise<CreatorSubmission> {
  const res = await authedRequest("/creators/submissions", { method: "POST", body: JSON.stringify({ title, deliveryMethod }) });
  if (!res.ok) throw new Error(res.data?.message || "Could not start a new submission");
  return res.data;
}

export type DraftUpdateInput = Partial<{
  deliveryMethod: "DIRECT" | "ASSISTED";
  languages: string[];
  title: string;
  synopsis: string;
  genres: string[];
  cast: string[];
  crew: string[];
  language: string;
  maturityRating: string;
  runtimeMinutes: number;
  releaseDate: string;
  suggestedPpvPriceNaira: number;
  rightsDeclared: boolean;
  rightsDeclaredName: string;
}>;

export async function updateDraft(id: string, input: DraftUpdateInput): Promise<CreatorSubmission> {
  const res = await authedRequest(`/creators/submissions/${id}`, { method: "PATCH", body: JSON.stringify(input) });
  if (!res.ok) throw new Error(res.data?.message || "Could not save changes");
  return res.data;
}

export async function deleteDraft(id: string) {
  const res = await authedRequest(`/creators/submissions/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(res.data?.message || "Could not delete draft");
}

export async function submitDraft(id: string): Promise<CreatorSubmission> {
  const res = await authedRequest(`/creators/submissions/${id}/submit`, { method: "POST" });
  if (!res.ok) throw new Error(res.data?.message || "Could not submit");
  return res.data;
}

export async function uploadSubmissionPoster(id: string, file: File): Promise<string> {
  const res = await authedUpload(`/creators/submissions/${id}/poster`, file, file.type || "image/jpeg");
  if (!res.ok) throw new Error(res.data?.message || "Could not upload poster");
  return res.data.posterUrl;
}

export async function uploadSubmissionDocument(id: string, file: File, kind: string): Promise<CreatorDocument> {
  const params = new URLSearchParams({ kind, filename: file.name });
  const res = await authedUpload(`/creators/submissions/${id}/documents?${params}`, file, file.type || "application/octet-stream");
  if (!res.ok) throw new Error(res.data?.message || "Could not upload document");
  return res.data;
}

export async function deleteSubmissionDocument(id: string, docId: string) {
  await authedRequest(`/creators/submissions/${id}/documents/${docId}`, { method: "DELETE" });
}

export type DailyAnalytics = { date: string; purchases: number; revenueNaira: number };

export async function fetchSubmissionAnalytics(id: string): Promise<DailyAnalytics[]> {
  const res = await authedRequest(`/creators/submissions/${id}/analytics`);
  if (!res.ok) throw new Error(res.data?.message || "Could not load analytics");
  return res.data.daily ?? [];
}

// --- Master file + trailer: direct multipart upload to R2. ---

const PART_SIZE = 8 * 1024 * 1024; // 8MB, comfortably above R2's 5MB multipart minimum.

export type UploadProgress = { pct: number; loaded: number; total: number };
export type UploadPhase = "uploading" | "waiting" | "resumed";
export type UploadOptions = {
  onProgress?: (p: UploadProgress) => void;
  onPhase?: (phase: UploadPhase) => void;
  signal?: AbortSignal;
};

const CONCURRENCY = 3;
const PART_ATTEMPTS = 6;
const API_ATTEMPTS = 5;
const SESSION_KEY = "wanzami:creator-uploads";

const abortError = () => new DOMException("Upload cancelled", "AbortError");
const fileSignature = (f: File) => `${f.name}::${f.size}::${f.lastModified}`;
const sessionId = (submissionId: string, kind: string) => `${submissionId}:${kind}`;

// Remembers which file a half-finished upload belongs to, so picking the same
// file again (after a dropped connection, closed tab or reload) carries on.
function readSessions(): Record<string, string> {
  try { return JSON.parse(window.localStorage.getItem(SESSION_KEY) || "{}"); } catch { return {}; }
}
function writeSession(id: string, sig: string | null) {
  try {
    const all = readSessions();
    if (sig) all[id] = sig; else delete all[id];
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(all));
  } catch { /* storage unavailable: uploads still work, just without resume across reloads */ }
}
export function hasUnfinishedUpload(submissionId: string, kind: "master" | "trailer") {
  if (typeof window === "undefined") return false;
  return Boolean(readSessions()[sessionId(submissionId, kind)]);
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const t = setTimeout(() => { signal?.removeEventListener("abort", onAbort); resolve(); }, ms);
    const onAbort = () => { clearTimeout(t); reject(abortError()); };
    signal?.addEventListener("abort", onAbort, { once: true });
  });

// Holds a retry until the browser is back online (or the creator cancels).
function whenOnline(signal?: AbortSignal): Promise<void> {
  if (typeof navigator === "undefined" || navigator.onLine) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const done = () => { window.removeEventListener("online", onOnline); signal?.removeEventListener("abort", onAbort); };
    const onOnline = () => { done(); resolve(); };
    const onAbort = () => { done(); reject(abortError()); };
    window.addEventListener("online", onOnline);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
const backoff = (attempt: number) => Math.min(30000, 1000 * 2 ** (attempt - 1));

// API call that rides out network blips and gateway errors.
async function resilientApi(path: string, body: unknown, opts: UploadOptions, tolerate: number[] = []) {
  let lastMessage = "";
  for (let attempt = 1; attempt <= API_ATTEMPTS; attempt++) {
    if (opts.signal?.aborted) throw abortError();
    try {
      const res = await authedRequest(path, { method: "POST", body: JSON.stringify(body) });
      if (res.ok || tolerate.includes(res.status) || (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429)) return res;
      lastMessage = res.data?.message || "";
    } catch { lastMessage = ""; }
    if (attempt === API_ATTEMPTS) break;
    opts.onPhase?.("waiting");
    await whenOnline(opts.signal);
    await sleep(backoff(attempt), opts.signal);
    opts.onPhase?.("uploading");
  }
  throw new Error(lastMessage || "Could not reach Wanzami. Check your connection, then retry. Your progress is saved.");
}

// PUT one part straight to R2 with XHR for byte-level progress (fetch cannot report upload progress).
function putPart(url: string, body: Blob, signal: AbortSignal | undefined, onBytes: (loaded: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const xhr = new XMLHttpRequest();
    const onAbort = () => xhr.abort();
    signal?.addEventListener("abort", onAbort, { once: true });
    const finish = () => signal?.removeEventListener("abort", onAbort);
    xhr.open("PUT", url);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onBytes(e.loaded); };
    xhr.onload = () => {
      finish();
      if (xhr.status < 200 || xhr.status >= 300) return reject(new Error("PART_FAILED"));
      const eTag = xhr.getResponseHeader("ETag") || "";
      if (!eTag) return reject(new Error("NO_ETAG"));
      resolve(eTag.replace(/"/g, ""));
    };
    xhr.onerror = () => { finish(); reject(new Error("PART_FAILED")); };
    xhr.ontimeout = xhr.onerror;
    xhr.onabort = () => { finish(); reject(abortError()); };
    xhr.send(body);
  });
}

async function uploadViaMultipart(submissionId: string, file: File, kind: "master" | "trailer", opts: UploadOptions = {}) {
  const { onProgress, onPhase, signal } = opts;
  if (!file.size) throw new Error("Choose a non-empty file");
  const base = `/creators/submissions/${submissionId}/${kind}`;
  const sid = sessionId(submissionId, kind);
  const sig = fileSignature(file);

  // 1. Resume the upload already in storage if this is the same file; otherwise start fresh.
  let partSize = 0;
  const done = new Map<number, number>(); // partNumber -> bytes already stored
  {
    // Always ask: the server resumes a pinned recovery upload by exact file size,
    // and any other upload only when this browser recognises the same file.
    const r = await resilientApi(`${base}/resume`, { size: file.size, trusted: readSessions()[sid] === sig }, opts);
    if (r.ok) {
      partSize = r.data.partSize;
      for (const p of r.data.uploadedParts as { partNumber: number; size: number }[]) done.set(p.partNumber, p.size);
      if (done.size) onPhase?.("resumed");
      writeSession(sid, sig);
    }
  }
  if (!partSize) {
    const start = await resilientApi(`${base}/start`, { contentType: file.type || "video/mp4", size: file.size }, opts);
    if (!start.ok) throw new Error(start.data?.message || "Could not start upload");
    partSize = start.data.partSize || 8 * 1024 * 1024;
    writeSession(sid, sig);
  }
  const partCount = Math.max(1, Math.ceil(file.size / partSize));
  if (partCount > 9500) throw new Error("This file is too large for this uploader. Choose Wanzami team assistance.");

  // 2. Upload what is missing, a few parts at a time, each part retried on its own.
  let storedBytes = 0;
  done.forEach((b) => { storedBytes += b; });
  const inflight = new Map<number, number>();
  const report = () => {
    let loaded = storedBytes;
    inflight.forEach((v) => { loaded += v; });
    loaded = Math.min(file.size, loaded);
    onProgress?.({ pct: Math.min(99, Math.floor((loaded / file.size) * 100)), loaded, total: file.size });
  };
  report();

  const pending: number[] = [];
  for (let n = 1; n <= partCount; n++) if (!done.has(n)) pending.push(n);
  const urls = new Map<number, string>();
  const sign = async (nums: number[]) => {
    const res = await resilientApi(`${base}/parts`, { partNumbers: nums }, opts);
    if (!res.ok) throw new Error(res.data?.message || "Could not prepare upload");
    for (const { partNumber, url } of res.data.parts as { partNumber: number; url: string }[]) urls.set(partNumber, url);
  };

  let next = 0;
  let failure: Error | null = null;
  const worker = async () => {
    while (!failure) {
      if (signal?.aborted) throw abortError();
      const idx = next++;
      if (idx >= pending.length) return;
      const n = pending[idx];
      const byteStart = (n - 1) * partSize;
      const chunk = file.slice(byteStart, Math.min(byteStart + partSize, file.size));
      for (let attempt = 1; ; attempt++) {
        try {
          if (!urls.has(n)) await sign(pending.slice(idx, idx + 25).filter((x) => !urls.has(x)));
          await putPart(urls.get(n)!, chunk, signal, (l) => { inflight.set(n, l); report(); });
          inflight.delete(n);
          storedBytes += chunk.size;
          done.set(n, chunk.size);
          report();
          onPhase?.("uploading");
          break;
        } catch (e: any) {
          inflight.delete(n);
          urls.delete(n); // the link may have expired; fetch a fresh one next time
          report();
          if (e?.name === "AbortError") throw e;
          if (e?.message === "NO_ETAG") throw new Error("Storage did not confirm this upload part. Retry, or choose team assistance if it keeps happening.");
          if (attempt >= PART_ATTEMPTS && (typeof navigator === "undefined" || navigator.onLine)) throw new Error(`Upload stopped at part ${n} of ${partCount}. Your progress is saved, retry to continue.`);
          onPhase?.("waiting");
          await whenOnline(signal);
          await sleep(backoff(Math.min(attempt, 5)), signal);
        }
      }
    }
  };
  const results = await Promise.allSettled(Array.from({ length: Math.min(CONCURRENCY, pending.length) }, worker));
  const bad = results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
  if (bad) { failure = bad.reason; throw bad.reason; }

  // 3. Finish. No part list is sent: the server reads it back from storage.
  const complete = await resilientApi(`${base}/complete`, { size: file.size }, opts);
  if (!complete.ok) throw new Error(complete.data?.message || "Could not finalize upload");
  writeSession(sid, null);
  onProgress?.({ pct: 100, loaded: file.size, total: file.size });
}

export async function uploadMasterFile(submissionId: string, file: File, opts?: UploadOptions) {
  return uploadViaMultipart(submissionId, file, "master", opts);
}

export async function uploadTrailerFile(submissionId: string, file: File, opts?: UploadOptions) {
  return uploadViaMultipart(submissionId, file, "trailer", opts);
}

export async function uploadSubmissionStill(id: string, file: File): Promise<string> {
  const res = await authedUpload(`/creators/submissions/${id}/still`, file, file.type);
  if (!res.ok) throw new Error(res.data?.message || "Could not upload movie still");
  return res.data.thumbnailUrl;
}
export async function requestUploadHelp(id: string, input: { contactMethod: string; contact: string; note: string; links: Record<string,string> }): Promise<CreatorSubmission> {
  const res = await authedRequest(`/creators/submissions/${id}/assistance`, { method: "POST", body: JSON.stringify(input) });
  if (!res.ok) throw new Error(res.data?.message || "Could not request upload help");
  return res.data;
}

export async function publishCreatorSubmission(id: string) {
  const response = await authedRequest(`/creators/submissions/${encodeURIComponent(id)}/publish`, { method: "POST", body: JSON.stringify({ confirm: true }) });
  if (!response.ok) throw new CreatorRequestError(response.data?.message || "Could not publish your film", response.status);
  return response.data as { ok: boolean; publicationStatus: "LIVE"; linkedTitleId: string; viewerUrl: string; isPpv: boolean; ppvPriceNaira: number | null; ppvCurrency: string };
}

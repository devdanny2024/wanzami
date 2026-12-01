import {CreatorDelivery} from "./CreatorDelivery";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CsBox, CsButton, CsPageHeader, CsStat, CsTag } from "./cs/kit";
import { LANGUAGE_OPTIONS, INDIGENOUS_OPTIONS, GENRE_OPTIONS, COLLECTION_OPTIONS, languagesOf, genreSlugsOf, type Option } from "../lib/discover";

type Submission = {
  id: string; title: string; synopsis: string | null;
  status: "DRAFT" | "SUBMITTED" | "IN_REVIEW" | "APPROVED" | "REJECTED";
  reviewNote: string | null; linkedTitleId: string | null; createdAt: string; submittedAt: string | null;
  genres: string[]; language: string | null; languages: string[]; collections: string[];
  cast: string[]; crew: string[]; releaseDate: string | null; thumbnailUrl: string | null; requirementsVersion: number; deliveryMethod: string; assistanceRequestedAt: string | null; assistanceStatus: string | null; assistanceContact: string | null; assistanceNote: string | null; assistanceLinks: Record<string,string> | null;
  runtimeMinutes: number | null; maturityRating: string | null; posterUrl: string | null;
  hasMasterFile: boolean; hasTrailer: boolean; rightsDeclared: boolean; rightsDeclaredName: string | null; rightsDeclaredAt: string | null;
  filmKycReviewedAt: string | null; categoryReviewedAt: string | null; publicationStatus: string | null;
  documents: { id: string; kind: string; fileName: string; url: string }[];
  creator: { id: string; name: string; email: string; bio: string | null; reelUrl: string | null };
};
const authHeaders = (): Record<string, string> => {
  const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
};
const labels: Record<string, string> = { SUBMITTED: "Submitted", IN_REVIEW: "In review", APPROVED: "Approved", REJECTED: "Rejected", ALL: "All submissions", LIVE: "Live", COMPLETED: "Ready to publish", PROCESSING: "Processing", FAILED: "Processing failed", PENDING: "Awaiting processing" };
function CategoryChoices({ label, options, value, onChange }: { label: string; options: Option[]; value: string[]; onChange: (v: string[]) => void }) {
  return <fieldset className="review-category"><legend>{label} <span aria-hidden="true">*</span></legend><div className="review-choices">{options.map(o => <label key={o.slug} className={value.includes(o.slug) ? "selected" : ""}><input type="checkbox" checked={value.includes(o.slug)} onChange={() => onChange(value.includes(o.slug) ? value.filter(x => x !== o.slug) : [...value, o.slug])} />{o.label}</label>)}</div></fieldset>;
}
function FilmReview({ submission: s, refresh, close }: { submission: Submission; refresh: () => Promise<void>; close: () => void }) {
  const [languages, setLanguages] = useState(languagesOf(s));
  const [genres, setGenres] = useState(genreSlugsOf(s));
  const [collections, setCollections] = useState(s.collections ?? []);
  const [verified, setVerified] = useState(false);
  const [note, setNote] = useState(s.reviewNote ?? "");
  const [busy, setBusy] = useState(false);
  const editable = ["SUBMITTED", "IN_REVIEW"].includes(s.status);
  const hasProof = s.documents.some(d => ["copyright_certificate", "assignment_agreement", "licence_agreement"].includes(d.kind));
  const actionable = verified && languages.length > 0 && genres.length > 0 && collections.length > 0 && s.rightsDeclared && hasProof && s.hasMasterFile && !!s.posterUrl && (s.requirementsVersion < 2 || s.hasTrailer && !!s.thumbnailUrl);
  const action = async (name: string) => {
    setBusy(true);
    try {
      const publish = name === "publish";
      const res = await fetch(publish ? `/api/admin/titles/${s.linkedTitleId}/publish` : `/api/admin/creators/submissions/${s.id}/${name}`, {
        method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(name === "approve" ? { languages, genres, collections, rightsVerified: verified, reviewNote: note } : name === "reject" ? { note } : {}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not update this submission");
      toast.success(name === "approve" ? data.queued ? "Approved. Video processing has started." : "Approved. Retry video processing from the Processing page." : publish ? "Film published" : name === "reject" ? "Review decision sent to creator" : "Review started");
      await refresh(); close();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };
  const openAsset = async (kind: string) => {
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    try {
      const res = await fetch(`/api/admin/creators/submissions/${s.id}/asset?kind=${kind}`, { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Asset unavailable");
      if (popup) popup.location.href = data.url;
    } catch (e: any) { popup?.close(); toast.error(e.message); }
  };
  const download = async (d: Submission["documents"][number]) => {
    try {
      const res = await fetch(`/api/admin/creators/submissions/${s.id}/documents/${d.id}`, { headers: authHeaders() });
      if (!res.ok) throw new Error("Could not download Film KYC document");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a"); a.href = url; a.download = d.fileName; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e: any) { toast.error(e.message); }
  };
  return <CsBox className="review-detail p-5 sm:p-7">
    <div className="flex flex-wrap justify-between items-start gap-4"><div><p className="review-eyebrow">Submission review</p><h2>{s.title}</h2><p className="review-muted">{s.creator.name} · {s.creator.email}</p></div><CsButton variant="outline" onClick={close}>Close review</CsButton></div>
    {s.status === "DRAFT" && s.assistanceRequestedAt && <CreatorDelivery submission={s} refresh={refresh} close={close}/>}
    <div className="review-layout mt-6"><div className="space-y-6"><section><h3>Film & assets</h3><p className="mt-2">{s.synopsis || "No synopsis provided."}</p><p className="review-muted mt-2">{s.language || "Language missing"} · {s.runtimeMinutes ? `${s.runtimeMinutes} minutes` : "Runtime not supplied"} · {s.maturityRating || "Rating not supplied"}</p><div className="flex gap-2 flex-wrap mt-4"><CsButton variant="outline" disabled={!s.hasMasterFile} onClick={() => void openAsset("master")}>Review master film</CsButton><CsButton variant="outline" disabled={!s.hasTrailer} onClick={() => void openAsset("trailer")}>Review trailer</CsButton></div></section>
      <section className="review-section"><h3>Film KYC</h3><p className="review-muted mt-2">Review the creator’s authority to distribute this specific film and the supporting evidence.</p><div className="review-declaration mt-4"><strong>{s.rightsDeclared ? `Declared by ${s.rightsDeclaredName || "unnamed creator"}` : "Rights declaration missing"}</strong><p className="review-muted">{s.rightsDeclaredAt ? new Date(s.rightsDeclaredAt).toLocaleString() : "No declaration date"}</p></div><div className="space-y-2 mt-4">{s.documents.length ? s.documents.map(d => <button key={d.id} onClick={() => void download(d)} className="review-document"><span>{d.fileName}<small>{d.kind.replaceAll("_", " ")}</small></span><span>Download</span></button>) : <p className="review-muted">No supporting evidence attached.</p>}</div>{!hasProof && <p className="review-warning mt-3">Copyright or distribution rights evidence is required. An identity document alone is insufficient.</p>}{editable && <label className="review-verification mt-5"><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} /><span>I have reviewed the film, declaration and rights evidence, and confirm Film KYC is approved.</span></label>}{s.filmKycReviewedAt && <p className="review-muted mt-3">Film KYC reviewed {new Date(s.filmKycReviewedAt).toLocaleString()}.</p>}</section>
      {editable && <section className="review-section"><h3>Catalogue placement</h3><p className="review-muted mt-2 mb-5">Choose every applicable language, at least one genre, and at least one editorial collection. These selections carry into the catalogue.</p><CategoryChoices label="Spoken languages" options={[...LANGUAGE_OPTIONS, ...INDIGENOUS_OPTIONS]} value={languages} onChange={setLanguages} /><CategoryChoices label="Genres" options={GENRE_OPTIONS} value={genres} onChange={setGenres} /><CategoryChoices label="Collections" options={COLLECTION_OPTIONS} value={collections} onChange={setCollections} /></section>}
      {editable && <section className="review-section"><label className="block mb-2" htmlFor="review-note">Review note / reason for rejection</label><textarea id="review-note" rows={3} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} placeholder="Feedback shared with the creator" className="w-full" /></section>}
    </div><aside className="review-summary">{s.posterUrl && <img src={s.posterUrl} alt={`${s.title} submitted artwork`} className="review-poster" />}{s.thumbnailUrl&&<img src={s.thumbnailUrl} alt={`${s.title} landscape movie still`} className="creator-review-still"/>}<h3>Release checklist</h3><ul><li>{s.hasMasterFile ? "✓" : "—"} Master upload complete</li><li>{s.hasTrailer ? "✓" : "—"} MP4 trailer</li><li>{s.thumbnailUrl ? "✓" : "—"} Landscape movie still</li><li>{s.rightsDeclared && hasProof ? "✓" : "—"} Film KYC evidence</li><li>{verified || s.filmKycReviewedAt ? "✓" : "—"} Rights reviewed by Admin</li><li>{languages.length && genres.length && collections.length ? "✓" : "—"} Categories selected</li><li>{["COMPLETED", "LIVE"].includes(s.publicationStatus || "") ? "✓" : "—"} Video processing complete</li></ul><p className="review-muted">Approval creates a hidden catalogue title and starts video processing. Publish once processing is complete.</p>{s.publicationStatus && <p className="mt-4"><CsTag label={labels[s.publicationStatus] ?? s.publicationStatus} tone={s.publicationStatus === "LIVE" ? "good" : "pending"} /></p>}{s.linkedTitleId && <a href="#movies" className="review-link">Open catalogue management</a>}{s.publicationStatus === "FAILED" && <a href="#processes" className="review-link">Retry from Processing</a>}</aside></div>
    <div className="review-actions mt-6">{editable && <><CsButton variant="outline" disabled={busy || !note.trim()} onClick={() => void action("reject")}>Reject with feedback</CsButton>{s.status === "SUBMITTED" && <CsButton variant="ink" disabled={busy} onClick={() => void action("in-review")}>Start review</CsButton>}<CsButton variant="rust" disabled={busy || !actionable} onClick={() => void action("approve")}>{busy ? "Saving…" : "Approve & process film"}</CsButton></>}{s.status === "APPROVED" && s.publicationStatus === "COMPLETED" && s.filmKycReviewedAt && s.categoryReviewedAt && <CsButton variant="rust" disabled={busy} onClick={() => void action("publish")}>Publish film</CsButton>}</div>
  </CsBox>;
}
export function CreatorSubmissions() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("SUBMITTED");
  const [selected, setSelected] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/creators/submissions${filter === "ALL" ? "" : `?status=${filter}`}`, { headers: authHeaders() });
      if (!res.ok) throw new Error();
      setSubmissions((await res.json()).submissions ?? []);
    } catch { toast.error("Could not load creator submissions"); } finally { setLoading(false); }
  }, [filter]);
  useEffect(() => { void load(); }, [load]);
  const active = submissions.find(s => s.id === selected);
  return <div className="space-y-6"><CsPageHeader title="Creator submissions" slug="Film KYC, review and release" chip="Creator Hub" /><div className="grid grid-cols-1 sm:grid-cols-3 gap-4"><CsStat label="Awaiting review in this view" value={String(submissions.filter(s => ["SUBMITTED", "IN_REVIEW"].includes(s.status)).length)} /><CsStat label="Showing" value={String(submissions.length)} hint={filter === "ASSISTANCE" ? "Upload help" : labels[filter]} /><CsStat label="Ready to publish in this view" value={String(submissions.filter(s => s.publicationStatus === "COMPLETED" && s.filmKycReviewedAt).length)} /></div><div className="flex flex-wrap gap-2">{["ASSISTANCE", "SUBMITTED", "IN_REVIEW", "APPROVED", "REJECTED", "ALL"].map(f => <CsButton key={f} variant={filter === f ? "rust" : "outline"} onClick={() => { setFilter(f); setSelected(null); }}>{f === "ASSISTANCE" ? "Upload help" : labels[f]}</CsButton>)}<CsButton variant="outline" onClick={() => void load()}>Refresh</CsButton></div>{active ? <FilmReview key={active.id} submission={active} refresh={load} close={() => setSelected(null)} /> : loading ? <p role="status">Loading submissions…</p> : !submissions.length ? <CsBox className="p-8"><h2>No submissions in this view</h2><p className="review-muted mt-2">Requests for upload help and completed film packages appear in their respective queues.</p></CsBox> : <div className="space-y-3">{submissions.map(s => <CsBox key={s.id} className="p-5"><div className="review-row"><div><h2 className="text-lg font-semibold">{s.title}</h2><p className="review-muted mt-1">{s.creator.name} · {s.creator.email}</p><div className="flex gap-2 mt-3 flex-wrap"><CsTag label={labels[s.status] ?? s.status} tone={s.status === "APPROVED" ? "good" : s.status === "REJECTED" ? "bad" : "pending"} />{s.publicationStatus && <CsTag label={labels[s.publicationStatus] ?? s.publicationStatus} tone="neutral" />}</div></div><CsButton onClick={() => setSelected(s.id)}>Review submission</CsButton></div></CsBox>)}</div>}</div>;
}

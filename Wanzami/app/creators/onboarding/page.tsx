'use client';
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { fetchMe, updateProfile, completeOnboarding, getCreatorTokens } from "@/lib/creatorClient";
import { Logo, Field, inputStyle } from "../_components/kit";

export default function CreatorOnboardingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [website, setWebsite] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!getCreatorTokens().accessToken) { router.replace("/creators/login"); return; }
    fetchMe().then(me => { if (me.onboarded) { router.replace("/creators/dashboard"); return; } setName(me.name); setBio(me.bio ?? ""); setWebsite(me.website ?? ""); setLoading(false); }).catch(() => router.replace("/creators/login"));
  }, [router]);
  const profile = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    try { await updateProfile({ name: name.trim(), bio: bio.trim(), website: website.trim() }); setStep(1); } catch(e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const finish = async (startFilm: boolean) => {
    setBusy(true); setError("");
    try { await completeOnboarding(); router.replace(startFilm ? "/creators/submissions/new" : "/creators/dashboard"); } catch(e: any) { setError(e.message); setBusy(false); }
  };
  if (loading) return <main className="creator-onboarding"><p role="status">Loading your workspace…</p></main>;
  return <div className="creator-onboarding"><header><Link href="/creators"><Logo /></Link><span>Creator Hub · Getting started</span></header><main><div className="creator-onboarding-intro"><p className="creator-kicker">Welcome to Wanzami</p><h1>Let’s get your<br />story started.</h1><p>Your profile comes first. Film KYC follows inside each film submission, so the review stays connected to the right title.</p><ol><li className={step === 0 ? "active" : ""}>Creator profile</li><li className={step === 1 ? "active" : ""}>Submission & Film KYC</li></ol></div><section className="creator-onboarding-card">{step === 0 ? <><h2>Tell us about yourself</h2><p className="creator-muted">This is your filmmaker profile. You can update it later.</p><form onSubmit={profile} className="space-y-5 mt-6"><Field label="Your name" required><input required minLength={2} maxLength={120} autoComplete="name" style={inputStyle} value={name} onChange={e => setName(e.target.value)} /></Field><Field label="Bio" hint="Optional · a short introduction to your work"><textarea maxLength={2000} rows={4} style={inputStyle} value={bio} onChange={e => setBio(e.target.value)} /></Field><Field label="Website" hint="Optional"><input type="url" placeholder="https://" style={inputStyle} value={website} onChange={e => setWebsite(e.target.value)} /></Field>{error && <p role="alert" className="creator-error">{error}</p>}<button className="creator-button primary" disabled={busy}>{busy ? "Saving…" : "Save & continue"}</button></form></> : <><h2>Next: your film & its rights</h2><p className="creator-muted">Each film has a four-step submission. Save a draft whenever you need more time.</p><div className="creator-onboarding-checklist"><div><strong>Film details & assets</strong><p>Add your synopsis, language and genres, then upload the master video and artwork.</p></div><div><strong>Film KYC</strong><p>Declare that you hold the rights to distribute the film. Attach a copyright certificate, assignment or distribution licence. An ID alone is not rights evidence.</p></div><div><strong>Admin approval & categories</strong><p>The team reviews your film and Film KYC, chooses catalogue placement, then processes the video before publishing.</p></div></div><label className="creator-consent"><input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} /><span>I understand that each film needs rights evidence and Wanzami approval before publication.</span></label>{error && <p role="alert" className="creator-error">{error}</p>}<div className="flex flex-wrap gap-3 mt-6"><button className="creator-button secondary" disabled={busy} onClick={() => setStep(0)}>Back</button><button className="creator-button primary" disabled={busy || !accepted} onClick={() => void finish(true)}>{busy ? "Opening your Hub…" : "Start my first film"}</button></div><button className="creator-text-button" disabled={busy || !accepted} onClick={() => void finish(false)}>Go to dashboard for now</button></>}</section></main></div>;
}

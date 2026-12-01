'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Film, ShieldCheck, Library } from 'lucide-react';
import { fetchMe, updateProfile, completeOnboarding, getCreatorTokens } from '@/lib/creatorClient';
import { AuthExperience, AuthField, StepTitle, authStyles as s } from '@/components/auth/AuthExperience';

export default function CreatorOnboardingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [website, setWebsite] = useState('');
  const [editing, setEditing] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!getCreatorTokens().accessToken) { router.replace('/creators/login'); return; }
    fetchMe().then(me => { if (me.onboarded) { router.replace('/creators/dashboard'); return; } setName(me.name); setBio(me.bio ?? ''); setWebsite(me.website ?? ''); setLoading(false); }).catch(() => router.replace('/creators/login'));
  }, [router]);
  const profile = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return; setBusy(true); setError('');
    try { await updateProfile({ name: name.trim(), bio: bio.trim(), website: website.trim() }); setEditing(false); setStep(1); } catch (e: any) { setEditing(true); setError(e.message); } finally { setBusy(false); }
  };
  const finish = async (startFilm: boolean) => {
    if (busy || !accepted) return; setBusy(true); setError('');
    try { await completeOnboarding(); router.replace(startFilm ? '/creators/submissions/new' : '/creators/dashboard'); } catch (e: any) { setError(e.message); setBusy(false); }
  };
  return <AuthExperience audience="creator" scene={step ? 'craft' : 'creator'} steps={['Your space', 'Your first film']} current={step} changeKey={step} busy={busy || loading}>
    {loading ? <StepTitle eyebrow="Creator Hub" title="Opening your next chapter…" /> : step === 0 ? <><StepTitle eyebrow="You’re part of the story now" title={<>Good to meet you,<br />{name.split(' ')[0]}.</>} description="Your Creator Hub is ready. This is where your films take their next step, from a first draft to a place on Wanzami." /><div className={s.identity}><span>{name.charAt(0).toUpperCase()}</span><div><strong>{name}</strong><small>Your filmmaker profile</small></div><button className={s.textButton} onClick={() => setEditing(!editing)} aria-expanded={editing}>{editing ? 'Close edit' : 'Edit profile'}</button></div>{!editing && <div className={s.successDetail}>{bio || 'Your films will tell a story. You can add a little about yourself to your profile whenever you’re ready.'}</div>}<form className={s.form} onSubmit={profile}>{editing && <><AuthField label="Your name" id="profile-name"><input id="profile-name" minLength={2} maxLength={120} required autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></AuthField><AuthField label="Your story so far · optional" id="profile-bio"><textarea id="profile-bio" value={bio} onChange={e => setBio(e.target.value)} maxLength={2000} rows={3} /></AuthField><AuthField label="Your website · optional" id="profile-website"><input id="profile-website" type="url" placeholder="https://" value={website} onChange={e => setWebsite(e.target.value)} /></AuthField></>}{error && <p className={s.error} role="alert">{error}</p>}<button className={`${s.primary} ${s.wide}`} disabled={busy}>{busy ? 'Saving your profile…' : 'Let’s talk about your first film'}</button></form></> : <><StepTitle eyebrow="From your Hub to the screen" title={<>Your first film.<br />A clear way forward.</>} description="Bring the story. We’ll guide you through the details, the rights and what happens next." /><div className={s.reviewSteps}><div className={s.reviewStep}><Film size={22} /><div><strong>Add your film</strong><p>A title, synopsis, master video and artwork. Save a draft and come back whenever you need.</p></div></div><div className={s.reviewStep}><ShieldCheck size={22} /><div><strong>Complete Film KYC</strong><p>Declare your rights and attach copyright or distribution evidence for this film. An ID alone isn’t rights evidence.</p></div></div><div className={s.reviewStep}><Library size={22} /><div><strong>Review, placement, release</strong><p>Wanzami reviews your film and rights, chooses its categories, then prepares the video before publication.</p></div></div></div><label className={s.consent}><input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} /><span>I understand that each film needs rights evidence and Wanzami approval before publication.</span></label>{error && <p className={s.error} role="alert">{error}</p>}<div className={s.actions}><button className={s.textButton} disabled={busy} onClick={() => { setError(''); setStep(0); }}>Back</button><button className={s.primary} disabled={busy || !accepted} onClick={() => void finish(true)}>{busy ? 'Opening your Hub…' : 'Start my first film'}</button></div><p className={s.switch}><button disabled={busy || !accepted} onClick={() => void finish(false)}>I’ll explore my Hub first</button></p></>}
  </AuthExperience>;
}

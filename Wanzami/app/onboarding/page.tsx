'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthExperience, AuthField, StepTitle, authStyles as s } from '@/components/auth/AuthExperience';
import { GenreChoices } from '@/components/auth/RegistrationExperience';

async function refreshViewer() {
  const refreshToken = localStorage.getItem('refreshToken'); if (!refreshToken) return null;
  const res = await fetch('/api/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }) });
  const data = await res.json(); if (!res.ok || !data.accessToken) return null;
  localStorage.setItem('accessToken', data.accessToken); if (data.refreshToken) localStorage.setItem('refreshToken', data.refreshToken); if (data.deviceId) localStorage.setItem('deviceId', data.deviceId); return data.accessToken as string;
}
export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [genres, setGenres] = useState<string[]>([]);
  const [source, setSource] = useState('');
  const [other, setOther] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (!localStorage.getItem('accessToken') && !localStorage.getItem('refreshToken')) router.replace('/login'); }, [router]);
  const finish = async () => {
    if (busy || !genres.length) return; setBusy(true); setError('');
    try {
      let token = localStorage.getItem('accessToken') || await refreshViewer();
      if (!token) { router.replace('/login'); return; }
      const save = (access: string) => fetch('/api/auth/complete-onboarding', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access}` }, body: JSON.stringify({ preferredGenres: genres, heardFrom: source === 'other' ? other.trim() || undefined : source || undefined }) });
      let res = await save(token); if (res.status === 401) { token = await refreshViewer(); if (!token) { router.replace('/login'); return; } res = await save(token); }
      const data = await res.json(); if (!res.ok) throw new Error(data.message || 'We couldn’t save your taste. Please try again.');
      router.replace('/profiles');
    } catch (e: any) { setError(e.message || 'We couldn’t connect. Please try again.'); } finally { setBusy(false); }
  };
  return <AuthExperience scene={step ? 'home' : 'welcome'} steps={['Your taste', 'One last thing']} current={step} changeKey={step} busy={busy}>
    {step === 0 ? <><StepTitle eyebrow="Your stories, your way" title="What pulls you in?" description="A few favourites help us shape your recommendations. Choose the genres that feel like you." /><GenreChoices value={genres} onChange={setGenres} /><div className={s.actions}><button className={s.primary} disabled={!genres.length} onClick={() => setStep(1)}>This feels like me</button></div></> : <><StepTitle eyebrow="One last thing · optional" title="How did our stories find you?" description="We’d love to know what brought you here. You can also skip this and get straight to the films." /><div className={s.sourceGrid}>{[{ value: 'social', label: 'Social media' }, { value: 'friend', label: 'Someone I know' }, { value: 'search', label: 'A search' }, { value: 'ad', label: 'An advertisement' }, { value: 'youtube', label: 'YouTube' }, { value: 'podcast', label: 'A podcast' }, { value: 'article', label: 'An article' }, { value: 'other', label: 'Somewhere else' }].map(item => <button key={item.value} className={s.sourceButton} aria-pressed={source === item.value} onClick={() => setSource(source === item.value ? '' : item.value)}>{item.label}</button>)}</div>{source === 'other' && <div style={{ marginTop: 20 }}><AuthField label="Tell us where · optional" id="discovery-other"><input id="discovery-other" maxLength={300} value={other} onChange={e => setOther(e.target.value)} placeholder="Where did you hear about Wanzami?" /></AuthField></div>}{error && <p className={s.error} role="alert">{error}</p>}<div className={s.actions}><button className={s.textButton} disabled={busy} onClick={() => setStep(0)}>Back</button><button className={s.primary} disabled={busy} onClick={() => void finish()}>{busy ? 'Saving your favourites…' : 'Find my first watch'}</button></div></>}
  </AuthExperience>;
}

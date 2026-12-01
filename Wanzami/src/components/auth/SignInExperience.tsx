'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { login as creatorLogin, fetchMe } from '@/lib/creatorClient';
import { AuthExperience, AuthField, GoogleButton, PasswordField, StepTitle, authStyles as s, MAIN_SITE, startGoogle, type Audience } from './AuthExperience';

export function SignInExperience({ audience = 'viewer', onAuth, onShowSignup }: { audience?: Audience; onAuth?: () => void; onShowSignup?: () => void }) {
  const creator = audience === 'creator';
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  useEffect(() => { const initial = new URLSearchParams(window.location.search).get('email'); if (initial) setEmail(initial); }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (submitting.current) return;
    submitting.current = true; setBusy(true); setError('');
    try {
      if (creator) {
        await creatorLogin(email.trim(), password);
        const me = await fetchMe();
        router.replace(me.onboarded ? '/creators/dashboard' : '/creators/onboarding');
      } else {
        const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim(), password, rememberMe }) });
        const data = await res.json();
        if (!res.ok) {
          if (res.status === 403 && (data.message || '').toLowerCase().includes('email not verified')) { router.push(`/verify-email?email=${encodeURIComponent(email.trim())}`); return; }
          throw new Error(data.message || 'We couldn’t sign you in. Check your details and try again.');
        }
        localStorage.setItem('accessToken', data.accessToken); localStorage.setItem('refreshToken', data.refreshToken); localStorage.setItem('deviceId', data.deviceId);
        if (onAuth) onAuth(); else router.push('/profiles');
      }
    } catch (e: any) { setError(e.message || 'We couldn’t connect. Please try again.'); } finally { submitting.current = false; setBusy(false); }
  };
  const google = async () => { setGoogleBusy(true); setError(''); try { await startGoogle(); } catch (e: any) { setError(e.message); setGoogleBusy(false); } };
  const signup = creator ? '/creators/apply' : '/register';
  return <AuthExperience audience={audience} scene={creator ? 'creator' : 'welcome'} busy={busy || googleBusy} navigation={<><span>New here?</span><Link href={signup}>{creator ? 'Join the Hub' : 'Get started'}</Link></>}>
    <StepTitle eyebrow={creator ? 'Back to your craft' : 'Your seat is waiting'} title={creator ? <>Your stories.<br />Your workspace.</> : <>Good to have<br />you back.</>} description={creator ? 'Sign in to your Creator Hub. Your films, submissions and next chapter are all here.' : 'Pick up where you left off. There’s always another story worth staying for.'} />
    {!creator && <><GoogleButton onClick={() => void google()} busy={googleBusy} disabled={busy} /><div className={s.divider}>or sign in with email</div></>}
    <form className={s.form} onSubmit={submit}><AuthField label="Email address" id="signin-email"><input id="signin-email" name="email" autoComplete="username" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" disabled={busy || googleBusy} /></AuthField><PasswordField value={password} onChange={setPassword} disabled={busy || googleBusy} />{!creator && <div className={s.remember}><label><input type="checkbox" checked={rememberMe} onChange={e => setRememberMe(e.target.checked)} />Keep me signed in</label><Link href="/forgot-password">Forgot password?</Link></div>}{error && <p className={s.error} role="alert">{error}</p>}<button className={`${s.primary} ${s.wide}`} disabled={busy || googleBusy}>{busy ? 'Opening your Wanzami…' : creator ? 'Enter Creator Hub' : 'Sign in'}</button></form>
    <p className={s.switch}>{creator ? 'Your first time behind the screen?' : 'Your first time here?'}{' '}{onShowSignup ? <button onClick={onShowSignup}>Make yourself at home</button> : <Link href={signup}>{creator ? 'Start your creator journey' : 'Make yourself at home'}</Link>}</p>
    {creator && <p className={s.supportNote}>Use your Creator Hub email and password. Looking for your viewing account? <a href={`${MAIN_SITE}/login`}>Sign in to watch</a>. For access help, <a href={`${MAIN_SITE}/contact`}>contact Wanzami</a>.</p>}
  </AuthExperience>;
}

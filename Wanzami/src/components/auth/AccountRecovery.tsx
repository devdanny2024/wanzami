'use client';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Check, Mail, ShieldCheck } from 'lucide-react';
import { AuthExperience, AuthField, PasswordField, PasswordGuidance, StepTitle, authStyles as s, passwordRules } from './AuthExperience';

export function AccountRecovery({ mode }: { mode: 'forgot' | 'reset' | 'verify' }) {
  const query = useSearchParams();
  const token = query.get('token') || '';
  const initialEmail = query.get('email') || '';
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'form' | 'pending' | 'sent' | 'success' | 'error'>(mode === 'verify' ? token ? 'pending' : 'sent' : 'form');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const verifiedToken = useRef('');
  useEffect(() => { if (!cooldown) return; const timer = setTimeout(() => setCooldown(cooldown - 1), 1000); return () => clearTimeout(timer); }, [cooldown]);
  useEffect(() => {
    if (mode !== 'verify' || !token || verifiedToken.current === `${token}:${initialEmail}`) return;
    verifiedToken.current = `${token}:${initialEmail}`;
    if (!initialEmail) { setError('This verification link is incomplete. Please use the full link from your email.'); setStatus('error'); return; }
    setStatus('pending');
    fetch('/api/auth/verify-email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, email: initialEmail }) }).then(async res => { const data = await res.json(); if (!res.ok) throw new Error(data.message || 'This link could not be verified. Try requesting a fresh link.'); setStatus('success'); setError(''); }).catch((e: any) => { setStatus('error'); setError(e.message || 'We couldn’t connect. Please try again.'); });
  }, [mode, token, initialEmail]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return; setError(''); setMessage(''); setBusy(true);
    try {
      if (mode === 'reset' && (!token || !email)) throw new Error('This reset link is incomplete. Please request a fresh one.');
      if (mode === 'reset' && !passwordRules(password).every(rule => rule.met)) throw new Error('Use 8 or more characters with upper and lowercase letters, a number and a symbol.');
      const res = await fetch(mode === 'forgot' ? '/api/auth/forgot-password' : '/api/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(mode === 'forgot' ? { email: email.trim() } : { token, email, password }) });
      const data = await res.json(); if (!res.ok) throw new Error(data.message || 'We couldn’t complete this request. Please try again.');
      setPassword(''); setStatus(mode === 'forgot' ? 'sent' : 'success');
    } catch (e: any) { setError(e.message || 'We couldn’t connect. Please try again.'); } finally { setBusy(false); }
  };
  const resend = async () => {
    if (busy || cooldown || !email) return; setBusy(true); setError('');
    try { const res = await fetch('/api/auth/resend-verification', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) }); const data = await res.json(); if (!res.ok) throw new Error(data.message || 'Could not resend the link.'); setMessage('A fresh link is on its way. Check your inbox and spam folder.'); setCooldown(45); } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const complete = status === 'success';
  return <AuthExperience scene="home" busy={busy || status === 'pending'} changeKey={status} navigation={<Link href="/login">Sign in</Link>}>
    <div className={s.successIcon}>{complete ? <Check size={28} /> : mode === 'reset' ? <ShieldCheck size={26} /> : <Mail size={26} />}</div>
    {mode === 'verify' ? <><StepTitle eyebrow="Your Wanzami account" title={complete ? 'Your seat is ready.' : status === 'pending' ? 'Making it yours…' : 'A little note for you.'} description={complete ? 'Your email is verified. Sign in and let your next story find you.' : status === 'pending' ? 'We’re checking your verification link.' : <>Open the verification link we sent{email && <> to <span className={s.successEmail}>{email}</span></>}. That’s the last step before you sign in.</>} />{error && <p className={s.error} role="alert">{error}</p>}{message && <p className={s.status} role="status">{message}</p>}<Link href={`/login${email ? `?email=${encodeURIComponent(email)}` : ''}`} className={`${s.primary} ${s.wide}`}>{complete ? 'Sign in to Wanzami' : 'Back to sign in'}</Link>{!complete && email && <p className={s.switch}><button onClick={() => void resend()} disabled={busy || cooldown > 0}>{busy ? 'Sending…' : cooldown ? `Resend in ${cooldown}s` : 'Resend verification email'}</button></p>}</> : mode === 'forgot' && status === 'sent' ? <><StepTitle eyebrow="A fresh start" title="Check your inbox." description={<>If an account exists for <span className={s.successEmail}>{email}</span>, you’ll receive a link to reset your password.</>} /><div className={s.successDetail}>Check your spam folder too. Use the link in your email to choose a new password.</div><Link href="/login" className={`${s.primary} ${s.wide}`}>Back to sign in</Link><p className={s.switch}><button onClick={() => { setStatus('form'); setError(''); }}>Try another email address</button></p></> : mode === 'reset' && complete ? <><StepTitle eyebrow="A fresh start" title="You’re all set." description="Your new password is saved. Sign in and pick up your story." /><Link className={`${s.primary} ${s.wide}`} href={`/login?email=${encodeURIComponent(email)}`}>Sign in to Wanzami</Link></> : <><StepTitle eyebrow="Let’s get you back in" title={mode === 'forgot' ? <>A little help<br />getting home.</> : 'Make a fresh start.'} description={mode === 'forgot' ? 'Enter the email linked to your Wanzami viewing account. We’ll send a password reset link if there’s a matching account.' : <>Choose a new password for <span className={s.successEmail}>{email || 'your account'}</span>.</>} /><form className={s.form} onSubmit={submit}>{mode === 'forgot' ? <AuthField label="Email address" id="recovery-email"><input id="recovery-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@example.com" /></AuthField> : <><PasswordField value={password} onChange={setPassword} newPassword label="Your new password" /><PasswordGuidance value={password} /></>}{error && <p className={s.error} role="alert">{error}</p>}{mode === 'reset' && (!token || !email) ? <Link className={s.primary} href="/forgot-password">Request a fresh reset link</Link> : <button className={`${s.primary} ${s.wide}`} disabled={busy || (mode === 'reset' && !passwordRules(password).every(rule => rule.met))}>{busy ? 'One moment…' : mode === 'forgot' ? 'Send reset link' : 'Save my new password'}</button>}</form><p className={s.switch}><Link href="/login">Back to sign in</Link></p></>}
  </AuthExperience>;
}
export function RecoveryFallback() { return <AuthExperience><StepTitle eyebrow="Wanzami" title="Getting things ready…" /></AuthExperience>; }

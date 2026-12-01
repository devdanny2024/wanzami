'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { AuthExperience, StepTitle, authStyles as s } from '@/components/auth/AuthExperience';

function CallbackContent() {
  const search = useSearchParams();
  const router = useRouter();
  const code = search.get('code');
  const state = search.get('state');
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const exchange = useRef('');
  useEffect(() => {
    if (!code) { setError('The Google sign-in link is incomplete. Please start sign-in again.'); return; }
    const key = `${code}:${state}`; if (exchange.current === key) return; exchange.current = key;
    const connect = async () => {
      try {
        const redirectUri = `${window.location.origin}/oauth/google/callback`;
        const res = await fetch('/api/auth/google/callback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, state, redirectUri }) });
        const data = await res.json();
        if (!res.ok) { setErrorCode(data.code || ''); throw new Error(data.code === 'ACCOUNT_NOT_FOUND_FOR_GOOGLE' ? 'We couldn’t complete Google sign-in for this email. Create an account first, then use Google to sign in.' : 'Google sign-in is unavailable right now. Please try again shortly.'); }
        if (!data.accessToken || !data.refreshToken) throw new Error('Google sign-in did not complete. Please try again.');
        localStorage.setItem('accessToken', data.accessToken); localStorage.setItem('refreshToken', data.refreshToken); if (data.deviceId) localStorage.setItem('deviceId', data.deviceId);
        router.replace(data.needsOnboarding ? '/onboarding' : '/profiles');
      } catch (e: any) { setError(e.message || 'We couldn’t connect to Google. Please try again.'); }
    };
    void connect();
  }, [code, state, router]);
  return <AuthExperience busy={!error}><StepTitle eyebrow="Your Wanzami account" title={error ? 'Let’s try that again.' : 'A little closer to your next story.'} description={error || 'We’re connecting your Google account and getting your Wanzami ready.'} />{error && <><Link href="/login" className={`${s.primary} ${s.wide}`}>Back to sign in</Link>{errorCode === 'ACCOUNT_NOT_FOUND_FOR_GOOGLE' && <p className={s.switch}><Link href="/register">Start your Wanzami journey</Link></p>}</>}</AuthExperience>;
}
export const dynamic = 'force-dynamic';
export default function GoogleCallbackPage() { return <Suspense fallback={<AuthExperience><StepTitle eyebrow="Wanzami" title="Connecting your account…" /></AuthExperience>}><CallbackContent /></Suspense>; }

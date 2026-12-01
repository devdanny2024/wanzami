'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Film, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { signup as creatorSignup } from '@/lib/creatorClient';
import { GENRES } from '@/lib/discover';
import { AuthExperience, AuthField, GoogleButton, PasswordField, PasswordGuidance, StepTitle, authStyles as s, passwordRules, startGoogle, type Audience } from './AuthExperience';

export const tasteScenes = [
  { value: 'Drama', image: '/stills/ruin.webp' },
  { value: 'Comedy', image: '/stills/those-focking-nigerians.webp' },
  { value: 'Romance', image: '/stills/the-mountain-holiday.webp' },
  { value: 'Thriller', image: '/stills/quicksand.webp' },
  { value: 'Action', image: '/stills/traffick.webp' },
  { value: 'Family', image: '/stills/sons-of-adam.webp' },
];
export function GenreChoices({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  const [more, setMore] = useState(false);
  const toggle = (genre: string) => onChange(value.includes(genre) ? value.filter(g => g !== genre) : [...value, genre]);
  return <><div className={s.genreGrid}>{tasteScenes.map(genre => <button key={genre.value} type="button" className={s.genre} aria-pressed={value.includes(genre.value)} onClick={() => toggle(genre.value)}><img src={genre.image} alt="" /><span className={s.genreCheck}>{value.includes(genre.value) && <Check size={13} />}</span><span>{genre.value}</span></button>)}</div><div className={s.genreCount} aria-live="polite">{value.length ? `${value.length} ${value.length === 1 ? 'genre' : 'genres'} selected` : 'Choose one or more. You can change these later.'}</div><button type="button" className={s.textButton} onClick={() => setMore(!more)} aria-expanded={more}>{more ? 'Show fewer genres' : 'Explore more genres'}</button>{more && <div className={s.extraGenres}>{GENRES.filter(g => !tasteScenes.some(t => t.value.toLowerCase() === g.slug)).map(g => <button key={g.slug} type="button" className={s.extraGenre} aria-pressed={value.includes(g.label)} onClick={() => toggle(g.label)}>{g.label}</button>)}</div>}</>;
}

export function RegistrationExperience({ audience }: { audience: Audience }) {
  const creator = audience === 'creator';
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bio, setBio] = useState('');
  const [reelUrl, setReelUrl] = useState('');
  const [genres, setGenres] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState('');
  const [resend, setResend] = useState('');
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => { if (cooldown <= 0) return; const timer = setTimeout(() => setCooldown(cooldown - 1), 1000); return () => clearTimeout(timer); }, [cooldown]);
  const submitting = useRef(false);
  const go = (next: number) => { setError(''); setStep(next); };
  const login = creator ? '/creators/login' : '/login';
  const steps = creator ? ['Welcome', 'You', 'Your work', 'Your account'] : ['Welcome', 'Your taste', 'About you', 'Your account'];
  const changeScene = creator ? step === 2 ? 'craft' : 'creator' : step === 1 ? 'welcome' : 'home';
  const google = async () => { if (googleBusy) return; setGoogleBusy(true); setError(''); try { await startGoogle(); } catch (e: any) { setError(e.message); setGoogleBusy(false); } };
  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting.current) return;
    setError('');
    if (name.trim().length < 2 || !email.trim()) { go(creator ? 1 : 2); setError('Please add your name and email address.'); return; }
    if (password.length < 8 || (creator && !passwordRules(password).every(rule => rule.met))) { setError(creator ? 'Use 8 or more characters with upper and lowercase letters, a number and a symbol.' : 'Use a password with at least 8 characters.'); return; }
    submitting.current = true; setBusy(true);
    try {
      if (creator) {
        await creatorSignup({ name: name.trim(), email: email.trim(), password, bio: bio.trim() || undefined, reelUrl: reelUrl.trim() || undefined });
        router.replace('/creators/onboarding');
      } else {
        const res = await fetch('/api/auth/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name.trim(), email: email.trim(), password, preferredGenres: genres }) });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'We couldn’t create your account. Please try again.');
        setPassword(''); setStep(4);
      }
    } catch (e: any) { setError(e.message || 'We couldn’t create your account. Please try again.'); } finally { submitting.current = false; setBusy(false); }
  };
  const resendEmail = async () => {
    if (cooldown > 0 || busy) return;
    setBusy(true); setError(''); setResend('');
    try { const res = await fetch('/api/auth/resend-verification', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim() }) }); const data = await res.json(); if (!res.ok) throw new Error(data.message || 'Could not resend. Please try again.'); setResend('A fresh verification link is on its way. Check your inbox and spam folder.'); setCooldown(45); } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const identity = <div className={s.identity}><span>{name.trim().charAt(0).toUpperCase()}</span><div><strong>{name}</strong><small>{email}</small></div><button type="button" className={s.textButton} onClick={() => go(creator ? 1 : 2)} disabled={busy}>Edit</button></div>;
  return <AuthExperience audience={audience} scene={changeScene} steps={step < 4 ? steps : undefined} current={step} changeKey={step} busy={busy || googleBusy} navigation={<><span>Already with us?</span><Link href={login}>Sign in</Link></>}>
    {step === 0 && <><StepTitle eyebrow={creator ? 'Your story deserves a screen' : 'Made here. Felt everywhere.'} title={creator ? <>Great films<br />start with you.</> : <>A world of stories.<br />Make it yours.</>} description={creator ? 'A home for your films, and a clear path to the people who will love them. Let’s get to know the person behind the story.' : 'The familiar. The unexpected. The stories that feel like home. Start with a few things you love.'} /><ul className={s.introFeatures}>{creator ? <><li><Film size={15} />Your own Creator Hub</li><li><ShieldCheck size={15} />A clear film review process</li></> : <><li><Sparkles size={15} />Picks shaped by your taste</li><li><Film size={15} />Nigerian stories, many voices</li></>}</ul><div className={s.introActions}><button type="button" className={`${s.primary} ${s.wide}`} onClick={() => go(1)}>{creator ? 'Start my creator journey' : 'Let’s begin'}</button>{!creator && <GoogleButton onClick={() => void google()} busy={googleBusy} />}</div><p className={s.supportNote}>{creator ? 'Create your account first. Film KYC and approval follow with each film you submit.' : 'Already have an account? Your next watch is waiting.'} {!creator && <Link href="/login">Sign in</Link>}</p>{error && <p className={s.error} role="alert">{error}</p>}</>}
    {!creator && step === 1 && <><StepTitle eyebrow="First, the stories you love" title="What pulls you in?" description="The edge of your seat, a good laugh, a story that stays with you. Pick the genres you come back to." /><GenreChoices value={genres} onChange={setGenres} /><div className={s.actions}><button className={s.textButton} onClick={() => go(0)}>Back</button><button className={s.primary} disabled={!genres.length} onClick={() => go(2)}>This feels like me</button></div></>}
    {step === (creator ? 1 : 2) && <><StepTitle eyebrow={creator ? 'Meet the storyteller' : 'A proper introduction'} title={creator ? 'Who’s behind the story?' : 'What should we call you?'} description={creator ? 'Tell us your name and where we can reach you. Your creator account is separate from your viewing account.' : 'Your name for a warm welcome. Your email to keep your account connected.'} /><form className={s.form} onSubmit={e => { e.preventDefault(); go(creator ? 2 : 3); }}><AuthField label="Your name" id="join-name"><input id="join-name" name="name" autoComplete="name" value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={120} placeholder={creator ? 'Your name or professional name' : 'Your name'} /></AuthField><AuthField label="Email address" id="join-email"><input id="join-email" name="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} placeholder="you@example.com" /></AuthField>{error && <p className={s.error} role="alert">{error}</p>}<div className={s.actions}><button className={s.textButton} type="button" onClick={() => go(creator ? 0 : 1)}>Back</button><button className={s.primary}>Continue</button></div></form></>}
    {creator && step === 2 && <><StepTitle eyebrow="A glimpse of your world" title="Tell us about your work." description="What have you made? What are you making next? A few words and a reel are a lovely place to start." /><form className={s.form} onSubmit={e => { e.preventDefault(); go(3); }}><AuthField label="Your story so far · optional" id="creator-bio"><textarea id="creator-bio" value={bio} onChange={e => setBio(e.target.value)} maxLength={2000} rows={4} placeholder="The stories you tell, and what drives you to tell them…" /></AuthField><AuthField label="A film, short or reel · optional" id="creator-reel"><input id="creator-reel" type="url" value={reelUrl} onChange={e => setReelUrl(e.target.value)} placeholder="https://" /></AuthField><div className={s.actions}><button className={s.textButton} type="button" onClick={() => go(1)}>Back</button><button className={s.primary}>Continue</button></div>{!bio.trim() && !reelUrl.trim() && <button className={s.textButton} type="button" onClick={() => go(3)}>I’ll add this later</button>}</form></>}
    {step === 3 && <><StepTitle eyebrow="Your final touch" title={<>Make yourself<br />at home{name.trim() ? `, ${name.trim().split(' ')[0]}` : ''}.</>} description={creator ? 'Set a password to open your Creator Hub. Next, we’ll walk through getting your first film ready.' : 'Set a password and your account is ready for its first chapter. We’ll email you a link to verify your address.'} />{identity}<form className={s.form} onSubmit={create}><PasswordField value={password} onChange={setPassword} newPassword label="Create a password" disabled={busy} /><PasswordGuidance value={password} />{error && <p className={s.error} role="alert">{error}</p>}<div className={s.actions}><button className={s.textButton} type="button" disabled={busy} onClick={() => go(2)}>Back</button><button className={s.primary} disabled={busy || password.length < 8 || (creator && !passwordRules(password).every(rule => rule.met))}>{busy ? 'Creating your account…' : creator ? 'Open my Creator Hub' : 'Create my Wanzami'}</button></div></form><p className={s.supportNote}>{creator ? 'Every film goes through rights review, categorization and approval before publication.' : `${genres.slice(0, 3).join(', ')}${genres.length > 3 ? ' and more' : ''}. Your taste is saved with your first profile.`}</p></>}
    {step === 4 && <><div className={s.successIcon}><Mail size={27} /></div><StepTitle eyebrow="Your next chapter is waiting" title="You’re almost in." description={<>We’ve sent a verification link to <span className={s.successEmail}>{email}</span>. Open it to make your account yours.</>} /><div className={s.successDetail}><strong>Your taste is already saved.</strong><br />Once your email is verified, sign in and choose your profile to start exploring.</div><Link href={`/login?email=${encodeURIComponent(email.trim())}`} className={`${s.primary} ${s.wide}`}>I’ve verified my email</Link><p className={s.switch}>No email yet? <button onClick={() => void resendEmail()} disabled={busy || cooldown > 0}>{busy ? 'Sending…' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend verification'}</button></p>{resend && <p className={s.status} role="status">{resend}</p>}{error && <p className={s.error} role="alert">{error}</p>}</>}
  </AuthExperience>;
}

'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Eye, EyeOff } from 'lucide-react';
import styles from './authExperience.module.css';

export type Audience = 'viewer' | 'creator';
export const MAIN_SITE = 'https://www.wanzami.tv';
export const CREATOR_SITE = 'https://creator.wanzami.tv';
export const scenes = {
  home: { image: '/stills/ruin-hero.webp', film: 'Ruin', line: <>Some stories<br />stay with you.</> },
  welcome: { image: '/stills/the-mountain-holiday.webp', film: 'The Mountain Holiday', line: <>Find a little<br />of yourself here.</> },
  creator: { image: '/stills/those-focking-nigerians-hero.webp', film: 'Those Focking Nigerians', line: <>Every great film<br />starts with someone.</> },
  craft: { image: '/stills/quicksand-feature.webp', film: 'Quicksand', line: <>You bring the story.<br />We make room for it.</> },
};

export function AuthExperience({ audience = 'viewer', scene = 'home', children, steps, current = 0, changeKey = '', busy = false, navigation }: {
  audience?: Audience; scene?: keyof typeof scenes; children: ReactNode; steps?: string[]; current?: number; changeKey?: string | number; busy?: boolean; navigation?: ReactNode;
}) {
  const reduced = useReducedMotion();
  const content = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    content.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    if (window.matchMedia('(max-width: 900px)').matches) content.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
  }, [changeKey]);
  const shot = scenes[scene];
  return <div className={styles.experience} data-audience={audience}>
    <a className={styles.skip} href="#auth-content">Skip to account details</a>
    <header className={styles.header}>
      <Link href={audience === 'creator' ? '/creators' : MAIN_SITE} className={styles.brand} aria-label={audience === 'creator' ? 'Wanzami Creator Hub home' : 'Wanzami home'}><img src="/media/mark.png" width="29" height="29" alt="" /><span>WANZAMI</span>{audience === 'creator' && <small>Creator Hub</small>}</Link>
      <div className={styles.headerNav}>{navigation}{audience === 'creator' && <a className={styles.watchLink} href={MAIN_SITE}>Watch on Wanzami</a>}</div>
    </header>
    <aside className={styles.art} aria-label={`Scene from ${shot.film}`}>
      <AnimatePresence initial={false}><motion.img key={shot.image} className={styles.scene} src={shot.image} alt="" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .65 }} /></AnimatePresence>
      <div className={styles.artShade} />
      <div className={styles.artCopy}><span className={styles.artKicker}>{audience === 'creator' ? 'For the people behind the stories' : 'Stream the stories. Feel the culture.'}</span><p>{shot.line}</p><div className={styles.sceneCredit}><span className={styles.sceneRule} /><span>{shot.film}<small>A moment from the Wanzami catalogue</small></span></div></div>
    </aside>
    <div className={styles.stage}>
      <div className={styles.progressArea}>{steps && <><div className={styles.progressCaption}><span>{audience === 'creator' ? 'Your creator journey' : 'Your Wanzami begins here'}</span><span>{Math.min(current + 1, steps.length)} of {steps.length}</span></div><ol className={styles.progress} aria-label="Registration progress">{steps.map((step, index) => <li key={step} className={index <= current ? styles.progressActive : ''} aria-current={index === current ? 'step' : undefined}><span className={styles.progressLine} /><span>{index < current ? <Check size={12} aria-label="Completed" /> : null}{step}</span></li>)}</ol></>}</div>
      <main id="auth-content" className={styles.content} ref={content} aria-busy={busy}>
        <motion.div key={changeKey} initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>{children}</motion.div>
      </main>
      <footer className={styles.footer}><span>© {new Date().getFullYear()} Wanzami</span><a href={`${MAIN_SITE}/policy#privacy`}>Privacy</a><a href={`${MAIN_SITE}/policy#terms`}>Terms</a></footer>
    </div>
  </div>;
}

export function StepTitle({ eyebrow, title, description }: { eyebrow: string; title: ReactNode; description?: ReactNode }) {
  return <div className={styles.heading}><p className={styles.eyebrow}>{eyebrow}</p><h1 tabIndex={-1}>{title}</h1>{description && <div className={styles.description}>{description}</div>}</div>;
}
export function AuthField({ label, id, hint, children }: { label: string; id: string; hint?: string; children: ReactNode }) {
  return <div className={styles.field}><label htmlFor={id}>{label}</label>{children}{hint && <small id={`${id}-hint`}>{hint}</small>}</div>;
}
export function PasswordField({ value, onChange, newPassword = false, label = 'Password', id = 'password', disabled = false }: {
  value: string; onChange: (value: string) => void; newPassword?: boolean; label?: string; id?: string; disabled?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return <AuthField label={label} id={id}><div className={styles.password}><input id={id} name={id} type={visible ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} autoComplete={newPassword ? 'new-password' : 'current-password'} required disabled={disabled} minLength={newPassword ? 8 : undefined} /><button type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></AuthField>;
}
export const passwordRules = (value: string) => [
  { label: '8 characters', met: value.length >= 8 },
  { label: 'Upper & lowercase', met: /[A-Z]/.test(value) && /[a-z]/.test(value) },
  { label: 'A number', met: /[0-9]/.test(value) },
  { label: 'A symbol', met: /[^A-Za-z0-9]/.test(value) },
];
export function PasswordGuidance({ value }: { value: string }) {
  return <ul className={styles.passwordRules} aria-label="Password guidance">{passwordRules(value).map(rule => <li key={rule.label} data-met={rule.met}><Check size={13} />{rule.label}</li>)}</ul>;
}
export function GoogleButton({ onClick, busy, disabled = false }: { onClick: () => void; busy: boolean; disabled?: boolean }) {
  return <button className={styles.googleButton} type="button" onClick={onClick} disabled={busy || disabled}><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>{busy ? 'Connecting…' : 'Continue with Google'}</button>;
}
export async function startGoogle() {
  const redirectUri = `${window.location.origin}/oauth/google/callback`;
  const res = await fetch(`/api/auth/google/url?redirectUri=${encodeURIComponent(redirectUri)}`);
  const data = await res.json();
  if (!res.ok || !data.url) throw new Error(data.message || 'Google sign-in is unavailable. Please try again.');
  window.location.assign(data.url);
}
export { styles as authStyles };

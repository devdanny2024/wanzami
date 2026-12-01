'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import styles from '../dashboard/dashboard.module.css';

export const CREATOR_TOUR = [
  { target: 'welcome', title: 'Your stories. Your workspace.', label: 'Welcome to Creator Hub', description: 'This is where you prepare your films, work with the Wanzami team and follow each story through to release.', points: ['Your figures come from your real submissions and recorded film purchases.', 'The next-step card changes as your films move forward.'] },
  { target: 'submit', title: 'Start with the way that suits you.', label: '01 · Start a film', description: 'Choose Submit a film to open the delivery choices. You can upload yourself or request help from a Wanzami representative.', points: ['Choosing a delivery option creates a saved draft.', 'Selecting a video shows its data size. Uploading starts only when you confirm.'] },
  { target: 'package', title: 'Give viewers the complete picture.', label: '02 · Prepare your package', description: 'A film needs more than its master file. Use this checklist while preparing the materials for your movie page.', points: ['Master film, MP4 trailer, portrait poster and a landscape movie still.', 'Synopsis, genres, languages, cast, crew, runtime, release date and age rating.', 'Your rights declaration and film-specific copyright or distribution evidence.'] },
  { target: 'help', title: 'Already have the files online?', label: '03 · Ask the team', description: 'Share existing links and request a representative. The team can prepare the upload on their connection.', points: ['Choose email, WhatsApp or phone contact in the help request.', 'Make the files accessible to the team. Keep passwords out of notes.', 'Finish your own Film KYC while the team prepares the files.'] },
  { target: 'films', title: 'Know where every film stands.', label: '04 · Follow your films', description: 'Search your workspace or filter by status. Resume a draft, read review feedback or see whether an approved film is processing or live.', points: ['Submission is followed by Film KYC and category review.', 'Approval starts preparation and video processing. Publication is a separate final step.', 'Notifications bring updates from the team into your workspace.'] },
  { target: 'earnings', title: 'See what your films are earning.', label: '05 · Revenue and payouts', description: 'Open Earnings for your statement and payout records. Approved film cards also let you load their recorded purchase and revenue trends.', points: ['Film revenue on the dashboard reflects recorded purchases.', 'Your earnings statement separates recorded revenue from payouts on file.', 'Figures appear as your films receive real purchases.'] },
  { target: 'profile', title: 'Put a face to your work.', label: '06 · Your creator profile', description: 'Use Settings to keep your name, biography, social links and account details up to date.', points: ['Your creator information helps viewers discover the person behind a film.', 'You can replay any of these guides from the tutorial cards below.'] },
] as const;

export const tourStorageKey = (creatorId: string) => `wanzami.creator.dashboard-tour.v1.${creatorId}`;
type Request = { step: number; sequence: number } | null;
type Box = { left: number; top: number; width: number; height: number };

export function CreatorDashboardTour({ creatorId, request }: { creatorId: string; request: Request }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [position, setPosition] = useState({ left: 16, top: 100, width: 360, pointer: 30, above: false, height: 350, maxHeight: 800 });
  const panel = useRef<HTMLDivElement>(null);
  const checked = useRef('');
  const returnFocus = useRef<HTMLElement | null>(null);
  const finished = useRef(false);
  const origin = useRef({x:0,y:0});

  const start = useCallback((index: number) => {
    returnFocus.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : document.querySelector<HTMLElement>('[data-tour-replay]');
    origin.current = {x:window.scrollX,y:window.scrollY};
    finished.current = false;
    setStep(Math.max(0, Math.min(index, CREATOR_TOUR.length - 1)));
    setOpen(true);
  }, []);

  useEffect(() => {
    if (checked.current === creatorId) return;
    let seen = false;
    try { seen = !!localStorage.getItem(tourStorageKey(creatorId)); } catch { /* Storage is optional. */ }
    if (seen) { checked.current = creatorId; return; }
    // Let the cookie notice or another modal finish before taking focus.
    let timer = 0;
    const attempt = () => {
      if (checked.current === creatorId) return;
      if (document.querySelector('[aria-label="Cookie notice"], [role="dialog"]')) { timer = window.setTimeout(attempt, 500); return; }
      checked.current = creatorId; start(0);
    };
    timer = window.setTimeout(attempt, 350);
    return () => clearTimeout(timer);
  }, [creatorId, start]);

  useEffect(() => { if (request) { checked.current = creatorId; start(request.step); } }, [request, start, creatorId]);

  const close = useCallback(() => {
    try { localStorage.setItem(tourStorageKey(creatorId), JSON.stringify({ status: finished.current ? 'completed' : 'skipped', at: new Date().toISOString() })); } catch { /* The tour still closes without storage. */ }
    setOpen(false);
  }, [creatorId]);

  useLayoutEffect(() => {
    if (!open) return;
    const target = () => [...document.querySelectorAll<HTMLElement>(`[data-tour="${CREATOR_TOUR[step].target}"]`)].find(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    const element = target();
    element?.scrollIntoView({ block: innerWidth <= 1100 ? 'start' : 'center', behavior: 'instant' });
    if (element) {
      const r = element.getBoundingClientRect();
      if (innerWidth <= 1100) window.scrollBy({top:r.top-110,behavior:'instant'});
      else {
        const height = panel.current?.getBoundingClientRect().height || 350;
        if (r.bottom+height+22 > innerHeight-16 && r.top-height-22 < 16) {
          // Give the callout space above a wide target instead of covering it.
          window.scrollBy({top:-Math.min(window.scrollY,Math.max(0,height+38-r.top)),behavior:'instant'});
        }
      }
    }
    const measure = () => {
      const r = target()?.getBoundingClientRect();
      const width = Math.min(360, window.innerWidth - 32);
      const height = panel.current?.getBoundingClientRect().height || 350;
      if (!r) { setBox(null); setPosition({ left: (innerWidth - width) / 2, top: Math.max(16, (innerHeight - height) / 2), width, pointer: 30, above: false, height: 350, maxHeight: 800 }); return; }
      const rect = { left: Math.max(8, r.left - 7), top: Math.max(8, r.top - 7), width: Math.min(r.width + 14, innerWidth - Math.max(8, r.left - 7) - 8), height: Math.max(0, Math.min(r.bottom + 7, innerHeight - 8) - Math.max(8, r.top - 7)) };
      setBox(rect);
      const maxHeight = innerWidth <= 1100 ? Math.max(220, innerHeight-r.bottom-36) : innerHeight-32;
      const cardHeight = Math.min(height,maxHeight);
      let top = r.bottom + 22;
      let left = Math.max(16, Math.min(r.left, innerWidth - width - 16));
      let above = false;
      if (innerWidth <= 1100) { top = Math.max(16, innerHeight - cardHeight - 16); left = (innerWidth-width)/2; }
      else if (top + height > innerHeight - 16 && r.top - height - 22 >= 16) { top = r.top - height - 22; above = true; }
      else if (top + height > innerHeight - 16) {
        top = Math.max(16, Math.min(r.top, innerHeight - height - 16));
        left = r.right + 22 + width < innerWidth ? r.right + 22 : Math.max(16, r.left - width - 22);
      }
      top = Math.max(16, Math.min(top, innerHeight - cardHeight - 16));
      setPosition({ left, top, width, pointer: Math.max(24, Math.min(width - 40, r.left + Math.min(r.width / 2, 90) - left)), above, height:cardHeight, maxHeight });
    };
    measure();
    const frame = requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    if (panel.current) observer.observe(panel.current);
    if (element) observer.observe(element);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [open, step]);

  const current = CREATOR_TOUR[step];
  return <Dialog.Root open={open} onOpenChange={value => { if (!value) close(); }}><Dialog.Portal>
    <Dialog.Overlay className={styles.tourOverlay} style={{background:box?'transparent':'#04070ac2'}} />
    {box && <div aria-hidden="true" className={styles.tourSpotlight} style={box} />}
    {box && <span aria-hidden="true" className={`${styles.tourPointer} ${position.above ? styles.pointerBelow : ''}`} style={{left:position.left+position.pointer,top:position.above?position.top+position.height-7:position.top-6}}/>}
    <Dialog.Content ref={panel} className={styles.tourCard} style={{ left: position.left, top: position.top, width: position.width, maxHeight: `min(${position.maxHeight}px, calc(100dvh - 32px))` }} onPointerDownOutside={e => e.preventDefault()} onInteractOutside={e => e.preventDefault()} onOpenAutoFocus={e => { e.preventDefault(); panel.current?.focus(); }} onCloseAutoFocus={e => { e.preventDefault(); const target = returnFocus.current; const scroll = origin.current; requestAnimationFrame(() => { window.scrollTo({left:scroll.x,top:scroll.y,behavior:"instant"}); if (target?.isConnected) target.focus({preventScroll:true}); else document.querySelector<HTMLElement>('[data-tour-replay]')?.focus({preventScroll:true}); }); }} tabIndex={-1}>
      <div className={styles.tourTop}><span>{current.label}</span><Dialog.Close aria-label="Close walkthrough"><X size={18}/></Dialog.Close></div>
      <p className={styles.tourCount} aria-live="polite">Step {step + 1} of {CREATOR_TOUR.length}</p>
      <Dialog.Title className={styles.tourTitle}>{current.title}</Dialog.Title>
      <div className={styles.tourBody}><Dialog.Description className={styles.tourDescription}>{current.description}</Dialog.Description>
      <ul className={styles.tourPoints}>{current.points.map(point => <li key={point}>{point}</li>)}</ul></div>
      <div className={styles.tourProgress} aria-hidden="true">{CREATOR_TOUR.map((s, i) => <span key={s.target} data-done={i <= step}/>)}</div>
      <div className={styles.tourActions}><button type="button" onClick={close} className={styles.tourSkip}>Skip tour</button><div><button type="button" disabled={step === 0} onClick={() => setStep(s => s - 1)}>Back</button><button type="button" className={styles.tourNext} onClick={() => { if (step === CREATOR_TOUR.length - 1) { finished.current = true; close(); } else setStep(s => s + 1); }}>{step === CREATOR_TOUR.length - 1 ? 'Finish tour' : 'Next'}</button></div></div>
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}

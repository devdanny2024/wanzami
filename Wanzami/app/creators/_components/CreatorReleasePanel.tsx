'use client';
import { useState } from 'react';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { publishCreatorSubmission, type CreatorSubmission } from '@/lib/creatorClient';
import styles from './CreatorReleasePanel.module.css';

export function CreatorReleasePanel({ submission, onPublished }: { submission: CreatorSubmission; onPublished?: () => void | Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState(false);
  if (submission.status !== 'APPROVED' || !submission.linkedTitleId) return null;
  const live = published || submission.publicationStatus === 'LIVE';
  const price = submission.isPpv ? submission.ppvPriceNaira ? `₦${submission.ppvPriceNaira.toLocaleString('en-NG')}` : 'Awaiting price confirmation' : 'Free to watch';
  async function publish() {
    setBusy(true); setError(null);
    try { await publishCreatorSubmission(submission.id); setPublished(true); await onPublished?.(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not publish your film. Refresh and try again.'); }
    finally { setBusy(false); }
  }
  return <section className={styles.panel} aria-label={`Release ${submission.title}`}>
    <p className={styles.label}>{live ? 'Your opening night' : 'Your release'}</p>
    <h3>{live ? 'Now live on Wanzami.' : submission.canPublish ? 'Approved. Processed. Ready when you are.' : 'Your film is being prepared.'}</h3>
    <p>{live ? 'Your film is available to viewers.' : submission.canPublish ? 'Your film is ready, but it is not live yet. Choose the moment you want viewers to discover it.' : submission.publishBlockedReason || 'The team is completing the release checks. Refresh this page for updates.'}</p>
    <div className={styles.price}><span>Viewer purchase price</span><strong>{price}</strong></div>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {live ? <a className={styles.secondary} href={submission.viewerUrl || `https://www.wanzami.tv/title/${submission.linkedTitleId}`} target="_blank" rel="noopener noreferrer">View your film</a> : <AlertDialog.Root>
      <AlertDialog.Trigger asChild><button className={styles.primary} disabled={!submission.canPublish || busy}>{busy ? 'Publishing…' : 'Make live'}</button></AlertDialog.Trigger>
      <AlertDialog.Portal><AlertDialog.Overlay className={styles.overlay}/><AlertDialog.Content className={styles.dialog}>
        <AlertDialog.Title>Make {submission.title} live?</AlertDialog.Title>
        <AlertDialog.Description>Viewers will be able to watch your film{submission.isPpv ? ` after purchasing it for ${price}` : ''}. This publishes the approved version and its approved price.</AlertDialog.Description>
        <div className={styles.actions}><AlertDialog.Cancel asChild><button className={styles.secondary}>Not yet</button></AlertDialog.Cancel><AlertDialog.Action asChild><button className={styles.primary} onClick={()=>void publish()}>Yes, make it live</button></AlertDialog.Action></div>
      </AlertDialog.Content></AlertDialog.Portal>
    </AlertDialog.Root>}
  </section>;
}

'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Check, ShieldCheck } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { WANZAMI_AVATARS, DEFAULT_WANZAMI_AVATAR, avatarName } from '@/lib/profileAvatars';
import styles from './profiles.module.css';

export type ViewingProfile = { id: string; name: string; avatarUrl?: string | null; kidMode?: boolean; preferences?: Record<string, any> | null };
export function ProfileAvatar({ src, name, priority = false }: { src?: string | null; name: string; priority?: boolean }) {
  if (!src) return <span className={styles.avatarInitial}>{name.trim().charAt(0).toUpperCase() || 'W'}</span>;
  return src.startsWith('/avatars/wanzami/') ? <Image src={src} alt="" width={384} height={384} sizes="(max-width: 600px) 42vw, 180px" quality={85} priority={priority} loading={priority ? undefined : "eager"} style={{width:"100%",height:"100%",objectFit:"cover"}} /> : <img src={src} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}} />;
}
export function setActiveProfileIdentity(profile: ViewingProfile) {
  localStorage.setItem('activeProfileId', profile.id); localStorage.setItem('activeProfileName', profile.name);
  if (profile.avatarUrl) localStorage.setItem('activeProfileAvatar', profile.avatarUrl); else localStorage.removeItem('activeProfileAvatar');
  window.dispatchEvent(new Event('wanzami:profile-change'));
}
export async function profileRequest(path: string, init?: RequestInit) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('accessToken'); const device = localStorage.getItem('deviceId');
  if (token) headers.Authorization = `Bearer ${token}`; if (device) headers['x-device-id'] = device;
  const res = await fetch(path, { ...init, headers: { ...headers, ...init?.headers } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || (res.status === 401 ? 'Your session has expired. Please sign in again.' : 'We couldn’t save this change. Please try again.'));
  return data;
}
export function ProfileEditor({ open, profile, onOpenChange, onSaved, onRemoved, allowRemove = false }: {
  open: boolean; profile?: ViewingProfile | null; onOpenChange: (open: boolean) => void; onSaved: (profile: ViewingProfile) => void; onRemoved?: (id: string) => void; allowRemove?: boolean;
}) {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<string>(DEFAULT_WANZAMI_AVATAR);
  const [kids, setKids] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const pending = useRef(false);
  useEffect(() => { if (open) { setName(profile?.name ?? ''); setAvatar(profile?.avatarUrl || DEFAULT_WANZAMI_AVATAR); setKids(profile?.kidMode ?? false); setError(''); setConfirmRemove(false); } }, [open, profile]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (pending.current || !name.trim()) return;
    pending.current = true; setBusy(true); setError('');
    try {
      const data = await profileRequest(profile ? `/api/user/profiles/${profile.id}` : '/api/user/profiles', { method: profile ? 'PATCH' : 'POST', body: JSON.stringify({ name: name.trim(), avatarUrl: avatar, kidMode: kids }) });
      if (!data.profile) throw new Error('The profile could not be saved. Please try again.');
      if (localStorage.getItem('activeProfileId') === data.profile.id) setActiveProfileIdentity(data.profile);
      onSaved(data.profile); onOpenChange(false);
    } catch (e: any) { setError(e.message); } finally { pending.current = false; setBusy(false); }
  };
  const remove = async () => {
    if (!profile || !allowRemove || pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try { await profileRequest(`/api/user/profiles/${profile.id}`, { method: 'DELETE' }); onRemoved?.(profile.id); if (localStorage.getItem('activeProfileId') === profile.id) { for (const key of ['activeProfileId','activeProfileName','activeProfileAvatar']) localStorage.removeItem(key); window.dispatchEvent(new Event('wanzami:profile-change')); } onOpenChange(false); } catch (e: any) { setError(e.message); } finally { pending.current = false; setBusy(false); }
  };
  return <Dialog open={open} onOpenChange={next => { if (!pending.current) onOpenChange(next); }}><DialogContent className={styles.editor} onEscapeKeyDown={e => { if (busy) e.preventDefault(); }} onPointerDownOutside={e => { if (busy) e.preventDefault(); }}>
    <div className={styles.editorHeading}><p className={styles.eyebrow}>The Wanzami faces</p><DialogTitle>{profile ? 'Make this corner yours.' : 'A new face. A new story.'}</DialogTitle><DialogDescription>Pick a personality that feels like you. You can change it anytime.</DialogDescription></div>
    <form onSubmit={save} className={styles.editorForm}>
      <div className={styles.editorIdentity}><div className={styles.preview}><ProfileAvatar src={avatar} name={name || 'Wanzami'} priority /></div><div><span>Your Wanzami face</span><strong>{avatarName(avatar)}</strong><p>{name || 'Your profile'}</p></div></div>
      <fieldset className={styles.avatarChoices}><legend>Choose your avatar</legend><div>{WANZAMI_AVATARS.map(item => <button type="button" key={item.id} aria-label={item.name} aria-pressed={avatar === item.src} onClick={() => setAvatar(item.src)} disabled={busy}><span className={styles.choicePortrait}><ProfileAvatar src={item.src} name={item.name} /></span><span className={styles.choiceName}>{item.name}</span>{avatar === item.src && <i><Check size={13} /></i>}</button>)}</div></fieldset>
      <div className={styles.nameField}><label htmlFor="viewing-profile-name">Profile name</label><input id="viewing-profile-name" required maxLength={64} autoComplete="off" placeholder="What should we call you?" value={name} onChange={e => setName(e.target.value)} disabled={busy} /></div>
      <label className={styles.kids}><span className={styles.kidsIcon}><ShieldCheck size={22} /></span><span><strong>Kids profile</strong><small>Use Wanzami’s kids profile setting for this viewer.</small></span><input type="checkbox" checked={kids} onChange={e => setKids(e.target.checked)} disabled={busy} /></label>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {confirmRemove ? <div className={styles.removeConfirm}><p>Remove <strong>{profile?.name}</strong> from this account?</p><div><button className={styles.secondary} type="button" disabled={busy} onClick={() => setConfirmRemove(false)}>Keep profile</button><button className={styles.danger} type="button" disabled={busy} onClick={() => void remove()}>{busy ? 'Removing…' : 'Remove profile'}</button></div></div> : <div className={styles.editorActions}>{profile && allowRemove && <button type="button" className={styles.removeButton} disabled={busy} onClick={() => setConfirmRemove(true)}>Remove profile</button>}<button className={styles.secondary} type="button" disabled={busy} onClick={() => onOpenChange(false)}>Cancel</button><button className={styles.primary} disabled={busy || !name.trim()}>{busy ? 'Saving…' : profile ? 'Save profile' : 'Add profile'}</button></div>}
    </form>
  </DialogContent></Dialog>;
}

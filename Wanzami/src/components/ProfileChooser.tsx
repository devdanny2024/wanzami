'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, LoaderCircle, Pencil, Plus } from 'lucide-react';
import { ProfileAvatar, ProfileEditor, profileRequest, setActiveProfileIdentity, type ViewingProfile } from './profiles/ProfileEditor';
import styles from './profiles/profiles.module.css';

export function ProfileChooser({ onSelected, onLogout }: { onSelected: (profile: ViewingProfile) => void; onLogout: () => void }) {
  const [profiles, setProfiles] = useState<ViewingProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [managing, setManaging] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ViewingProfile | null>(null);
  const selecting = useRef(false);
  useEffect(() => { if (new URLSearchParams(window.location.search).get('manage') === '1') setManaging(true); }, []);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const data = await profileRequest('/api/user/profiles'); setProfiles(data.profiles ?? []); } catch (e: any) { setError(e.message || 'Your profiles couldn’t be loaded. Please try again.'); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const select = async (profile: ViewingProfile) => {
    if (managing) { setEditing(profile); setEditorOpen(true); return; }
    if (selecting.current) return;
    const deviceId = localStorage.getItem('deviceId');
    if (!deviceId) { setError('Your device session needs a fresh sign-in. Sign in again to open your profile.'); return; }
    selecting.current = true; setOpening(profile.id); setError('');
    try { await profileRequest(`/api/user/devices/${encodeURIComponent(deviceId)}/profile`, { method: 'POST', body: JSON.stringify({ profileId: profile.id }) }); setActiveProfileIdentity(profile); onSelected(profile); } catch (e: any) { setError(e.message); } finally { selecting.current = false; setOpening(null); }
  };
  return <div className={styles.page}><header className={styles.header}><Link href="https://www.wanzami.tv" className={styles.brand} aria-label="Wanzami home"><img src="/media/mark.png" alt="" /><span>WANZAMI</span></Link><div><Link href="/settings">Account settings</Link><button onClick={onLogout} disabled={!!opening}>Sign out</button></div></header><main className={styles.main}><p className={styles.eyebrow}>Your people. Your stories.</p><h1>{managing ? 'A little more you.' : 'Who’s watching?'}</h1><p className={styles.subtitle}>{managing ? 'Choose a profile to give it a new name, a new face, or a little personality.' : 'Your picks. Your favourites. Your own corner of Wanzami.'}</p>
    {loading ? <div className={styles.status} role="status"><LoaderCircle size={22} className={styles.spinner} />Bringing your people together…</div> : <><div className={styles.grid}>{profiles.map(profile => <button key={profile.id} className={styles.profile} onClick={() => void select(profile)} aria-label={managing ? `Edit ${profile.name}` : `Watch as ${profile.name}`} disabled={!!opening}><span className={styles.avatar}><ProfileAvatar src={profile.avatarUrl} name={profile.name} priority />{profile.kidMode && <span className={styles.kidsLabel}>Kids</span>}{managing && <span className={styles.editBadge}><span><Pencil size={20} /></span></span>}</span><strong>{profile.name}</strong><small>{opening === profile.id ? 'Opening your Wanzami…' : managing ? 'Edit profile' : profile.kidMode ? 'For little movie lovers' : 'Make yourself at home'}</small></button>)}{!error && profiles.length < 4 && <button className={styles.profile} aria-label="Add profile" onClick={() => { setEditing(null); setEditorOpen(true); }} disabled={!!opening}><span className={`${styles.avatar} ${styles.addAvatar}`}><Plus /></span><strong>Add a profile</strong><small>Room for another story</small></button>}</div>{error && <div><p className={styles.error} role="alert">{error}</p><div className={styles.status}><button className={styles.manage} onClick={() => void load()}>Try again</button><Link href="/login">Sign in again</Link></div></div>}{profiles.length > 0 && <><button className={styles.manage} data-managing={managing} onClick={() => setManaging(!managing)} disabled={!!opening}>{managing ? <Check size={17} /> : <Pencil size={15} />}{managing ? 'Done editing' : 'Manage profiles'}</button><p className={styles.note}>{managing ? 'Up to four profiles, each with their own Wanzami personality.' : 'Meet the new Wanzami faces in Manage profiles.'}</p></>}</>}
  </main><footer className={styles.footer}><span>© {new Date().getFullYear()} Wanzami</span><Link href="/policy#privacy">Your space, your stories.</Link></footer><ProfileEditor open={editorOpen} profile={editing} allowRemove={profiles.length > 1} onOpenChange={setEditorOpen} onSaved={saved => setProfiles(current => current.some(p => p.id === saved.id) ? current.map(p => p.id === saved.id ? saved : p) : [...current, saved])} onRemoved={id => setProfiles(current => current.filter(p => p.id !== id))} /></div>;
}

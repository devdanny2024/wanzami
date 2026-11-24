'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Menu, Search, X } from 'lucide-react';
import styles from './cinema.module.css';

const links = [{ href: '/', label: 'Home' }, { href: '/movies', label: 'Movies' }, { href: '/series', label: 'Series' }, { href: '/originals', label: 'Originals' }, { href: '/live', label: 'Live' }];
export function CinemaBrand() { return <Link href="/" className={styles.brand} aria-label="Wanzami home"><img src="/media/mark.png" alt="" width={31} height={31}/><span>WANZAMI</span></Link>; }

export function CinemaHeader({ onLogout }: { onLogout?: () => void }) {
  const pathname = usePathname();
  const [signedIn, setSignedIn] = useState(false), [menu, setMenu] = useState(false), [profile, setProfile] = useState(false);
  const profileMenu = useRef<HTMLDivElement>(null);
  useEffect(() => { const read = () => setSignedIn(Boolean(localStorage.getItem('accessToken') || localStorage.getItem('refreshToken'))); read(); window.addEventListener('storage', read); setMenu(false); setProfile(false); return () => window.removeEventListener('storage', read); }, [pathname]);
  useEffect(() => { if (!menu) return; const previous = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = previous; }; }, [menu]);
  useEffect(() => { const click = (e: PointerEvent) => { if (!profileMenu.current?.contains(e.target as Node)) setProfile(false); }; const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMenu(false); setProfile(false); } }; document.addEventListener('pointerdown', click); document.addEventListener('keydown', escape); return () => { document.removeEventListener('pointerdown', click); document.removeEventListener('keydown', escape); }; }, []);
  function logout() { if (onLogout) onLogout(); else { for (const key of ['accessToken','refreshToken','deviceId','activeProfileId','activeProfileName','activeProfileAvatar']) localStorage.removeItem(key); window.location.assign('/login'); } }
  const overlay = pathname === '/' || pathname.startsWith('/title/');
  return <><a className={styles.skip} href="#main-content">Skip to content</a><header className={`${styles.header} ${overlay ? styles.overlayHeader : ''}`}><CinemaBrand/><nav className={styles.desktopNavigation} aria-label="Main navigation">{links.map(link => <Link key={link.href} href={link.href} aria-current={pathname === link.href ? 'page' : undefined}>{link.label}</Link>)}</nav><div className={styles.headerActions}><Link className={styles.searchTrigger} href="/search" aria-label="Search Wanzami"><Search size={21}/></Link><Link className={styles.myListLink} href="/mylist">My list</Link>{signedIn ? <div ref={profileMenu} className="cinema-profile-menu"><button className={styles.signIn} aria-expanded={profile} aria-controls="cinema-profile-menu" onClick={() => setProfile(!profile)}>Your account</button>{profile && <nav id="cinema-profile-menu" aria-label="Account navigation"><Link href="/profiles">Switch profile</Link><Link href="/mymovies">My films</Link><Link href="/payment">Payments</Link><Link href="/settings">Preferences</Link><button onClick={logout}>Sign out</button></nav>}</div> : <Link className={styles.signIn} href="/login">Sign in</Link>}<button className={styles.mobileMenu} aria-label={menu ? 'Close navigation' : 'Open navigation'} aria-expanded={menu} aria-controls="cinema-mobile-menu" onClick={() => setMenu(!menu)}>{menu ? <X size={23}/> : <Menu size={23}/>}</button></div></header>{menu && <nav id="cinema-mobile-menu" className={styles.mobileNavigation} aria-label="Mobile navigation">{[...links,{href:'/mylist',label:'My list'},{href:'/blog',label:'The journal'},{href:'/contact',label:'Get in touch'},...(signedIn ? [{href:'/settings',label:'Your account'},{href:'/profiles',label:'Switch profile'}] : [{href:'/login',label:'Sign in'},{href:'/register',label:'Create an account'}])].map(link => <Link key={link.href} href={link.href} onClick={() => setMenu(false)}>{link.label}</Link>)}{signedIn && <button onClick={logout}>Sign out</button>}</nav>}</>;
}

export function CinemaFooter() {
  return <footer className={styles.footer}><div className={styles.footerTop}><div><CinemaBrand/><p>African stories. Global stage.</p></div><div><span>Watch</span><Link href="/movies">Movies</Link><Link href="/series">Series</Link><Link href="/originals">Wanzami Originals</Link><Link href="/live">Wanzami Live</Link></div><div><span>Wanzami</span><Link href="/about">Our story</Link><Link href="/blog">The journal</Link><Link href="/creators">For filmmakers</Link><Link href="/contact">Get in touch</Link></div><div><span>Your corner</span><Link href="/mylist">My list</Link><Link href="/mymovies">My films</Link><Link href="/settings">Preferences</Link><Link href="/policy#faq">Help & questions</Link></div></div><div className={styles.footerBottom}><span>© {new Date().getFullYear()} Wanzami</span><div><Link href="/policy#privacy">Privacy</Link><Link href="/policy#terms">Terms</Link></div><span>Stream the stories. Feel the culture.</span></div></footer>;
}

export function CinemaFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const standalone = ['/login','/register','/forgot-password','/reset-password','/verify-email','/settings','/profiles','/onboarding'].includes(pathname);
  if (!standalone) return <>{children}</>;
  return <div className={styles.site}><CinemaHeader/><main id="main-content">{children}</main><CinemaFooter/></div>;
}

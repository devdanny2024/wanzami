'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Menu, Search, UserRound, X } from 'lucide-react';
import styles from './cinema.module.css';

const links = [{ href: '/', label: 'Home' }, { href: '/movies', label: 'Movies' }, { href: '/series', label: 'Series' }, { href: '/originals', label: 'Originals' }, { href: '/live', label: 'Live' }];
export function CinemaBrand({ href = "/" }: { href?: string }) { return <Link href={href} className={styles.brand} aria-label="Wanzami home"><img src="/media/mark.png" alt="" width={31} height={31}/><span>WANZAMI</span></Link>; }

export function CinemaHeader({ onLogout }: { onLogout?: () => void }) {
  const pathname = usePathname();
  const [signedIn, setSignedIn] = useState(false);
  const [menu, setMenu] = useState(false);
  const [profile, setProfile] = useState(false);
  const [identity, setIdentity] = useState({ name: '', avatar: '' });
  const profileMenu = useRef<HTMLDivElement>(null);
  const profileTrigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const read = () => {
      setSignedIn(Boolean(localStorage.getItem('accessToken') || localStorage.getItem('refreshToken')));
      const avatar = localStorage.getItem('activeProfileAvatar') || '';
      setIdentity({
        name: (localStorage.getItem('activeProfileName') || '').trim(),
        avatar: avatar.startsWith('/') && !avatar.startsWith('//') || /^https?:\/\//.test(avatar) ? avatar : '',
      });
    };
    read();
    window.addEventListener('storage', read);
    window.addEventListener('wanzami:profile-change', read);
    setMenu(false);
    setProfile(false);
    return () => { window.removeEventListener('storage', read); window.removeEventListener('wanzami:profile-change', read); };
  }, [pathname]);

  useEffect(() => {
    if (!menu) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [menu]);

  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!profileMenu.current?.contains(event.target as Node)) setProfile(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMenu(false);
      if (profile) {
        setProfile(false);
        profileTrigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [profile]);

  function logout() {
    setProfile(false);
    setMenu(false);
    if (onLogout) onLogout();
    else {
      for (const key of ['accessToken','refreshToken','deviceId','activeProfileId','activeProfileName','activeProfileAvatar']) localStorage.removeItem(key);
      window.location.assign('/login');
    }
  }

  const overlay = pathname === '/' || pathname.startsWith('/title/');
  const accountLinks = [
    { href: '/profiles', label: 'Switch profile' },
    { href: '/mymovies', label: 'My films' },
    { href: '/payment', label: 'Payments' },
    { href: '/settings', label: 'Preferences' },
  ];

  return <>
    <a className={styles.skip} href="#main-content">Skip to content</a>
    <header className={`${styles.header} ${overlay ? styles.overlayHeader : ''}`}>
      <CinemaBrand/>
      <nav className={styles.desktopNavigation} aria-label="Main navigation">
        {links.map(link => <Link key={link.href} href={link.href} aria-current={pathname === link.href ? 'page' : undefined}>{link.label}</Link>)}
      </nav>
      <div className={styles.headerActions}>
        <Link className={styles.searchTrigger} href="/search" aria-label="Search Wanzami"><Search size={20} strokeWidth={1.7}/></Link>
        <Link className={styles.myListLink} href="/mylist">My list</Link>
        {signedIn ? <div ref={profileMenu} className={styles.accountControl}>
          <button ref={profileTrigger} type="button" className={styles.profileTrigger} aria-label={profile ? 'Close account menu' : 'Open account menu'} aria-expanded={profile} aria-controls="cinema-account-panel" onClick={() => { setMenu(false); setProfile(!profile); }}>
            <span className={styles.profileAvatarSmall}>
              {identity.avatar ? identity.avatar.startsWith("/avatars/wanzami/") ? <Image src={identity.avatar} alt="" width={64} height={64} onError={() => setIdentity(current => ({ ...current, avatar: '' }))}/> : <img src={identity.avatar} alt="" onError={() => setIdentity(current => ({ ...current, avatar: '' }))}/> : identity.name ? <span>{identity.name.trim().charAt(0).toUpperCase()}</span> : <UserRound size={19} strokeWidth={1.7}/>}
            </span>
          </button>
          {profile && <nav id="cinema-account-panel" className={styles.accountPanel} aria-label="Account navigation">
            <div className={styles.accountIdentity}><span>Watching as</span><strong>{identity.name || 'Your profile'}</strong></div>
            {accountLinks.map(link => <Link key={link.href} href={link.href} onClick={() => setProfile(false)}>{link.label}</Link>)}
            <div className={styles.accountPanelEnd}><button type="button" onClick={logout}>Sign out</button></div>
          </nav>}
        </div> : <Link className={styles.signIn} href="/login">Sign in</Link>}
        <button className={styles.mobileMenu} aria-label={menu ? 'Close navigation' : 'Open navigation'} aria-expanded={menu} aria-controls="cinema-mobile-menu" onClick={() => { setProfile(false); setMenu(!menu); }}>{menu ? <X size={23}/> : <Menu size={23}/>}</button>
      </div>
    </header>
    {menu && <nav id="cinema-mobile-menu" className={styles.mobileNavigation} aria-label="Mobile navigation">
      {[...links,{href:'/mylist',label:'My list'},{href:'/blog',label:'The journal'},{href:'/contact',label:'Get in touch'},...(signedIn ? [{href:'/settings',label:'Your account'},{href:'/profiles',label:'Switch profile'}] : [{href:'/login',label:'Sign in'},{href:'/register',label:'Create an account'}])].map(link => <Link key={link.href} href={link.href} onClick={() => setMenu(false)}>{link.label}</Link>)}
      {signedIn && <button onClick={logout}>Sign out</button>}
    </nav>}
  </>;
}

export function CinemaFooter() {
  return <footer className={styles.footer}><div className={styles.footerTop}><div><CinemaBrand href="https://www.wanzami.tv"/><p>African stories. Global stage.</p></div><div><span>Watch</span><Link href="https://www.wanzami.tv/movies">Movies</Link><Link href="https://www.wanzami.tv/series">Series</Link><Link href="https://www.wanzami.tv/originals">Wanzami Originals</Link><Link href="https://www.wanzami.tv/live">Wanzami Live</Link></div><div><span>Wanzami</span><Link href="https://www.wanzami.tv/about">Our story</Link><Link href="https://www.wanzami.tv/blog">The journal</Link><Link href="https://creator.wanzami.tv">For filmmakers</Link><Link href="https://www.wanzami.tv/contact">Get in touch</Link></div><div><span>Your corner</span><Link href="https://www.wanzami.tv/mylist">My list</Link><Link href="https://www.wanzami.tv/mymovies">My films</Link><Link href="https://www.wanzami.tv/settings">Preferences</Link><Link href="https://www.wanzami.tv/policy#faq">Help & questions</Link><Link href="https://www.wanzami.tv/status">System status</Link></div></div><div className={styles.footerBottom}><span>© {new Date().getFullYear()} Wanzami</span><div><Link href="https://www.wanzami.tv/policy#privacy">Privacy</Link><Link href="https://www.wanzami.tv/policy#terms">Terms</Link></div><span>Stream the stories. Feel the culture.</span></div></footer>;
}

export function CinemaFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (['/login','/register','/onboarding','/verify-email','/forgot-password','/reset-password','/profiles'].includes(pathname)) return <>{children}</>;
  const standalone = ['/settings'].includes(pathname);
  if (!standalone) return <>{children}</>;
  return <div className={styles.site}><CinemaHeader/><main id="main-content">{children}</main><CinemaFooter/></div>;
}

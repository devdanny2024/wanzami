'use client';
import { CinemaHeader } from './cinema/CinemaChrome';

export function Navbar({ onLogout }: { currentPage: string; onNavigate: (page: string) => void; onLogout?: () => void; isAuthenticated?: boolean }) {
  return <CinemaHeader onLogout={onLogout}/>;
}

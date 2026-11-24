'use client';
import { CinemaMovieCard } from './cinema/CinemaBrowse';

export interface MovieData {
  id: number;
  backendId?: string;
  title: string;
  image: string;
  rating?: string;
  duration?: string;
  genre?: string;
  genres?: string[];
  description?: string | null;
  year?: string | number;
  trailerUrl?: string | null;
  shortTrailerUrl?: string | null;
  type?: string;
  createdAt?: string;
  posterUrl?: string;
  thumbnailUrl?: string;
  completionPercent?: number;
  runtimeMinutes?: number | null;
  isPpv?: boolean;
  hasAccess?: boolean;
  ppvPriceNaira?: number | null;
  ppvCurrency?: string | null;
  currentEpisodeId?: string;
  currentEpisodeLabel?: string;
  resumePositionSec?: number;
  isOriginal?: boolean;
  availability?: "LIVE" | "COMING_SOON" | "LEAVING_SOON";
  availableFrom?: string | null;
  leavingAt?: string | null;
  assetVersions?: any;
  maturityRating?: string | null;
}

export function MovieCard({movie,onClick}:{movie:MovieData;onClick:(movie:MovieData)=>void}){return <CinemaMovieCard movie={movie} onClick={onClick}/>;}

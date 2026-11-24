'use client';
import { CinemaHome, type CinemaHomeProps } from './cinema/CinemaBrowse';
export function HomePage(props:CinemaHomeProps){
  return <CinemaHome {...props}/>;
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Check, Plus, Search } from 'lucide-react';
import type { MovieData } from '../MovieCard';
import { fetchTitles } from '@/lib/contentClient';
import { cinemaArt } from '@/lib/cinemaArt';
import { getMyListIds, toggleMyList } from '@/lib/myList';
import styles from './cinema.module.css';

export interface CinemaHomeProps {
  movies: MovieData[]; onMovieClick: (movie: any) => void; onContinueClick?: (movie: any) => void;
  loading?: boolean; error?: string | null; continueWatching?: any[]; forYouItems?: MovieData[];
  top10?: MovieData[]; top10Series?: MovieData[]; trending?: MovieData[]; trendingSeries?: MovieData[];
  becauseYouWatched?: any[]; originals?: MovieData[]; newNoteworthy?: MovieData[]; hiddenGems?: MovieData[];
  freshForYou?: MovieData[]; similarToLikes?: MovieData[]; recsLoading?: boolean; recsError?: string | null;
  liveEvents?: any[]; showGenreRows?: boolean;
}

export function CinemaMovieCard({ movie, onClick }: { movie: MovieData; onClick: (movie: MovieData) => void }) {
  const id = String(movie.backendId ?? movie.id);
  const [saved, setSaved] = useState(false);
  useEffect(() => { const read = () => setSaved(getMyListIds().includes(id)); read(); window.addEventListener('storage', read); window.addEventListener('wanzami-list-change', read); return () => { window.removeEventListener('storage', read); window.removeEventListener('wanzami-list-change', read); }; }, [id]);
  return <article className={styles.filmCard}><button className={styles.cardImage} onClick={() => onClick(movie)} aria-label={`Explore ${movie.title}`}><img src={cinemaArt(id, movie.image)} alt={`A scene from ${movie.title}`} loading="lazy"/>{movie.isOriginal && <span className={styles.originalMark}>Wanzami Original</span>}<span className={styles.cardReveal}>Discover the story</span></button><div className={styles.cardInfo}><div><p>{movie.genre || movie.genres?.[0] || 'Film'}<span>·</span>{movie.rating || movie.maturityRating || 'Rating on title page'}</p><h3><button onClick={() => onClick(movie)}>{movie.title}</button></h3></div><button className={styles.saveButton} aria-label={`${saved ? 'Remove' : 'Save'} ${movie.title} ${saved ? 'from' : 'to'} my list`} aria-pressed={saved} onClick={() => { const next = toggleMyList(id); setSaved(next); window.dispatchEvent(new Event('wanzami-list-change')); }}>{saved ? <Check size={18}/> : <Plus size={18}/>}</button></div></article>;
}

function Grid({ movies, open }: { movies: MovieData[]; open: (movie: MovieData) => void }) {
  return <div className={styles.filmGrid}>{movies.map(movie => <CinemaMovieCard key={String(movie.backendId ?? movie.id)} movie={movie} onClick={open}/>)}</div>;
}
function Heading({ label, title, href, link }: { label?: string; title: string; href?: string; link?: string }) {
  return <div className={styles.sectionHeading}><div>{label && <span className={styles.eyebrow}>{label}</span>}<h2>{title}</h2></div>{href && <Link href={href} className={styles.textLink}>{link || 'View all films'}</Link>}</div>;
}

export function CinemaCatalogue({ movies, kind, onMovieClick, error }: { movies: MovieData[]; kind: 'movies' | 'series' | 'originals'; onMovieClick: (movie: MovieData) => void; error?: string | null }) {
  const [genre, setGenre] = useState('All genres'), [query, setQuery] = useState(''), [sort, setSort] = useState('Curated order');
  useEffect(() => { const value = new URLSearchParams(location.search).get('genre'); if (value) setGenre(value); }, []);
  const items = movies.filter(movie => kind === 'originals' ? movie.isOriginal : kind === 'series' ? movie.type === 'SERIES' : movie.type !== 'SERIES');
  const genres = [...new Set(items.flatMap(movie => movie.genres?.length ? movie.genres : movie.genre ? [movie.genre] : []))];
  const matches = items.filter(movie => (genre === 'All genres' || movie.genres?.includes(genre) || movie.genre === genre) && movie.title.toLowerCase().includes(query.toLowerCase()));
  const result = sort === 'Title A–Z' ? [...matches].sort((a,b) => a.title.localeCompare(b.title)) : matches;
  return <div className="cinema-catalogue"><section className={styles.catalogueIntro}><span className={styles.eyebrow}>{kind === 'originals' ? 'Wanzami Originals' : kind === 'series' ? 'Series' : 'Movies'}</span><h1>{kind === 'series' ? 'Stay with the story.' : kind === 'originals' ? 'Unmistakably Wanzami.' : 'A world to get lost in.'}</h1><p>{kind === 'originals' ? 'Nigerian stories, told in their own way. Meet the Wanzami Originals.' : 'Big feelings, unexpected turns and stories worth making time for.'}</p></section><section className={styles.catalogueSelection}><div className={styles.catalogueToolbar}><div className={styles.genreTabs} role="group" aria-label="Filter by genre">{['All genres',...genres].map(value => <button key={value} aria-pressed={value === genre} onClick={() => setGenre(value)}>{value}</button>)}</div><label className={styles.sortLabel}><span>Sort</span><select aria-label="Sort films" value={sort} onChange={event => setSort(event.target.value)}><option>Curated order</option><option>Title A–Z</option></select></label></div><div className={styles.catalogueSearch}><label><Search size={19}/><input type="search" aria-label="Find a title" value={query} onChange={event => setQuery(event.target.value)} placeholder="Find a title"/></label><span aria-live="polite">{result.length} {result.length === 1 ? 'story' : 'stories'}</span></div>{error ? <p role="alert">{error}</p> : result.length ? <Grid movies={result} open={onMovieClick}/> : <div className={styles.emptyState}><h2>No stories found.</h2><p>Try another title or browse all genres.</p><button className={`${styles.button} ${styles.secondary}`} onClick={() => { setGenre('All genres'); setQuery(''); }}>Reset filters</button></div>}</section></div>;
}

export function CinemaHome(props: CinemaHomeProps) {
  const pathname = usePathname();
  const [scene, setScene] = useState(0);
  if (pathname === '/movies' || pathname === '/series') return <CinemaCatalogue movies={props.movies} onMovieClick={props.onMovieClick} kind={pathname === '/series' ? 'series' : 'movies'} error={props.error}/>;
  const ordered = ['166','167','163'].map(id => props.movies.find(movie => String(movie.backendId ?? movie.id) === id)).filter(Boolean) as MovieData[];
  const featured = ordered.length ? ordered : props.movies.slice(0,3);
  const selected = featured[scene % Math.max(1,featured.length)];
  const films = props.movies.filter(movie => movie.type !== 'SERIES');
  const originals = props.movies.filter(movie => movie.isOriginal);
  const quicksand = props.movies.find(movie => String(movie.backendId ?? movie.id) === '163');
  const series = props.movies.find(movie => movie.type === 'SERIES');
  return <div className="cinema-home"><section className={styles.homeHero} aria-label="Welcome to Wanzami"><div className={styles.heroImages} aria-hidden="true">{featured.map((movie,index) => <img key={String(movie.backendId ?? movie.id)} className={index === scene % Math.max(1,featured.length) ? styles.visibleImage : ''} src={cinemaArt(movie.backendId ?? movie.id,movie.image,true)} alt="" fetchPriority={index === 0 ? 'high' : 'low'}/>)}</div><div className={styles.heroShade}/><div className={styles.heroCopy}><span className={styles.eyebrow}>African stories. Global stage.</span><h1>Stories that<br/>stay with you.</h1><p>A familiar face. A different world.<br/>Discover the feeling of African cinema.</p><div className={styles.actions}><Link className={`${styles.button} ${styles.primary}`} href="/movies">Explore the films</Link>{selected && <button className={`${styles.button} ${styles.secondary}`} onClick={() => props.onMovieClick(selected)}>About this film</button>}</div></div>{selected && <div className={styles.heroFeatured}><span>In the frame</span><button onClick={() => props.onMovieClick(selected)}>{selected.title}</button><p>{selected.isOriginal ? 'A Wanzami Original' : 'Discover on Wanzami'}</p></div>}<div className={styles.heroSelections} role="group" aria-label="Choose a featured film">{featured.map((movie,index) => <button key={String(movie.backendId ?? movie.id)} aria-pressed={scene === index} onClick={() => setScene(index)}>{movie.title}</button>)}</div></section>
    {props.error && <p className="container-page py-6 text-cs-rust" role="alert">We couldn’t load the catalogue. Please refresh to try again.</p>}
    {!!props.continueWatching?.length && <section className={styles.section}><Heading title="Pick up the story."/><Grid movies={props.continueWatching.slice(0,6)} open={props.onContinueClick || props.onMovieClick}/></section>}
    {!!props.forYouItems?.length && <section className={styles.section}><Heading title="A little more you."/><Grid movies={props.forYouItems.slice(0,6)} open={props.onMovieClick}/></section>}
    {!!films.length && <section className={styles.section}><Heading label="Start somewhere good" title="Make a night of it." href="/movies" link="Browse all movies"/><Grid movies={films.slice(0,3)} open={props.onMovieClick}/></section>}
    {quicksand && <section className={styles.spotlight}><img src="/stills/quicksand-feature.webp" alt="A scene from Quicksand" loading="lazy"/><div className={styles.spotlightShade}/><div className={styles.spotlightCopy}><span className={styles.eyebrow}>The spotlight</span><h2>Some secrets<br/>run in the family.</h2><p>Two estranged brothers. One violent past.<br/>Discover Quicksand.</p><button className={`${styles.button} ${styles.primary}`} onClick={() => props.onMovieClick(quicksand)}>Meet the film</button></div></section>}
    {!!originals.length && <section className={styles.section}><Heading label="Wanzami Originals" title="A voice of our own." href="/originals" link="Explore the originals"/><Grid movies={originals.slice(0,3)} open={props.onMovieClick}/></section>}
    <section className={`${styles.section} ${styles.moodSection}`}><Heading title="What kind of night is it?"/><div className={styles.moodGrid}>{[{genre:'Drama',title:'Feel everything.',copy:'The beautiful mess of being human.',image:'/stills/those-focking-nigerians-hero.webp'},{genre:'Action',title:'Raise the stakes.',copy:'For a night that moves a little faster.',image:'/stills/traffick.webp'},{genre:'Horror',title:'Leave the light on.',copy:'A little curiosity. A lot of suspense.',image:'/stills/the-mountain-holiday.webp'}].filter(item => props.movies.some(movie => movie.genres?.includes(item.genre) || movie.genre === item.genre)).map(item => <Link href={`/movies?genre=${item.genre}`} className={styles.moodCard} key={item.genre}><img src={item.image} alt="" loading="lazy"/><div><span>{item.genre}</span><h3>{item.title}</h3><p>{item.copy}</p></div></Link>)}</div></section>
    {series && <section className={styles.seriesFeature}><div className={styles.seriesPhoto}><img src={cinemaArt(series.backendId ?? series.id,series.image)} alt={`A scene from ${series.title}`} loading="lazy"/></div><div className={styles.seriesCopy}><span className={styles.eyebrow}>There’s more to the story</span><h2>Real voices.<br/>Room to talk.</h2><p>{series.description || `Discover ${series.title} on Wanzami.`}</p><button className={styles.textLink} onClick={() => props.onMovieClick(series)}>Discover the series</button></div></section>}
    <section className={styles.brandStory}><span className={styles.eyebrow}>This is Wanzami</span><h2>Rooted here.<br/>Felt everywhere.</h2><p>The laugh you recognise. The place you grew up.<br/>The character who reminds you of someone.<br/>Some stories just hit closer to home.</p><Link className={`${styles.button} ${styles.paperButton}`} href="/about">Our story</Link></section><section className={`${styles.section} ${styles.questions}`}><div><span className={styles.eyebrow}>Before the opening scene</span><h2>A little more<br/>to know.</h2></div><div><h3>Pay for the stories you choose.</h3><p className="mt-5 text-cs-muted">Explore the catalogue, find a film, and check its viewing options. Your account keeps your purchases and profiles together.</p><Link className={styles.textLink} href="/policy#faq">Help & questions</Link></div></section>
  </div>;
}

export function CinemaCatalogueRoute({ kind }: { kind: 'originals' | 'movies' | 'series' }) {
  const [movies, setMovies] = useState<MovieData[]>([]), [error, setError] = useState<string | null>(null), [loading,setLoading]=useState(true);
  useEffect(() => { let cancelled=false; fetchTitles(localStorage.getItem('countryCode') || 'NG').then(titles => { if(!cancelled)setMovies(titles.filter(title=>!title.archived).map(title=>({id:Number(title.id),backendId:title.id,title:title.name,image:cinemaArt(title.id,title.thumbnailUrl),genre:title.genres?.[0],genres:title.genres,rating:title.maturityRating || undefined,type:title.type,isOriginal:title.isOriginal,description:title.description}))); }).catch(()=>{if(!cancelled)setError('We couldn’t load the catalogue. Please refresh to try again.');}).finally(()=>{if(!cancelled)setLoading(false);});return()=>{cancelled=true;}; },[]);
  if(loading)return <div className="container-page py-20" role="status">Getting the stories ready…</div>;
  return <CinemaCatalogue kind={kind} movies={movies} onMovieClick={movie=>{window.location.href=`/title/${movie.backendId ?? movie.id}`;}} error={error}/>;
}

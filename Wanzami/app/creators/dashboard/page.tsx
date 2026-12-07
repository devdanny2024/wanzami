'use client';

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion, type Variants } from "motion/react";
import { toast } from "sonner";
import {
  BookOpen, CircleHelp, Clapperboard, FileText, FolderOpen, LayoutDashboard, LifeBuoy, ShieldCheck, UserRound,
  BarChart3,
  Check,
  ChevronDown,
  Coins,
  FilePenLine,
  Film,
  Plus,
  Search,
  Settings as SettingsIcon,
  Ticket,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import {
  CreatorRequestError,
  clearCreatorTokens,
  deleteDraft,
  fetchMe,
  fetchSubmissionAnalytics,
  fetchSubmissions,
  getCreatorTokens,
  type CreatorProfile,
  type CreatorSubmission,
  type DailyAnalytics,
} from "@/lib/creatorClient";
import { Badge, Card, INK, Logo, MUTED, PANEL, PAPER, RUST, Skeleton, Slug } from "../_components/kit";
import { TrendChart } from "../_components/TrendChart";
import { CreatorReleasePanel } from "../_components/CreatorReleasePanel";
import { NotificationBell } from "../_components/NotificationBell";
import { CreatorDashboardTour } from "../_components/CreatorDashboardTour";
import styles from "./dashboard.module.css";

const submissionTone = (status: CreatorSubmission["status"]) => {
  if (status === "APPROVED") return "good" as const;
  if (status === "REJECTED") return "bad" as const;
  if (status === "DRAFT") return "neutral" as const;
  return "pending" as const;
};

const REVIEW_STEPS = [
  { key: "SUBMITTED", label: "Submitted" },
  { key: "IN_REVIEW", label: "In review" },
  { key: "APPROVED", label: "Approved" },
] as const;

function ReviewTimeline({ status }: { status: CreatorSubmission["status"] }) {
  if (status === "REJECTED") {
    return (
      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em]" style={{ color: RUST }}>
        <X className="h-3.5 w-3.5" />
        Not approved
      </div>
    );
  }
  if (status === "DRAFT") return null;
  const resolvedIndex = status === "APPROVED" ? 2 : status === "IN_REVIEW" ? 1 : status === "SUBMITTED" ? 0 : -1;

  return (
    <div className="flex items-center gap-1.5">
      {REVIEW_STEPS.map((step, i) => {
        const done = i <= resolvedIndex;
        return (
          <div key={step.key} className="flex items-center gap-1.5">
            <div
              className="h-2 w-2 rounded-full transition-colors duration-300"
              style={{ backgroundColor: done ? RUST : "transparent", border: `1.5px solid ${done ? RUST : MUTED}` }}
            />
            {i < REVIEW_STEPS.length - 1 && (
              <div className="h-[1.5px] w-4" style={{ backgroundColor: i < resolvedIndex ? RUST : "var(--cr-line)" }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

const listStagger: Variants = { animate: { transition: { staggerChildren: 0.06 } } };
const cardIn: Variants = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] } },
};

function SubmissionCard({ s, onDeleted, onPublished }: { s: CreatorSubmission; onDeleted: (id: string) => void; onPublished: () => Promise<void> }) {
  const [expanded, setExpanded] = useState(false);
  const [daily, setDaily] = useState<DailyAnalytics[] | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = async () => {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setDeleting(true);
    try {
      await deleteDraft(s.id);
      toast.success(`Deleted "${s.title}"`);
      onDeleted(s.id);
    } catch (err: any) {
      toast.error(err?.message ?? "Could not delete draft");
      setDeleting(false);
      setConfirmingDelete(false);
    }
  };

  const hasAnalytics = s.status === "APPROVED" && !!s.metrics;

  const loadAnalytics = async () => {
    setLoadingAnalytics(true);
    setAnalyticsError(null);
    try {
      setDaily(await fetchSubmissionAnalytics(s.id));
    } catch (err: any) {
      setAnalyticsError(err?.message ?? "Could not load analytics");
    } finally {
      setLoadingAnalytics(false);
    }
  };

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (next && daily === null && !analyticsError) void loadAnalytics();
  };

  return (
    <motion.div variants={cardIn} className={styles.filmCard}>
      <div className={styles.filmHeader}>
        <div className={styles.filmIdentity}>
          <div className={styles.filmImage}>{s.thumbnailUrl ? <img src={s.thumbnailUrl} alt={`A scene from ${s.title}`} loading="lazy"/> : <Film size={23} aria-hidden="true"/>}</div>
          <div className={styles.filmCopy}>
            <p className="font-mono font-bold truncate">{s.title}</p>
            {s.synopsis && <p className="mt-1 text-sm" style={{ color: "var(--cr-muted)" }}>{s.synopsis}</p>}
            {s.reviewNote && (
              <p className="mt-1.5 text-sm font-medium" style={{ color: RUST }}>{s.reviewNote}</p>
            )}
            <div className={styles.filmBadges}>
              <Badge tone={submissionTone(s.status)}>{s.status.replace("_", " ")}</Badge>
              {s.status === "DRAFT" && s.assistanceRequestedAt && ["REQUESTED", "WORKING"].includes(s.assistanceStatus || "") && <Badge tone="pending">{s.assistanceStatus === "WORKING" ? "Team preparing upload" : "Upload help requested"}</Badge>}
              <ReviewTimeline status={s.status} />
              {s.publicationStatus && <Badge tone={s.publicationStatus === "LIVE" ? "good" : "pending"}>{({LIVE:"Live",READY:"Ready to publish",HELD:"Release check needed",COMPLETED:"Preparing release",PROCESSING:"Video processing",FAILED:"Processing needs attention",PENDING:"Preparing release"} as Record<string,string>)[s.publicationStatus] ?? s.publicationStatus}</Badge>}
            </div>
          </div>
        </div>

        <div className={styles.filmActions}>
          <p className="font-mono text-[10px]" style={{ color: MUTED }}>
            {new Date(s.createdAt).toLocaleDateString("en-GB", {day:"numeric",month:"short",year:"numeric",timeZone:"Africa/Lagos"})}
          </p>
          {s.status === "DRAFT" && (
            <div className="mt-2 flex flex-col items-end gap-2">
              <Link
                href={`/creators/submissions/${s.id}`}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wide underline"
                style={{ color: RUST }}
              >
                <FilePenLine className="h-3.5 w-3.5" />
                Resume
              </Link>
              {!confirmingDelete && <button
                onClick={() => void confirmDelete()}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wide underline disabled:opacity-50"
                style={{ color: confirmingDelete ? RUST : MUTED }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>}
              {confirmingDelete && <div className={styles.deleteConfirm}><button type="button" disabled={deleting} onClick={()=>void confirmDelete()}>{deleting ? "Deleting…" : "Delete draft"}</button><button type="button" disabled={deleting} onClick={()=>setConfirmingDelete(false)}>Keep draft</button></div>}
            </div>
          )}
          {s.status === "APPROVED" && (
            <div className="mt-3 space-y-1">
              {s.metrics ? (
                <>
                  <p className="inline-flex items-center gap-1.5 font-mono text-sm font-bold justify-end">
                    <Ticket className="h-3.5 w-3.5" style={{ color: RUST }} />
                    {s.metrics.purchases} buys
                  </p>
                  <p className="inline-flex items-center gap-1.5 font-mono text-[11px] justify-end" style={{ color: MUTED }}>
                    <Coins className="h-3 w-3" />
                    &#8358;{s.metrics.revenueNaira.toLocaleString()}
                  </p>
                </>
              ) : (
                <p className="font-mono text-[10px]" style={{ color: MUTED }}>{s.publicationStatus === "LIVE" ? "No purchases yet" : "Not live yet"}</p>
              )}
            </div>
          )}
        </div>
      </div>

      <CreatorReleasePanel submission={s} onPublished={onPublished}/>
      {hasAnalytics && (
        <div className={styles.filmAnalytics}>
          <button
            onClick={toggle}
            className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] hover:opacity-70"
            style={{ color: MUTED }}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Revenue, last 30 days
            <motion.span animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
              <ChevronDown className="h-3.5 w-3.5" />
            </motion.span>
          </button>
          <AnimatePresence>
            {expanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <div className="pt-4">
                  {loadingAnalytics ? (
                    <Skeleton className="h-[180px]" />
                  ) : analyticsError ? (
                    <div className="flex h-[180px] flex-col items-center justify-center gap-2 border-[1.5px] border-dashed" style={{ borderColor: RUST }}>
                      <p className="text-sm font-medium" style={{ color: RUST }}>{analyticsError}</p>
                      <button
                        onClick={() => void loadAnalytics()}
                        className="font-mono text-[11px] font-bold uppercase tracking-wide underline"
                        style={{ color: RUST }}
                      >
                        Retry
                      </button>
                    </div>
                  ) : (
                    <TrendChart daily={daily ?? []} />
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}

const FILTERS = [{id:'all',label:'All films'},{id:'draft',label:'Drafts'},{id:'review',label:'In review'},{id:'approved',label:'Approved'},{id:'live',label:'Live'},{id:'attention',label:'Needs attention'}] as const;
type Filter = typeof FILTERS[number]['id'];
const matchesFilter = (s:CreatorSubmission,f:Filter) => f==='all' || f==='draft'&&s.status==='DRAFT' || f==='review'&&['SUBMITTED','IN_REVIEW'].includes(s.status) || f==='approved'&&s.status==='APPROVED' || f==='live'&&s.publicationStatus==='LIVE' || f==='attention'&&(s.status==='REJECTED'||s.publicationStatus==='FAILED');
const GUIDES = [
 {step:1,title:'Your first film starts here.',text:'Choose how to deliver your film and create a draft you can return to.',icon:Clapperboard},
 {step:2,title:'Prepare the full picture.',text:'The trailer, stills, film details and rights evidence your release needs.',icon:FileText},
 {step:3,title:'Let the team help.',text:'Share existing links and request a representative before using upload data.',icon:LifeBuoy},
 {step:4,title:'From review to release.',text:'Understand your film’s status and what happens before it goes live.',icon:ShieldCheck},
 {step:5,title:'Know your numbers.',text:'Find recorded film revenue, purchase trends and payout information.',icon:BarChart3},
 {step:6,title:'Make your profile yours.',text:'Help viewers get to know the creator behind the stories.',icon:UserRound},
];
function DashboardSkeleton(){return <div className={styles.loading} role="status" aria-label="Loading creator workspace"><Skeleton/><div className={styles.loadingStats}>{[0,1,2,3].map(i=><Skeleton key={i}/>)}</div><Skeleton className="h-64"/></div>;}

export default function CreatorDashboardPage(){
 const router=useRouter();
 const [profile,setProfile]=useState<CreatorProfile|null>(null),[submissions,setSubmissions]=useState<CreatorSubmission[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [filter,setFilter]=useState<Filter>('all'),[query,setQuery]=useState(''),[tourRequest,setTourRequest]=useState<{step:number;sequence:number}|null>(null);
 const reducedMotion=useReducedMotion();
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  try{const me=await fetchMe();if(!me.onboarded){router.replace('/creators/onboarding');return;}const films=await fetchSubmissions();setProfile(me);setSubmissions(films);}
  catch(err){if(err instanceof CreatorRequestError&&[401,403].includes(err.status)){router.replace('/creators/login');return;}setError('Your workspace couldn’t load. Please try again in a moment.');}
  finally{setLoading(false);}
 },[router]);
 useEffect(()=>{if(!getCreatorTokens().accessToken){router.replace('/creators/login');return;}void load();},[load,router]);
 const sorted=useMemo(()=>[...submissions].sort((a,b)=>(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0)),[submissions]);
 const visible=useMemo(()=>sorted.filter(s=>matchesFilter(s,filter)&&`${s.title} ${s.synopsis||''} ${s.genres.join(' ')}`.toLowerCase().includes(query.toLowerCase().trim())),[sorted,filter,query]);
 const counts=useMemo(()=>Object.fromEntries(FILTERS.map(f=>[f.id,submissions.filter(s=>matchesFilter(s,f.id)).length])),[submissions]);
 const openTour=(step=0)=>setTourRequest(previous=>({step,sequence:(previous?.sequence||0)+1}));
 const showFilms=(nextFilter:Filter='all')=>{setFilter(nextFilter);setQuery('');requestAnimationFrame(()=>{document.getElementById('creator-films')?.scrollIntoView({block:'start',behavior:reducedMotion?'instant':'smooth'});document.getElementById('creator-films-heading')?.focus({preventScroll:true});});};
 const logout=()=>{clearCreatorTokens();router.replace('/creators/login');};
 if(!profile){if(error)return <div className={styles.workspace}><div className={styles.errorState} role="alert"><h1>Let’s reconnect your workspace.</h1><p>{error}</p><button className={styles.primary} disabled={loading} onClick={()=>void load()}>{loading?'Trying again…':'Try again'}</button></div></div>;return <DashboardSkeleton/>;}
 const draft=sorted.find(s=>s.status==='DRAFT'),attention=sorted.find(s=>s.status==='REJECTED'||s.publicationStatus==='FAILED'),preparing=sorted.find(s=>s.status==='APPROVED'&&s.publicationStatus!=='LIVE'),waiting=sorted.find(s=>['SUBMITTED','IN_REVIEW'].includes(s.status));
 const helpPending=draft?.deliveryMethod==='ASSISTED'&&['REQUESTED','WORKING'].includes(draft.assistanceStatus||'');
 const assetCount=draft?[draft.hasMasterFile,draft.hasTrailer,!!draft.posterUrl,!!draft.thumbnailUrl].filter(Boolean).length:0;
 const revenue=submissions.reduce((sum,s)=>sum+(s.metrics?.revenueNaira||0),0),firstName=profile.name.trim().split(/\s+/)[0]||'creator';
 const ready=sorted.find(s=>s.canPublish);
 const nextTitle=draft?helpPending?'Your team request is moving forward.':'Pick up your next story.':attention?'There’s an update to look at.':ready?'Choose your opening night.':preparing?'Your film is getting ready.':waiting?'Your film is with the team.':'Make room for your first film.';
 const nextText=draft?helpPending?`The upload-help request for “${draft.title}” is saved. Check the links and finish your Film KYC while the team prepares the assets.`:`“${draft.title}” is saved as a draft. Continue preparing its files and details at your own pace.`:attention?`Check the status and feedback for “${attention.title}” in your films below.`:ready?`“${ready.title}” is approved and processed. Open its film card and select Make live whenever you are ready.`:preparing?`“${preparing.title}” is approved. Processing and the final publication check come before viewers can watch.`:waiting?`“${waiting.title}” is in the review queue. Follow its status and look out for notifications here.`:'Choose self-upload or share existing links with a Wanzami representative. A draft keeps the film and its materials together.';
 return <div className={styles.workspace}>
  <header className={styles.topbar}><Link href="/creators/dashboard" className={styles.brand} aria-label="Wanzami Creator Hub dashboard"><Logo/><span><strong>WANZAMI</strong><small>Creator Hub</small></span></Link><div className={styles.topbarActions}><button type="button" data-tour-replay className={styles.tourReplayText} aria-label="Replay dashboard tour" title="Replay dashboard tour" onClick={()=>openTour()}><CircleHelp size={17}/><span>Take a tour</span></button><Link href="https://www.wanzami.tv/live">Wanzami Live</Link><NotificationBell/><button type="button" onClick={logout}>Sign out</button></div></header>
  <div className={styles.layout}>
   <aside className={styles.sidebar} aria-label="Creator workspace navigation"><p className={styles.navLabel}>Your workspace</p><nav className={styles.nav}><Link href="/creators/dashboard" aria-current="page"><LayoutDashboard/>Overview</Link><button onClick={()=>showFilms()}><FolderOpen/>Your films</button><Link href="/creators/earnings" data-tour="earnings"><Wallet/>Earnings</Link><Link href="/creators/settings" data-tour="profile"><SettingsIcon/>Profile & settings</Link><button onClick={()=>document.getElementById('creator-learning')?.scrollIntoView({behavior:reducedMotion?'instant':'smooth',block:'start'})}><BookOpen/>Tutorials</button></nav><div className={styles.sidebarHelp}><strong>A little guidance goes a long way.</strong><p>Open a tutorial whenever you need a hand finding your next step.</p><button onClick={()=>openTour()}>Walk me through the Hub</button></div></aside>
   <main className={styles.main}>
    <nav className={styles.mobileNav} aria-label="Creator workspace"><Link href="/creators/dashboard" aria-current="page">Overview</Link><button onClick={()=>showFilms()}>Your films</button><Link href="/creators/earnings" data-tour="earnings">Earnings</Link><Link href="/creators/settings" data-tour="profile">Profile & settings</Link></nav>
    {error&&<div className={styles.noMatches} role="alert">{error}<button disabled={loading} onClick={()=>void load()}>{loading?'Refreshing…':'Try again'}</button></div>}
    <section className={styles.hero} aria-label="Welcome to your workspace"><img className={styles.heroArt} src="/stills/those-focking-nigerians-hero.webp" alt=""/><div className={styles.heroShade}/><div className={styles.heroCopy}><p className={styles.eyebrow}>Welcome, {firstName}.</p><h1 data-tour="welcome">Give your next story<br/>a home.</h1><p>A workspace for the films you’re making and the people ready to help bring them to the screen.</p><div className={styles.heroActions}><Link className={styles.primary} data-tour="submit" href="/creators/submissions/new"><Plus size={17}/>Submit a film</Link>{draft?<Link className={styles.secondary} href={`/creators/submissions/${draft.id}`}>Continue draft</Link>:<button className={styles.secondary} onClick={()=>openTour()}>Show me around</button>}</div></div><span className={styles.heroCredit}>A scene from Those Focking Nigerians</span></section>
    <section className={styles.stats} aria-label="Your workspace in numbers"><Stat label="Films in workspace" value={String(submissions.length)} hint="All saved submissions" icon={Film}/><Stat label="With the review team" value={String(counts.review)} hint="Submitted or in review" icon={ShieldCheck}/><Stat label="Live on Wanzami" value={String(counts.live)} hint="Published for viewers" icon={Check}/><Stat label="Recorded film revenue" value={`₦${revenue.toLocaleString('en-NG')}`} hint="From recorded film purchases" icon={Coins} accent/></section>
    <div className={styles.overviewGrid}><section className={styles.nextStep}><p className={styles.eyebrow}>Your next step</p><h2>{nextTitle}</h2><p>{nextText}</p>{draft&&<div className={styles.nextDetails}><span><Film size={14}/>{assetCount} of 4 core assets added</span><span>{helpPending?'Upload assistance requested':'Draft saved'}</span></div>}{draft?<Link className={styles.primary} href={`/creators/submissions/${draft.id}`}>Continue {helpPending?'film preparation':'your draft'}</Link>:attention?<button className={styles.secondary} onClick={()=>showFilms('attention')}>See the update</button>:preparing||waiting?<button className={styles.secondary} onClick={()=>showFilms(preparing?'approved':'review')}>View your film</button>:<Link className={styles.primary} href="/creators/submissions/new">Start your first submission</Link>}</section><section className={styles.helpPanel}><LifeBuoy size={26}/><p className={styles.eyebrow}>The team is part of the story</p><h2 data-tour="help">Share a link.<br/>Ask for a hand.</h2><p>Have the files on Drive, Dropbox or another sharing service? Request a representative to help with the upload on the team’s connection.</p><Link className={styles.secondary} href="/creators/submissions/new">Choose team-assisted delivery</Link></section></div>
    <section className={styles.section} id="creator-films" aria-labelledby="creator-films-heading"><div className={styles.sectionHeading}><div data-tour="films"><p className={styles.eyebrow}>Your work, in one place</p><h2 id="creator-films-heading" tabIndex={-1}>Your films</h2><p>From the first saved draft to the final release.</p></div><button onClick={()=>void load()} disabled={loading}>{loading?'Refreshing…':'Refresh films'}</button></div>
     {submissions.length>0&&<div className={styles.filmTools}><div className={styles.filters} role="group" aria-label="Filter films by status">{FILTERS.map(f=><button key={f.id} aria-pressed={filter===f.id} onClick={()=>setFilter(f.id)}>{f.label}<span>{counts[f.id]}</span></button>)}</div><label className={styles.search}><Search size={17}/><input type="search" aria-label="Search your films" placeholder="Search your films" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>}
     {!submissions.length?<div className={styles.empty}><div className={styles.emptyIcon}><Clapperboard size={26}/></div><div><h3>Your first story belongs here.</h3><p>Start with a title and choose how you’d like to deliver it. Your draft, assets, review feedback and release status stay together in this workspace.</p><Link className={styles.secondary} href="/creators/submissions/new">Create your first draft</Link></div></div>:!visible.length?<div className={styles.noMatches} role="status">No films match this view.<button onClick={()=>{setFilter('all');setQuery('');}}>Show all films</button></div>:<motion.div className={styles.filmList} variants={reducedMotion?undefined:listStagger} initial={reducedMotion?undefined:'initial'} animate={reducedMotion?undefined:'animate'}>{visible.map(s=><SubmissionCard key={s.id} s={s} onPublished={load} onDeleted={id=>setSubmissions(previous=>previous.filter(f=>f.id!==id))}/>)}</motion.div>}
    </section>
    <section className={styles.section} id="creator-learning" aria-labelledby="creator-learning-heading"><div className={styles.sectionHeading}><div><p className={styles.eyebrow}>A good place to begin</p><h2 id="creator-learning-heading">Learn your way around.</h2><p>Short guides, real pointers. Open any square to walk through that part of the Hub.</p></div><button onClick={()=>openTour()}>Take the full tour</button></div><div className={styles.guides}>{GUIDES.map((g,i)=><button type="button" key={g.step} className={styles.guide} onClick={()=>openTour(g.step)} aria-label={`Open guide: ${g.title}`}><div className={styles.guideTop}><g.icon size={27}/><span>Guide {String(i+1).padStart(2,'0')}</span></div><h3>{g.title}</h3><p>{g.text}</p><span>Open guide</span></button>)}</div></section>
    <div className={styles.bottomGrid}><section className={styles.package}><p className={styles.eyebrow}>Before the opening scene</p><h2 data-tour="package">Your film delivery checklist.</h2><p>Keep these materials ready for a complete movie page.</p><ul><li><Film size={18}/><span><strong>The film and its trailer</strong>Master film and an MP4 trailer with H.264 video and AAC audio.</span></li><li><Clapperboard size={18}/><span><strong>Artwork that tells the story</strong>A portrait poster and a landscape still from the movie.</span></li><li><FileText size={18}/><span><strong>The details viewers need</strong>Synopsis, genres, spoken languages, cast, crew, runtime, release date and age rating.</span></li><li><ShieldCheck size={18}/><span><strong>Film-specific rights evidence</strong>Your declaration and copyright or distribution documents.</span></li></ul><button onClick={()=>openTour(2)}>Walk through the requirements</button></section><section className={styles.release}><p className={styles.eyebrow}>What happens next</p><h2>The route to release.</h2><p>Each stage gives your film the care it needs.</p><ol>{[{title:'Prepare your film',text:'Upload the full package or work with a Wanzami representative.'},{title:'Submit for review',text:'The team reviews Film KYC and selects the right language, genre and collections.'},{title:'Process the video',text:'An approved film is prepared for streaming while it stays hidden from viewers.'},{title:'Publish on Wanzami',text:'Once approved and processed, choose Make live in your film card whenever you are ready.'}].map((item,i)=><li key={item.title}><span>{i+1}</span><div><strong>{item.title}</strong><p>{item.text}</p></div></li>)}</ol></section></div>
    <section className={styles.faqs} aria-label="Creator questions"><h2>A few things worth knowing.</h2><details><summary>Can I share links instead of uploading large files?</summary><p>Yes. Start a submission, choose Get help from Wanzami, and add at least one existing sharing link. Choose email, WhatsApp or phone contact. The request appears in the team’s upload-help queue. You still complete your own Film KYC.</p></details><details><summary>Does approval mean my film is already live?</summary><p>Approval completes the rights and category review. After video processing, we email you when your release is ready. Choose Make live on your film card to publish it at the approved price. Until you do, it stays hidden from viewers.</p></details><details><summary>Where can I find payout information?</summary><p>Open Earnings for recorded revenue and payout entries. Once an approved film has purchase data, its card can also show purchase and revenue trends.</p></details></section>
    <footer className={styles.footer}><span>African stories. Global stage.</span><Link href="https://www.wanzami.tv/contact">Contact Wanzami</Link><span>Creator Hub</span></footer>
   </main>
  </div>
  <CreatorDashboardTour creatorId={profile.id} request={tourRequest}/>
 </div>;
}
function Stat({label,value,hint,icon:Icon,accent=false}:{label:string;value:string;hint:string;icon:typeof Film;accent?:boolean}){return <div className={`${styles.stat} ${accent?styles.statAccent:''}`}><div className={styles.statTop}><span>{label}</span><Icon size={17}/></div><p className={styles.statValue}>{value}</p><small>{hint}</small></div>;}

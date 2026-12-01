'use client';
import {useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {createDraft,getCreatorTokens} from '@/lib/creatorClient';
import {DeliveryChoices} from '../../_components/DeliveryOptions';
import {Logo} from '../../_components/kit';
export default function NewSubmissionPage(){
 const router=useRouter(),pending=useRef(false);const [busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(!getCreatorTokens().accessToken)router.replace('/creators/login');},[router]);
 const start=async(method:'DIRECT'|'ASSISTED')=>{if(pending.current)return;pending.current=true;setBusy(true);setError('');try{const draft=await createDraft('Untitled film',method);router.push(`/creators/submissions/${draft.id}`);}catch(e:any){setError(e.message||'Could not start your film');pending.current=false;setBusy(false);}};
 return <main className="delivery-start"><header><Logo className="h-8 w-auto"/><Link href="/creators/dashboard">Back to workspace</Link></header><p className="delivery-eyebrow">Bring your story to Wanzami</p><h1>How would you like<br/>to get it on screen?</h1><p>Choose the way that works for you. Every film gets the same care, rights review and catalogue approval.</p><DeliveryChoices onChoose={v=>void start(v)} disabled={busy}/>{busy&&<p role="status">Starting your film…</p>}{error&&<p className="delivery-error" role="alert">{error}</p>}<section className="delivery-pack"><h2>A complete movie experience.</h2><p>Master film · MP4 trailer · Poster · Landscape movie still · Synopsis · Genres and spoken languages · Cast and crew · Runtime, release date and age rating · Film rights evidence.</p><p>You can save a draft and return. Team assistance starts with links, so you can discuss the delivery before using data on a large upload.</p></section></main>;
}

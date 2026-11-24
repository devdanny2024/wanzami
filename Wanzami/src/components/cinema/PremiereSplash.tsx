'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './premiere.module.css';

const SEEN = 'wanzami-premiere-seen-v1';

export function PremiereSplash({ onComplete }: { onComplete: () => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const startedAt = useRef(0);
  const [playing,setPlaying]=useState(false),[sound,setSound]=useState(true),[error,setError]=useState(false),[progress,setProgress]=useState(0);
  const complete = useRef(onComplete); complete.current = onComplete;
  useEffect(() => {
    const element=audio.current;
    const previous=document.body.style.overflow;
    document.body.style.overflow='hidden';
    document.body.dataset.cinemaOpening='true';
    dialog.current?.showModal();
    return()=>{element?.pause();document.body.style.overflow=previous;delete document.body.dataset.cinemaOpening;};
  },[]);
  useEffect(()=>{
    if(!playing)return;
    let frame=0;
    function tick(){
      const element=audio.current,elapsed=(performance.now()-startedAt.current)/1000;
      const audibleClock=element&&element.readyState>=2&&(!element.paused||element.ended);
      const duration=element&&Number.isFinite(element.duration)&&element.duration>0?element.duration:8;
      const fraction=element?.ended?1:Math.min(1,audibleClock?element.currentTime/duration:elapsed/8);
      setProgress(fraction);
      if(fraction>=1){element?.pause();complete.current();return;}
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[playing]);
  function start(withSound:boolean){
    setSound(withSound);setError(false);startedAt.current=performance.now();setPlaying(true);
    const element=audio.current;if(element){element.currentTime=0;element.muted=!withSound;void element.play().catch(()=>setError(true));}
  }
  function toggle(){const next=!sound;setSound(next);if(audio.current){audio.current.muted=!next;if(playing)void audio.current.play().catch(()=>setError(true));}}
  return <dialog ref={dialog} onCancel={event=>{event.preventDefault();onComplete();}} className={`${styles.stage} ${styles.premiere} ${playing?styles.playing:styles.ready}`} data-phase={playing?'playing':'ready'} role="dialog" aria-modal="true" aria-label="Welcome to Wanzami"><audio ref={audio} src="/audio/wanzami-chant.mp3" preload="none" onEnded={()=>complete.current()} onError={()=>setError(true)}/><div className={styles.topControls}><span>WANZAMI</span><button aria-pressed={sound} onClick={toggle}>{sound?'Sound on':'Sound off'}</button></div><div className={styles.animation} aria-hidden="true"><div className={styles.lightBeam}/><div className={styles.logoLockup}><img src="/media/mark.png" alt=""/><span>WANZAMI</span><small>AFRICAN STORIES. GLOBAL STAGE.</small></div></div><div className={styles.playerCaption}>{!playing?<><span>The story starts here</span><h1>Let the story begin.</h1><p>The Wanzami chant. An opening made to be felt.</p><div className={styles.endActions}><button className={styles.startButton} onClick={()=>start(true)}>Enter with sound</button><button onClick={()=>start(false)}>Enter quietly</button></div></>:<p>{sound?'The Wanzami chant is playing.':'Playing without sound.'}</p>}{error&&<p role="status" className={styles.audioError}>Sound couldn’t start. You can continue to the stories.</p>}</div><div className={styles.bottomControls}><button onClick={onComplete}>Skip opening</button><div className={styles.progress} role="progressbar" aria-label="Opening progress" aria-valuenow={Math.round(progress*100)} aria-valuemin={0} aria-valuemax={100}><span style={{transform:`scaleX(${progress})`}}/></div><span>Stories that stay with you.</span></div></dialog>;
}

export function PremiereGate({children}:{children:React.ReactNode}){
  const [show,setShow]=useState<boolean|null>(null);
  useEffect(()=>{try{setShow(sessionStorage.getItem(SEEN)!=='1');}catch{setShow(true);}},[]);
  const finish=()=>{try{sessionStorage.setItem(SEEN,'1');}catch{}setShow(false);};
  return <>{show&&<PremiereSplash onComplete={finish}/>}<div style={{display:show===false?'block':'none'}}>{children}</div></>;
}
export function PremiereRoute(){
  const router=useRouter();
  return <PremiereSplash onComplete={()=>{try{sessionStorage.setItem(SEEN,'1');}catch{}router.replace('/');}}/>;
}

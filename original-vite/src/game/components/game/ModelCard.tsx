import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { IconChevronLeft, IconChevronRight, IconX } from '@tabler/icons-react';
import { RACERS, RACER_BY_KEY, type RacerKey } from '@/lib/racers';
import { VOICES } from '@/lib/voices';
import { fmtSec } from '@/lib/replay';
import { Creature } from './Creature';
import { useBoard } from './live';
import { onSession, readSession } from './session';
import { useScrollLock } from './useScrollLock';
import { useWide } from './useWide';
export type CardTarget = {k:RacerKey;from?:DOMRect}|null;

export function ModelCard({target,onClose,modelLabel}:{target:CardTarget;onClose:()=>void;modelLabel:string}) {
  const [selected,setSelected]=useState<RacerKey>(target?.k??RACERS[0].key);
  const [session,setSession]=useState(readSession);
  const dialog=useRef<HTMLDivElement>(null),close=useRef<HTMLButtonElement>(null);
  const wide=useWide(),{data}=useBoard(!!target);
  useScrollLock(!!target);
  useEffect(()=>onSession(()=>setSession(readSession())),[]);
  useEffect(()=>{if(!target)return;setSelected(target.k);const before=document.activeElement as HTMLElement|null;const timer=setTimeout(()=>close.current?.focus(),60);return()=>{clearTimeout(timer);before?.focus();};},[target]);
  const step=(offset:number)=>setSelected(key=>RACERS[(RACERS.findIndex(r=>r.key===key)+offset+RACERS.length)%RACERS.length].key);
  useEffect(()=>{
    if(!target)return;
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape')onClose();
      if(e.key==='ArrowLeft')step(-1);
      if(e.key==='ArrowRight')step(1);
      if(e.key==='Tab'){
        const controls=Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>('button')??[]);
        const edge=e.shiftKey?controls[0]:controls.at(-1);
        if(document.activeElement===edge){e.preventDefault();(e.shiftKey?controls.at(-1):controls[0])?.focus();}
      }
    };
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  },[target,onClose]);
  const racer=RACER_BY_KEY[selected],row=data?.rows.find(record=>record.key===selected),mine=session.rows[selected];
  const stats=[['wins first',row?`${row.rounds?Math.round(row.wins/row.rounds*100):0}%`:'-'],['avg solve',row?.avgSolveMs!=null?fmtSec(row.avgSolveMs):'-'],['fastest',row?.fastest?fmtSec(row.fastest.ms):'-']];
  const details=[['Fastest here',row?.fastest?`${row.fastest.w} in ${fmtSec(row.fastest.ms)}`:'no solves yet'],['Won here on',row?.best.length?row.best.join(', '):'no wins yet'],["Can't stop saying",row?.tic?`${row.tic.g}, ${row.tic.n} times`:'nothing yet'],['With you',mine?.rounds?`won ${mine.wins} of your ${mine.rounds} ${mine.rounds===1?'round':'rounds'}`:'no rounds together yet']];
  if(row?.funny)details.splice(3,0,['Best miss today',`${row.funny.w} → ${row.funny.g}`]);
  return <AnimatePresence>{target&&<>
    <motion.button key="shade" tabIndex={-1} aria-label="Close" className="character-scrim fixed inset-0 z-40 cursor-default bg-ink/25 backdrop-blur-[3px]" onClick={onClose} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}/>
    <div key="panel" className={`pointer-events-none fixed inset-0 z-50 flex justify-center ${wide?'items-center p-4':'items-end'}`}>
      <motion.div ref={dialog} role="dialog" aria-modal="true" aria-label={`${racer.label}'s card`} className={`pointer-events-auto overflow-hidden bg-card shadow-[var(--float)] ${wide?'w-[min(400px,100%)] rounded-[28px]':'w-full rounded-t-[28px] pb-[env(safe-area-inset-bottom)]'}`} initial={{opacity:0,y:24}} animate={{opacity:1,y:0}} exit={{opacity:0,y:24}} transition={{type:'spring',stiffness:420,damping:34}}>
        <div className="character-card-header relative px-5 pt-5 pb-4" style={{background:racer.room}}>
          <div className="flex items-start gap-4"><Creature k={selected} size={68} mood="happy"/><div className="min-w-0 flex-1 pt-1"><h2 className="tx-display">{racer.label}</h2><p className="tx-small mt-0.5 text-ink-2">{VOICES[selected].vibe}</p></div><button ref={close} onClick={onClose} aria-label="Close" className="pill pill-icon pill-ghost shrink-0"><IconX size={18}/></button></div>
          <p className="tx-small mt-3 text-ink-2">Apple MobileCLIP2 {racer.short}. This bot uses its own Apple image encoder. These results are saved in this browser.</p>
          <div className="mt-3 grid grid-cols-3 gap-2">{stats.map(([label,value])=><div key={label} className="character-stat rounded-2xl bg-white/55 px-3 py-2.5"><p className="tx-num text-[1.375rem] leading-none font-extrabold">{value}</p><p className="tx-small mt-1 text-ink-2">{label}</p></div>)}</div>
        </div>
        <div className="divide-y divide-line px-5 py-1.5">{details.map(([label,value])=><div key={label} className="flex items-baseline justify-between gap-4 py-2.5"><span className="tx-small shrink-0 text-ink-3">{label}</span><span className="tx-small min-w-0 text-right font-semibold">{value}</span></div>)}</div>
        <div className="flex items-center justify-between border-t border-line px-3 py-2.5"><button type="button" onClick={()=>step(-1)} className="pill pill-icon bg-card-2 shadow-none" aria-label="Previous pal"><IconChevronLeft size={18}/></button><span className="tx-small px-3 text-ink-3">{modelLabel}</span><button type="button" onClick={()=>step(1)} className="pill pill-icon bg-card-2 shadow-none" aria-label="Next pal"><IconChevronRight size={18}/></button></div>
      </motion.div>
    </div>
  </>}</AnimatePresence>;
}

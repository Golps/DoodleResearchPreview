import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { IconArrowRight, IconShare2 } from '@tabler/icons-react';
import { RACERS, RACER_BY_KEY, type RacerKey } from '@/lib/racers';
import { Creature } from './Creature';

function DrawingExample({complete}:{complete?:()=>void}) {
  useEffect(()=>{const timer=setTimeout(()=>complete?.(),3300);return()=>clearTimeout(timer);},[complete]);
  return <svg viewBox="0 0 160 160" className="size-40 text-ink/30" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
    <motion.circle cx="80" cy="80" r="30" initial={{pathLength:0}} animate={{pathLength:1}} transition={{duration:.8}}/>
    {Array.from({length:8},(_,i)=>{const angle=i*Math.PI/4;return <motion.path key={i} d={`M${80+Math.cos(angle)*43},${80+Math.sin(angle)*43}L${80+Math.cos(angle)*57},${80+Math.sin(angle)*57}`} initial={{pathLength:0}} animate={{pathLength:1}} transition={{duration:.12,delay:.8+i*.12}}/>;})}
  </svg>;
}
export function Lineup({dozing,demo=false,onDemoDone}:{dozing:boolean;demo?:boolean;onDemoDone?:()=>void}) {
  return <motion.div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:.18}}>
    {demo?<DrawingExample complete={onDemoDone}/>:<><p className="tx-display text-ink-3">{dozing?'Still there?':'Start drawing'}</p><p className="tx-small mt-1.5 max-w-[16rem] text-ink-3">{dozing?'One stroke wakes the models.':'The clock starts with your first stroke.'}</p></>}
  </motion.div>;
}
export function Stamp({k,ms,ribbon}:{k:RacerKey;ms:number;ribbon?:string|null}) {
  const racer=RACER_BY_KEY[k];
  return <motion.div aria-hidden="true" className="absolute top-4 right-4 z-20 flex flex-col items-center" initial={{opacity:0,scale:1.8,rotate:12}} animate={{opacity:1,scale:1,rotate:-10}} exit={{opacity:0,scale:.8}} transition={{type:'spring',stiffness:420,damping:24,delay:.4}}>
    <div className="grid size-[92px] place-items-center rounded-full text-center sm:size-[104px]" style={{color:'#16130f',background:racer.color,boxShadow:`0 0 0 4px #fff, 0 0 0 6px ${racer.color}, var(--lift-hi)`}}><div><p className="tx-label opacity-90">got it in</p><p className="tx-num text-[1.6rem] leading-none font-extrabold">{(ms/1000).toFixed(1)}s</p></div></div>
    {ribbon&&<span className="ribbon tx-label relative -mt-2 overflow-hidden rounded-full bg-ink px-2.5 py-1 text-white">{ribbon}</span>}
  </motion.div>;
}
export type Primary={label:string;long?:string;onClick?:()=>void;href?:string};
type ResultProps={winner:RacerKey|null;avatar?:ReactNode;title:string;notes:ReactNode[];onShare?:()=>void;sharing?:boolean;primary:Primary;tint:string;delay:number};
export function ResultBar({winner,avatar,title,notes,onShare,sharing,primary,tint,delay}:ResultProps) {
  const action=<><span>{primary.label}{primary.long&&<span className="hidden sm:inline"> {primary.long}</span>}</span><IconArrowRight size={17} stroke={2.4}/></>;
  const actionClass='pill h-11 shrink-0 px-4 text-[0.9375rem] font-bold max-sm:flex-1 max-sm:justify-center';
  return <motion.div className="absolute inset-x-3 bottom-3 z-20 sm:inset-x-4 sm:bottom-4" initial={{opacity:0,y:24}} animate={{opacity:1,y:0}} exit={{opacity:0,y:16}} transition={{type:'spring',stiffness:440,damping:34,delay}}>
    <div className="result-surface flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-[22px] bg-ink p-2.5 pl-3 text-white shadow-[var(--float)] sm:flex-nowrap sm:gap-4 sm:p-3 sm:pl-3.5">
      {avatar??(winner?<Creature k={winner} size={42} mood="happy"/>:<div className="flex -space-x-3">{RACERS.slice(0,3).map(racer=><Creature key={racer.key} k={racer.key} size={30} mood="sad"/>)}</div>)}
      <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-60px)]"><p className="tx-name">{title}</p><div className="tx-small mt-0.5 flex min-w-0 flex-wrap items-center gap-1.5 text-white/60">{notes.map((note,i)=><span key={i}>{i>0?'· ':''}{note}</span>)}</div></div>
      {onShare&&<button type="button" onClick={onShare} disabled={sharing} aria-label="Share this round" className="pill shrink-0 bg-white/12 px-3 text-white shadow-none hover:bg-white/20 sm:px-3.5"><IconShare2 size={18}/><span className="max-sm:hidden">{sharing?'Sharing…':'Share'}</span></button>}
      {primary.href?<a href={primary.href} className={actionClass} style={{background:tint}} autoFocus>{action}</a>:<button type="button" onClick={primary.onClick} className={actionClass} style={{background:tint}} autoFocus>{action}</button>}
    </div>
  </motion.div>;
}
export function Note({icon,children,strong}:{icon?:ReactNode;children:ReactNode;strong?:boolean}) {
  return <span className={`flex min-w-0 items-center gap-1 ${strong?'font-semibold text-white':''}`}>{icon}<span>{children}</span></span>;
}

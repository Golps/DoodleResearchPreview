import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { IconCheck } from '@tabler/icons-react';
import { RACERS, RACER_BY_KEY, type RacerKey } from '@/lib/racers';
import { reserveThinkingText, releaseThinkingText, ownsThinkingText } from '../../../thinking-text';
import { say, type Moment } from '@/lib/voices';
import { Creature, type Mood, type Pulse } from './Creature';
import { PAUSED, type Lane, type LaneGuess, type Phase } from './useRace';

const preparationNames:Record<string,string> = {Downloading:'Loading',Preparing:'Warming up',Waiting:'Waiting to load',Ready:'Loading words','Reading browser cache':'Loading saved model','Saving browser cache':'Saving on this device','GPU needed':'Needs WebGPU'};
const preparingStages = new Set(['Downloading','Reading browser cache','Saving browser cache','Preparing','Ready','Loading words','Releasing previous model']);
const speakers = new Set<string>();
const fade = {duration:.18};

function useThought(active:boolean, owner:string, index:number) {
  const [phrase,setPhrase]=useState('');
  useEffect(()=>{
    if(!active)return;
    let previous='';
    const rotate=()=>{previous=reserveThinkingText(owner,previous);setPhrase(previous);};
    rotate();const interval=window.setInterval(rotate,4200+370*index);
    return()=>{clearInterval(interval);releaseThinkingText(owner);};
  },[active,owner,index]);
  return active&&ownsThinkingText(owner,phrase)?phrase:'';
}

function useReaction(lane:Lane,phase:Phase,winner:RacerKey|null,enabled:boolean,dozing:boolean) {
  const latest=lane.guesses.at(-1);
  const [message,setMessage]=useState<{text:string;id:number}|null>(null);
  const [pulse,setPulse]=useState<Pulse>(null);
  const previous=useRef({id:latest?.id,verdict:latest?.verdict,phase,dozing});
  const timers=useRef<ReturnType<typeof setTimeout>[]>([]);
  const cancel=()=>{timers.current.forEach(clearTimeout);timers.current=[];speakers.delete(lane.key);};
  useEffect(()=>()=>cancel(),[lane.key]);
  useEffect(()=>{
    const old=previous.current;previous.current={id:latest?.id,verdict:latest?.verdict,phase,dozing};
    if(!enabled||phase==='ready'||phase==='loading'){cancel();setMessage(null);setPulse(null);return;}
    let moment:Moment|undefined,chance=1,delay=0;
    if(latest&&(old.id!==latest.id||old.verdict!==latest.verdict)){
      const kind=latest.verdict==='correct'?'jump':latest.verdict==='wrong'?'shake':'hop';
      setPulse(value=>({kind,n:(value?.n??0)+1}));
      if(latest.verdict==='wrong'){moment='wrong';chance=.2;delay=350;}
      if(latest.verdict==='close'){moment='close';chance=.7;delay=200;}
      if(latest.verdict==='correct'){moment=winner===lane.key?'win':'also';delay=250;}
    }else if(old.phase!==phase&&(phase==='won'||phase==='over')&&lane.solvedAt===null&&lane.guesses.length){moment=winner?'lose':'stumped';chance=.4;delay=700;}
    else if(dozing&&!old.dozing){moment='doze';chance=.35;delay=400;}
    if(!moment||Math.random()>chance)return;
    const selected=moment;
    timers.current.push(setTimeout(()=>{
      if(speakers.size>=2&&selected!=='win')return;
      cancel();speakers.add(lane.key);setMessage({text:say(lane.key,selected),id:performance.now()});
      timers.current.push(setTimeout(()=>{speakers.delete(lane.key);setMessage(null);},selected==='win'?2600:1500));
    },delay));
  },[latest?.id,latest?.verdict,phase,dozing,enabled,winner,lane.key]);
  return {message:enabled?message:null,pulse:enabled?pulse:null};
}
function ActivityBubble({color,offset}:{color:string;offset:number}){
  return <motion.span aria-label="Watching your drawing" className="flex h-6 items-center gap-[3px] rounded-full px-2" style={{background:`color-mix(in oklab, ${color} 14%, white)`}} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={fade}>
    {[0,1,2].map(dot=><span key={dot} className="think-dot size-[5px] rounded-full" style={{background:color,animationDelay:`${offset+dot*160}ms`,animationDuration:'1.5s'}}/>)}
  </motion.span>;
}
function SpokenBubble({text,compact}:{text:string;compact:boolean}){
  return <motion.span className={`speech pointer-events-none inline-block rounded-lg bg-ink px-2 py-1 font-medium text-white ${compact?'text-[0.6875rem]':'text-[0.75rem]'}`} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={fade}>{text}</motion.span>;
}
function Prediction({guess,compact}:{guess:LaneGuess;compact:boolean}){
  const correct=guess.verdict==='correct',wrong=guess.verdict==='wrong',close=guess.verdict==='close';
  const classes=['col-start-1 row-start-1 flex min-w-0 items-center gap-1.5',compact?'tx-small font-semibold':'tx-guess',wrong?'is-wrong text-ink-3':close?'text-close':'text-ink',correct?'correct-answer':'',guess.text.length>22?'guess-long':'',guess.text.length>40?'guess-very-long':''].filter(Boolean).join(' ');
  return <motion.span data-guess-id={guess.id} data-verdict={guess.verdict} className={classes} initial={correct?{opacity:1}:{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}} transition={{duration:.24}}>
    <span className="strike guess-full-text"><span className="guess-ink">{guess.text}</span></span>
    {close&&!compact&&<span className="tx-label shrink-0 rounded-full bg-close-soft px-2 py-0.5 text-close">close</span>}
    {correct&&<IconCheck className="shrink-0" size={compact?15:20} stroke={3}/>}
  </motion.span>;
}
type Props={lane:Lane;phase:Phase;isWinner:boolean;wins:number;compact?:boolean;dozing?:boolean;winner?:RacerKey|null;attentive?:boolean;onOpen?:(key:RacerKey,from:DOMRect)=>void};
export function LaneRow({lane,phase,isWinner,wins,compact=false,dozing=false,winner=null,attentive=true,onOpen}:Props){
  const racer=RACER_BY_KEY[lane.key],prep=lane.preparation,index=RACERS.findIndex(item=>item.key===lane.key);
  const warming=!!prep&&!prep.ready;
  const inactive=prep?.enabled===false||(warming&&(!preparingStages.has(prep.stage)||!!prep.error));
  const ended=phase==='won'||phase==='over',solved=lane.solvedAt!==null;
  const latest=lane.waitingForDetail&&!ended?undefined:lane.guesses.at(-1);
  const watching=!inactive&&!warming&&attentive&&!dozing&&!solved&&!lane.out&&(phase==='ready'||phase==='drawing'&&(!latest||lane.looking||lane.waitingForDetail));
  const thinking=!inactive&&!warming&&!ended&&phase==='drawing'&&(!latest||!!lane.waitingForDetail);
  const phrase=useThought(thinking,lane.key,index),{message,pulse}=useReaction(lane,phase,winner,!inactive,dozing);
  const mood:Mood=inactive?'idle':solved?'happy':watching?'thinking':dozing?'sleepy':ended&&lane.guesses.length?'sad':attentive?'eager':'idle';
  const history=(lane.waitingForDetail&&!ended?lane.guesses:lane.guesses.slice(0,-1)).slice(-5).reverse();
  const offset=index*-230;
  const details=solved?`${(lane.solvedAt!/1000).toFixed(1)}s`:lane.out?lane.out===PAUSED?'paused':'offline':lane.note&&!compact?lane.note==='Took too long'?'slow':lane.note==='No answer'?'stumped':'retrying':null;
  const renderGuess=latest?<Prediction guess={latest} compact={compact}/>:<motion.span className={`col-start-1 row-start-1 block w-full text-left text-ink-4 ${compact?'tx-small font-semibold':'tx-guess'}`} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}>
    {thinking?<AnimatePresence mode="wait" initial={false}><motion.span data-thinking-text={lane.key} key={phrase} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={fade}>{phrase}</motion.span></AnimatePresence>:ended?'no guess':dozing?'dozing':'ready'}
  </motion.span>;
  return <motion.li layout="position" data-racer={lane.key} data-inactive={inactive||undefined} data-correct={isWinner||undefined} data-watching={watching||undefined} className="relative list-none" transition={{duration:.2}}>
    <button type="button" data-looks={lane.looks} className={`lane-card relative block w-full rounded-[20px] text-left transition-[background-color,box-shadow,transform] duration-500 disabled:cursor-default ${compact?'px-2.5 py-2':'px-3.5 py-3'}`} style={{background:solved?'#edf5ff':'var(--card)',boxShadow:isWinner?'0 0 0 2.5px var(--ink), var(--lift-hi)':'var(--lift)'}} disabled={!onOpen||prep?.blocked||(prep?.stage==='Load when needed'&&prep.loadingBlocked)} aria-label={prep?.stage==='Load when needed'?`Load ${racer.short}`:`${racer.label}: open its card`} onClick={event=>onOpen?.(lane.key,event.currentTarget.getBoundingClientRect())}>
      <div className="pal-reaction-slot">{!inactive&&<AnimatePresence initial={false}>{message?<SpokenBubble key={message.id} text={message.text} compact={compact}/>:warming||watching?<ActivityBubble key="activity" color={racer.color} offset={offset}/>:null}</AnimatePresence>}</div>
      <div className={`pal-main flex items-center ${compact?'gap-2':'gap-3'}`}>
        <div className={`pal-avatar shrink-0 relative ${watching?'pal-attentive':''}`} style={{animationDelay:`${offset}ms`}}><Creature k={lane.key} size={compact?34:46} mood={mood} pulse={pulse} crown={isWinner}/></div>
        <div className="pal-name-and-guess min-w-0 flex-1">
          <div className="pal-identity flex items-center gap-1.5"><span className={compact?'tx-small font-semibold text-ink-2':'tx-name'}>{compact?racer.short:racer.label}</span>{!compact&&<span className="tx-small truncate text-ink-3">{racer.lab}</span>}</div>
          <div className={`pal-guesses flex min-w-0 flex-col items-start gap-1.5 ${compact?'mt-0.5':'mt-1'}`}>
            <div className="relative isolate grid min-w-0 w-full overflow-hidden">
              {warming?<div className="bot-warmup" role="status"><span>{prep?.error?'Unable to prepare':preparationNames[prep!.stage]??prep!.stage}</span>{!inactive&&<progress aria-label={`${racer.label} preparation`} value={prep?.percent??0} max={100}/>}<small>{prep?.blocked?'Too large for mobile':prep?.stage==='Load when needed'?prep.loadingBlocked?'Waiting for current model':'Tap to switch':prep?.error?'Open settings to retry':`${prep?.percent??0}%`}</small></div>:latest?.verdict==='correct'?renderGuess:<AnimatePresence mode="wait" initial={false}>{latest?<Prediction key={latest.id} guess={latest} compact={compact}/>:renderGuess}</AnimatePresence>}
            </div>
            {lane.modelError&&<small className="bot-runtime-error" role="status">Couldn’t read this drawing. Try again.</small>}
            {!warming&&!compact&&history.length>0&&<div className="trail-fade flex min-w-0 w-full items-center gap-1.5 overflow-hidden">{history.map(guess=><span key={guess.id} className={`tx-small shrink-0 rounded-full px-2 py-0.5 ${guess.verdict==='close'?'bg-close-soft text-close':'bg-card-2 text-ink-3 line-through decoration-1'}`}>{guess.text}</span>)}</div>}
          </div>
        </div>
        <div className="pal-meta flex shrink-0 flex-col items-end gap-1 self-start pt-0.5">{details&&<span className={solved?`tx-num font-bold ${compact?'tx-small':'tx-name'}`:'tx-label text-ink-3'}>{details}</span>}{!compact&&wins>0&&<span className="tx-small tx-num text-ink-3" title="Wins this session">{wins} {wins===1?'win':'wins'}</span>}</div>
      </div>
    </button>
  </motion.li>;
}

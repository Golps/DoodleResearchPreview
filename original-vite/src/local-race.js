import {useEffect,useRef,useState} from 'react';
import {RACERS} from './game/lib/racers';
import {roundWords} from './round-words';
import {sound} from './game/components/game/sound';
import {pixelsFromSnapshot,rank} from './engine';
import {PROFILES,drawingEvidence,observationGate,updateCandidate,acceptsConfidentWin,judgeGuess,isGenericInkGuess} from './guessing-policy';
import {PRESENTATION,readingMs,freshPresentations,responseDelay} from './presentation';

const fresh=()=>RACERS.map(r=>({key:r.key,looking:false,guesses:[],solvedAt:null,won:false,out:null,note:null,lastLatency:null,looks:0,waitingForDetail:false}));
// Independent arena encoders; the non-arena path supports controlled research fixtures.
export function useLocalRace({pad,engine,vocabulary,model,loaded,recognitionMode='round',arena}){
 const [view,setView]=useState(()=>({lanes:fresh(),target:roundWords[Math.floor(Math.random()*roundWords.length)],startedAt:null,endedAt:null,winner:null,hasInk:false,latency:null,predictions:[],read:0,pace:'balanced',live:true,useReferences:true,predictionMethod:'Word matches',sketchPredictions:[],watchNote:'',error:'',round:0}));
 const current=useRef(view);current.current=view;
 const intern=useRef({epoch:0,revision:0,lastRevision:-1,firstInkAt:null,busy:false,lastAt:0,candidates:[],confirm:false,seq:0,timers:new Set(),lanes:fresh(),presentations:freshPresentations(RACERS.length),lastSpokeAt:-Infinity,observations:[]});
 const deps=useRef({pad,engine,vocabulary,model,loaded,recognitionMode,arena});deps.current={pad,engine,vocabulary,model,loaded,recognitionMode,arena};
 function patch(change){current.current={...current.current,...change};setView(current.current);}
 function publish(){patch({lanes:intern.current.lanes.map(l=>({...l,guesses:l.guesses.map(g=>({...g}))}))});}
 function cancel(){for(const t of intern.current.timers)clearTimeout(t);intern.current.timers.clear();}
 function after(ms,epoch,fn){const t=setTimeout(()=>{intern.current.timers.delete(t);if(intern.current.epoch===epoch)fn();},ms);intern.current.timers.add(t);return t;}
 function clearTimer(t){if(t==null)return;clearTimeout(t);intern.current.timers.delete(t);}
 function resetPresentation(){const r=intern.current;r.presentations=freshPresentations(RACERS.length);r.lastSpokeAt=-Infinity;r.lanes.forEach((lane,i)=>{lane.looking=false;if(lane.guesses.length){r.presentations[i].shownAt=performance.now();const latest=lane.guesses.at(-1);if(latest.verdict==='pending')latest.verdict=judgeGuess(latest.text,current.current.target);}});}
 function queueGuess(index,prediction,latency,epoch,profile){
  const r=intern.current,lane=r.lanes[index],p=r.presentations[index],now=performance.now();
  // A real correct answer may interrupt a reading beat. Never make the artist
  // wait for a queue or keep drawing after a matching answer is available.
  if(judgeGuess(prediction.label,current.current.target)==='correct'){
   const wait=Math.max(0,(r.firstInkAt??now)+profile.firstLookMs-now);
   if(wait===0)awardWin(index,prediction,now,latency);
   else after(wait,epoch,()=>awardWin(index,prediction,performance.now(),latency));
   return;
  }
  if(lane.guesses.at(-1)?.text===prediction.label){
   p.pending=null;clearTimer(p.revealTimer);clearTimer(p.thinkTimer);p.revealTimer=p.thinkTimer=null;p.thinkAt=null;
   if(lane.looking||lane.waitingForDetail){lane.looking=false;lane.waitingForDetail=false;publish();}return;
  }
  // One replaceable slot per pal: fresh inference replaces unseen results.
  p.pending={prediction,latency};
  if(p.revealTimer!=null)return;
  const holdUntil=p.shownAt==null?0:p.shownAt+PRESENTATION.minGuessMs;
  const thinkAt=p.shownAt==null?(p.thinkAt??now):Math.max(now,holdUntil-PRESENTATION.thinkingMs);
  p.thinkAt=thinkAt;
  if(p.thinkTimer==null&&!lane.looking)p.thinkTimer=after(thinkAt-now,epoch,()=>{p.thinkTimer=null;lane.looking=true;publish();});
  const reveal=()=>{
   p.revealTimer=null;
   if(!p.pending||current.current.endedAt!=null)return;
   const gap=PRESENTATION.betweenPalsMs-(performance.now()-r.lastSpokeAt);
   if(gap>0){p.revealTimer=after(gap,epoch,reveal);return;}
   const {prediction,latency}=p.pending;p.pending=null;p.thinkAt=null;
   clearTimer(p.thinkTimer);p.thinkTimer=null;
   const at=performance.now();r.lastSpokeAt=at;p.shownAt=at;lane.looking=false;lane.waitingForDetail=false;lane.lastLatency=latency;lane.looks++;
   const guess={id:++r.seq,text:prediction.label,score:prediction.score,verdict:'pending',at:at-(current.current.startedAt??at)};
   lane.guesses=[...lane.guesses,guess].slice(-8);sound.tick(index);publish();
   after(readingMs(guess.text),epoch,()=>{guess.verdict=judgeGuess(guess.text,current.current.target);if(guess.verdict==='close')sound.close();publish();});
  };
  const at=Math.max(now,thinkAt+PRESENTATION.thinkingMs,holdUntil,(r.firstInkAt??now)+profile.firstLookMs)+responseDelay();
  p.revealTimer=after(at-now,epoch,reveal);
 }
 function awardWin(index,prediction,at,latency){
  const r=intern.current,s=current.current;
  if(s.endedAt!=null||s.startedAt==null)return;
    const lane=r.lanes[index];
    // Appending ink doesn't invalidate a just-observed doodle. Erasing, undoing,
    // changing target/model and starting another round invalidate the epoch.
    r.epoch++;cancel();r.lanes.forEach(l=>l.looking=false);
    lane.waitingForDetail=false;lane.lastLatency=latency;lane.looks++;lane.won=true;lane.solvedAt=at-current.current.startedAt;
    let guess=lane.guesses.at(-1);
    if(guess?.text!==prediction.label){guess={id:++r.seq,text:prediction.label,score:prediction.score,at:lane.solvedAt};lane.guesses=[...lane.guesses,guess].slice(-8);}
    guess.verdict='correct';publish();
    patch({winner:lane.key,endedAt:lane.solvedAt,watchNote:lane.key+' got it!'});
    sound.win(index);sound.sparkle();
 }
 function stopRound(){const r=intern.current;r.epoch++;cancel();r.lanes.forEach(l=>l.looking=false);publish();patch({endedAt:60000});}
 async function look(manual=false){
  const r=intern.current,s=current.current,{pad,engine,vocabulary,model,loaded}=deps.current;
  if(r.busy||!loaded||s.endedAt!=null||!pad.current?.ink()||!vocabulary.current)return;
  const profile={...PROFILES[s.pace],...model.winThresholds?.[s.pace]},now=performance.now(),evidence=drawingEvidence(pad.current.strokes()),age=now-(r.firstInkAt??now),gate=observationGate(evidence,age,{...profile,firstLookMs:350,minInk:90});
  if(!manual&&!s.live&&evidence.drawing){patch({watchNote:'Lift your finger to let the pals guess.'});return;}
  if(!manual&&!gate.ready){patch({watchNote:gate.reason});return;}
  const snapshot=pad.current.snapshotPixels?.(model.size)??pad.current.snapshot(model.size);if(!snapshot)return;
  const epoch=r.epoch,revision=r.revision,begin=performance.now();r.busy=true;r.lastAt=begin;r.lastRevision=revision;r.confirm=false;
  // First looks begin at different times; subsequent thinking belongs to the
  // presentation clock, rather than flickering on every fast inference pass.
  r.lanes.forEach((lane,i)=>{const a=deps.current.arena,scope=deps.current.recognitionMode==='round'?'rounds':'all';if(a&&!a.canInfer(RACERS[i].modelKey,scope)){lane.looking=false;return;}const p=r.presentations[i];if(!lane.guesses.length&&p.thinkAt==null){p.thinkAt=begin+p.initialLag;p.thinkTimer=after(p.thinkAt-begin,epoch,()=>{p.thinkTimer=null;lane.looking=true;publish();});}});
  try{
   if(deps.current.arena){
    const arena=deps.current.arena,scope=deps.current.recognitionMode==='round'?'rounds':'all';
    await arena.infer(snapshot,{scope,useReferences:s.useReferences,snapshotForSize:size=>size===snapshot.width?snapshot:(pad.current.snapshotPixels?.(size)||snapshot),valid:()=>epoch===r.epoch&&current.current.endedAt==null,onResult:(key,result,latency)=>{
     const i=RACERS.findIndex(x=>x.modelKey===key),head=result.ranked[0];if(i<0||!head.length)return;
     const observed=performance.now();r.observations.push({model:key,matchingMethod:result.method,at:observed-(current.current.startedAt??observed),revision,latency,top5:head.slice(0,5)});
     if(key===arena.inspectKey)patch({latency,predictions:head.slice(0,5),predictionMethod:result.method,read:current.current.read+1});
     r.candidates[i]=updateCandidate(r.candidates[i],head,observed,profile);
     const candidate=r.candidates[i];if(candidate&&candidate.reads<profile.stableReads)r.confirm=true;
     if(candidate&&acceptsConfidentWin(candidate,current.current.target,evidence,observed-(r.firstInkAt??begin),profile)){awardWin(i,head[0],observed,latency);return;}
     if(!observationGate(evidence,observed-(r.firstInkAt??begin),{...profile,firstLookMs:0,minInk:90}).ready)return;
     const latest=r.lanes[i].guesses.at(-1),correct=judgeGuess(head[0].label,current.current.target)==='correct';
     if(evidence.drawing&&!correct&&(isGenericInkGuess(head[0].label)||(latest?.text===head[0].label&&latest.verdict==='wrong'))){const lane=r.lanes[i];if(!lane.waitingForDetail){lane.waitingForDetail=true;lane.looking=true;publish();}return;}
     const prediction=!evidence.drawing&&!correct&&isGenericInkGuess(head[0].label)?head.find(p=>!isGenericInkGuess(p.label))||head[0]:head[0];
     queueGuess(i,prediction,latency,epoch,profile);
    }});if(epoch===r.epoch)patch({watchNote:''});return;
   }
   const pixels=await pixelsFromSnapshot(snapshot,model);if(epoch!==r.epoch)return;patch({watchNote:'Looking at your drawing…'});const vector=await engine.current.ask('infer',{pixels,scope:deps.current.recognitionMode==='round'?'rounds':'all',useReferences:s.useReferences});
   if(epoch!==r.epoch||current.current.endedAt!=null)return;
   const observed=performance.now(),ranked=rank(vector,vocabulary.current),latency=observed-begin;
   patch({watchNote:'',latency,predictions:ranked.slice(0,5),predictionMethod:vector.method||'Word matches',sketchPredictions:vector.referenceTop?.slice(0,5)||[],read:current.current.read+1});
   r.observations.push({at:observed-(current.current.startedAt??observed),revision,latency,top5:ranked.slice(0,5)});
   // Every real vision result can settle the round immediately. Presentation
   // beats only stagger provisional guesses; they never delay a qualified win.
   const heads=r.lanes.map((_,i)=>rank(vector,vocabulary.current,vocabulary.current.banks?i:null));r.observations.at(-1).botTop5=heads.map(head=>head.slice(0,5));
   heads.forEach((head,i)=>{
    r.candidates[i]=updateCandidate(r.candidates[i],head,observed,profile);
    const c=r.candidates[i];
    if(c&&(c.reads<profile.stableReads||c.lastAt-c.firstAt<profile.stabilityMs))r.confirm=true;
   });
   const winningIndex=heads.findIndex((head,i)=>head[0]?.label===s.target&&acceptsConfidentWin(r.candidates[i],s.target,evidence,observed-(r.firstInkAt??begin),profile));
   if(winningIndex>=0){awardWin(winningIndex,heads[winningIndex][0],observed,latency);return;}
   if(!observationGate(evidence,observed-(r.firstInkAt??begin),{...profile,firstLookMs:0,minInk:90}).ready)return;
   heads.forEach((head,i)=>{
    if(epoch!==r.epoch)return;
    const lane=r.lanes[i];
     // Guesses come from this prompt's real predictions. The target is never an input.
     const uncertain=head[0].score-(head[1]?.score??0)<.035;
     const near=head.slice(0,3).filter(p=>head[0].score-p.score<.025);
     const unseen=near.filter(p=>!lane.guesses.some(g=>g.text===p.label));
     const prediction=uncertain?(unseen[(i+current.current.round)%Math.max(1,unseen.length)]||head[0]):head[0];
     queueGuess(i,prediction,latency,epoch,profile);
   });
  }catch(e){if(epoch===r.epoch){r.epoch++;cancel();resetPresentation();publish();patch({error:e.message,watchNote:''});}}
  finally{r.busy=false;}
 }
 useEffect(()=>{intern.current.confirm=true;},[arena?.signature]);
 useEffect(()=>{
  const timer=setInterval(()=>{
   const r=intern.current,s=current.current,now=performance.now();
   if(s.target&&s.startedAt!=null&&s.endedAt==null&&now-s.startedAt>=60000){stopRound();return;}
   if(s.endedAt!=null||!s.hasInk||s.error||r.busy||!deps.current.loaded)return;
   const profile=PROFILES[s.pace],gap=r.confirm?Math.min(profile.gapMs,profile.stabilityMs):profile.gapMs;
   if(now-r.lastAt<gap)return;
   if(r.revision===r.lastRevision&&!r.confirm)return;
   look(false);
  },120);return()=>{clearInterval(timer);intern.current.epoch++;cancel();};
 },[]);
 function reset(target=current.current.target){
  deps.current.arena?.clearPredictions?.();
  const r=intern.current;r.epoch++;cancel();r.revision++;r.lastRevision=-1;r.firstInkAt=null;r.lastAt=0;r.candidates=[];r.confirm=false;r.lanes=fresh();resetPresentation();r.observations=[];
  patch({target,startedAt:null,endedAt:null,winner:null,hasInk:false,latency:null,predictions:[],read:0,watchNote:'',error:'',round:current.current.round+1,lanes:fresh()});pad.current?.clear();
 }
 function clearDrawing(){
  deps.current.arena?.clearPredictions?.();
  if(current.current.endedAt!=null)return;
  const r=intern.current;r.epoch++;cancel();r.revision++;r.lastRevision=-1;r.candidates=[];r.confirm=false;r.lanes=fresh();resetPresentation();r.observations=[];pad.current?.clear();patch({hasInk:false,predictions:[],sketchPredictions:[],watchNote:'',error:'',lanes:fresh()});
 }
 function onChange(){const r=intern.current,ink=pad.current?.ink()>0;r.revision++;if(!ink){r.epoch++;cancel();r.candidates=[];r.lanes=fresh();resetPresentation();r.lastRevision=-1;publish();patch({predictions:[],sketchPredictions:[],watchNote:''});}if(ink!==current.current.hasInk)patch({hasInk:ink});}
 function start(){sound.unlock();const now=performance.now();if(intern.current.firstInkAt==null)intern.current.firstInkAt=now;if(current.current.startedAt==null)patch({startedAt:now});}
 function undo(){deps.current.arena?.clearPredictions?.();const r=intern.current;r.epoch++;cancel();r.candidates=[];resetPresentation();publish();pad.current?.undo();}
 function configure(change){intern.current.epoch++;cancel();intern.current.candidates=[];intern.current.confirm=true;resetPresentation();publish();patch(change);}
 return {...view,clearDrawing,giveUp:()=>{if(current.current.startedAt!=null){intern.current.epoch++;cancel();intern.current.lanes.forEach(l=>l.looking=false);publish();patch({endedAt:performance.now()-current.current.startedAt});}},reset,start,onChange,undo,look,configure,evaluation:()=>({observations:intern.current.observations,lanes:intern.current.lanes,target:current.current.target,model:arena?'five distinct MobileCLIP2 encoders':model.model,sha256:model.sha256,backend:loaded?.backend,thresholds:'provisional',guessingProfile:current.current.pace})};
}

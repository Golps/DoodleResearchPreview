import {ArenaBoot} from './game/ArenaBoot';
import {useArena} from './use-arena';
import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AnimatePresence,motion,MotionConfig} from 'motion/react';
import {IconArrowBackUp,IconTrash,IconFlag,IconDice5,IconX,IconSettings} from '@tabler/icons-react';
import './game/base.css';
import './game/local.css';
import {Table} from './game/components/game/Table';
import {ThemeToggle} from './game/components/game/ThemeToggle';
import {Sketchpad} from './game/components/game/Sketchpad';
import {Clock} from './game/components/game/Clock';
import {Burst} from './game/components/game/Burst';
import {FieldHead,FieldList} from './game/components/game/Field';
import {Word,StreakChip} from './game/components/game/Word';
import {Lineup,Stamp,ResultBar} from './game/components/game/Overlays';
import {Dock,DockItem,SoundToggle,BoardButton} from './game/components/game/Nav';
import {Creature} from './game/components/game/Creature';
import {sound} from './game/components/game/sound';
import {RACERS,RACER_BY_KEY} from './game/lib/racers';
import {ModelCard} from './game/components/game/ModelCard';
import {roundWords} from './round-words';
import {concepts} from './vocabulary';
import {MODELS} from './engine';
import {Settings,TargetPicker} from './game/Settings';
import {useLocalRace} from './local-race';
const spring={type:'spring',stiffness:480,damping:34};
const storeGet=(store,key)=>{try{return store.getItem(key);}catch{return null;}};
const storeSet=(store,key,value)=>{try{store.setItem(key,value);}catch{}};
function readStats(){try{return JSON.parse(localStorage.getItem('doodle:arena-results')||'[]');}catch{return [];}}
function Sheet({title,onClose,children}){
 const close=useRef();
 useEffect(()=>{const previous=document.activeElement;(document.querySelector('[role="dialog"] input:not([type="checkbox"])')||close.current)?.focus();const before=document.body.style.overflow;document.body.style.overflow='hidden';const key=e=>{if(e.key==='Escape')onClose();if(e.key==='Tab'){const els=[...document.querySelectorAll('[role="dialog"] button,[role="dialog"] a,[role="dialog"] select,[role="dialog"] input,[role="dialog"] summary')].filter(x=>!x.disabled);if(e.shiftKey&&document.activeElement===els[0]){e.preventDefault();els.at(-1)?.focus();}else if(!e.shiftKey&&document.activeElement===els.at(-1)){e.preventDefault();els[0]?.focus();}}};window.addEventListener('keydown',key);return()=>{document.body.style.overflow=before;window.removeEventListener('keydown',key);previous?.focus();};},[]);
 return <motion.div className="sheet-backdrop" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onPointerDown={e=>{if(e.target===e.currentTarget)onClose();}}><motion.section role="dialog" aria-modal="true" aria-label={title} initial={{y:24,scale:.94}} animate={{y:0,scale:1}} exit={{y:24,scale:.94}} transition={spring} className="local-sheet"><div className="flex justify-between items-center gap-3 mb-5"><h2 className="tx-display">{title}</h2><button ref={close} className="pill pill-ghost pill-icon" aria-label="Close dialog" onClick={onClose}><IconX size={20}/></button></div>{children}</motion.section></motion.div>;
}
function App(){
 const dozing=false;
 const pad=useRef(null),arena=useArena(),engine=arena.engineRef,vocabulary=arena.vocabRef;
 const modelKey=arena.inspectKey,model=MODELS[modelKey],loaded=Object.values(arena.entries).find(x=>x.ready)||null,error='',loadMs=arena.entries[modelKey]?.loadMs;
 const [entered,setEntered]=useState(false),[panel,setPanel]=useState(null),[card,setCard]=useState(null),[demo,setDemo]=useState(false),[stats,setStats]=useState(readStats),[mode,setMode]=useState('round');
 const race=useLocalRace({pad,engine,vocabulary,model,loaded,recognitionMode:mode,arena});
 const ended=race.endedAt!=null,phase=!loaded||!entered?'loading':race.winner?'won':ended?'over':(race.hasInk||race.startedAt!=null)?'drawing':'ready',winnerRacer=RACER_BY_KEY[race.winner],wins=Object.fromEntries(RACERS.map(r=>[r.key,stats.filter(s=>s.winner===r.key).length]));
 useEffect(()=>{
  if(!ended)return;
  const row={winner:race.winner,word:race.target,ms:race.endedAt,model:'mobileclip2-arena-v1',participants:Object.entries(arena.entries).filter(([,e])=>e.ready).map(([key])=>key),date:new Date().toISOString()};setStats(before=>{const next=[...before,row].slice(-100);storeSet(localStorage,'doodle:arena-results',JSON.stringify(next));queueMicrotask(()=>window.dispatchEvent(new Event('doodle:stats')));return next;});
 },[ended]);
 useEffect(()=>{const onKey=e=>{if(panel||card||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))return;if(e.key==='Enter'&&ended){e.preventDefault();next();}if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(!ended)race.undo();}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);});
 function next(){if(mode==='free'){race.reset('');setPanel(null);}else{const pool=roundWords.filter(x=>x!==race.target);race.reset(pool[Math.floor(Math.random()*pool.length)]);setMode('round');}sound.pick();}
 function freePlay(){arena.ensureAll();setMode('free');race.reset('');setPanel(null);sound.pick();}

 function wordRounds(){setMode('round');const pool=roundWords.filter(x=>x!==race.target);race.reset(pool[Math.floor(Math.random()*pool.length)]);sound.pick();}
 function chooseTarget(target){arena.ensureAll();setMode('free');race.reset(target);setPanel(null);sound.pick();}
 function changeModel(key){arena.setInspectKey(key);}
 function begin(){setDemo(false);storeSet(sessionStorage,'doodle:seen','1');race.start();}
 function saveEvaluation(){const report={...race.evaluation(),inferenceLatencyMs:arena.entries[modelKey].lastLatency,loadMs,finished:ended,snapshot:pad.current?.snapshot(512),strokes:pad.current?.strokes(),models:Object.fromEntries(Object.entries(MODELS).map(([key,m])=>[key,{imageSha256:m.sha256,size:m.size,mean:m.mean,std:m.std,matchingMethod:arena.entries[key].predictionMethod,vocabularySha256:vocabulary.current[key]?.[mode==='free'?'all':'rounds']?.binarySha256,backend:arena.entries[key].backend}]))};const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='doodle-evaluation.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

 const securePreview=location.protocol==='http:'&&location.port==='5173'&&!window.isSecureContext?(()=>{const u=new URL(location.href);u.protocol='https:';u.port='5443';return u.href;})():null;
 const streak=(()=>{let n=0;for(const r of [...stats].reverse()){if(!r.winner)break;n++;}return n;})();
 return <MotionConfig reducedMotion="user"><Table onHome={()=>{setPanel(null);setCard(null);wordRounds();}}
  nav={<Dock><DockItem id="rounds" aria-pressed={mode!=='free'} onClick={wordRounds}><IconDice5 size={17}/><span>Rounds</span></DockItem><DockItem id="free" aria-pressed={mode==='free'} onClick={freePlay}><span>Free Play</span></DockItem><BoardButton onClick={()=>setPanel('stats')}/><SoundToggle inDock/><ThemeToggle/><DockItem id="models" icon aria-label="Game settings" onClick={()=>setPanel('models')}><IconSettings size={19}/></DockItem></Dock>}
  word={<div className={"word-heading flex items-end justify-between gap-4 "+(mode==='free'&&!race.target?'word-picking':'')}><div className={'min-w-0 '+(race.winner?'target-correct':'')}><div className="flex items-center gap-2"><p className="round-caption">{mode==='free'?'Your chosen word':mode==='daily'?'Today’s word to draw':'Your word to draw'}</p><StreakChip n={streak} title="Doodles in a row that got guessed"/></div><div className={'min-h-[3.25rem] pb-1 '+(race.target.length>13?'long-word':'')}><Word word={race.target||'Your turn'}/></div></div><div className="word-clock shrink-0 pb-1 min-w-[88px] flex justify-end"><AnimatePresence mode="popLayout" initial={false}><motion.div key={race.startedAt==null?'ready':'clock'} initial={{opacity:0,scale:.8}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:.8}} transition={spring}>{race.startedAt==null?<button className="pill pill-ghost" onClick={mode==='free'?freePlay:next}><IconDice5 size={17}/><span className="hidden sm:inline">{mode==='free'?'Pick word':'New word'}</span></button>:race.target?<Clock startedAt={race.startedAt} endedAt={race.endedAt}/>:<span className="pill pill-ghost tx-small">Free draw</span>}</motion.div></AnimatePresence></div>{mode==='free'&&!race.target&&<div className="free-inline"><TargetPicker inline buttonLabel="Next" onChoose={chooseTarget}/></div>}</div>}
  paper={<motion.div className={'paper relative overflow-hidden rounded-[28px] bg-white '+(race.winner?'paper-correct':'')} animate={race.winner?{scale:[1,.985,1]}:{scale:1}} transition={{duration:.35,delay:.32}}>
   <Sketchpad ref={pad} locked={ended||!!error||!loaded||!entered||!race.target} onStrokeStart={begin} onChange={race.onChange}/>
   <AnimatePresence>{entered&&loaded&&race.target&&race.startedAt==null&&!race.hasInk&&!ended?<Lineup dozing={dozing} demo={demo} onDemoDone={()=>{setDemo(false);storeSet(sessionStorage,'doodle:seen','1');}}/>:null}</AnimatePresence>
   {entered&&loaded&&!race.target&&!ended&&<div className="free-prompt"><p>Choose a word above, then select Next.</p></div>}
   <AnimatePresence>{!entered&&<ArenaBoot arena={arena} securePreview={securePreview} onStart={()=>{sound.unlock();setEntered(true);}}/>}</AnimatePresence>
   <AnimatePresence>{race.winner?<Stamp k={race.winner} ms={race.endedAt}/>:null}</AnimatePresence>
   <AnimatePresence>{ended?<ResultBar winner={race.winner} title={race.winner?winnerRacer.short+' guessed '+race.target+'!':'Nobody got '+race.target} notes={[<span key="time">{race.winner?(race.endedAt/1000).toFixed(1)+'s · round complete':'Try bolder shapes'}</span>]} primary={{label:'Next',long:mode==='free'?'drawing':'word',onClick:next}} tint={race.winner?'#eef6ff':'#fff'} delay={race.winner?0.6:0.15}/>:null}</AnimatePresence>
   {race.winner&&<Burst seed={race.round} color={winnerRacer.color}/>}
  </motion.div>}
  below={<div className="flex min-h-10 items-center justify-between"><div className="flex items-center gap-2"><button className="pill pill-ghost" aria-label="Undo last stroke" onClick={race.undo} disabled={ended||!race.hasInk} title="Undo (⌘Z)"><IconArrowBackUp size={17}/><span className="hidden sm:inline">Undo</span></button><button className="pill pill-ghost" aria-label="Clear" onClick={race.clearDrawing} disabled={ended||!race.hasInk}><IconTrash size={17}/><span className="hidden sm:inline">Clear</span></button></div>{phase==='drawing'?<button className="pill pill-ghost" onClick={race.giveUp}><IconFlag size={17}/>Give up</button>:ended?<button className="pill pill-ghost" onClick={next}>Next {mode==='free'?'drawing':'word'} →</button>:<span className="tx-small text-ink-3">{race.target?'60 seconds. Make your mark.':'Choose your word to begin.'}</span>}</div>}
  field={<><div className="arena-field"><FieldList attentive={!race.error&&!error&&!!loaded} lanes={race.lanes.map(l=>{const key=RACER_BY_KEY[l.key].modelKey,e=arena.entries[key],waitingWords=mode==='free'&&!e.wordsReady;return {...l,preparation:{...e,enabled:!arena.manualLoading||arena.mobileActiveKey===key,loadingBlocked:!!arena.loadingKey&&arena.loadingKey!==key,error:e.error||e.wordError,ready:e.ready&&!waitingWords,stage:e.ready&&waitingWords?'Loading words':e.stage},modelError:e.inferenceError||e.wordError};})} phase={phase} winner={race.winner} wins={wins} dozing={dozing} onOpen={(k,from)=>{const key=RACER_BY_KEY[k].modelKey;if(arena.entries[key].blocked)return;if(arena.manualLoading&&!arena.entries[key].ready){race.reset(race.target);arena.retry(key);return;}setCard({k,from});}}/></div>{race.error&&<p role="alert" className="tx-small mt-3 text-bad">{race.error}</p>}</>}
  fieldFoot={<>{securePreview&&<p className="tx-small px-1 text-ink-2">For faster guesses, <a className="underline" href={securePreview}>open the secure preview</a>.</p>}<p id="status" className="tx-small px-1 text-ink-2" role="status">{error?'Model unavailable':!loaded?'Loading '+model.label+'…':race.winner?winnerRacer.short+' guessed it. Round complete!':race.watchNote||''}</p><span id="model-state" className="sr-only">{loaded?'Ready':error?'Unavailable':'Loading'}</span><span id="latency" className="sr-only">{race.latency==null?'—':Math.round(race.latency)+' ms'}</span></>}
 >
  <AnimatePresence>{panel&&<Sheet title={panel==='stats'?'Your table':'Settings'} onClose={()=>setPanel(null)}>{panel==='stats'?<><p className="tx-small text-ink-2 mb-4">Your last {stats.length} rounds, saved in this browser.</p><ul className="space-y-2">{[...RACERS].sort((a,b)=>wins[b.key]-wins[a.key]).map((r,i)=><li className="flex items-center gap-3 rounded-2xl bg-white/60 p-3" key={r.key}><span className="tx-num text-ink-3 w-4">{i+1}</span><Creature k={r.key} size={35}/><strong className="flex-1">{r.label}</strong><span className="tx-num">{wins[r.key]} wins</span></li>)}</ul></>:<Settings arena={arena} modelKey={modelKey} onModel={changeModel} loaded={loaded} loadMs={loadMs} latency={race.latency} race={race} onTarget={chooseTarget} onEvaluate={saveEvaluation} onClose={()=>setPanel(null)}/>}</Sheet>}</AnimatePresence>
  <ModelCard target={card} onClose={()=>setCard(null)} modelLabel={card?MODELS[RACER_BY_KEY[card.k].modelKey].label:model.label}/>
  <p className="sr-only" aria-live="polite">{ended?(race.winner?winnerRacer.label+' guessed '+race.target:'Time is up. Nobody guessed '+race.target):''}</p>
 </Table></MotionConfig>;
}
createRoot(document.getElementById('app')).render(<App/>);

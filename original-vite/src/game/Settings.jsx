import React,{useState,useId} from 'react';
import {IconCheck,IconCpu,IconArrowRight,IconSearch,IconChevronRight} from '@tabler/icons-react';
import {MODELS} from '../engine';
import {Disclosure} from './components/game/Disclosure';
import {PROFILES} from '../guessing-policy';
import {concepts} from '../vocabulary';
import {SoundControls} from './components/game/SoundControls';

import {normalizeWord as normalize,canonicalWord,wordAliases} from '../word-matching';
export function matchTarget(value){const text=canonicalWord(value);return concepts.find(c=>c===text)||null;}

export function TargetPicker({target='',onChoose,buttonLabel='Let’s draw',testing=false,inline=false}){
 const [value,setValue]=useState(target),[focused,setFocused]=useState(false),[active,setActive]=useState(-1),inputId=useId(),helpId=useId(),listId=useId(),match=matchTarget(value);
 const search=normalize(value),suggestions=search?[...new Set([...concepts.filter(c=>c.includes(search)),...Object.entries(wordAliases).filter(([alias])=>alias.includes(search)).map(([,word])=>word)])].sort((a,b)=>Number(b.startsWith(search))-Number(a.startsWith(search))).slice(0,5):[],open=focused&&!!search&&!match&&suggestions.length>0;
 const choose=word=>{setValue(word);setActive(-1);setFocused(false);};
 return <form className={'target-picker '+(inline?'target-picker-inline':'')} onSubmit={e=>{e.preventDefault();if(match)onChoose(match);}}>
  <label htmlFor={inputId} className="settings-label">{testing?'Choose a test target':'What would you like to draw?'}</label>
  <div className="target-input-wrap"><IconSearch size={20}/><input id={inputId} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId} aria-activedescendant={open&&active>=0?listId+'-'+active:undefined} aria-describedby={helpId} autoFocus={inline} enterKeyHint="next" autoComplete="off" placeholder={inline?'Type a word…':'Type a word to draw…'} value={value} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} onChange={e=>{setValue(e.target.value);setActive(-1);setFocused(true);}} onKeyDown={e=>{if(e.key==='Escape'){if(open)e.stopPropagation();setFocused(false);setActive(-1);}if(open&&(e.key==='ArrowDown'||e.key==='ArrowUp')){e.preventDefault();setActive(i=>e.key==='ArrowDown'?Math.min(i+1,suggestions.length-1):Math.max(i-1,0));}if(open&&e.key==='Enter'&&active>=0){e.preventDefault();choose(suggestions[active]);}}}/>
   {open&&<div id={listId} className="word-completions" role="listbox" aria-label="Matching words">{suggestions.map((word,i)=><button type="button" role="option" aria-selected={active===i} id={listId+'-'+i} key={word} tabIndex={-1} onPointerDown={e=>{e.preventDefault();choose(word);}} onClick={()=>choose(word)}>{word}</button>)}</div>}
  </div>
  <p id={helpId} className="settings-help">{search&&!match?'Choose a matching word or keep typing.':inline?'Choose your word, then select Next.':'Used only to check the answer.'}</p>
  {search&&!suggestions.length&&!match&&<p className="target-unsupported" role="status">That word isn’t available yet. Try another word.</p>}
  {match&&search!==match&&<p className="settings-help">We’ll match “{value.trim()}” to “{match}”.</p>}
  <button className="settings-primary" type="submit" disabled={!match}>{buttonLabel}{!inline&&<IconArrowRight size={18}/>}</button>
 </form>;
}

const paceNotes={quick:'Earlier guesses as soon as a shape emerges.',balanced:'A short look before speaking. Exact guesses always count.',cautious:'A longer look before the first guess.'};

export function Settings({arena,modelKey,onModel,loaded,loadMs,latency,race,onTarget,onEvaluate,onClose}){
 const [tab,setTab]=useState('play'),[captured,setCaptured]=useState(()=>arena.entries);
 const result=captured[modelKey]||{},shown=result.predictions||[];
 const model=MODELS[modelKey],info=arena.entries[modelKey],predictions=info.predictions||[],keys=Object.keys(MODELS);const preparation=info.stage==='Downloading'?'Loading':info.stage==='Waiting'?'Waiting to load':info.stage;
 return <>

  <div className="settings-tabs" role="tablist" aria-label="Settings sections">{[['play','Playing'],['testing','Testing'],['about','About']].map(([key,label])=><button key={key} id={'tab-'+key} role="tab" aria-selected={tab===key} aria-controls={'panel-'+key} onClick={()=>setTab(key)}>{label}</button>)}</div>
  <div key={tab} role="tabpanel" id={'panel-'+tab} aria-labelledby={'tab-'+tab} className="settings-content">
   {tab==='play'&&<>
    <section className="settings-section"><h3>Guessing pace</h3><p className="settings-help">Set how long the pals watch before speaking.</p><div className="pace-rows" role="radiogroup" aria-label="Guessing pace">{Object.entries(PROFILES).map(([key,p])=><label className="pace-row" key={key}><input type="radio" name="guess-pace" checked={race.pace===key} onChange={()=>race.configure({pace:key})}/><span><strong>{p.label}</strong><small>{paceNotes[key]}</small></span></label>)}</div><p className="settings-help pace-note">{paceNotes[race.pace]}</p></section>
    <label className="settings-toggle"><span><strong>Guess while I draw</strong><small>They can win before you lift your finger.</small></span><input type="checkbox" role="switch" checked={race.live} onChange={e=>race.configure({live:e.target.checked})}/></label>
    <SoundControls/>


    <button className="settings-primary" onClick={onClose}>Back to drawing<IconArrowRight size={18}/></button>
   </>}
   {tab==='about'&&<section className="settings-section about-preview"><h3>Drawing as a recognition benchmark</h3><p>This research preview compares five Apple MobileCLIP2 vision–language models through a Pictionary-style drawing task.</p><p>Doodles offer a different visual challenge from photographs: sparse lines, abstraction, and incomplete shapes. Each bot independently matches the evolving drawing against the same set of candidate words, allowing us to explore recognition accuracy, response time, and the tradeoffs between model sizes.</p><h3>Why explore this?</h3><p>Potential applications include sketch-based search, interactive learning tools, and creative interfaces that respond to simple drawings. This preview is exploratory; game results do not establish performance in those applications.</p><h3>Memory (RAM) limits</h3><p>Model files are compressed for storage, but recognition also needs working memory. Larger models can use substantially more RAM than their file size suggests. Loading several models on desktop can use several gigabytes.</p><p>Safari may reload or close the page when a device runs short of memory. Mobile keeps one model active at a time: tapping another bot releases the previous model before loading its replacement. Larger models may still exceed a phone’s limits on their own. S4 is currently desktop-only because it repeatedly reloads Safari on the tested phone.</p><p>S0 is the recommended starting point on mobile. Available memory also depends on other apps and tabs, so compatibility and stability vary by device. If a larger model causes a reload, return to S0.</p><h3>Built on Apple’s research</h3><p>This experiment is made possible by Apple’s publicly released MobileCLIP2 models. Their image encoders run locally in your browser; drawings are not sent to an inference service. These are vision–language models, rather than Apple’s Foundation Models framework.</p><p>S0 optionally uses an additional doodle-trained recognition assist in rounds. Turn it off in Testing for a comparison without that assistance. Animated expressions and thinking phrases are presentation, not a view into internal reasoning.</p><p>This is an independent research preview, not an Apple product or endorsement. Model use is subject to <a href={import.meta.env.BASE_URL + 'licenses/Apple-AMLR.txt'} target="_blank" rel="noreferrer">Apple’s research model license</a>, which excludes product development.</p></section>}
   {tab==='testing'&&<>
    <label className="settings-toggle"><span><strong>S0 doodle assist</strong><small>Helps S0 recognize familiar drawings in rounds. Turn off to compare the Apple models without this extra help. Free Play is unchanged.</small></span><input type="checkbox" role="switch" checked={race.useReferences} onChange={e=>race.configure({useReferences:e.target.checked})}/></label>
    <section className="model-inspector"><h3>What the bots see</h3><p className="settings-help">Choose a bot to see the exact drawing it checked and its closest matches. This view stays still while you compare. These are matches, not a record of its thoughts.</p><button className="pill" onClick={()=>setCaptured({...arena.entries})}>Show latest results</button>
     <div className="model-result-tabs" role="tablist" aria-label="Choose a bot">{keys.map(key=><button id={'model-tab-'+key} key={key} role="tab" aria-selected={key===modelKey} aria-controls={'model-result-'+key} tabIndex={key===modelKey?0:-1} onClick={()=>onModel(key)} onKeyDown={e=>{let index=keys.indexOf(key);if(e.key==='ArrowRight')index=(index+1)%keys.length;else if(e.key==='ArrowLeft')index=(index+keys.length-1)%keys.length;else if(e.key==='Home')index=0;else if(e.key==='End')index=keys.length-1;else return;e.preventDefault();onModel(keys[index]);document.getElementById('model-tab-'+keys[index])?.focus();}}>{key.toUpperCase()}</button>)}</div>
     <div role="tabpanel" id={'model-result-'+modelKey} aria-labelledby={'model-tab-'+modelKey} className="model-result-panel">
      <div className="model-result-heading"><strong>MobileCLIP2 {modelKey.toUpperCase()}</strong><span>{info.ready?`${info.backend?.toUpperCase()}${info.lastLatency==null?'':' · '+Math.round(info.lastLatency)+' ms'}`:`${preparation} · ${info.percent}%`}</span></div>
      <p className="settings-help">{model.description}</p>{arena.manualLoading&&!info.ready&&!info.error&&<><p className="settings-help">One model runs at a time on mobile. Switching releases the previous model and clears the drawing.</p><button className="pill" disabled={!!arena.loadingKey||info.blocked} onClick={()=>{race.reset(race.target);arena.retry(modelKey);}}>{info.blocked?'Desktop only':arena.loadingKey===modelKey?'Loading…':arena.loadingKey?'Another model is loading':'Load '+modelKey.toUpperCase()}</button></>}
      {info.error||info.wordError?<><p className="settings-help">{info.error||info.wordError}</p><button className="pill" onClick={()=>info.error?arena.retry(modelKey):arena.ensureAll()}>Try again</button></>:shown.length?<>{result.predictionImage&&<figure className="inspection-drawing"><img src={result.predictionImage} alt={'Drawing checked by '+modelKey.toUpperCase()}/><figcaption>Drawing checked at {new Date(result.predictionAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'})} · {result.predictionScope==='all'?'Free Play':'Round'}</figcaption></figure>}<p className="model-result-caption">Closest matches · higher scores mean a closer match, not certainty</p><ol className="testing-predictions">{shown.map((p,i)=><li key={p.label}><span className="prediction-rank">{i+1}</span><strong>{p.label}</strong><span>{p.score.toFixed(3)}</span></li>)}</ol></>:<p className="model-results-empty">{info.ready?'No drawing checked yet. Draw on the canvas, then reopen this view or choose Show latest results.':'Results will appear when this model is ready.'}</p>}
     </div>
    </section>


    <TargetPicker target={race.target} onChoose={onTarget} buttonLabel="Start test round" testing/>
    <section className="settings-section test-actions"><h3>Check the current drawing</h3><p className="settings-help">Ask the bots to check your canvas. Then choose Show latest results above to compare their drawings and matches.</p><div className="settings-actions"><button className="pill" disabled={!loaded||!race.hasInk||race.endedAt!=null} onClick={()=>race.look(true)}>Check drawing</button><button className="pill" disabled={!predictions.length} onClick={onEvaluate}>Save test results</button></div></section>
    <Disclosure title="Model and runtime" className="model-comparison">
    <div className="runtime-summary"><div><span>Running on</span><strong>{info?.backend?.toUpperCase()||'Loading…'}</strong></div><div><span>Last look</span><strong>{info.lastLatency==null?'—':Math.round(info.lastLatency)+' ms'}</strong></div><div><span>Model load</span><strong>{loadMs==null?'…':(loadMs/1000).toFixed(1)+'s'}</strong></div></div>
    <Disclosure title="Model details & license" className="settings-details"><p id="precision">{model.precision}</p><p>{info?.verified?'SHA-256 verified':loaded?'Size checked (HTTP)':'Verification pending'} · {info?.cached?'loaded from browser cache':info?.cacheStored?'saved in browser cache':'cache pending or unavailable'}</p>{info?.fallbackReason&&<p>WebGPU unavailable or incompatible; using WASM.</p>}<p>Five bots use five distinct Apple image encoders, with separate predictions and a shared inference runtime.</p>{modelKey!=='sketch'&&<p>Apple’s <a href={import.meta.env.BASE_URL + 'licenses/Apple-AMLR.txt'} target="_blank" rel="noreferrer">research model license</a> excludes product development.</p>}<p>Experimental local prototype. Larger models may exceed a phone’s available memory.</p></Disclosure>
</Disclosure>

   </>}
  </div>
 </>;
}

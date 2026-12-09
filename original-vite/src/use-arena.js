import{useEffect,useRef,useState}from'react';
import{makeArenaEngine,MODELS,fetchVocabulary,pixelsFromSnapshot,fetchSketchReadout}from'./engine';
function drawingPreview(image){if(!image?.data)return null;const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;canvas.getContext('2d').putImageData(image,0,0);return canvas.toDataURL('image/png');}
export const ARENA_KEYS=['s0','s2','b','s3','s4'];
export function useArena(){
 const [manualLoading]=useState(()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)||matchMedia('(max-width:899px) and (pointer:coarse)').matches);
 const [mobileActiveKey,setMobileActiveKey]=useState('s0');
 const loadingRef=useRef(null),generation=useRef(0);
 const [entries,setEntries]=useState(()=>Object.fromEntries(ARENA_KEYS.map(key=>[key,{stage:manualLoading&&key==='s4'?'Desktop only':manualLoading&&key!=='s0'?'Load when needed':'Waiting',blocked:manualLoading&&key==='s4',percent:0,ready:false}]))),[inspectKey,setInspectKey]=useState('s0');
 const engineRef=useRef(null),vocabRef=useRef({}),entryRef=useRef(entries),active=useRef(false),requestedAll=useRef(false),loads=useRef(new Map()),retryRef=useRef(null),turn=useRef(0);
 function patch(key,change){if(!active.current)return;entryRef.current={...entryRef.current,[key]:{...entryRef.current[key],...change}};setEntries(entryRef.current);}
 async function ensureWords(key,scope){const id=key+':'+scope;if(vocabRef.current[key]?.[scope])return; if(loads.current.has(id))return loads.current.get(id);
  const wordEngine=engineRef.current;const promise=(async()=>{if(scope==='all')patch(key,{wordsLoading:true});const model=MODELS[key],v=await fetchVocabulary(model,()=>{},{scope,references:false});if(!active.current||engineRef.current!==wordEngine)return;await wordEngine.ask('vocabulary',{key,scope,items:v.items,dimension:v.dimension,vectors:v.vectors,banks:v.banks,scales:v.scales,quantizationBlockSize:v.quantizationBlockSize},[v.vectors.buffer]);if(engineRef.current!==wordEngine)return;vocabRef.current[key]={...vocabRef.current[key],[scope]:v};patch(key,{wordsLoading:false,wordError:'',wordsReady:scope==='all'||entryRef.current[key].wordsReady});})();loads.current.set(id,promise);try{await promise;}catch(e){if(engineRef.current===wordEngine)patch(key,{wordsLoading:false,wordError:e.message});throw e;}finally{loads.current.delete(id);}}
 useEffect(()=>{active.current=true;let worker=makeArenaEngine(p=>patch(p.key,{stage:p.stage,percent:Math.min(99,Math.round(p.received/Math.max(1,p.total)*100))}));engineRef.current=worker;
  async function load(key){const version=generation.current;if(entryRef.current[key].ready||loadingRef.current)return;loadingRef.current=key;const begin=performance.now();patch(key,{stage:'Downloading',error:'',percent:0});try{const [info]=await Promise.all([worker.ask('load',{key,model:MODELS[key]}),ensureWordsAfterModel(key)]);if(!active.current||version!==generation.current)return;patch(key,{...info,stage:'Ready',percent:100,ready:true,loadMs:performance.now()-begin});if(key==='s0')fetchSketchReadout().then(async reference=>{if(!active.current||version!==generation.current)return;await worker.ask('reference',{key,reference},[reference.classifier.weights.buffer]);if(version===generation.current)patch(key,{readoutReady:true});}).catch(e=>{if(version===generation.current)patch(key,{readoutError:e.message});});if(requestedAll.current)await ensureWords(key,'all');}catch(e){if(version===generation.current)patch(key,{stage:'Unable to prepare',error:e.message,ready:false});}finally{loadingRef.current=null;}}
  // Download tiny round vectors alongside the model, attach only after its session exists.
  async function ensureWordsAfterModel(key){const v=await fetchVocabulary(MODELS[key],()=>{},{scope:'rounds',references:false});while(active.current&&!entryRef.current[key].sessionReady&&!entryRef.current[key].error)await new Promise(r=>setTimeout(r,30));if(!active.current)return;if(entryRef.current[key].error)throw Error(entryRef.current[key].error);await worker.ask('vocabulary',{key,scope:'rounds',items:v.items,dimension:v.dimension,vectors:v.vectors,banks:v.banks,scales:v.scales,quantizationBlockSize:v.quantizationBlockSize},[v.vectors.buffer]);vocabRef.current[key]={rounds:v};}
  // Track the load RPC separately so attaching vectors never waits on the visual Ready state.
  function instrument(){const currentWorker=worker,originalAsk=worker.ask.bind(worker);worker.ask=async(type,payload,...args)=>{const result=await originalAsk(type,payload,...args);if(type==='load'&&engineRef.current===currentWorker)patch(payload.key,{sessionReady:true});return result;};}
  instrument();
  retryRef.current=async key=>{
   if(!manualLoading)return load(key);
   if(key==='s4')return;
   if(loadingRef.current||entryRef.current[key].ready)return;
   setMobileActiveKey(key);loadingRef.current='switch';generation.current++;
   const reset=Object.fromEntries(ARENA_KEYS.map(k=>[k,{stage:k==='s4'?'Desktop only':k===key?'Releasing previous model':'Load when needed',blocked:k==='s4',percent:0,ready:false}]));entryRef.current=reset;setEntries(reset);
   engineRef.current=null;await worker.ask('unload',{});if(!active.current)return;
   vocabRef.current={};loads.current.clear();
   engineRef.current=worker;loadingRef.current=null;
   return load(key);
  };
  (async()=>{for(const key of (manualLoading?['s0']:ARENA_KEYS)){if(!active.current)break;await load(key);if(key==='s0'&&entryRef.current.s0.backend==='wasm'&&!manualLoading){for(const pending of ARENA_KEYS.slice(1))patch(pending,{stage:'GPU needed',error:'Five-model play needs WebGPU in a secure Safari 26 or newer context.'});break;}}})();
  return()=>{active.current=false;worker.stop();};
 },[]);
 function ensureAll(){requestedAll.current=true;return Promise.allSettled(ARENA_KEYS.filter(k=>entryRef.current[k].ready).map(k=>ensureWords(k,'all')));}
 function canInfer(key,scope){return !!entryRef.current[key]?.ready&&!!vocabRef.current[key]?.[scope];}
 async function infer(snapshot,{scope,valid=()=>true,onResult,snapshotForSize,useReferences=true}){const available=ARENA_KEYS.filter(k=>canInfer(k,scope)),offset=turn.current++%Math.max(1,available.length),keys=[...available.slice(offset),...available.slice(0,offset)];await Promise.allSettled(keys.map(async key=>{if(!valid())return;const start=performance.now(),inferEngine=engineRef.current;try{const image=snapshotForSize?snapshotForSize(MODELS[key].size):snapshot,input=image?.data?{rgba:image}:{pixels:await pixelsFromSnapshot(image,MODELS[key])};const preview=drawingPreview(image);const result=await inferEngine.ask('infer',{key,...input,scope,useReferences});if(valid()&&engineRef.current===inferEngine){patch(key,{lastLatency:performance.now()-start,inferenceError:'',predictions:result.ranked[0].slice(0,5),predictionMethod:result.method,predictionImage:preview,predictionAt:Date.now(),predictionScope:scope});onResult(key,result,performance.now()-start);}}catch(e){if(valid()&&engineRef.current===inferEngine)patch(key,{inferenceError:e.message});}}));}
 function clearPredictions(){if(!active.current||!Object.values(entryRef.current).some(e=>e.predictions?.length))return;entryRef.current=Object.fromEntries(Object.entries(entryRef.current).map(([k,e])=>[k,{...e,predictions:[],predictionMethod:'',predictionImage:null,predictionAt:null}]));setEntries(entryRef.current);}
 return{entries,manualLoading,mobileActiveKey,loadingKey:ARENA_KEYS.find(k=>!entries[k].ready&&!['Waiting','Load when needed','Unable to prepare','GPU needed','Desktop only'].includes(entries[k].stage)),clearPredictions,inspectKey,setInspectKey,engineRef,vocabRef,ensureAll,canInfer,infer,retry:key=>retryRef.current?.(key),readyCount:ARENA_KEYS.filter(k=>entries[k].ready).length,signature:ARENA_KEYS.map(k=>`${entries[k].ready}:${entries[k].wordsReady}:${entries[k].readoutReady}`).join('|')};
}

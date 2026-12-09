import {loadAsset,assetUrl} from './binary-assets.js';
import {scoreEmbedding} from './scoring.js';
import s0 from './model-manifests/apple-s0.json';
import s2 from './model-manifests/apple-s2.json';
import b from './model-manifests/apple-b.json';
import s3 from './model-manifests/apple-s3.json';
import s4 from './model-manifests/apple-s4.json';
export function makeEngine(onProgress=()=>{}){return connectWorker(new Worker(new URL('./inference.worker.js',import.meta.url),{type:'module'}),onProgress);}
export function makeArenaEngine(onProgress=()=>{}){return connectWorker(new Worker(new URL('./arena.worker.js',import.meta.url),{type:'module'}),onProgress);}
function connectWorker(worker,onProgress){
 const requests=new Map();let seq=0,stopped=false,stopPromise=null;
 worker.onmessage=({data})=>{if(data.progress){onProgress(data.progress);return;}const r=requests.get(data.id);if(!r)return;requests.delete(data.id);clearTimeout(r.timer);data.error?r.reject(new Error(data.error)):r.resolve(data.result);};
 worker.onerror=()=>{for(const r of requests.values()){clearTimeout(r.timer);r.reject(new Error('The model stopped responding. Choose a model in Settings to try again.'));}requests.clear();};
 return {
  ask(type,payload,transfer){if(stopped)return Promise.reject(new Error('Engine stopped'));return new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{requests.delete(id);reject(new Error(type==='infer'?'This model is taking too long on this device. Try a smaller model in Settings.':'Model preparation timed out. Try a smaller model or retry.'));},type==='infer'?60000:type==='load'?1800000:240000);requests.set(id,{resolve,reject,timer});worker.postMessage({id,type,payload},transfer||(payload instanceof Float32Array?[payload.buffer]:payload?.pixels instanceof Float32Array?[payload.pixels.buffer]:[]));});},
  stop(){
   if(stopPromise)return stopPromise;stopped=true;
   for(const r of requests.values()){clearTimeout(r.timer);r.reject(new Error('Engine stopped'));}requests.clear();
   stopPromise=new Promise(resolve=>{
    if(!worker.addEventListener){worker.terminate();resolve();return;}
    const id=++seq;let finished=false;const finish=()=>{if(finished)return;finished=true;clearTimeout(timer);worker.removeEventListener('message',done);worker.terminate();resolve();};
    const done=event=>{if(event.data.id===id)finish();};const timer=setTimeout(finish,3000);worker.addEventListener('message',done);
    try{worker.postMessage({id,type:'dispose'});}catch{finish();}
   });return stopPromise;
  }
 };
}
export async function pixelsFromSnapshot(url,model=MODELS.s0){
 const size=model.size;let rgba;
 if(url?.data&&url.width===size&&url.height===size)rgba=url.data;
 else{
 const image=new Image();await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{image.onload=null;image.onerror=null;reject(new Error('Drawing image could not be prepared. Please try again.'));},10000);image.onload=()=>{clearTimeout(timer);resolve();};image.onerror=()=>{clearTimeout(timer);reject(new Error('Drawing image could not be loaded.'));};image.src=url;});
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='white';ctx.fillRect(0,0,size,size);ctx.drawImage(image,0,0,size,size);rgba=ctx.getImageData(0,0,size,size).data;
 }
 const pixels=new Float32Array(3*size*size);
 for(let i=0;i<size*size;i++)for(let c=0;c<3;c++)pixels[c*size*size+i]=(rgba[i*4+c]/255-(Array.isArray(model.mean)?model.mean[c]:model.mean))/(Array.isArray(model.std)?model.std[c]:model.std);
 return pixels;
}
export function rank(vector,vocabulary,bank=null){
 if(vector.ranked)return vector.ranked[bank==null?0:bank+1];
 return scoreEmbedding(vector,vocabulary,bank);
}

const entry=(key,manifest,description)=>({...manifest,label:'Apple MobileCLIP2 '+key.toUpperCase(),description,family:'mobileclip',embeddings:'/data/apple-'+key+'-embeddings.json',roundEmbeddings:'/data/apple-'+key+'-rounds.json',vocabularyModel:manifest.model,vocabularyBytes:manifest.vocabularyBytes||12000*8*(manifest.dimension+manifest.dimension/64*4),uncalibrated:true});
export const MODELS={
 s0:{...entry('s0',s0,'Smallest encoder, with a local sketch readout for common subjects. A fast option for Mac, iPhone and iPad testing.'),reference:'/data/apple-s0-sketches.json',referenceBytes:6359040},
 s2:entry('s2',s2,'Larger efficient encoder. Compare its recognition and latency against S0 on your device.'),
 b:entry('b',b,'Base vision transformer. A different architecture to compare with the efficient S-series.'),
 s3:entry('s3',s3,'Large efficient encoder with a wider text representation. Uses more memory than S2.'),
 s4:entry('s4',s4,'Largest S-series encoder. Broad image–word matching, but substantial memory use and potentially slow on phones.'),
};
export function selectedModelKey(){const key=new URLSearchParams(location.search).get('model');return Object.hasOwn(MODELS,key)?key:'s0';}

for(const model of Object.values(MODELS))model.downloadBytes=model.bytes+(model.extraModels||[]).reduce((n,m)=>n+m.bytes,0);

export async function fetchVocabulary(model,onProgress=()=>{},{scope='all',references=true}={}){
 const response=await fetch(assetUrl(scope==='rounds'?model.roundEmbeddings:model.embeddings),{cache:'no-cache'});if(!response.ok)throw Error('Missing local vocabulary. See README.');const v=await response.json();
 if(v.binary||v.proposalBinary){const binaryUrl=v.binary||v.proposalBinary;const loaded=await loadAsset({url:binaryUrl,bytes:v.binaryBytes,sha256:v.binarySha256},{onProgress:(_stage,received)=>onProgress({received,total:v.binaryBytes+(model.referenceBytes||0)})});const buffer=loaded.data.buffer;
  const n=v.items.length*v.dimension;
  if(v.encoding==='int8-row-scaled'||v.encoding==='int8-block-scaled'){
   const groups=v.quantizationBlockSize?v.dimension/v.quantizationBlockSize:1,rows=v.items.length*(1+v.bankCount),header=rows*groups*4;
   if(buffer.byteLength!==header+n*(1+v.bankCount))throw Error('Text vector count mismatch');
   const scales=new Float32Array(buffer,0,rows*groups),a=new Int8Array(buffer,header);
   v.scales=Array.from({length:1+v.bankCount},(_,i)=>scales.subarray(i*v.items.length*groups,(i+1)*v.items.length*groups));
   v.vectors=a.subarray(0,n);v.banks=Array.from({length:v.bankCount},(_,i)=>a.subarray((i+1)*n,(i+2)*n));
  }else{const a=new Float32Array(buffer);if(v.proposalBinary)v.proposalVectors=a;else{if(a.length!==n*(1+v.bankCount))throw Error('Text vector count mismatch');v.vectors=a.subarray(0,n);v.banks=Array.from({length:v.bankCount},(_,i)=>a.subarray((i+1)*n,(i+2)*n));}}
 }
 if(model.reference&&references){
  const response=await fetch(assetUrl(model.reference),{cache:'no-cache'});if(!response.ok)throw Error('Sketch-reference metadata is missing');const reference=await response.json();
  if(reference.modelSha256!==model.sha256||reference.dimension!==model.dimension)throw Error('Sketch references do not match this Apple model');
  const loaded=await loadAsset({url:reference.binary,bytes:reference.bytes,sha256:reference.sha256},{onProgress:(_stage,received)=>onProgress({received:v.binaryBytes+received,total:v.binaryBytes+reference.bytes})});const data=loaded.data.buffer;
  if(data.byteLength!==reference.bytes||data.byteLength!==(reference.classifier?reference.classifier.meanOffset+reference.dimension:reference.referenceCount*reference.dimension)*4)throw Error('Sketch-reference size differs');
  const raw=new Float32Array(data);onProgress({received:v.binaryBytes+data.byteLength,total:v.binaryBytes+(model.referenceBytes||data.byteLength)});reference.vectors=raw.subarray(0,reference.referenceCount*reference.dimension);if(reference.classifier){const c=reference.classifier;if(c.offset!==reference.referenceCount*reference.dimension||c.weightsCount!==reference.classes.length*reference.dimension||c.meanOffset!==c.offset+c.weightsCount)throw Error('Sketch readout shape differs');c.weights=raw.subarray(c.offset,c.offset+c.weightsCount);c.mean=raw.subarray(c.meanOffset);}v.reference=reference;
 }
 if(v.model!==model.vocabularyModel||v.dimension!==model.dimension||(v.kind!=='classifier'&&v.vectors.length!==v.items.length*model.dimension))throw Error('Model/vocabulary mismatch');return v;
}

export async function fetchSketchReadout(){const response=await fetch(assetUrl('/data/apple-s0-readout.json'),{cache:'no-cache'});if(!response.ok)throw Error('Sketch readout is unavailable');const ref=await response.json();if(ref.modelSha256!==MODELS.s0.sha256||ref.dimension!==MODELS.s0.dimension)throw Error('Sketch readout does not match S0');const loaded=await loadAsset({url:ref.binary,bytes:ref.bytes,sha256:ref.sha256});const data=new Float32Array(loaded.data.buffer),c=ref.classifier;if(c.weightsCount!==ref.classes.length*ref.dimension||c.meanOffset!==c.weightsCount||data.length!==c.meanOffset+ref.dimension)throw Error('Sketch readout dimensions differ');ref.vectors=data.subarray(0,0);c.weights=data.subarray(0,c.weightsCount);c.mean=data.subarray(c.meanOffset);return ref;}

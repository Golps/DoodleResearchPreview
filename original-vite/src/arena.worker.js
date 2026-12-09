import * as ort from 'onnxruntime-web/webgpu';
import {loadAsset} from './binary-assets.js';
import {scoreEmbedding,scoreSketchReferences} from './scoring.js';
const entries=new Map();let queue=Promise.resolve();
ort.env.wasm.wasmPaths=new URL(import.meta.env.BASE_URL + 'runtime/ort-1.22.0/', self.location.origin).href;
ort.env.wasm.numThreads=1;
function normalize(image,model){if(image.width!==model.size||image.height!==model.size)throw Error('Drawing dimensions do not match this encoder');const length=model.size*model.size,pixels=new Float32Array(length*3);for(let i=0;i<length;i++)for(let c=0;c<3;c++)pixels[c*length+i]=(image.data[i*4+c]/255-model.mean[c])/model.std[c];return pixels;}
async function vector(entry,pixels){const input=new ort.Tensor('float32',pixels,[1,3,entry.model.size,entry.model.size]);let output;try{output=await entry.session.run({[entry.session.inputNames[0]]:input},[entry.model.outputName]);return Float32Array.from(await output[entry.model.outputName].getData(true));}finally{input.dispose();if(output)for(const tensor of Object.values(output))tensor.dispose();}}
async function handle(id,type,payload){
 if(type==='load'){
  const {key,model}=payload;if(entries.has(key))return entries.get(key).info;
  const progress=(stage,received=model.bytes)=>self.postMessage({id,progress:{key,stage,received,total:model.bytes}});
  const loaded=payload.loaded;payload.loaded=null;
  const assetInfo={verified:loaded.verified,cached:loaded.cached,cacheStored:loaded.cacheStored};
  function releaseSource(){if(loaded.data){const buffer=loaded.data.buffer;loaded.data=null;if(typeof buffer.transfer==='function')buffer.transfer(0);else structuredClone(buffer,{transfer:[buffer]});}}
  const entry={model,session:null,vocabularies:{}};let backend='wasm',fallbackReason='WebGPU requires a compatible secure browser';
  async function prepare(provider){progress('Preparing');if(!loaded.data){Object.assign(loaded,await loadAsset({...model,url:'/models/'+model.file},{cacheName:'doodle-models-v2'}));}entry.session=await ort.InferenceSession.create(loaded.data,{executionProviders:[provider],graphOptimizationLevel:'all'});releaseSource();await vector(entry,new Float32Array(3*model.size*model.size).fill(1));}
  if(self.navigator.gpu){try{await prepare('webgpu');backend='webgpu';fallbackReason='';}catch(e){fallbackReason=String(e);await entry.session?.release();entry.session=null;}}
  if(!entry.session)await prepare('wasm');
  entry.info={backend,fallbackReason,...assetInfo};releaseSource();entries.set(key,entry);progress('Ready');return entry.info;
 }
 if(type==='vocabulary'){const {key,scope,...v}=payload;const entry=entries.get(key);if(!entry)throw Error('Model is not prepared');entry.vocabularies[scope]=v;return true;}
 if(type==='reference'){const entry=entries.get(payload.key);if(!entry||payload.reference.modelSha256!==entry.model.sha256)throw Error('Mismatched sketch readout');entry.reference=payload.reference;return true;}
 if(type==='embedding'){const entry=entries.get(payload.key);if(!entry)throw Error('Model is not prepared');return vector(entry,payload.pixels||normalize(payload.rgba,entry.model));}
 if(type==='infer'){const entry=entries.get(payload.key);if(!entry)throw Error('Model is not prepared');const v=entry.vocabularies[payload.scope];if(!v)throw Error('Matching words are not prepared');const began=performance.now(),feature=await vector(entry,payload.pixels||normalize(payload.rgba,entry.model));let ranked=scoreEmbedding(feature,v,null,null,10),method='Word matches';if(payload.useReferences&&payload.scope==='rounds'&&entry.reference){ranked=scoreSketchReferences(feature,entry.reference,payload.scope==='rounds'?v.items.map(x=>x.label):null,0,10);method='Sketch readout';}return {ranked:[ranked],method,key:payload.key,computeMs:performance.now()-began};}
 if(type==='unload'){for(const entry of entries.values())await entry.session.release();entries.clear();return true;}
 if(type==='dispose'){for(const entry of entries.values())await entry.session.release();entries.clear();ort.env.webgpu.device?.destroy();return true;}
 throw Error('Unknown model operation');
}
self.onmessage=({data:{id,type,payload}})=>{const enqueue=()=>{queue=queue.then(async()=>{try{self.postMessage({id,result:await handle(id,type,payload)});}catch(error){self.postMessage({id,error:String(error)});}finally{if(type==='load'&&payload.loaded){payload.loaded.data=null;payload.loaded=null;}}});};if(type==='load'){loadAsset({...payload.model,url:'/models/'+payload.model.file},{cacheName:'doodle-models-v2',onProgress:(stage,received)=>self.postMessage({id,progress:{key:payload.key,stage,received,total:payload.model.bytes}})}).then(loaded=>{payload.loaded=loaded;enqueue();}).catch(error=>self.postMessage({id,error:String(error)}));}else enqueue();};

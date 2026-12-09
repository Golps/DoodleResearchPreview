import {loadAsset} from './binary-assets.js';
import {scoreEmbedding,scoreSketchReferences} from './scoring.js';
import * as ort from 'onnxruntime-web/webgpu';
let session,inputSize=224,selectedOutput,config;
async function loadFile(file,id,offset,total){
 return loadAsset({...file,url:file.url||'/models/'+file.file},{cacheName:'doodle-models-v2',onProgress:(stage,received)=>self.postMessage({id,progress:{stage,received:offset+received,total}})});
}
async function infer(pixels){
 const input=new ort.Tensor('float32',pixels,[1,3,inputSize,inputSize]);let output;
 try{output=await session.run({[session.inputNames[0]]:input},[selectedOutput]);return Float32Array.from(await output[selectedOutput].getData(true));}
 finally{input.dispose();if(output)for(const tensor of Object.values(output))tensor.dispose();}
}
self.onmessage=async({data:{id,type,payload}})=>{
 try{
  if(type==='dispose'){try{if(session)await session.release();}finally{session=null;config=null;ort.env.webgpu.device?.destroy();}self.postMessage({id,result:true});return;}
  if(type==='load'){
   config=payload;inputSize=payload.size;selectedOutput=payload.outputName;
   ort.env.wasm.wasmPaths=new URL(import.meta.env.BASE_URL + 'runtime/ort-1.22.0/', self.location.origin).href;ort.env.wasm.numThreads=1;
   const files=[payload,...(payload.extraModels||[])],total=files.reduce((n,f)=>n+f.bytes,0),buffers=[];let offset=0;
   for(const file of files){buffers.push(await loadFile(file,id,offset,total));offset+=file.bytes;}
   const progress=stage=>self.postMessage({id,progress:{stage,received:total,total}});
   async function prepare(backend){
    progress('Preparing '+backend.toUpperCase());
    session=await ort.InferenceSession.create(buffers[0].data,{executionProviders:[backend],graphOptimizationLevel:'all'});
    if(!session.outputNames.includes(selectedOutput))throw Error('Expected model output is missing');
    await infer(new Float32Array(3*inputSize*inputSize).fill(1));
   }
   let backend='wasm',fallbackReason='WebGPU is not exposed in this context';
   if(self.navigator.gpu){try{await prepare('webgpu');backend='webgpu';fallbackReason='';}catch(e){fallbackReason=String(e);if(session)await session.release();session=null;}}
   if(!session)await prepare('wasm');
   progress('Ready');self.postMessage({id,result:{backend,verified:buffers.every(b=>b.verified),cached:buffers.every(b=>b.cached),cacheStored:buffers.every(b=>b.cached||b.cacheStored),fallbackReason,inputNames:session.inputNames,outputNames:session.outputNames}});
  }else if(type==='vocabulary'){const allowed=new Set(payload.roundLabels||[]);config.textVocabulary={...payload,roundIndices:payload.items.flatMap((item,i)=>allowed.has(item.label)?[i]:[])};self.postMessage({id,result:true});}else if(type==='infer'){const vector=await infer(payload instanceof Float32Array?payload:payload.pixels);if(config.textVocabulary){const v=config.textVocabulary;const indices=payload.scope==='rounds'?v.roundIndices:null;if(indices&&!indices.length)throw Error('No recognition candidates are available');const adapted=v.reference&&payload.useReferences!==false,roundLabels=indices?v.roundIndices.map(j=>v.items[j].label):null;const ranked=Array.from({length:1+v.banks.length},(_,i)=>{if(adapted&&payload.scope==='rounds')return scoreSketchReferences(vector,v.reference,roundLabels,i===0?0:(i-1)%6);if(adapted&&[1,3,5].includes(i))return scoreSketchReferences(vector,v.reference,null,(i-1)/2);return scoreEmbedding(vector,v,i===0?null:i-1,indices,10);});self.postMessage({id,result:{ranked,method:v.reference&&payload.useReferences!==false&&payload.scope==='rounds'?(v.reference.classifier?'Sketch readout':'Sketch matches'):'Word matches',referenceTop:v.reference&&payload.useReferences!==false&&payload.scope!=='rounds'?ranked[1]:[]}});}else self.postMessage({id,result:vector},[vector.buffer]);}
 }catch(error){self.postMessage({id,error:String(error)});}
};

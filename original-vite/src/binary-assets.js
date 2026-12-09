// One verified, streaming loader for model and vocabulary files in browsers/workers.
const MARKERS=['DOODLE-ASSET-PARTS\n','DOODLE-MODEL-PARTS\n','DOODLE-DATA-PARTS\n'];
const decoder=new TextDecoder();
export const assetUrl = url => url.startsWith('/') ? import.meta.env.BASE_URL + url.slice(1) : url;
function join(chunks,size){const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return bytes;}
async function hashMatches(data,sha){if(!globalThis.crypto?.subtle)return false;const digest=await crypto.subtle.digest('SHA-256',data),actual=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');if(actual!==sha)throw Error('Downloaded data failed its checksum. Try again.');return true;}
export async function loadAsset(file,{cacheName='doodle-vocabulary-v1',onProgress=()=>{}}={}){
 if(!Number.isSafeInteger(file.bytes)||file.bytes<=0)throw Error('Invalid asset size');
 const key=new URL(assetUrl(file.url),globalThis.location.href);key.searchParams.set('sha256',file.sha256);let cache=null;
 try{cache=await caches.open(cacheName);}catch{}
 let cachedResponse=null,recoveredCache=false;try{cachedResponse=cache?await cache.match(key.href):null;}catch{}
 async function read(response,fromCache){
  if(!response?.ok)throw Error('The model data is unavailable. Try again.');
  const reader=response.body.getReader(),probe=[];let probeSize=0,done=false;
  while(probeSize<24&&!done){const next=await reader.read();done=next.done;if(next.value){probe.push(next.value);probeSize+=next.value.length;}}
  let first=join(probe,probeSize),prefix=decoder.decode(first.subarray(0,24)),marker=MARKERS.find(m=>prefix.startsWith(m));let data=null,received=0,last=0;
  const progress=()=>{const now=performance.now();if(now-last>180||received===file.bytes){last=now;onProgress(fromCache?'Reading browser cache':'Downloading',received,file.bytes);}};
  if(marker){
   const chunks=[first];let size=first.length;
   while(!done){const next=await reader.read();done=next.done;if(next.value){size+=next.value.length;if(size>1024*1024)throw Error('Asset manifest is too large');chunks.push(next.value);}}
   const manifest=JSON.parse(decoder.decode(join(chunks,size)).slice(marker.length));
   if(manifest.sha256!==file.sha256||manifest.bytes!==file.bytes||!Array.isArray(manifest.parts)||manifest.parts.reduce((n,p)=>n+p.bytes,0)!==file.bytes)throw Error('Asset parts do not match this model');
   data=new Uint8Array(file.bytes);let offset=0,next=0;const jobs=manifest.parts.map(part=>{const job={...part,offset};offset+=part.bytes;return job;});
   async function parts(){while(next<jobs.length){const part=jobs[next++],url=new URL(part.url,key).href;let r=manifest.cacheOnly&&cache?await cache.match(url):null;if(manifest.cacheOnly&&!r)throw Error('Saved model data is incomplete');if(!r)r=await fetch(url,{cache:'force-cache'});if(!r.ok)throw Error('A model data part is unavailable');const stream=(part.encoding==='gzip'?r.body.pipeThrough(new DecompressionStream('gzip')):r.body).getReader();let count=0;while(true){const chunk=await stream.read();if(chunk.done)break;if(count+chunk.value.length>part.bytes)throw Error('Asset part size differs');data.set(chunk.value,part.offset+count);count+=chunk.value.length;received+=chunk.value.length;progress();}if(count!==part.bytes)throw Error('Asset part download was interrupted');}}
   const outcomes=await Promise.allSettled(Array.from({length:Math.min(3,jobs.length)},parts));const failed=outcomes.find(x=>x.status==='rejected');if(failed)throw failed.reason;
  }else{
   data=new Uint8Array(file.bytes);if(first.length>file.bytes)throw Error('Asset size differs');data.set(first);received=first.length;progress();
   while(!done){const chunk=await reader.read();done=chunk.done;if(chunk.value){if(received+chunk.value.length>file.bytes)throw Error('Asset size differs');data.set(chunk.value,received);received+=chunk.value.length;progress();}}
  }
  if(received!==file.bytes)throw Error('The model download was interrupted');progress();const verified=await hashMatches(data,file.sha256);return{data,verified};
 }
 let result,cached=false;
 if(cachedResponse){try{onProgress('Reading browser cache',0,file.bytes);result=await read(cachedResponse,true);cached=true;}catch{recoveredCache=true;await cache.delete(key.href).catch(()=>{});}}
 if(!result){onProgress('Downloading',0,file.bytes);const mode=recoveredCache?'reload':'force-cache';try{result=await read(await fetch(key.href,{cache:mode}),false);}catch(error){if(mode==='reload')throw error;recoveredCache=true;onProgress('Downloading',0,file.bytes);result=await read(await fetch(key.href,{cache:'reload'}),false);}}
 let cacheStored=cached;
 if(cache&&!cached){
  onProgress('Saving browser cache',file.bytes,file.bytes);
  try{const parts=[],piece=16*1024*1024;for(let offset=0,index=0;offset<result.data.length;offset+=piece,index++){const bytes=result.data.subarray(offset,offset+piece),url=new URL(key.href);url.searchParams.set('piece',String(index));await cache.put(url.href,new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}}));parts.push({url:url.href,bytes:bytes.length});}await cache.put(key.href,new Response(MARKERS[0]+JSON.stringify({bytes:file.bytes,sha256:file.sha256,cacheOnly:true,parts})));cacheStored=true;}catch{}
 }
 return{...result,cached,cacheStored,recoveredCache};
}

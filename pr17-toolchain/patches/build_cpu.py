# CPU offload for big models on phones: second worker (WASM, multi-threaded when cross-origin isolated) + COI service worker.
import sys
R=sys.argv[1]
def patch(path, pairs):
    s=open(path,encoding="utf-8").read()
    for a,b in pairs:
        n=s.count(a); assert n==1,(path,a[:60],n); s=s.replace(a,b)
    open(path,"w",encoding="utf-8").write(s)
CK='globalThis.__doodleCpuKeys'
patch(f"{R}/assets/app-tFdHIbZ4.js",[
 ('function LE(n=()=>{}){return VE(new Worker(new URL("/DoodleResearchPreview/assets/arena.worker-q8test.js",import.meta.url),{type:"module"}),n)}',
  'function LE(n=()=>{}){const mk=c=>{const W=new Worker(new URL("/DoodleResearchPreview/assets/arena.worker-q8test.js"+(c?"?cpu=1"+(globalThis.__doodleNoThreads?"&nt=1":""):(q=>q?"?cache="+encodeURIComponent(q):"")(new URLSearchParams(location.search).get("cache"))),import.meta.url),{type:"module"});W.__cpu=c;return VE(W,n)},a=mk(0);let c=null;const pick=p=>p&&p.key&&'+CK+'.has(p.key)?c||(c=mk(1)):a;'
  'return{ask(t,p,tr){return t==="unload"?Promise.all([a.ask(t,p,tr),c?c.ask(t,p,tr):null]).then(r=>r[0]):pick(p).ask(t,p,tr)},stop(){return Promise.all([a.stop(),c?c.stop():null]).then(()=>{})}}}'),
 ('globalThis.__doodleMem&&globalThis.__doodleMem(h.memstats)','globalThis.__doodleMem&&globalThis.__doodleMem(h.memstats,n.__cpu)'),
 ('cpu:ne==="s4"&&new URLSearchParams(location.search).has("s4cpu")}','cpu:'+CK+'.has(ne)}'),
 # a slow CPU model never holds up the GPU bots: it runs alongside and reports when ready
 ('await Promise.allSettled(J.map(async R=>{if(!te())return;',
  'const CB=globalThis.__doodleCpuBusy||(globalThis.__doodleCpuBusy={});await Promise.allSettled(J.map(R=>{if('+CK+'.has(R)){if(CB[R])return;CB[R]=1;RUN(R).finally(()=>{CB[R]=0});return}return RUN(R)}));async function RUN(R){if(!te())return;'),
 ('globalThis.__doodleRestart())}}))}function ae(){','globalThis.__doodleRestart())}}}function ae(){'),
 # if multi-threaded WASM fails on this device, fall back to one thread once
 ('catch(re){I===u.current&&M(ne,{stage:"Unable to prepare",error:re.message,ready:!1})}',
  'catch(re){I===u.current&&M(ne,{stage:"Unable to prepare",error:re.message,ready:!1})}'),
])
# graphics models release their scratch buffers after every guess instead of pooling them
patch(f"{R}/assets/arena.worker-q8test.js",[
 ('executionProviders:[r.cpu?"wasm":b]','executionProviders:[r.cpu?"wasm":b==="webgpu"?{name:"webgpu",storageBufferCacheMode:(new URL(self.location.href).searchParams.get("cache")||"lazyRelease")}:b]'),
])
# crash log: the last loading step and memory reading survive a crash; ?mem=1 shows them on the next visit
patch(f"{R}/assets/app-tFdHIbZ4.js",[
 ('if(h.progress){r(h.progress);return}','if(h.progress){globalThis.__doodleTrace&&globalThis.__doodleTrace({step:"loading "+h.progress.key+" ("+h.progress.stage+")"});r(h.progress);return}'),
])
patch(f"{R}/index.html",[
 ('globalThis.__doodlePhone&&!q.has("all")&&!q.has("s4cpu")&&!sessionStorage.getItem("doodle:s4ok")&&globalThis.__doodlePaused.add("s4")})()</script>',
  'let nt=!1;try{nt=q.has("nothreads")||sessionStorage.getItem("doodle:nothreads")==="1"}catch{}globalThis.__doodleNoThreads=nt;'
  'globalThis.__doodleCpuKeys=new Set(q.get("cpu")?q.get("cpu").split(","):q.has("s4gpu")?[]:q.has("s4cpu")?["s4"]:[]);'
  # phones: cross-origin isolation through a tiny service worker, so the CPU model can use several cores
  # no service worker: cross-origin isolation (shared WebAssembly memory) crashed iPhone Safari. Remove the one earlier builds installed.
  'try{navigator.serviceWorker&&navigator.serviceWorker.getRegistrations().then(rs=>rs.forEach(r=>r.unregister())).catch(()=>{})}catch{}'
  '})()</script>'),
 # phones load all five without asking; ?ask=1 restores the old "tap a bot to add the rest" step
 ('let all=q.has("all");','let all=q.has("all")||!q.has("ask");'),
 ('globalThis.__doodleCrash=crash;','globalThis.__doodleCrash=crash;'
  '{let last=null;try{last=JSON.parse(localStorage.getItem("doodle:trace")||"null")}catch{}'
  'let tr={step:"page opened",gpu:0,heap:0,peak:0,at:Date.now()},tt=0;'
  'globalThis.__doodleTrace=o=>{Object.assign(tr,o,{at:Date.now()});const n=performance.now();if(n-tt<300&&!o.force)return;tt=n;try{localStorage.setItem("doodle:trace",JSON.stringify(tr))}catch{}};'
  'if(q.has("mem")&&last){addEventListener("DOMContentLoaded",()=>{const d=document.createElement("div");d.style.cssText="position:fixed;left:8px;right:8px;top:8px;z-index:99999;font:12px/1.35 -apple-system,system-ui,sans-serif;background:rgba(160,30,20,.92);color:#fff;padding:8px 10px;border-radius:10px";'
  'd.textContent="Last visit"+(crash?" (crashed)":"")+": "+last.step+" · graphics "+Math.round(last.gpu)+" MB · processor "+Math.round(last.heap)+" MB · peak "+Math.round(last.peak)+" MB";d.onclick=()=>d.remove();document.body.appendChild(d);setTimeout(()=>d.remove(),20000)})}}'),
 ('peak=Math.max(peak,tot);','peak=Math.max(peak,tot);globalThis.__doodleTrace&&globalThis.__doodleTrace({gpu:mb(m.gpu),heap:mb(m.heap),peak:mb(peak)});'),
 # a new build starts with a clean crash record in every tab
 ('let crash=0;try{crash=','try{sessionStorage.getItem("doodle:build")!=="b8"&&(["doodle:crashes","doodle:running","doodle:paused","doodle:nothreads","doodle:coiReload"].forEach(k=>sessionStorage.removeItem(k)),sessionStorage.setItem("doodle:build","b8"))}catch{}let crash=0;try{crash='),
 ('globalThis.__doodleMem=m=>{','const src=[];globalThis.__doodleMem=(m0,k)=>{src[k?1:0]=m0;const m=src.reduce((a,b)=>b?{heap:a.heap+b.heap,gpu:a.gpu+b.gpu}:a,{heap:0,gpu:0});'),
])
open(f"{R}/coi-sw.js","w").write("""// Retired. An earlier build used this worker for cross-origin isolation, which crashed iPhone Safari.
// It now unregisters itself and reloads any page it controlled.
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.registration.unregister().then(()=>self.clients.matchAll({type:"window"})).then(cs=>cs.forEach(c=>c.navigate(c.url)))));
""")
# crash log: record each guess (model and time) so a crash during guessing shows which bot was working
patch(f"{R}/assets/arena.worker-q8test.js",[
 ('if(t==="infer"){const i=Ke.get(r.key);','if(t==="infer"){self.postMessage({tracestep:"guessing with "+r.key});const i=Ke.get(r.key);'),
])
patch(f"{R}/assets/app-tFdHIbZ4.js",[
 ('if(h.gpulost){','if(h.tracestep){globalThis.__doodleTrace&&globalThis.__doodleTrace({step:h.tracestep,force:!0});return}if(h.gpulost){'),
 ('const m=o.get(h.id);m&&','h.result&&h.result.computeMs!=null&&globalThis.__doodleTrace&&globalThis.__doodleTrace({step:"guessed with "+h.result.key+" in "+Math.round(h.result.computeMs)+" ms",force:!0});const m=o.get(h.id);m&&'),
])
# phones and iPads: S4 (about 335 MB) is dropped. All five together crashed iPhone Safari; computers keep it. ?s4=1 brings it back for testing.
patch(f"{R}/index.html",[
 ('let nt=!1;try{nt=q.has("nothreads")','globalThis.__doodleNoS4=globalThis.__doodlePhone&&!q.has("s4");let nt=!1;try{nt=q.has("nothreads")'),
])
patch(f"{R}/assets/app-tFdHIbZ4.js",[
 ('for(const ne of n?["s0"]:hn){','globalThis.__doodleNoS4&&M("s4",{stage:"Desktop only",blocked:!0,paused:!1,percent:0});for(const ne of n?["s0"]:hn){'),
 ('if(globalThis.__doodlePaused.has(ne)){M(ne,{stage:"Load when needed",paused:!0});continue}','if(ne==="s4"&&globalThis.__doodleNoS4){M(ne,{stage:"Desktop only",blocked:!0,paused:!1,percent:0});continue}if(globalThis.__doodlePaused.has(ne)){M(ne,{stage:"Load when needed",paused:!0});continue}'),
 ('globalThis.__doodlePaused.has(globalThis.__doodleNext)&&(globalThis.__doodleNext=null)','(globalThis.__doodlePaused.has(globalThis.__doodleNext)||globalThis.__doodleNoS4&&globalThis.__doodleNext==="s4")&&(globalThis.__doodleNext=null)'),
 ('if(!o.entries[le].blocked){','if(!o.entries[le].blocked&&!(le==="s4"&&globalThis.__doodleNoS4)){'),
 ('globalThis.__doodlePaused.has("s4")?"Tap any other bot to add S2, B and S3','globalThis.__doodlePaused.has("s4")||globalThis.__doodleNoS4?"Tap any other bot to add S2, B and S3'),
])
# phones: every bot runs on the processor (WASM). The iPhone Air kept crashing inside WebGPU guesses at a steady ~295 MB
# (S4 then B), so phones skip the graphics chip. Emulated: S0+S2+B+S3 hold ~358 MB of processor memory, no graphics memory.
# ?cpu=none puts them all back on the graphics chip.
patch(f"{R}/index.html",[
 ('q.has("s4cpu")?["s4"]:[])','q.has("s4cpu")?["s4"]:globalThis.__doodlePhone?["s0","s2","b","s3"]:[])'),
])
# the "S4 is paused" hint never shows on phones, where S4 is desktop only
patch(f"{R}/assets/app-tFdHIbZ4.js",[
 ('globalThis.__doodlePaused.size?(globalThis.__doodlePaused.size===1&&globalThis.__doodlePaused.has("s4")?',
  '[...globalThis.__doodlePaused].some(k=>!(k==="s4"&&globalThis.__doodleNoS4))?(globalThis.__doodlePaused.size===1&&globalThis.__doodlePaused.has("s4")?'),
])
# Safari on iPhone crashes after a few hundred WebGPU guesses in one worker (onnxruntime#27584): something accumulates
# that only ending the worker frees. Count guesses; at the next round past RECYCLE guesses, restart the worker (models
# reload from the on-device copy). Past 3x that mid-round, restart right away rather than crash.
patch(f"{R}/assets/app-tFdHIbZ4.js",[
 ('globalThis.__doodleRestart=async()=>{if(globalThis.__doodleRestarting||!k.current)return;if((globalThis.__doodleRestarts=(globalThis.__doodleRestarts||0)+1)>3)return;globalThis.__doodleRestarting=!0;try{const P=globalThis.__doodlePaused,bad=',
  'globalThis.__doodleRestart=async(sw)=>{if(globalThis.__doodleRestarting||!k.current)return;if(!sw&&(globalThis.__doodleRestarts=(globalThis.__doodleRestarts||0)+1)>3)return;globalThis.__doodleRestarting=!0;globalThis.__doodleGuesses=0;try{const P=globalThis.__doodlePaused,bad=sw?null:'),
 ('h.result&&h.result.computeMs!=null&&globalThis.__doodleTrace&&globalThis.__doodleTrace({step:"guessed with "+h.result.key+" in "+Math.round(h.result.computeMs)+" ms",force:!0});',
  'if(h.result&&h.result.computeMs!=null){const G=globalThis.__doodleGuesses=(globalThis.__doodleGuesses||0)+1;globalThis.__doodleTotal=(globalThis.__doodleTotal||0)+1;globalThis.__doodleTrace&&globalThis.__doodleTrace({step:"guessed with "+h.result.key+" in "+Math.round(h.result.computeMs)+" ms (guess "+globalThis.__doodleTotal+", "+G+" since restart)",force:!0});globalThis.__doodlePhone&&G>=3*globalThis.__doodleRecycleAt&&setTimeout(()=>globalThis.__doodleRestart&&globalThis.__doodleRestart(!0),0)}'),
 ('primary:{label:"Next",long:E==="free"?"drawing":"word",onClick:oe}','primary:{label:"Next",long:E==="free"?"drawing":"word",onClick:()=>{oe();globalThis.__doodleRecycle()}}'),
 ('className:"pill pill-ghost",onClick:oe,children:["Next "','className:"pill pill-ghost",onClick:()=>{oe();globalThis.__doodleRecycle()},children:["Next "'),
])
patch(f"{R}/index.html",[
 ('globalThis.__doodleCrash=crash;','globalThis.__doodleCrash=crash;'
  'globalThis.__doodleRecycleAt=+(q.get("recycle")||120);'
  'globalThis.__doodleRecycle=()=>{(globalThis.__doodlePhone||q.has("recycle"))&&(globalThis.__doodleGuesses||0)>=globalThis.__doodleRecycleAt&&setTimeout(()=>globalThis.__doodleRestart&&globalThis.__doodleRestart(!0),200)};'),
])
# the Free Play word bank expansion (PR #9) lives in the app bundle too; restore it before versioning
import subprocess, os
subprocess.run([sys.executable,"-I",os.path.join(os.path.dirname(os.path.abspath(__file__)),"build_wordbank.py"),R],check=True)
# a normal refresh picks up a new build: every script and stylesheet URL carries a version from its content,
# so Safari can't pair a fresh page with scripts it cached from the previous build (Pages caches them for 10 minutes)
import hashlib
A=f"{R}/assets/"
H=hashlib.sha256(b"".join(open(A+f,"rb").read() for f in ["app-tFdHIbZ4.js","arena.worker-q8test.js","memhook-q8test.js","app-6JNHr-ED.css","../index.html"])).hexdigest()[:10]
patch(f"{R}/assets/arena.worker-q8test.js",[('import"/DoodleResearchPreview/assets/memhook-q8test.js"','import"/DoodleResearchPreview/assets/memhook-q8test.js?v='+H+'"')])
patch(f"{R}/assets/app-tFdHIbZ4.js",[
 ('arena.worker-q8test.js"+(c?"?cpu=1"','arena.worker-q8test.js?v='+H+'"+(c?"&cpu=1"'),
 ('q?"?cache="','q?"&cache="'),
])
patch(f"{R}/index.html",[
 ('src="/DoodleResearchPreview/assets/app-tFdHIbZ4.js"','src="/DoodleResearchPreview/assets/app-tFdHIbZ4.js?v='+H+'"'),
 ('href="/DoodleResearchPreview/assets/app-6JNHr-ED.css"','href="/DoodleResearchPreview/assets/app-6JNHr-ED.css?v='+H+'"'),
 # the per-build crash-record reset follows the same version, so a refresh after any new build starts clean
 ('sessionStorage.getItem("doodle:build")!=="b8"','sessionStorage.getItem("doodle:build")!=="'+H+'"'),
 ('sessionStorage.setItem("doodle:build","b8")','sessionStorage.setItem("doodle:build","'+H+'")'),
])
print("version",H)
print("cpu patched")

# Patches the live build in place: GPU reset recovery, paused-bot set, canvas redraw, clearer error.
import sys
R=sys.argv[1]
def patch(path, pairs):
    s=open(path,encoding="utf-8").read()
    for a,b in pairs:
        n=s.count(a); assert n==1,(path,a[:60],n); s=s.replace(a,b)
    open(path,"w",encoding="utf-8").write(s)
P='globalThis.__doodlePaused'
restart=('globalThis.__doodleRestart=async()=>{if(globalThis.__doodleRestarting||!k.current)return;'
 'if((globalThis.__doodleRestarts=(globalThis.__doodleRestarts||0)+1)>3)return;globalThis.__doodleRestarting=!0;'
 'try{const P='+P+',bad=["s4","s3","b","s2"].find(K=>!P.has(K)&&(g.current[K].ready||s.current===K));bad&&(P.add(bad),globalThis.__doodleSavePaused());'
 'u.current++;s.current=null;const old=A;y.current=null;globalThis.__doodleLoopGen=(globalThis.__doodleLoopGen||0)+1;try{await old.stop()}catch{}if(!k.current)return;'
 'A=LE(globalThis.__doodlePCB);y.current=A;oe();f.current={};S.current.clear();'
 'const I=Object.fromEntries(hn.map(K=>[K,{...g.current[K],stage:P.has(K)?"Load when needed":"Waiting",paused:P.has(K),ready:!1,sessionReady:!1,percent:0,error:"",inferenceError:"",predictions:[],wordsReady:!1,readoutReady:!1}]));g.current=I;h(I);'
 'window.dispatchEvent(new Event("doodle:redraw"))}finally{globalThis.__doodleRestarting=!1}globalThis.__doodleRun()},')
patch(f"{R}/assets/app-tFdHIbZ4.js",[
 # bots read a CPU-backed copy of the strokes, never a GPU canvas that Safari can reset
 ('b=m.getContext("2d");return b?(b.fillStyle="#ffffff"','b=m.getContext("2d",{willReadFrequently:!0});return b?(b.fillStyle="#ffffff"'),
 # redraw the visible canvas after Safari restores it, after a model restart, or on return to the tab
 ('U.addEventListener("selectstart",A),()=>{','U.addEventListener("selectstart",A),U.addEventListener("contextrestored",RZ),window.addEventListener("doodle:redraw",RZ),document.addEventListener("visibilitychange",RZ),()=>{'),
 ('U.removeEventListener("selectstart",A),','U.removeEventListener("selectstart",A),U.removeEventListener("contextrestored",RZ),window.removeEventListener("doodle:redraw",RZ),document.removeEventListener("visibilitychange",RZ),'),
 ('const A=D=>{!g.current&&D.cancelable&&D.preventDefault()};','const RZ=()=>{U.width=U.width,k()},A=D=>{!g.current&&D.cancelable&&D.preventDefault()};'),
 # worker reports a lost GPU device
 ('if(h.memstats){globalThis.__doodleMem&&globalThis.__doodleMem(h.memstats);return}','if(h.memstats){globalThis.__doodleMem&&globalThis.__doodleMem(h.memstats);return}if(h.gpulost){setTimeout(()=>globalThis.__doodleRestart&&globalThis.__doodleRestart(),0);return}'),
 ('catch(F){te()&&y.current===B&&M(R,{inferenceError:F.message})}','catch(F){te()&&y.current===B&&(M(R,{inferenceError:F.message}),/device|lost|gpu|memory|mapAsync|buffer/i.test(F.message)&&globalThis.__doodleRestart&&globalThis.__doodleRestart())}'),
 ('let A=LE(','let A=LE(globalThis.__doodlePCB='),
 ('return oe(),N.current=','return oe(),'+restart+'N.current='),
 ('finally{s.current=null}','finally{I===u.current&&(s.current=null)}'),
 ('M(ne,{stage:"Downloading",error:"",percent:0})','M(ne,{stage:"Downloading",error:"",percent:0,paused:!1})'),
 # load loop: restartable, generic paused set
 ('(async()=>{for(const ne of n?["s0"]:hn){if(!k.current)break;','(globalThis.__doodleRun=async()=>{const LG=globalThis.__doodleLoopGen=(globalThis.__doodleLoopGen||0)+1;for(const ne of n?["s0"]:hn){if(!k.current||LG!==globalThis.__doodleLoopGen)break;'),
 ('if(ne==="s4"&&globalThis.__doodleCrash===1){M("s4",{stage:"Load when needed"});continue}','if('+P+'.has(ne)){M(ne,{stage:"Load when needed",paused:!0});continue}'),
 ('globalThis.__doodleNext==="s4"&&globalThis.__doodleCrash===1&&(globalThis.__doodleNext=null)',P+'.has(globalThis.__doodleNext)&&(globalThis.__doodleNext=null)'),
 ('try{localStorage.setItem("doodle:loadAll","1")}catch{}','globalThis.__doodleAll=!0;try{localStorage.setItem("doodle:loadAll","1")}catch{}'),
 ('globalThis.__doodleCrash===1&&o.entries[le].stage==="Load when needed")&&!o.entries[le].ready){o.retry(le);return}',
  P+'.has(le)&&o.entries[le].stage==="Load when needed")&&!o.entries[le].ready){'+P+'.delete(le);globalThis.__doodleSavePaused();le==="s4"&&(()=>{try{sessionStorage.setItem("doodle:s4ok","1")}catch{}})();o.retry(le);return}'),
 ('globalThis.__doodleCrash===1?"Paused to save memory. Tap to try"','f.paused?"Paused to save memory. Tap to try"'),
 ('globalThis.__doodleCrash===1?"S4 was paused to keep the game running on this device. Tap S4 to try it anyway."',
  P+'.size?('+P+'.size===1&&'+P+'.has("s4")?"S4 is paused to save memory on this device. Tap S4 to load it.":"Some bots are paused so the game keeps running on this device. Tap a paused bot to try it anyway.")'),
 ('"Tap any other bot to add the other four models (about 480 MB, Wi‑Fi recommended)."',P+'.has("s4")?"Tap any other bot to add S2, B and S3 (about 270 MB, Wi‑Fi recommended).":"Tap any other bot to add the other four models (about 480 MB, Wi‑Fi recommended)."'),
 ('children:"Couldn’t read this drawing. Try again."','children:globalThis.__doodleRestarting?"Out of memory. Restarting…":"Missed that one. Keep drawing and it will try again."'),
])
patch(f"{R}/index.html",[
 ('globalThis.__doodleCrash=crash;','globalThis.__doodleCrash=crash;let paused=[];try{paused=JSON.parse(sessionStorage.getItem("doodle:paused")||"[]")}catch{}crash===1&&!paused.includes("s4")&&paused.push("s4");globalThis.__doodlePaused=new Set(paused);globalThis.__doodleSavePaused=()=>{try{sessionStorage.setItem("doodle:paused",JSON.stringify([...globalThis.__doodlePaused]))}catch{}};'),
 ('.matches})()</script>','.matches;globalThis.__doodlePhone&&!q.has("all")&&!q.has("s4cpu")&&!sessionStorage.getItem("doodle:s4ok")&&globalThis.__doodlePaused.add("s4")})()</script>'),
])
patch(f"{R}/assets/memhook-q8test.js",[
 ('globalThis.__doodleMemStats=','if(self.GPUAdapter){const rd=GPUAdapter.prototype.requestDevice;GPUAdapter.prototype.requestDevice=async function(...a){const d=await rd.apply(this,a);d.lost.then(i=>{if(i.reason!=="destroyed")self.postMessage({gpulost:i.message||"lost"})});return d}}\nglobalThis.__doodleMemStats='),
])
patch(f"{R}/assets/app-tFdHIbZ4.js",[('next:globalThis.__doodleNext||null}','next:globalThis.__doodleNext||null,cpu:ne==="s4"&&new URLSearchParams(location.search).has("s4cpu")}')])
patch(f"{R}/assets/arena.worker-q8test.js",[('executionProviders:[b]','executionProviders:[r.cpu?"wasm":b]')])
patch(f"{R}/assets/app-tFdHIbZ4.js",[
 ('for(const I of hn.slice(1))M(I,{stage:"Load when needed"})','for(const I of hn.slice(1))M(I,{stage:"Load when needed",paused:'+P+'.has(I)})'),
 ('for(const I of hn.slice(1))M(I,{stage:"Waiting"})','for(const I of hn.slice(1))'+P+'.has(I)||M(I,{stage:"Waiting"})'),
 ('globalThis.__doodleGo?"Tap to add all":f.paused?"Paused to save memory. Tap to try"','f.paused?"Paused to save memory. Tap to try":globalThis.__doodleGo?"Tap to add all"'),
])
print("v4 patched")

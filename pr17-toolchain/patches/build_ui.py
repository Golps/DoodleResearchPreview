# UI and guessing patches (applied after build_v4.py).
import sys
R=sys.argv[1]
def patch(path, pairs):
    s=open(path,encoding="utf-8").read()
    for a,b in pairs:
        n=s.count(a); assert n==1,(path,a[:60],n); s=s.replace(a,b)
    open(path,"w",encoding="utf-8").write(s)
UNDO='w.jsxs("button",{className:"pill pill-ghost","aria-label":"Undo last stroke",onClick:_.undo,disabled:ae||!_.hasInk,title:"Undo (⌘Z)",children:[w.jsx(IE,{size:17}),w.jsx("span",{className:"hidden sm:inline",children:"Undo"})]})'
CLEAR='w.jsxs("button",{className:"pill pill-ghost","aria-label":"Clear",onClick:_.clearDrawing,disabled:ae||!_.hasInk,children:[w.jsx(y5,{size:17}),w.jsx("span",{className:"hidden sm:inline",children:"Clear"})]})'
GIVE='A==="drawing"?w.jsxs("button",{className:"pill pill-ghost",onClick:_.giveUp,children:[w.jsx(o5,{size:17}),"Give up"]}):ae?w.jsxs("button",{className:"pill pill-ghost",onClick:oe,children:["Next ",E==="free"?"drawing":"word"," →"]}):w.jsx("span",{className:"tx-small text-ink-3",children:_.target?"60 seconds. Make your mark.":"Choose your word to begin."})'
HEAD='below:w.jsxs("div",{className:"flex min-h-10 items-center justify-between",children:['
patch(f"{R}/assets/app-tFdHIbZ4.js",[
 # toolbar: Give up alone on the left; Clear then Undo on the right (Undo at the far right)
 (HEAD+'w.jsxs("div",{className:"flex items-center gap-2",children:['+UNDO+','+CLEAR+']}),'+GIVE+']})',
  HEAD+GIVE+',w.jsxs("div",{className:"flex items-center gap-2",children:['+CLEAR+','+UNDO+']})]})'),
 # result card and "got it in" badge leave quickly when Next is tapped
 ('exit:{opacity:0,y:16},transition:{type:"spring",stiffness:440,damping:34,delay:b}','exit:{opacity:0,y:10,scale:.98,transition:{duration:.14,ease:"easeOut"}},transition:{type:"spring",stiffness:440,damping:34,delay:b}'),
 ('exit:{opacity:0,scale:.8},transition:{type:"spring",stiffness:420,damping:24,delay:.4}','exit:{opacity:0,scale:.8,transition:{duration:.12,ease:"easeOut"}},transition:{type:"spring",stiffness:420,damping:24,delay:.4}'),
 # guessing: never repeat a word in a round; when you pause, offer the next close runner-up (max 2 per pause)
 ('da=Na&&Ma[(ua+y.current.round)%Math.max(1,Ma.length)]||Ge[0];q(ua,da,Te,$,P)',
  'seen=x=>$e.guesses.some(Rt=>Rt.text===x.label);let da=Na&&Ma[(ua+y.current.round)%Math.max(1,Ma.length)]||Ge[0];if(seen(da)){const alt=K.idle?Ge.slice(1,6).find(x=>!seen(x)&&Ge[0].score-x.score<.03):null;da=alt||{...da,label:$e.guesses.at(-1).text}}q(ua,da,Te,$,P)'),
 ('J-K.lastAt<X||K.revision===K.lastRevision&&!K.confirm||_(!1)',
  'J-K.lastAt<X||(K.revision===K.lastRevision&&!K.confirm?J-K.lastAt>(re.pace==="quick"?1600:re.pace==="cautious"?3000:2200)&&(K.idleN||0)<2&&(K.idle=!0,K.idleN=(K.idleN||0)+1,_(!1)):(K.idle=!1,K.idleN=0,_(!1)))'),
])
patch(f"{R}/assets/app-tFdHIbZ4.js",[
 # no mouths on any bot; happiness shows through bouncing happy eyes
 ('(o==="eager"||o==="thinking")&&w.jsx("path",{d:`M28 ${x+11} Q32 ${x+15} 36 ${x+11}`,fill:"none",stroke:"#16130f",strokeWidth:"2.4",strokeLinecap:"round"})','!1'),
 ('o==="happy"?w.jsx("g",{fill:"none"','o==="happy"?w.jsx("g",{className:"creature-happy",fill:"none"'),
])
css=open(f"{R}/assets/app-6JNHr-ED.css",encoding="utf-8").read()
MARK="/* doodle: happy eyes */"
if MARK not in css:
    css+=MARK+("@keyframes creature-happy{0%,100%{transform:translateY(0) scaleY(1)}35%{transform:translateY(-1.6px) scaleY(1.18)}65%{transform:translateY(.4px) scaleY(.88)}}"
    ".creature-happy{transform-box:fill-box;transform-origin:center;animation:creature-happy 1.2s ease-in-out infinite}"
    "@media (prefers-reduced-motion:reduce){.creature-happy{animation:none}}"
    # dark mode: the top match in Settings > Testing kept its pale green row under white text
    "[data-theme=dark] .testing-predictions li:first-child{background:#1e3a26;color:#f5f5f7}"
    "[data-theme=dark] .testing-predictions li:first-child>span:last-child{color:#c7e8cf}"
    "")
    open(f"{R}/assets/app-6JNHr-ED.css","w",encoding="utf-8").write(css)
patch(f"{R}/assets/app-tFdHIbZ4.js",[
 # the drawing pad uses a software canvas, so a Safari graphics reset can't wipe it or reset its stroke colour
 ('function k(){const E=d.current,U=E==null?void 0:E.getContext("2d")','function k(){const E=d.current,U=E==null?void 0:E.getContext("2d",{willReadFrequently:!0})'),
 # ?all=1 always loads all five, even after crashes in this tab
 ('globalThis.__doodleCrash>=2||new URLSearchParams(location.search).has("single")','globalThis.__doodleCrash>=2&&!new URLSearchParams(location.search).has("all")||new URLSearchParams(location.search).has("single")'),
 ('pace:"balanced"','pace:(()=>{try{const v=localStorage.getItem("doodle:pace");return v==="quick"||v==="cautious"?v:"balanced"}catch{return"balanced"}})()'),
 ('onChange:()=>h.configure({pace:A})','onChange:()=>{try{localStorage.setItem("doodle:pace",A)}catch{}h.configure({pace:A})}'),
])
print("ui patched")

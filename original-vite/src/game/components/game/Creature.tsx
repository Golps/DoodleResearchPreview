import { useEffect, useRef } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import { RACER_BY_KEY, type RacerKey } from '@/lib/racers';
import { BODIES, CROWN_PATH, type Prim } from '@/lib/creatures';

export type Mood = 'idle'|'eager'|'thinking'|'happy'|'sad'|'sleepy';
export type Pulse = {kind:'hop'|'shake'|'jump';n:number}|null;
type GazeListener = (x:number,y:number)=>void;
const watchers = new Set<GazeListener>();
let frame:number|null=null;
let destination={x:0,y:0};
function flushGaze(){frame=null;watchers.forEach(update=>update(destination.x,destination.y));}
export function lookAt(x:number,y:number){destination={x,y};if(frame===null&&watchers.size)frame=requestAnimationFrame(flushGaze);}
function followPointer(event:PointerEvent){lookAt(event.clientX,event.clientY);}
function watch(listener:GazeListener){
  if(!watchers.size){window.addEventListener('pointermove',followPointer,{passive:true});window.addEventListener('pointerdown',followPointer,{passive:true});}
  watchers.add(listener);
  return()=>{watchers.delete(listener);if(!watchers.size){window.removeEventListener('pointermove',followPointer);window.removeEventListener('pointerdown',followPointer);if(frame!==null)cancelAnimationFrame(frame);frame=null;}};
}
export function BodyShape({prims,color,round}:{prims:Prim[];color:string;round?:number}){
  return <g fill={color} stroke={round?color:undefined} strokeWidth={round} strokeLinejoin="round">{prims.map((shape,index)=>{
    if('d' in shape)return <path key={index} d={shape.d}/>;
    if('c' in shape)return <circle key={index} cx={shape.c[0]} cy={shape.c[1]} r={shape.c[2]}/>;
    return <rect key={index} x={shape.r[0]} y={shape.r[1]} width={shape.r[2]} height={shape.r[3]} rx={shape.r[4]}/>;
  })}</g>;
}
export function Creature({k,size=44,mood='idle',pulse=null,crown=false,className}:{k:RacerKey;size?:number;mood?:Mood;pulse?:Pulse;crown?:boolean;className?:string}){
  const racer=RACER_BY_KEY[k],body=BODIES[racer.shape];
  const svg=useRef<SVGSVGElement>(null),pupils=useRef<SVGGElement>(null);
  const controls=useAnimationControls();
  useEffect(()=>watch((x,y)=>{
    if(!svg.current||!pupils.current)return;
    const rect=svg.current.getBoundingClientRect(),dx=x-rect.left-rect.width/2,dy=y-rect.top-rect.height/2;
    const length=Math.max(160,Math.hypot(dx,dy));
    pupils.current.style.transform=`translate(${dx/length*3}px,${dy/length*3}px)`;
  }),[]);
  useEffect(()=>{
    if(!pulse||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const animation=pulse.kind==='shake'?{x:[0,-3,3,-2,0],rotate:[0,-3,3,0]}:pulse.kind==='jump'?{y:[0,-16,0,-5,0],scale:[1,1.08,1]}:{y:[0,-7,0]};
    void controls.start({...animation,transition:{duration:pulse.kind==='jump'?.75:.4}});
  },[pulse,controls]);
  const left=32-body.gap,right=32+body.gap,y=body.eyeY;
  return <motion.div data-mood={mood} animate={controls} className={className} style={{width:size,height:size,position:'relative',flexShrink:0}}>
    <svg ref={svg} viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="overflow-visible">
      <BodyShape prims={body.prims} color={racer.color} round={body.round}/>
      {mood==='happy'?<g fill="none" stroke="#16130f" strokeWidth="3.2" strokeLinecap="round">{[left,right].map(x=><path key={x} d={`M${x-5} ${y+1} Q${x} ${y-5} ${x+5} ${y+1}`}/>)}</g>:<g className="creature-blink" style={{animationDelay:`-${(left+size)%7}s`}}>
        {[left,right].map(x=><ellipse key={x} cx={x} cy={y} rx="6.6" ry="7.6" fill="white"/>)}
        <g ref={pupils} style={{transition:'transform 120ms ease-out'}}>{[left,right].map(x=><g key={x}><circle cx={x} cy={y+(mood==='sad'?1.6:0)} r={mood==='sad'?3.1:3.7} fill="#16130f"/><circle cx={x+1.2} cy={y-1.3} r="1.1" fill="white"/></g>)}</g>
        {mood==='sleepy'&&[left,right].map(x=><rect key={x} x={x-7.5} y={y-8.4} width="15" height="14" fill={racer.color}/>)}
      </g>}
      {(mood==='eager'||mood==='thinking')&&<path d={`M28 ${y+11} Q32 ${y+15} 36 ${y+11}`} fill="none" stroke="#16130f" strokeWidth="2.4" strokeLinecap="round"/>}
    </svg>
    {mood==='sleepy'&&<span aria-hidden="true" className="creature-z pointer-events-none absolute font-extrabold text-ink" style={{left:size*.78,top:-size*.12,fontSize:Math.max(10,size*.3)}}>z</span>}
    {crown&&<motion.svg viewBox="0 0 32 22" aria-hidden="true" initial={{opacity:0,y:-16}} animate={{opacity:1,y:0,rotate:-12}} transition={{type:'spring',stiffness:380,damping:20}} style={{position:'absolute',width:size*.55,left:size*.06,top:-size*.32}}><path d={CROWN_PATH} fill="#FFC531" stroke="#16130f" strokeWidth="2" strokeLinejoin="round"/></motion.svg>}
  </motion.div>;
}

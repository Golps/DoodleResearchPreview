import React from'react';
import{motion}from'motion/react';
export function ArenaBoot({arena,onStart,securePreview}){
 const idle=arena.manualLoading&&!arena.loadingKey&&arena.readyCount===0;
 const ready=arena.readyCount>0,failed=Object.entries(arena.entries).find(([,e])=>e.error);
 return <motion.div className="arena-boot" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0,pointerEvents:'none'}} transition={{duration:.18}}><div className="arena-welcome" role="status" aria-live="polite"><h2>{ready?'Ready to draw':idle?'Ready when you are':'Getting ready'}</h2><p>{arena.manualLoading?(ready?'Tap another bot to switch models. One runs at a time on mobile.':idle?'Load S0 to begin. You choose when to add the other models.':'Loading your model. The others stay paused.'):(ready?'You can begin while the other models load.':'Loading the first model for your drawing.')}</p><button className="arena-start" disabled={!ready&&!idle} onClick={idle?()=>arena.retry('s0'):onStart}>{ready?'Start drawing':idle?'Load S0':'Loading…'}</button>{!ready&&failed&&<button className="arena-retry" onClick={()=>arena.retry(failed[0])}>Try again</button>}{securePreview&&<a className="arena-secure" href={securePreview}>Use the secure preview for faster recognition</a>}</div></motion.div>;
}

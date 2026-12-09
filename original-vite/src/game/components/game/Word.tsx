import { AnimatePresence, motion } from 'motion/react';
import { IconFlameFilled } from '@tabler/icons-react';

type StreakProps = { n: number; unit?: string; title: string };
export function StreakChip({n, unit, title}: StreakProps) {
  const visible = n >= 2;
  return <AnimatePresence initial={false}>
    {visible && <motion.span key="current-streak" title={title} className="streak-chip tx-label inline-flex items-center gap-1 rounded-full py-1 pr-2.5 pl-1.5 text-white" initial={{opacity:0, scale:.65}} animate={{opacity:1, scale:1}} exit={{opacity:0, scale:.8, y:8}} transition={{type:'spring', stiffness:500, damping:22}}>
      <IconFlameFilled size={14} className="text-[#FF8A3D]" />
      <span className="tx-num" aria-live="polite">{n}</span>
      {unit && <span className="text-white/70">{unit}</span>}
    </motion.span>}
  </AnimatePresence>;
}
export function Word({word}:{word:string}) {
  return <AnimatePresence mode="wait" initial={false}>
    <motion.h1 key={word} aria-label={word} className={`tx-word ${word.length > 30 ? 'word-very-long' : ''}`} initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-4}} transition={{duration:.18,ease:[.2,.7,.2,1]}}>{word}</motion.h1>
  </AnimatePresence>;
}

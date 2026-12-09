import {useId,useState} from 'react';
import {motion,AnimatePresence,useReducedMotion} from 'motion/react';
import {IconChevronRight} from '@tabler/icons-react';
export function Disclosure({title,children,className=''}:{title:string;children:React.ReactNode;className?:string}){
 const [open,setOpen]=useState(false),id=useId(),reduced=useReducedMotion();
 return <section className={'settings-disclosure '+className}><button type="button" className="disclosure-trigger" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}><motion.span animate={{rotate:open?90:0}} transition={{duration:reduced?0:.2}}><IconChevronRight size={17} stroke={1.8}/></motion.span>{title}</button><AnimatePresence initial={false}>{open&&<motion.div id={id} initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}} transition={{duration:reduced?0:.24,ease:[.22,1,.36,1]}} style={{overflow:'hidden'}}><div className="disclosure-content">{children}</div></motion.div>}</AnimatePresence></section>;
}

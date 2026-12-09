import {useEffect,useState} from 'react';
import {DockItem} from './Nav';
import {IconMoon,IconSun} from '@tabler/icons-react';
export function ThemeToggle(){
 const [dark,setDark]=useState(()=>document.documentElement.dataset.theme==='dark');
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#111113':'#f5f5f7');try{localStorage.setItem('doodle:theme',dark?'dark':'light');}catch{}},[dark]);
 return <DockItem id="theme" icon className="theme-toggle" aria-label={dark?'Switch to light mode':'Switch to dark mode'} aria-pressed={dark} onClick={()=>setDark(v=>!v)}>{dark?<IconSun size={20} stroke={1.7}/>:<IconMoon size={20} stroke={1.7}/>}</DockItem>;
}

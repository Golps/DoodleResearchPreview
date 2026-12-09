import { useEffect, useState, type ReactNode, type ComponentProps } from 'react';
import { IconTrophy, IconVolume, IconVolumeOff } from '@tabler/icons-react';
import { onSoundChange, setSoundOn, soundOn, sound } from './sound';

export function Dock({children,className=''}:{children:ReactNode;className?:string}) {
  return <div className={`dock ${className}`}>{children}</div>;
}
type ItemProps = {id:string;icon?:boolean;className?:string;children:ReactNode;onWarm?:()=>void} & Omit<ComponentProps<'button'>, 'children'|'id'> & {href?:string};
export function DockItem({id,icon,className='',children,onWarm,href,...props}:ItemProps) {
  const [hovered,setHovered] = useState(false);
  const cls = `dock-item ${icon?'dock-item-icon':''} ${className}`;
  const content = <>{hovered&&<span aria-hidden="true" className="dock-highlight absolute inset-0 rounded-[9px] bg-white/70"/>}<span className="relative flex items-center gap-[inherit]">{children}</span></>;
  const events = {onPointerEnter:(e:React.PointerEvent)=>{onWarm?.();setHovered(e.pointerType==='mouse');},onPointerLeave:()=>setHovered(false),onBlur:()=>setHovered(false)};
  if (href) return <a href={href} className={cls} {...events}>{content}</a>;
  return <button type="button" data-control={id} className={cls} {...events} {...props}>{content}</button>;
}
export function SoundToggle({inDock,className=''}:{inDock?:boolean;className?:string}) {
  const [enabled,setEnabled] = useState(soundOn);
  useEffect(()=>onSoundChange(()=>setEnabled(soundOn())),[]);
  const label = enabled?'Mute sounds':'Turn sounds on';
  const toggle = ()=>{const next=!soundOn();setSoundOn(next);if(next)void sound.unlock().then(ready=>{if(ready&&soundOn())sound.pick();});};
  const icon = enabled?<IconVolume size={18} stroke={2}/>:<IconVolumeOff size={18} stroke={2}/>;
  return inDock?<DockItem id="sound" icon className={className} aria-label={label} title={label} onClick={toggle}>{icon}</DockItem>:<button type="button" className={`pill pill-ghost pill-icon ${className}`} aria-label={label} onClick={toggle}>{icon}</button>;
}
export function BoardButton({onClick}:{onClick:()=>void}) {
  return <DockItem id="board" onClick={onClick} aria-label="Leaderboard" className="max-sm:w-9 max-sm:justify-center max-sm:px-0"><IconTrophy size={17} stroke={2}/><span className="hidden sm:inline">Leaderboard</span></DockItem>;
}

import {useEffect,useState} from 'react';
import {onSoundChange,setSoundOn,sound,soundOn} from './sound';
export function SoundControls(){
 const streamRoute=new URLSearchParams(location.search).get('audioRoute')==='stream';
 const [enabled,setEnabled]=useState(soundOn);
 useEffect(()=>onSoundChange(()=>setEnabled(soundOn())),[]);
 return <section className="sound-controls"><label className="settings-toggle"><span><strong>Sound effects</strong><small>{streamRoute?'Experimental effects output. Stops when you leave the page.':'Notes for guesses and victories. On iPhone, turn off Silent mode to hear them.'}</small></span><input type="checkbox" role="switch" checked={enabled} onChange={e=>{const on=e.target.checked;setSoundOn(on);if(on)void sound.unlock();}}/></label></section>;
}

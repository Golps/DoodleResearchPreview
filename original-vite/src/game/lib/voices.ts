import type { RacerKey } from './racers';
export type Moment = 'win'|'also'|'wrong'|'close'|'lose'|'stumped'|'doze';
type Voice={vibe:string;bio:string;lines:Record<Moment,string[]>};
const makeVoice=(vibe:string,win:string[],wrong:string[],stumped:string[]):Voice=>({vibe,bio:'An animated guide to one Apple image encoder. Expressions and dialogue are presentation, not model reasoning.',lines:{win,wrong,stumped,also:['I see it now','That shape fits'],close:['Getting clearer','One more detail'],lose:['Nice drawing','Another round?'],doze:['Taking a moment']}});
export const VOICES:Record<RacerKey,Voice>={
  pip:makeVoice('the quick observer',['Found the shape!','That clicks'],['Another possibility','Let me reconsider'],['Still a puzzle','A few more lines?']),
  nib:makeVoice('the careful observer',['The pieces fit','That explains it'],['A different angle','Checking again'],['More clues would help','An unusual shape']),
  orbit:makeVoice('the curious observer',['There it is!','I see the idea'],['New direction','Try that again'],['Still exploring','Keep drawing']),
  moss:makeVoice('the patient observer',['A clear picture','Lovely, got it'],['Looking afresh','Reconsidering that'],['Take your time','Something distinctive']),
  dot:makeVoice('the broad observer',['Recognized it','Now it makes sense'],['Another reading','Let me look again'],['An open question','A little more detail?']),
  pebble:makeVoice('the steady observer',['I have it','That matches'],['Adjusting my guess'],['A curious sketch']),
  zig:makeVoice('the lively observer',['Aha, the shape!','It came together'],['Trying another idea'],['What comes next?']),
};
export function say(key:RacerKey,moment:Moment):string {const candidates=VOICES[key].lines[moment];return candidates[Math.floor(Math.random()*candidates.length)];}

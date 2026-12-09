// Presentation only: leases prevent two visible bots from sharing a status line.
export const THINKING_PHRASES=['Looking closer…','Thinking…','Following your strokes…','Considering the shape…','Taking another look…','Watching it take shape…','Looking for clues…','Working it out…','Studying the details…','Making connections…','Checking the outline…','Considering a few ideas…','Looking at the whole picture…','Following the outline…','Giving it some thought…'];
const leases=new Map();
export function reserveThinkingText(owner,previous='',now=performance.now(),random=Math.random){
 for(const[text,lease]of leases)if(lease.expires<=now)leases.delete(text);
 const options=THINKING_PHRASES.filter(text=>text!==previous&&!leases.has(text));
 const text=options[Math.floor(random()*options.length)];
 if(!text)return previous; // Pool exceeds simultaneous active + fading lines.
 for(const lease of leases.values())if(lease.owner===owner&&lease.expires===Infinity)lease.expires=now+500;
 leases.set(text,{owner,expires:Infinity});return text;
}
export function releaseThinkingText(owner,now=performance.now()){for(const lease of leases.values())if(lease.owner===owner)lease.expires=Math.min(lease.expires,now+500);}
export function ownsThinkingText(owner,text,now=performance.now()){const lease=leases.get(text);return lease?.owner===owner&&lease.expires>now;}

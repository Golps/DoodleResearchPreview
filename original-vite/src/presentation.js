// Reading time and bot response beats are independent of inference frequency.
export const PRESENTATION={thinkingMs:480,minGuessMs:2400,betweenPalsMs:80,strikeMs:420};
export const readingMs=label=>700+Math.min(300,label.length*12);
export const responseDelay=(random=Math.random)=>40+random()*360;
export function freshPresentations(count=6,random=Math.random){
 const order=Array.from({length:count},(_,i)=>i);
 for(let i=count-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
 return Array.from({length:count},(_,i)=>({pending:null,revealTimer:null,thinkTimer:null,thinkAt:null,shownAt:null,initialLag:order[i]*90+random()*90}));
}

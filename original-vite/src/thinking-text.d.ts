export const THINKING_PHRASES:string[];
export function reserveThinkingText(owner:string,previous?:string,now?:number,random?:()=>number):string;
export function releaseThinkingText(owner:string,now?:number):void;
export function ownsThinkingText(owner:string,text:string,now?:number):boolean;

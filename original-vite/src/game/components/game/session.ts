// Local session statistics. There are no global statistics or network calls.
import {RACERS} from '@/lib/racers';
export function readSession(){
 let records:{winner:string|null;ms:number;word:string}[]=[];try{records=JSON.parse(localStorage.getItem('doodle:arena-results')||'[]');}catch{}
 const rows=Object.fromEntries(RACERS.map(r=>{const wins=records.filter(x=>x.winner===r.key);return [r.key,{rounds:records.length,wins:wins.length,solves:wins.length,solveMs:wins.reduce((a,b)=>a+b.ms,0)}];}));return {rounds:records.length,rows};
}
export function onSession(fn:()=>void){window.addEventListener('doodle:stats',fn);return()=>window.removeEventListener('doodle:stats',fn);}

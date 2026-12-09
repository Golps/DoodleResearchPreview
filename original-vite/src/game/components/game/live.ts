import {RACERS} from '@/lib/racers';
import {useEffect,useState} from 'react';
import {onSession,readSession} from './session';
function snapshot(){
 let records:{winner:string|null;ms:number;word:string}[]=[];try{records=JSON.parse(localStorage.getItem('doodle:arena-results')||'[]');}catch{}
 const session=readSession();
 return {rows:RACERS.map(r=>{const row=session.rows[r.key],wins=records.filter(x=>x.winner===r.key).sort((a,b)=>a.ms-b.ms);return {...row,key:r.key,avgSolveMs:row.solves?row.solveMs/row.solves:null,fastest:wins[0]?{ms:wins[0].ms,w:wins[0].word}:null,best:[...new Set(wins.map(x=>x.word))].slice(0,3),tic:null as {g:string;n:number}|null,funny:null as {w:string;g:string}|null};})};
}
export function useBoard(open:boolean){const [data,setData]=useState(snapshot);useEffect(()=>{if(!open)return;setData(snapshot());return onSession(()=>setData(snapshot()));},[open]);return {data};}

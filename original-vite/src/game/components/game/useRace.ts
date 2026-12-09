// UI state contracts. Scheduling and scoring live in local-race.js.
import type { RacerKey } from '@/lib/racers';
export const PAUSED = 'paused';
export type Phase = 'loading'|'ready'|'drawing'|'won'|'over';
export type LaneGuess = {id:number;text:string;verdict:'wrong'|'close'|'correct'|'pending';at:number;score?:number};
export type Lane = {key:RacerKey;looking:boolean;guesses:LaneGuess[];solvedAt:number|null;won:boolean;out:string|null;note:string|null;lastLatency:number|null;looks:number;waitingForDetail?:boolean;preparation?:{enabled?:boolean;ready:boolean;stage:string;percent:number;loadingBlocked?:boolean;blocked?:boolean;error?:string};modelError?:string};

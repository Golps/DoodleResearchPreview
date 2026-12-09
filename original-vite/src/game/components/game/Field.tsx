import { useSyncExternalStore } from 'react';
import { type RacerKey } from '@/lib/racers';
import { LaneRow } from './LaneRow';
import type { Lane, Phase } from './useRace';

const mobileQuery = '(max-width:899px)';
function subscribeWidth(update: () => void) {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener('change', update);
  return () => query.removeEventListener('change', update);
}
function isMobile() { return window.matchMedia(mobileQuery).matches; }

export function Ticker({ value, className = '' }: { value: number; className?: string }) {
  return <span className={`tx-num inline-flex overflow-hidden ${className}`} aria-label={value.toLocaleString('en-US')}>{value.toLocaleString('en-US')}</span>;
}
export function FieldHead({ today, note }: { today: number | null; note?: string }) {
  return <div className="flex items-baseline justify-between gap-3 px-1">
    <p className="tx-label text-ink-2">The field</p>
    <p className="tx-small text-ink-2">{today ? `${today.toLocaleString('en-US')} ${today === 1 ? 'doodle' : 'doodles'} today` : note ?? 'one open model from each lab'}</p>
  </div>;
}
type Props = {lanes:Lane[]; phase:Phase; winner:RacerKey|null; wins?:Partial<Record<RacerKey,number>>; dozing?:boolean; onOpen?:(key:RacerKey, from:DOMRect)=>void; attentive?:boolean};
export function FieldList({lanes, phase, winner, wins, dozing, onOpen, attentive = true}: Props) {
  const compact = useSyncExternalStore(subscribeWidth, isMobile, () => false);
  const layout = compact ? 'grid grid-cols-2 gap-2 [&>li:last-child:nth-child(odd)]:col-span-2' : 'flex flex-col gap-2';
  return <ul className={layout}>{lanes.map(lane => <LaneRow key={lane.key} lane={lane} phase={phase} isWinner={lane.key === winner && (phase === 'won' || phase === 'over')} winner={winner} wins={wins?.[lane.key] ?? 0} dozing={dozing} onOpen={onOpen} compact={compact} attentive={attentive} />)}</ul>;
}

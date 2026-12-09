import { useEffect, useState, type CSSProperties } from 'react';
import { RULES } from '@/lib/racers';

type ClockProps = { startedAt: number | null; endedAt: number | null };
const radius = 9;
const perimeter = 2 * Math.PI * radius;

export function Clock({ startedAt, endedAt }: ClockProps) {
  const [instant, setInstant] = useState(() => performance.now());
  useEffect(() => {
    if (startedAt === null || endedAt !== null) return;
    setInstant(performance.now());
    const interval = window.setInterval(() => setInstant(performance.now()), 200);
    return () => window.clearInterval(interval);
  }, [startedAt, endedAt]);

  const elapsed = startedAt === null ? 0 : (endedAt ?? (instant - startedAt));
  const remaining = Math.max(0, Math.ceil(RULES.roundSeconds - elapsed / 1000));
  const urgent = startedAt !== null && endedAt === null && remaining <= 10;
  const ringStyle = {
    '--len': perimeter,
    animationDuration: `${RULES.roundSeconds}s`,
    animationPlayState: endedAt === null ? 'running' : 'paused',
    transition: 'stroke 0.3s',
  } as CSSProperties;

  return <span role="timer" aria-label={`${remaining} seconds left`} className={`pill gap-2 pl-2 pr-3.5${urgent ? ' clock-urgent' : ''}`} style={{cursor: 'default'}}>
    <svg viewBox="0 0 24 24" className="size-6 -rotate-90" aria-hidden="true">
      <circle cx="12" cy="12" r={radius} fill="none" stroke="var(--ink-4)" strokeWidth="3.4" />
      <circle key={startedAt ?? 'idle'} cx="12" cy="12" r={radius} fill="none" stroke={urgent ? '#F2442E' : 'var(--ink)'} strokeWidth="3.4" strokeLinecap="round" strokeDasharray={startedAt === null ? undefined : perimeter} className={startedAt === null ? undefined : 'clock-ring'} style={startedAt === null ? undefined : ringStyle} />
    </svg>
    <span className={`tx-num min-w-[3ch] text-[1.0625rem] font-bold${urgent ? ' text-bad' : ''}`}>{remaining}s</span>
  </span>;
}

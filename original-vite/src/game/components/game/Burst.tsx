import { useMemo, type CSSProperties } from 'react';
import { RACERS } from '@/lib/racers';

type Particle = { x: number; y: number; angle: number; color: string; size: number; circle: boolean; delay: number };
function createParticles(seed: number, winner: string): Particle[] {
  const colors = [winner, winner, ...RACERS.map(({ color }) => color)];
  const particles: Particle[] = [];
  let state = (seed ^ 0x9e3779b9) >>> 0;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  for (let n = 0; n < 46; n++) {
    const angle = random() * Math.PI * 2;
    const distance = 130 + random() * 170;
    particles.push({x: Math.cos(angle) * distance, y: Math.sin(angle) * distance - 50, angle: random() * 300 - 150, color: colors[Math.floor(random() * colors.length)], size: random() < .25 ? 12 : 8, circle: random() < .33, delay: Math.floor(random() * 6) * 16});
  }
  return particles;
}
export function Burst({ seed, color }: { seed: number; color: string }) {
  const particles = useMemo(() => createParticles(seed, color), [seed, color]);
  return <div aria-hidden="true" className="burst pointer-events-none absolute inset-0 z-20 grid place-items-center overflow-visible">
    {particles.map((particle, index) => {
      const style = { width: particle.size, height: particle.circle ? particle.size : particle.size * .45, borderRadius: particle.circle ? 999 : 2, background: particle.color, '--x': `${particle.x}px`, '--y': `${particle.y}px`, '--r': `${particle.angle}deg`, animationDelay: `${particle.delay}ms` } as CSSProperties;
      return <span className="burst-fleck absolute" style={style} key={index} />;
    })}
  </div>;
}

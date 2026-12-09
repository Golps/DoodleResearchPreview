import { useEffect, useImperativeHandle, useRef, type PointerEvent as ReactPointerEvent, type Ref } from 'react';
import { SPACE, paint, snapshot, snapshotPixels, strokeLength, type Point, type Stroke } from '@/lib/sketch';
import { lookAt } from './Creature';
import { sound } from './sound';

export type SketchpadHandle = {
  undo: () => void;
  clear: () => void;
  ink: () => number;
  strokeCount: () => number;
  snapshot: (size: number) => string | null;
  snapshotPixels: (size: number) => ImageData | null;
  strokes: () => Stroke[];
  load: (packed: number[][]) => void;
};
type Props = { ref?: Ref<SketchpadHandle>; locked: boolean; onStrokeStart?: () => void; onChange?: () => void; className?: string };

export function Sketchpad({ ref, locked, onStrokeStart, onChange, className }: Props) {
  const surface = useRef<HTMLCanvasElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const marks = useRef<Stroke[]>([]);
  const pointer = useRef<{ id: number; mark: Stroke } | null>(null);
  const pendingFrame = useRef<number | null>(null);
  const callbacks = useRef({onStrokeStart, onChange});
  callbacks.current = {onStrokeStart, onChange};
  const lock = useRef(locked);
  lock.current = locked;

  function redraw() {
    const canvas = surface.current, ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = canvas.width / SPACE;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    paint(ctx, marks.current, document.documentElement.dataset.theme === 'dark' ? '#f2f2f7' : '#14181f');
  }
  function requestPaint() {
    if (pendingFrame.current !== null) return;
    pendingFrame.current = requestAnimationFrame(() => {
      pendingFrame.current = null;
      redraw();
      callbacks.current.onChange?.();
    });
  }
  function stopDrawing() {
    if (!pointer.current) return;
    pointer.current.mark.done = true;
    pointer.current = null;
    sound.pen.up();
    requestPaint();
  }
  function point(event: {clientX:number; clientY:number; pressure:number}): Point {
    const bounds = surface.current!.getBoundingClientRect();
    lookAt(event.clientX, event.clientY);
    return [(event.clientX - bounds.left) / bounds.width * SPACE, (event.clientY - bounds.top) / bounds.height * SPACE, event.pressure || .5];
  }
  useImperativeHandle(ref, () => ({
    undo() { if (!pointer.current && marks.current.length) { marks.current.pop(); requestPaint(); } },
    clear() { if (pointer.current) sound.pen.up(); pointer.current = null; marks.current = []; requestPaint(); },
    ink: () => marks.current.reduce((sum, mark) => sum + strokeLength(mark.points), 0),
    strokeCount: () => marks.current.length,
    snapshot: size => snapshot(marks.current, size),
    snapshotPixels: size => snapshotPixels(marks.current, size),
    strokes: () => marks.current,
    load(packed) {
      if (pointer.current) sound.pen.up();
      pointer.current = null;
      marks.current = packed.map(values => {
        const points: Point[] = [];
        for (let i = 0; i + 1 < values.length; i += 3) points.push([values[i], values[i + 1], .5]);
        return {points, done:true};
      });
      requestPaint();
    },
  }));
  useEffect(() => { if (locked) stopDrawing(); }, [locked]);
  useEffect(() => {
    const element = container.current, canvas = surface.current;
    if (!element || !canvas) return;
    const resize = new ResizeObserver(() => {
      const width = Math.round(element.clientWidth * Math.min(devicePixelRatio || 1, 2.5));
      if (width > 0 && canvas.width !== width) { canvas.width = width; canvas.height = width; redraw(); }
    });
    const theme = new MutationObserver(redraw);
    resize.observe(element);
    theme.observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
    const suppress = (event: Event) => { if (!lock.current && event.cancelable) event.preventDefault(); };
    canvas.addEventListener('touchstart', suppress, {passive:false});
    canvas.addEventListener('touchmove', suppress, {passive:false});
    canvas.addEventListener('selectstart', suppress);
    return () => {
      resize.disconnect(); theme.disconnect();
      canvas.removeEventListener('touchstart', suppress); canvas.removeEventListener('touchmove', suppress); canvas.removeEventListener('selectstart', suppress);
      if (pendingFrame.current !== null) cancelAnimationFrame(pendingFrame.current);
      if (pointer.current) sound.pen.up();
    };
  }, []);
  function down(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (lock.current || pointer.current || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (event.cancelable) event.preventDefault();
    window.getSelection()?.removeAllRanges();
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Synthetic events may not support capture. */ }
    const mark: Stroke = {points:[point(event)], times:[performance.now()], done:false};
    marks.current.push(mark); pointer.current = {id:event.pointerId, mark};
    callbacks.current.onStrokeStart?.(); sound.pen.down(); requestPaint();
  }
  function move(event: ReactPointerEvent<HTMLCanvasElement>) {
    const current = pointer.current;
    if (!current || current.id !== event.pointerId) return;
    if (event.cancelable) event.preventDefault();
    const now = performance.now(), previous = current.mark.points.at(-1), previousTime = current.mark.times?.at(-1) ?? now;
    const samples = event.nativeEvent.getCoalescedEvents?.() || [];
    for (const sample of samples.length ? samples : [event.nativeEvent]) {
      current.mark.points.push(point(sample)); current.mark.times?.push(now);
    }
    const latest = current.mark.points.at(-1);
    if (previous && latest && now > previousTime) sound.pen.move(Math.hypot(latest[0] - previous[0], latest[1] - previous[1]) / (now - previousTime));
    requestPaint();
  }
  function up(event: ReactPointerEvent<HTMLCanvasElement>) { if (pointer.current?.id === event.pointerId) stopDrawing(); }
  return <div ref={container} className={['relative aspect-square w-full', className].filter(Boolean).join(' ')}>
    <canvas ref={surface} aria-label="Drawing canvas" role="img" onContextMenu={event => event.preventDefault()} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} style={{cursor: locked ? 'default' : 'var(--drawing-cursor, crosshair)'}} className="absolute inset-0 h-full w-full touch-none select-none" />
  </div>;
}

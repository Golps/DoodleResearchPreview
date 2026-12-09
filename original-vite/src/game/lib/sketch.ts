import { getStroke } from 'perfect-freehand';

export const SPACE = 1000;
export const PEN = 9;
export type Point = [number, number, number];
export type Stroke = { points: Point[]; path?: Path2D; done: boolean; times?: number[] };

export function packStrokes(strokes: Stroke[], start: number): number[][] {
  const result: number[][] = [];
  for (const stroke of strokes) {
    if (!stroke.points.length) continue;
    const packed: number[] = [];
    for (const [index, point] of stroke.points.entries()) {
      packed.push(Math.round(point[0]), Math.round(point[1]), Math.max(0, Math.round((stroke.times?.[index] ?? start) - start)));
    }
    result.push(packed);
  }
  return result;
}
export function strokeAt(packed: number[], time: number): Stroke | null {
  const points: Point[] = [];
  for (let index = 0; index + 2 < packed.length && packed[index + 2] <= time; index += 3) {
    points.push([packed[index], packed[index + 1], .5]);
  }
  return points.length ? { points, done: points.length * 3 === packed.length } : null;
}
export function strokePath(stroke: Stroke): Path2D {
  if (stroke.done && stroke.path) return stroke.path;
  const outline = getStroke(stroke.points, {size:PEN, thinning:.55, smoothing:.55, streamline:.45, simulatePressure:true, last:stroke.done});
  const path = new Path2D();
  if (outline.length < 2) {
    const point = stroke.points[0] ?? [0, 0];
    path.arc(point[0], point[1], PEN / 2, 0, 2 * Math.PI);
  } else {
    path.moveTo(outline[0][0], outline[0][1]);
    outline.slice(1).forEach((current, i) => {
      const next = outline[(i + 2) % outline.length];
      path.quadraticCurveTo(current[0], current[1], (current[0] + next[0]) / 2, (current[1] + next[1]) / 2);
    });
    path.closePath();
  }
  if (stroke.done) stroke.path = path;
  return path;
}
export function strokeLength(points: Point[]): number {
  return points.reduce((total, point, i) => i ? total + Math.hypot(point[0] - points[i-1][0], point[1] - points[i-1][1]) : total, points.length ? 4 : 0);
}
export function paint(ctx: CanvasRenderingContext2D, strokes: Stroke[], color: string) {
  ctx.fillStyle = color;
  strokes.filter(stroke => stroke.points.length > 0).forEach(stroke => ctx.fill(strokePath(stroke)));
}
export function renderSnapshot(strokes: Stroke[], size: number): HTMLCanvasElement | null {
  const bounds = {left:Infinity, top:Infinity, right:-Infinity, bottom:-Infinity};
  for (const stroke of strokes) for (const point of stroke.points) {
    bounds.left = Math.min(bounds.left, point[0]); bounds.right = Math.max(bounds.right, point[0]);
    bounds.top = Math.min(bounds.top, point[1]); bounds.bottom = Math.max(bounds.bottom, point[1]);
  }
  if (!Number.isFinite(bounds.left)) return null;
  const side = 1.18 * Math.max(bounds.right - bounds.left + PEN, bounds.bottom - bounds.top + PEN, 300);
  const scale = size / side, midX = (bounds.left + bounds.right) / 2, midY = (bounds.top + bounds.bottom) / 2;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const context = canvas.getContext('2d'); if (!context) return null;
  context.fillStyle = '#ffffff'; context.fillRect(0, 0, size, size);
  context.setTransform(scale, 0, 0, scale, size / 2 - midX * scale, size / 2 - midY * scale);
  paint(context, strokes, '#111111');
  return canvas;
}
export function snapshot(strokes: Stroke[], size: number): string | null { return renderSnapshot(strokes, size)?.toDataURL('image/png') ?? null; }
export function snapshotPixels(strokes: Stroke[], size: number): ImageData | null { const canvas = renderSnapshot(strokes, size); return canvas?.getContext('2d')?.getImageData(0, 0, size, size) ?? null; }

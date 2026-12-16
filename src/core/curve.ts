// A curve with points to drag (moonglass-165): a heating curve of temperature against the hour, a tone curve, an oven's bake. Pure:
// where a point may be put (inside its axes, never past the points beside it, on its steps), a point added and one taken away,
// the curve's value anywhere along it, straight, smooth or in steps, its path, and round ticks for its axes. The smooth curve
// is Fritsch and Carlson's monotone cubic, which never rises over or falls under the points it passes through, so a curve held
// between 15 and 25 stays there. Drawn by `src/preact/curve.tsx`.

import { round } from './plot.ts';

export type CurveShape = 'straight' | 'smooth' | 'steps';

export interface CurvePoint {
  x: number;
  y: number;
}

export interface CurveAxis {
  min: number;
  max: number;
  /** What a value goes by: a point lands on a whole step, and the arrows move it one (ten with Shift). A hundredth of the axis where none is said. */
  step?: number;
  /** A value as it is written on the axis and said of a point: `(hour) => `${hour}:00``. */
  said?: (value: number) => string;
  /** Where its lines are drawn and written; round ones where none are given. */
  ticks?: readonly number[];
}

const clamp = (value: number, least: number, most: number) => Math.max(least, Math.min(most, value));
const exact = (value: number) => Number(value.toPrecision(12));

/** How close two points may stand along an axis: its step, or a thousandth of it. */
export const gapOf = ({ min, max, step }: CurveAxis): number => step ?? (max - min) / 1000;

/** How far the arrows move a point along an axis: its step, or a hundredth of it. */
export const stepOf = ({ min, max, step }: CurveAxis): number => step ?? (max - min) / 100;

/** A value on its axis: inside it, on a whole step from its least where it has steps. */
export function onAxis(value: number, axis: CurveAxis): number {
  const inside = clamp(value, axis.min, axis.max);
  if (!axis.step) return exact(inside);
  const stepped = axis.min + Math.round((inside - axis.min) / axis.step) * axis.step;
  return exact(stepped > axis.max + 1e-9 ? stepped - axis.step : stepped);
}

/** The points in order along x. */
export function curveSorted(points: readonly CurvePoint[]): CurvePoint[] {
  return [...points].sort((a, b) => a.x - b.x);
}

/**
 * Where the point at `index` stands when it is asked to be at `to`: inside the axes, on their steps, and along x at least a
 * step after the point before it and before the point after it. With `held`, the first and the last keep to the ends of x.
 */
export function placePoint(points: readonly CurvePoint[], index: number, to: CurvePoint, x: CurveAxis, y: CurveAxis, held = false): CurvePoint {
  const gap = gapOf(x);
  const last = points.length - 1;
  const least = index > 0 ? points[index - 1]!.x + gap : x.min;
  const most = index < last ? points[index + 1]!.x - gap : x.max;
  let along = clamp(onAxis(to.x, x), least, most);
  if (held && index === 0) along = x.min;
  if (held && index === last) along = x.max;
  return { x: exact(along), y: onAxis(to.y, y) };
}

/** The points with the one at `index` put where it may stand nearest `to`. */
export function movedPoints(points: readonly CurvePoint[], index: number, to: CurvePoint, x: CurveAxis, y: CurveAxis, held = false): CurvePoint[] {
  return points.map((one, n) => (n === index ? placePoint(points, index, to, x, y, held) : one));
}

/** A point added at `at`, in its order: null where another stands within a step of it along x, or `most` are there already. */
export function addedPoint(points: readonly CurvePoint[], at: CurvePoint, x: CurveAxis, y: CurveAxis, most = Infinity): { points: CurvePoint[]; index: number } | null {
  if (points.length >= most) return null;
  const put = { x: onAxis(at.x, x), y: onAxis(at.y, y) };
  if (points.some((one) => Math.abs(one.x - put.x) < gapOf(x) - 1e-9)) return null;
  const after = points.findIndex((one) => one.x > put.x);
  const index = after < 0 ? points.length : after;
  return { points: [...points.slice(0, index), put, ...points.slice(index)], index };
}

/** The points without the one at `index`: null where that would leave fewer than `least`, or it is an end that is held. */
export function removedPoint(points: readonly CurvePoint[], index: number, least = 2, held = false): CurvePoint[] | null {
  if (points.length <= least || index < 0 || index >= points.length) return null;
  if (held && (index === 0 || index === points.length - 1)) return null;
  return points.filter((_, n) => n !== index);
}

/** Where a point is added beside the one at `index` by the keys: halfway to the next along x (to the one before, from the last), on the curve. */
export function pointBeside(points: readonly CurvePoint[], index: number, shape: CurveShape, x: CurveAxis, y: CurveAxis): CurvePoint | null {
  if (points.length < 2) return null;
  const from = index >= points.length - 1 ? points.length - 2 : index;
  const along = onAxis((points[from]!.x + points[from + 1]!.x) / 2, x);
  if (along - points[from]!.x < gapOf(x) - 1e-9 || points[from + 1]!.x - along < gapOf(x) - 1e-9) return null;
  return { x: along, y: onAxis(curveAt(points, along, shape)!, y) };
}

/** The slope at each point of a smooth curve that never rises over or falls under its points (Fritsch and Carlson). */
export function slopesOf(points: readonly CurvePoint[]): number[] {
  const n = points.length;
  if (n < 2) return points.map(() => 0);
  const rise = points.slice(1).map((one, i) => (one.y - points[i]!.y) / (one.x - points[i]!.x || 1));
  const slopes = points.map((_, i) => (i === 0 ? rise[0]! : i === n - 1 ? rise[n - 2]! : rise[i - 1]! * rise[i]! <= 0 ? 0 : (rise[i - 1]! + rise[i]!) / 2));
  rise.forEach((d, i) => {
    if (d === 0) {
      slopes[i] = 0;
      slopes[i + 1] = 0;
      return;
    }
    const [a, b] = [slopes[i]! / d, slopes[i + 1]! / d];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      slopes[i] = t * a * d;
      slopes[i + 1] = t * b * d;
    }
  });
  return slopes;
}

/** The curve's value at `along`: the first point's before it and the last's after it; null with no points. */
export function curveAt(points: readonly CurvePoint[], along: number, shape: CurveShape = 'straight'): number | null {
  if (!points.length) return null;
  if (along <= points[0]!.x) return points[0]!.y;
  if (along >= points.at(-1)!.x) return points.at(-1)!.y;
  const i = points.findIndex((one, n) => n < points.length - 1 && along < points[n + 1]!.x && along >= one.x);
  const [a, b] = [points[i]!, points[i + 1]!];
  if (shape === 'steps') return a.y;
  const h = b.x - a.x;
  const t = (along - a.x) / h;
  if (shape === 'straight') return a.y + (b.y - a.y) * t;
  const slopes = slopesOf(points);
  const [t2, t3] = [t * t, t * t * t];
  return (2 * t3 - 3 * t2 + 1) * a.y + (t3 - 2 * t2 + t) * h * slopes[i]! + (-2 * t3 + 3 * t2) * b.y + (t3 - t2) * h * slopes[i + 1]!;
}

/** The SVG path through the points from the first to the last, each placed on the page by `place`. */
export function pathThrough(points: readonly CurvePoint[], shape: CurveShape, place: (point: CurvePoint) => readonly [number, number]): string {
  if (!points.length) return '';
  const said = (point: CurvePoint) => place(point).map((one) => +one.toFixed(2)).join(' ');
  const slopes = shape === 'smooth' ? slopesOf(points) : [];
  return points
    .map((one, i) => {
      if (i === 0) return `M${said(one)}`;
      const before = points[i - 1]!;
      if (shape === 'steps') return `L${said({ x: one.x, y: before.y })}L${said(one)}`;
      if (shape === 'straight') return `L${said(one)}`;
      const third = (one.x - before.x) / 3;
      return `C${said({ x: before.x + third, y: before.y + slopes[i - 1]! * third })} ${said({ x: one.x - third, y: one.y - slopes[i]! * third })} ${said(one)}`;
    })
    .join('');
}

/** Round values from the least to the most of an axis, about `count` of them: 1, 2 or 5 times a power of ten apart. */
export function curveTicks(min: number, max: number, count = 5): number[] {
  if (!(max > min)) return [min];
  const step = round((max - min) / Math.max(1, count - 1), true) || 1;
  const ticks: number[] = [];
  for (let at = Math.ceil(min / step - 1e-9) * step; at <= max + step * 1e-9; at += step) ticks.push(exact(at));
  return ticks;
}

/** How far a key moves a point: a step of its axis by an arrow, ten with Shift; null for any other key. */
export function keyMoved(key: string, shift: boolean, x: CurveAxis, y: CurveAxis): CurvePoint | null {
  const times = shift ? 10 : 1;
  const by: Record<string, CurvePoint> = {
    ArrowLeft: { x: -stepOf(x) * times, y: 0 },
    ArrowRight: { x: stepOf(x) * times, y: 0 },
    ArrowUp: { x: 0, y: stepOf(y) * times },
    ArrowDown: { x: 0, y: -stepOf(y) * times },
  };
  return by[key] ?? null;
}

/** A point as it is said: its x and its y in the app's words. */
export function pointSaid(point: CurvePoint, x: CurveAxis, y: CurveAxis): string {
  const said = (value: number, axis: CurveAxis) => (axis.said ? axis.said(value) : String(+value.toPrecision(6)));
  return `${said(point.x, x)}, ${said(point.y, y)}`;
}

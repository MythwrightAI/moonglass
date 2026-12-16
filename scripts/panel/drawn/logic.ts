// What the panel decides, as plain functions of plain values, so that a test can hold it with no page at all: from a value
// to its place and back, and what moving a point does.

import { axisOf } from '__KIT__/src/core/plot.ts';

export interface Point {
  /** How far along, from 0 to the panel's `long`. */
  at: number;
  /** How high, from 0 to its `most`. */
  value: number;
}

export interface Place {
  x: number;
  y: number;
}

/** The box the line is drawn in, in pixels, and what its far end and its top are worth. */
export interface Scale {
  left: number;
  top: number;
  width: number;
  height: number;
  long: number;
  most: number;
}

const held = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** The box inside `width` by `height`, with room for the figures beside it and under it. */
export const scaleOf = (width: number, height: number, long: number, most: number): Scale => ({ left: 44, top: 16, width: Math.max(1, width - 60), height: Math.max(1, height - 46), long, most });

export const placeOf = (scale: Scale, { at, value }: Point): Place => ({ x: scale.left + (at / scale.long) * scale.width, y: scale.top + (1 - value / scale.most) * scale.height });

export const valueAt = (scale: Scale, { x, y }: Place): Point => ({ at: ((x - scale.left) / scale.width) * scale.long, value: (1 - (y - scale.top) / scale.height) * scale.most });

/** One point moved to a value, in whole steps, inside the box and never past the points beside it. */
export function moved(points: readonly Point[], index: number, to: Point, { long, most }: Pick<Scale, 'long' | 'most'>): Point[] {
  const low = index > 0 ? points[index - 1]!.at + 1 : 0;
  const high = index < points.length - 1 ? points[index + 1]!.at - 1 : long;
  // Where the two beside it leave it no room along, it keeps its place and only its height is changed.
  const at = low > high ? points[index]!.at : held(Math.round(to.at), low, high);
  return points.map((one, n) => (n === index ? { at, value: held(Math.round(to.value), 0, most) } : one));
}

/** The line through the points, for an SVG path. */
export const pathOf = (scale: Scale, points: readonly Point[]): string => points.map((one, n) => `${n ? 'L' : 'M'}${placeOf(scale, one).x.toFixed(1)} ${placeOf(scale, one).y.toFixed(1)}`).join('');

/** The round figures an axis says, none past its end. */
export const marksOf = (end: number, ticks: number): number[] => axisOf([end], false, ticks).ticks.filter((one) => one <= end);

// A drawer over a view (decision 0175), its sums pure: the edge it takes for the room it is in, how wide it may be, and
// the width a key or a drag on its edge gives it.

import type { Edge } from './presence.ts';

/** The least it is, and the share of its room it leaves what is under it, at the least. */
export const DRAWER_LEAST = 240;
export const DRAWER_LEAVES = 0.15;
/** In a room narrower than this it comes up from the bottom instead. */
export const DRAWER_NARROW = 560;

/** The edge it stands at in a room `width` wide: the one asked for, or the bottom where there is no room beside. */
export function drawerEdge(edge: Edge, width: number, below = DRAWER_NARROW): Edge {
  return width > 0 && width < below && (edge === 'left' || edge === 'right') ? 'bottom' : edge;
}

/** A size kept between the least and what the room allows, in whole pixels. */
export function drawerSize(size: number, room: number, least = DRAWER_LEAST): number {
  const most = Math.max(0, room * (1 - DRAWER_LEAVES));
  return Math.round(Math.min(most, Math.max(Math.min(least, most), size)));
}

/** The size after a drag of `by` pixels along the way it opens (right or down), from `size`. */
export function drawerDragged(edge: Edge, size: number, by: number): number {
  return edge === 'left' || edge === 'top' ? size + by : size - by;
}

/** The size after a key on its edge, a step 16 px and 64 with Shift; null for a key that is not its. */
export function drawerKeyed(edge: Edge, size: number, key: string, far: boolean): number | null {
  const across = edge === 'left' || edge === 'right';
  const way = { [across ? 'ArrowRight' : 'ArrowDown']: 1, [across ? 'ArrowLeft' : 'ArrowUp']: -1 }[key];
  return way === undefined ? null : drawerDragged(edge, size, way * (far ? 64 : 16));
}

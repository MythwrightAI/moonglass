// Moving a thing out of a place kept clear that came over it (decision 0019), pure: a gentle, monotone ease. The way
// out is chosen once (the distance's gradient where it was caught) and kept, unless going on that way would take it
// deeper; it speeds up and slows down at no more than `accel`, never beyond `speed`, and slows to a stop at the edge
// (coasting on outward a pixel or two if it arrives still moving, never stopping dead); within `tolerance` of the edge
// it is out, so a thing at the edge never trembles to and fro.

import type { Rect } from './flow.ts';
import { clearDistance, clearNormal } from './flow.ts';

/** The eviction's limits: pixels a second squared, pixels a second, pixels. */
export const EVICT = { accel: 700, speed: 260, tolerance: 0.75 } as const;

/** A thing on its way out: the way, a unit vector, and how fast it is going. */
export interface Escape {
  dx: number;
  dy: number;
  speed: number;
}

/**
 * One step of moving a thing at (x, y), whose reach keeps `keep` pixels off the places, out of `places` (where they
 * will be); `dt` in seconds. Hands back where it is, its escape (null once it is out), and how far in it still is.
 */
export function evictStep(x: number, y: number, keep: number, places: readonly Rect[], escape: Escape | null, dt: number): { x: number; y: number; escape: Escape | null; inside: number } {
  const d = clearDistance(x, y, places) - keep;
  if (!(d < -EVICT.tolerance)) {
    // Out: one still moving coasts on outward and slows to a stop at no more than `accel`, never stopping dead.
    if (!escape || escape.speed <= 0) return { x, y, escape: null, inside: 0 };
    const speed = Math.max(0, escape.speed - EVICT.accel * dt);
    const step = speed * dt;
    return { x: x + escape.dx * step, y: y + escape.dy * step, escape: speed > 0 ? { ...escape, speed } : null, inside: 0 };
  }
  let way = escape;
  if (way) {
    // Going on this way would take it deeper: choose again (the place moved round it, or it reached a corner).
    const ahead = clearDistance(x + way.dx * 2, y + way.dy * 2, places) - keep;
    if (ahead < d - 0.01) way = null;
  }
  if (!way) {
    const n = clearNormal(x, y, places);
    way = { dx: n.nx, dy: n.ny, speed: escape?.speed ?? 0 };
  }
  const remaining = -d;
  // As fast as it may be and still slow to a stop at the edge, reached at no more than `accel` either way.
  // (Planned at four fifths of it, so the slowing keeps up with the plan a frame at a time.)
  const wanted = Math.min(EVICT.speed, Math.sqrt(2 * 0.8 * EVICT.accel * remaining));
  const change = EVICT.accel * dt;
  const speed = way.speed < wanted ? Math.min(wanted, way.speed + change) : Math.max(wanted, way.speed - change);
  const step = speed * dt;
  return { x: x + way.dx * step, y: y + way.dy * step, escape: { dx: way.dx, dy: way.dy, speed }, inside: Math.max(0, remaining - step) };
}

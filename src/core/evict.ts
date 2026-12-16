// Moving a thing out of a place kept clear that came over it (decision 0019), pure: a gentle, monotone ease. The way
// out is chosen once (the distance's gradient where it was caught) and kept, unless going on that way would take it
// deeper; it speeds up and slows down at no more than `accel`, never beyond `speed`, and slows to a stop at the edge
// (coasting on outward a pixel or two if it arrives still moving, never stopping dead); within `tolerance` of the edge
// it is out, so a thing at the edge never trembles to and fro; and once out, it is not carried back in.

import type { Rect } from './flow.ts';
import { clearDistance, clearNormal } from './flow.ts';

/**
 * The eviction's limits: pixels a second squared, pixels a second, pixels. Within `tolerance` of the edge a thing is
 * out. Once out it keeps its way out until it is `settle` pixels clear (or the places go), and nothing of its drift
 * carries it back along that way meanwhile: a thing moved out never drifts back in to be moved out again (decision
 * 0020). It goes by the clock, not by frames (decision 0025): a frame's whole time is integrated, in steps of
 * `substep`, held to its speed and never past the edge, so frames drawn slowly (a machine under load) still see it out
 * in the same time; only what is beyond `longest` seconds (a tab come back after a while) is not caught up. A way kept
 * must take it out by at least `gains` of each pixel it goes, or another is chosen. One that has come no nearer out for
 * `patience` seconds cannot get out (a gap between two places, narrower than itself): it is `stuck`, and is let go.
 */
export const EVICT = { accel: 700, speed: 260, tolerance: 0.75, settle: 6, longest: 0.25, substep: 1 / 120, band: 2, gains: 0.5, patience: 0.4 } as const;

/**
 * A thing's motion in the band round the places' edge (decision 0022), from `tolerance` inside it to `band` pixels
 * outside: what of it points in is taken away, whatever moves it (the flow, the lift or fall, the wind), so nothing
 * there is carried in to be moved out again, and it chatters at no edge. Measured on the same distance as the
 * eviction (to where the places will be, less the room the thing keeps, its outline's reach included), so the two never
 * disagree: the eviction acts only beyond the band's inner edge.
 */
export function heldOut(vx: number, vy: number, x: number, y: number, keep: number, places: readonly Rect[]): { vx: number; vy: number } {
  if (!places.length) return { vx, vy };
  const d = clearDistance(x, y, places) - keep;
  if (!(d < EVICT.band)) return { vx, vy };
  const n = clearNormal(x, y, places);
  const inward = vx * n.nx + vy * n.ny;
  return inward < 0 ? { vx: vx - inward * n.nx, vy: vy - inward * n.ny } : { vx, vy };
}

/** A thing on its way out: the way, a unit vector, and how fast it is going (0 once it is out and settling). */
export interface Escape {
  dx: number;
  dy: number;
  speed: number;
  /** How far in it was at its best, in pixels, and how many seconds since that last got better. */
  best?: number;
  idle?: number;
}

interface Moved {
  x: number;
  y: number;
  escape: Escape | null;
  inside: number;
}

/**
 * One frame of moving a thing at (x, y), whose reach keeps `keep` pixels off the places, out of `places` (where they
 * will be); `dt` in seconds. Hands back where it is, its escape (null once it has settled clear), and how far in it
 * still is.
 */
export function evictStep(x: number, y: number, keep: number, places: readonly Rect[], escape: Escape | null, dt: number): Moved {
  let left = Math.min(Math.max(0, dt), EVICT.longest);
  const took = left;
  let now: Moved = { x, y, escape, inside: 0 };
  do {
    const h = Math.min(EVICT.substep, left);
    now = evictOnce(now.x, now.y, keep, places, now.escape, h);
    left -= h;
  } while (left > 1e-9 && now.escape);
  if (!now.escape) return now;
  const deep = Math.max(0, keep - clearDistance(now.x, now.y, places));
  const [best, idle] = [escape?.best ?? Infinity, escape?.idle ?? 0];
  // A pixel better is better: pushed to and fro in the middle of a gap it gains fractions, and loses them again.
  const better = deep < best - 1 || deep <= EVICT.tolerance;
  return { ...now, escape: { ...now.escape, best: better ? deep : best, idle: better ? 0 : idle + took } };
}

/** Whether a thing on its way out has come no nearer for longer than is waited: where it is there is no way out. */
export const stuck = (escape: Escape | null): boolean => (escape?.idle ?? 0) > EVICT.patience;

function evictOnce(x: number, y: number, keep: number, places: readonly Rect[], escape: Escape | null, dt: number): Moved {
  const d = clearDistance(x, y, places) - keep;
  if (!(d < -EVICT.tolerance)) {
    if (!escape) return { x, y, escape: null, inside: 0 };
    if (escape.speed > 0) {
      // Out and still moving: it coasts on outward and slows to a stop at no more than `accel`, never stopping dead.
      const speed = Math.max(0, escape.speed - EVICT.accel * dt);
      const step = speed * dt;
      return { x: x + escape.dx * step, y: y + escape.dy * step, escape: { ...escape, speed }, inside: 0 };
    }
    // At rest just outside: it keeps its way out (so nothing carries it back) until it is well clear.
    return { x, y, escape: d >= EVICT.settle ? null : escape, inside: 0 };
  }
  let way = escape;
  if (way) {
    // Going on this way would not take it out: choose again. Deeper (the place moved round it, or it reached a corner),
    // or along the edge, gaining less than half of what the way straight out gains (more than 60° off it): kept, that
    // way slid a thing the length of wide content at the same depth (0.19.1).
    const ahead = clearDistance(x + way.dx * 2, y + way.dy * 2, places) - keep;
    if (ahead < d + 2 * EVICT.gains) way = null;
  }
  if (!way) {
    const n = clearNormal(x, y, places);
    way = { dx: n.nx, dy: n.ny, speed: escape?.speed ?? 0 };
  }
  const remaining = -d;
  // As fast as it may be and still slow to a stop at the edge, reached at no more than `accel` either way.
  // (Planned at four fifths of it, so the slowing keeps up with the plan a step at a time.)
  const wanted = Math.min(EVICT.speed, Math.sqrt(2 * 0.8 * EVICT.accel * remaining));
  const change = EVICT.accel * dt;
  const speed = way.speed < wanted ? Math.min(wanted, way.speed + change) : Math.max(wanted, way.speed - change);
  // Never past the edge in one step: what is left of the speed is coasted off outside.
  const step = Math.min(speed * dt, remaining);
  return { x: x + way.dx * step, y: y + way.dy * step, escape: { dx: way.dx, dy: way.dy, speed }, inside: Math.max(0, remaining - step) };
}

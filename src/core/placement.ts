// Where the inspector's label goes (decision 0016), pure: away from the page's content as well as the window's edges,
// and steady as the thing drifts.
//
// The candidates are the leader at 45° to the upper right, the upper left, the lower right and the lower left, then
// straight right and left, tried nearest-first to the side away from the nearest place kept clear (opposite its
// middle). A candidate is taken where its label fits on screen (never pushed back in, which could push it onto the
// content), the label with a margin of 12 pixels meets no place kept clear, and its leader crosses none. Where no full
// label fits, the short one (its header and the bar); where neither does, the reticle alone.
//
// As the thing drifts the placement stays where it is while it still fits; it moves when it stops fitting, or once a
// clearly better side (earlier in the order) has fitted for a second, so it never flips back and forth frame to frame.

import type { Rect } from './flow.ts';

export type Corner = 'upper-right' | 'upper-left' | 'lower-right' | 'lower-left' | 'right' | 'left';
export const CORNERS: readonly Corner[] = ['upper-right', 'upper-left', 'lower-right', 'lower-left', 'right', 'left'];

/** The leader's diagonal and level runs, in CSS pixels, the least room kept to the window's edge and to the content. */
export const LEADS = { diagonal: 26, level: 30, edge: 8, content: 12 } as const;

/** How long a better side must have fitted before the label moves to it, in milliseconds. */
export const BETTER_AFTER = 1000;

export interface Point {
  x: number;
  y: number;
}

/** A candidate: the leader's points (rim, elbow, label edge) and the label's box. */
export interface Candidate {
  corner: Corner;
  from: Point;
  elbow: Point;
  to: Point;
  box: { x: number; y: number; width: number; height: number };
}

export interface LabelSizes {
  full: { width: number; height: number };
  /** The short label: its header and the bar. */
  short: { width: number; height: number };
}

const DIRECTION: Record<Corner, [number, number]> = {
  'upper-right': [1, -1],
  'upper-left': [-1, -1],
  'lower-right': [1, 1],
  'lower-left': [-1, 1],
  right: [1, 0],
  left: [-1, 0],
};

/** A candidate's geometry for a thing at (x, y) of radius r and a label of `size`. */
export function candidateOf(corner: Corner, x: number, y: number, r: number, size: { width: number; height: number }): Candidate {
  const [sx, sy] = DIRECTION[corner];
  const { diagonal, level } = LEADS;
  let from: Point;
  let elbow: Point;
  if (sy === 0) {
    from = { x: x + sx * r, y };
    elbow = { x: from.x + sx * diagonal, y };
  } else {
    from = { x: x + sx * r * Math.SQRT1_2, y: y + sy * r * Math.SQRT1_2 };
    elbow = { x: from.x + sx * diagonal, y: from.y + sy * diagonal };
  }
  const to = { x: elbow.x + sx * level, y: elbow.y };
  const box = { x: sx > 0 ? to.x : to.x - size.width, y: to.y - size.height / 2, width: size.width, height: size.height };
  return { corner, from, elbow, to, box };
}

const overlaps = (a: { x: number; y: number; width: number; height: number }, b: Rect, grow: number) =>
  a.x < b.x + b.width + grow && a.x + a.width > b.x - grow && a.y < b.y + b.height + grow && a.y + a.height > b.y - grow;

/** Whether the segment from `a` to `b` passes through a rectangle (Liang and Barsky's clipping). */
export function crosses(a: Point, b: Point, rect: Rect, grow = 0): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let enter = 0;
  let leave = 1;
  const edges: [number, number][] = [
    [-dx, a.x - (rect.x - grow)],
    [dx, rect.x + rect.width + grow - a.x],
    [-dy, a.y - (rect.y - grow)],
    [dy, rect.y + rect.height + grow - a.y],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) enter = Math.max(enter, t);
      else leave = Math.min(leave, t);
      if (enter > leave) return false;
    }
  }
  return true;
}

/** Whether a candidate fits: on screen as it is, its label clear of the content by the margin, its leader through none. */
export function fits(candidate: Candidate, view: { width: number; height: number }, rects: readonly Rect[]): boolean {
  const { box } = candidate;
  const { edge, content } = LEADS;
  if (box.x < edge || box.y < edge || box.x + box.width > view.width - edge || box.y + box.height > view.height - edge) return false;
  for (const rect of rects) {
    if (overlaps(box, rect, content)) return false;
    if (crosses(candidate.from, candidate.elbow, rect) || crosses(candidate.elbow, candidate.to, rect)) return false;
  }
  return true;
}

/** The candidates' order for a thing at (x, y): the side away from the nearest place kept clear first. */
export function orderOf(x: number, y: number, rects: readonly Rect[]): Corner[] {
  if (!rects.length) return [...CORNERS];
  let nearest = rects[0]!;
  let least = Infinity;
  for (const rect of rects) {
    const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.width));
    const dy = Math.max(rect.y - y, 0, y - (rect.y + rect.height));
    const d = Math.hypot(dx, dy);
    if (d < least) [least, nearest] = [d, rect];
  }
  const ax = x - (nearest.x + nearest.width / 2);
  const ay = y - (nearest.y + nearest.height / 2);
  const away = Math.hypot(ax, ay) || 1;
  const score = (corner: Corner) => {
    const [sx, sy] = DIRECTION[corner];
    return (sx * ax + sy * ay) / (away * Math.hypot(sx, sy));
  };
  // Sorted by how far each leads away, the usual order kept among those that lead as far.
  return [...CORNERS].map((corner, i) => ({ corner, i, score: score(corner) })).sort((a, b) => b.score - a.score || a.i - b.i).map((one) => one.corner);
}

/** What is shown: a candidate and whether it is the short label, or nothing but the reticle. */
export interface Shown {
  candidate: Candidate | null;
  short: boolean;
}

/** The first candidate that fits, the full label before the short one; the reticle alone where none does. */
export function bestOf(x: number, y: number, r: number, sizes: LabelSizes, view: { width: number; height: number }, rects: readonly Rect[]): Shown {
  const order = orderOf(x, y, rects);
  for (const short of [false, true]) {
    for (const corner of order) {
      const candidate = candidateOf(corner, x, y, r, short ? sizes.short : sizes.full);
      if (fits(candidate, view, rects)) return { candidate, short };
    }
  }
  return { candidate: null, short: false };
}

/** What the label keeps from frame to frame: where it is, and since when a better place has fitted. */
export interface Kept {
  corner: Corner | null;
  short: boolean;
  betterSince: number | null;
}

/**
 * The placement this frame, steady: the kept one while it still fits, unless a better one (earlier in the order, or
 * the full label where the short one is kept) has fitted for `BETTER_AFTER`; otherwise the best that fits now.
 */
export function steadyPlacement(kept: Kept | null, x: number, y: number, r: number, sizes: LabelSizes, view: { width: number; height: number }, rects: readonly Rect[], now: number): { kept: Kept; shown: Shown } {
  const best = bestOf(x, y, r, sizes, view, rects);
  if (kept && kept.corner) {
    const current = candidateOf(kept.corner, x, y, r, kept.short ? sizes.short : sizes.full);
    if (fits(current, view, rects)) {
      const order = orderOf(x, y, rects);
      const better =
        best.candidate !== null &&
        (best.short !== kept.short ? !best.short : order.indexOf(best.candidate.corner) < order.indexOf(kept.corner));
      if (!better) return { kept: { ...kept, betterSince: null }, shown: { candidate: current, short: kept.short } };
      const since = kept.betterSince ?? now;
      if (now - since < BETTER_AFTER) return { kept: { ...kept, betterSince: since }, shown: { candidate: current, short: kept.short } };
    }
  }
  return { kept: { corner: best.candidate?.corner ?? null, short: best.short, betterSince: null }, shown: best };
}

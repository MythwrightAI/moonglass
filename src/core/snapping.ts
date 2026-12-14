// Snapping and alignment guides for what is moved or resized on a design canvas, as plain values, carried from
// Mythwright's client (its `snapping.ts`, road step 10): the edges and middles of what moves are brought onto those of
// what is beside it where they come within a few pixels, and the lines they meet on and the room left to the nearest
// neighbour are said, to be drawn (`CanvasMarks`). All in the board's own pixels. Beside them, what Mythwright's editor
// works out around them (its `designedit.tsx`): how far is near at a zoom, a box resized from a handle, the line where
// something dragged among others lands, and marks moved by a frame's place on the board.

/** A box in the board's (or a frame's) pixels. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Which of a box's edges move: both (it is moved), or one (it is resized from that side). */
export interface Moving {
  x: 'both' | 'start' | 'end' | 'none';
  y: 'both' | 'start' | 'end' | 'none';
}

/** A line drawn where edges meet: across `axis` at `at`, from `from` to `to` along the other. */
export interface Guide {
  axis: 'x' | 'y';
  at: number;
  from: number;
  to: number;
}

/** The room between the box and a neighbour: along `axis`, from `from` to `to`, drawn at `at` across it. */
export interface Gap {
  axis: 'x' | 'y';
  from: number;
  to: number;
  at: number;
}

/** A selected box's handles, each its side, in Mythwright's order. */
export const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
export type Handle = (typeof HANDLES)[number];

/** How near, on the screen, an edge is brought onto another: Mythwright's six pixels. */
export const SNAP = 6;

/** How near in the board's pixels at a zoom: the same six on the screen whatever the zoom. */
export const snapWithin = (zoom: number, near = SNAP): number => near / (zoom > 0 ? zoom : 1);

const lines = (box: Box, axis: 'x' | 'y'): number[] =>
  axis === 'x' ? [box.x, box.x + box.width / 2, box.x + box.width] : [box.y, box.y + box.height / 2, box.y + box.height];

/** How far one axis of `box` is to be moved, and onto which line of which neighbour: none where nothing is near enough. */
function nearest(box: Box, axis: 'x' | 'y', moving: Moving['x'], others: readonly Box[], within: number): { by: number; at: number; other: Box } | null {
  if (moving === 'none') return null;
  const own = lines(box, axis);
  const which = moving === 'both' ? [0, 1, 2] : moving === 'start' ? [0] : [2];
  let best: { by: number; at: number; other: Box } | null = null;
  for (const other of others) {
    for (const line of lines(other, axis)) {
      for (const at of which) {
        const by = line - own[at]!;
        if (Math.abs(by) <= within && (!best || Math.abs(by) < Math.abs(best.by))) best = { by, at: line, other };
      }
    }
  }
  return best;
}

/** `box` with what moves brought onto what is near, and the guides of where it met. */
export function snapped(box: Box, moving: Moving, others: readonly Box[], within: number): { box: Box; guides: Guide[] } {
  const next = { ...box };
  const guides: Guide[] = [];
  for (const axis of ['x', 'y'] as const) {
    const how = moving[axis];
    const met = nearest(box, axis, how, others, within);
    if (!met) continue;
    const [start, size] = axis === 'x' ? (['x', 'width'] as const) : (['y', 'height'] as const);
    if (how === 'both') next[start] += met.by;
    else if (how === 'start') {
      next[start] += met.by;
      next[size] -= met.by;
    } else next[size] += met.by;
    const across = axis === 'x' ? ([next.y, next.y + next.height, met.other.y, met.other.y + met.other.height] as const) : ([next.x, next.x + next.width, met.other.x, met.other.x + met.other.width] as const);
    guides.push({ axis, at: met.at, from: Math.min(...across), to: Math.max(...across) });
  }
  return { box: next, guides };
}

/** The room between `box` and the nearest neighbour on each side it overlaps along the other axis. */
export function gaps(box: Box, others: readonly Box[]): Gap[] {
  const found: Gap[] = [];
  const overlapsY = (other: Box) => other.y < box.y + box.height && box.y < other.y + other.height;
  const overlapsX = (other: Box) => other.x < box.x + box.width && box.x < other.x + other.width;
  const left = others.filter((one) => overlapsY(one) && one.x + one.width <= box.x).sort((a, b) => b.x + b.width - (a.x + a.width))[0];
  const right = others.filter((one) => overlapsY(one) && one.x >= box.x + box.width).sort((a, b) => a.x - b.x)[0];
  const above = others.filter((one) => overlapsX(one) && one.y + one.height <= box.y).sort((a, b) => b.y + b.height - (a.y + a.height))[0];
  const below = others.filter((one) => overlapsX(one) && one.y >= box.y + box.height).sort((a, b) => a.y - b.y)[0];
  const middleY = box.y + box.height / 2;
  const middleX = box.x + box.width / 2;
  if (left) found.push({ axis: 'x', from: left.x + left.width, to: box.x, at: middleY });
  if (right) found.push({ axis: 'x', from: box.x + box.width, to: right.x, at: middleY });
  if (above) found.push({ axis: 'y', from: above.y + above.height, to: box.y, at: middleX });
  if (below) found.push({ axis: 'y', from: box.y + box.height, to: below.y, at: middleX });
  return found;
}

/**
 * Where something dragged among `siblings` (laid out along `axis`, in their order) goes, by where the pointer is:
 * before the first whose middle it has not passed. Counted with the dragged one taken out.
 */
export function placeAmong(pointer: number, siblings: readonly Box[], axis: 'x' | 'y', dragged: number): number {
  let at = 0;
  siblings.forEach((one, index) => {
    if (index === dragged) return;
    const middle = axis === 'x' ? one.x + one.width / 2 : one.y + one.height / 2;
    if (pointer > middle) at += 1;
  });
  return at;
}

/**
 * `start` resized from a handle by the pointer's `dx` and `dy` (in the board's pixels), never under a pixel, and which
 * of its edges moved, for `snapped`: Mythwright's editor's resize.
 */
export function resizedFrom(start: Box, side: Handle, dx: number, dy: number): { box: Box; moving: Moving } {
  const box = { ...start };
  if (side.includes('e')) box.width = Math.max(1, start.width + dx);
  if (side.includes('s')) box.height = Math.max(1, start.height + dy);
  if (side.includes('w')) {
    box.x = start.x + dx;
    box.width = Math.max(1, start.width - dx);
  }
  if (side.includes('n')) {
    box.y = start.y + dy;
    box.height = Math.max(1, start.height - dy);
  }
  const moving: Moving = { x: side.includes('e') ? 'end' : side.includes('w') ? 'start' : 'none', y: side.includes('s') ? 'end' : side.includes('n') ? 'start' : 'none' };
  return { box, moving };
}

/**
 * The line, 2 pixels across, where something dragged among `siblings` lands at `place` (as `placeAmong` counts it):
 * just after the one before, or just before the first. Mythwright's editor's drop line.
 */
export function dropLine(siblings: readonly Box[], dragged: number, place: number, axis: 'x' | 'y'): Box {
  const rest = siblings.filter((_, index) => index !== dragged);
  const before = rest[place - 1];
  const after = rest[place];
  const beside = after ?? before;
  return axis === 'x'
    ? { x: before ? before.x + before.width + 1 : (after?.x ?? 0) - 2, y: beside?.y ?? 0, width: 2, height: beside?.height ?? 0 }
    : { x: beside?.x ?? 0, y: before ? before.y + before.height + 1 : (after?.y ?? 0) - 2, width: beside?.width ?? 0, height: 2 };
}

/** A box moved by where its frame stands on the board. */
export const shiftBox = (box: Box, by: { x: number; y: number }): Box => ({ ...box, x: box.x + by.x, y: box.y + by.y });

/** Guides moved by where their frame stands on the board. */
export const shiftGuides = (guides: readonly Guide[], by: { x: number; y: number }): Guide[] =>
  guides.map((guide) => (guide.axis === 'x' ? { ...guide, at: guide.at + by.x, from: guide.from + by.y, to: guide.to + by.y } : { ...guide, at: guide.at + by.y, from: guide.from + by.x, to: guide.to + by.x }));

/** Gaps moved by where their frame stands on the board. */
export const shiftGaps = (found: readonly Gap[], by: { x: number; y: number }): Gap[] =>
  found.map((gap) => (gap.axis === 'x' ? { ...gap, from: gap.from + by.x, to: gap.to + by.x, at: gap.at + by.y } : { ...gap, from: gap.from + by.y, to: gap.to + by.y, at: gap.at + by.x }));

// An image editor's selections and crop as plain values (the image template's Lasso, Magic wand and Crop), pure: a
// freehand path made a polygon and the pixels inside it, a flood of like colour from a point within a tolerance, and a
// crop box resized by its handles. A selection is its bounding box and, where it is not a plain box, a mask the size
// of that box (1 inside); the template clears, fills and outlines by it.

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A selection: its bounding box, and a mask over that box (row by row, 1 inside) where it is not the whole box. */
export interface Selection {
  box: Box;
  mask: Uint8Array | null;
  /** The freehand path it was drawn as, for its outline; none for a box or a flood. */
  path?: Point[];
}

/** A freehand path made fit to keep: points nearer than `least` to the last kept one are dropped. */
export function simplify(points: readonly Point[], least = 1.5): Point[] {
  const kept: Point[] = [];
  for (const one of points) {
    const last = kept.at(-1);
    if (!last || Math.hypot(one.x - last.x, one.y - last.y) >= least) kept.push(one);
  }
  return kept;
}

/** Whether a point is inside a closed polygon (the even-odd rule, as a 2D canvas fills one). */
export function polygonContains(points: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const a = points[i]!;
    const b = points[j]!;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** The whole-pixel box round some points, held to a document of `width` by `height`. */
export function boundsOf(points: readonly Point[], width: number, height: number): Box {
  const xs = points.map((one) => one.x);
  const ys = points.map((one) => one.y);
  const x = Math.max(0, Math.floor(Math.min(...xs)));
  const y = Math.max(0, Math.floor(Math.min(...ys)));
  return { x, y, width: Math.max(0, Math.min(width, Math.ceil(Math.max(...xs))) - x), height: Math.max(0, Math.min(height, Math.ceil(Math.max(...ys))) - y) };
}

/**
 * The lasso's selection: the polygon a freehand path closes, the pixels whose middles are inside it; null where it
 * has fewer than three points or encloses no pixel.
 */
export function lassoSelection(path: readonly Point[], width: number, height: number): Selection | null {
  const points = simplify(path);
  if (points.length < 3) return null;
  const box = boundsOf(points, width, height);
  if (box.width < 1 || box.height < 1) return null;
  const mask = new Uint8Array(box.width * box.height);
  let any = false;
  for (let row = 0; row < box.height; row += 1) {
    for (let col = 0; col < box.width; col += 1) {
      if (polygonContains(points, box.x + col + 0.5, box.y + row + 0.5)) {
        mask[row * box.width + col] = 1;
        any = true;
      }
    }
  }
  return any ? { box, mask, path: points } : null;
}

/**
 * The magic wand's selection: from the pixel at (x, y) of an RGBA picture `width` wide, every pixel reachable through
 * neighbours (up, down, left, right) whose colour is within `tolerance` of the first's on each channel (0 takes only
 * the exact colour, 255 everything). Null outside the picture.
 */
export function floodSelection(rgba: ArrayLike<number>, width: number, height: number, x: number, y: number, tolerance: number): Selection | null {
  const sx = Math.floor(x);
  const sy = Math.floor(y);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return null;
  const at = (sy * width + sx) * 4;
  const seed = [rgba[at]!, rgba[at + 1]!, rgba[at + 2]!, rgba[at + 3]!];
  const near = (i: number) =>
    Math.abs(rgba[i]! - seed[0]!) <= tolerance && Math.abs(rgba[i + 1]! - seed[1]!) <= tolerance && Math.abs(rgba[i + 2]! - seed[2]!) <= tolerance && Math.abs(rgba[i + 3]! - seed[3]!) <= tolerance;
  const taken = new Uint8Array(width * height);
  const stack = [sy * width + sx];
  taken[sy * width + sx] = 1;
  let [left, top, right, bottom] = [sx, sy, sx, sy];
  while (stack.length) {
    const here = stack.pop()!;
    const hx = here % width;
    const hy = (here - hx) / width;
    left = Math.min(left, hx);
    right = Math.max(right, hx);
    top = Math.min(top, hy);
    bottom = Math.max(bottom, hy);
    for (const [nx, ny] of [
      [hx + 1, hy],
      [hx - 1, hy],
      [hx, hy + 1],
      [hx, hy - 1],
    ] as const) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const next = ny * width + nx;
      if (taken[next] || !near(next * 4)) continue;
      taken[next] = 1;
      stack.push(next);
    }
  }
  const box = { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
  const mask = new Uint8Array(box.width * box.height);
  for (let row = 0; row < box.height; row += 1) {
    for (let col = 0; col < box.width; col += 1) mask[row * box.width + col] = taken[(box.y + row) * width + box.x + col]!;
  }
  return { box, mask };
}

/** How many pixels a selection takes. */
export function areaOf(selection: Selection): number {
  if (!selection.mask) return selection.box.width * selection.box.height;
  let count = 0;
  for (const one of selection.mask) count += one;
  return count;
}

/** Whether a document pixel is in a selection. */
export function selects(selection: Selection, x: number, y: number): boolean {
  const { box, mask } = selection;
  const col = Math.floor(x) - box.x;
  const row = Math.floor(y) - box.y;
  if (col < 0 || row < 0 || col >= box.width || row >= box.height) return false;
  return !mask || mask[row * box.width + col] === 1;
}

/** A crop box's handles: its corners and the middles of its sides. */
export type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'move';
export const HANDLES: readonly Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

/** Where a handle sits on a box. */
export function handleAt(box: Box, handle: Handle): Point {
  const x = handle.includes('w') ? box.x : handle.includes('e') ? box.x + box.width : box.x + box.width / 2;
  const y = handle.includes('n') ? box.y : handle.includes('s') ? box.y + box.height : box.y + box.height / 2;
  return { x, y };
}

/** The handle within `reach` of a point (the nearest), `move` inside the box, or null. */
export function handleNear(box: Box, x: number, y: number, reach: number): Handle | null {
  let best: Handle | null = null;
  let least = reach;
  for (const one of HANDLES) {
    const p = handleAt(box, one);
    const d = Math.hypot(p.x - x, p.y - y);
    if (d <= least) [best, least] = [one, d];
  }
  if (best) return best;
  return x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height ? 'move' : null;
}

/**
 * A crop box dragged by a handle `dx`, `dy` (document pixels): the sides that handle holds move, the others stay; held
 * inside `bounds`, never smaller than `least` either way; `move` carries the whole box, kept inside. Whole pixels.
 */
export function resizeBox(box: Box, handle: Handle, dx: number, dy: number, bounds: Box, least = 8): Box {
  if (handle === 'move') {
    const x = Math.max(bounds.x, Math.min(bounds.x + bounds.width - box.width, box.x + dx));
    const y = Math.max(bounds.y, Math.min(bounds.y + bounds.height - box.height, box.y + dy));
    return { x: Math.round(x), y: Math.round(y), width: box.width, height: box.height };
  }
  let left = box.x;
  let top = box.y;
  let right = box.x + box.width;
  let bottom = box.y + box.height;
  if (handle.includes('w')) left = Math.min(right - least, Math.max(bounds.x, left + dx));
  if (handle.includes('e')) right = Math.max(left + least, Math.min(bounds.x + bounds.width, right + dx));
  if (handle.includes('n')) top = Math.min(bottom - least, Math.max(bounds.y, top + dy));
  if (handle.includes('s')) bottom = Math.max(top + least, Math.min(bounds.y + bounds.height, bottom + dy));
  const x = Math.round(left);
  const y = Math.round(top);
  return { x, y, width: Math.round(right) - x, height: Math.round(bottom) - y };
}

/** A box from a drag's two corners, either way round, in whole pixels, held to `bounds`. */
export function boxFrom(a: Point, b: Point, bounds: Box): Box {
  const [ax, ay, bx, by] = [Math.round(a.x), Math.round(a.y), Math.round(b.x), Math.round(b.y)];
  const x = Math.max(bounds.x, Math.min(ax, bx));
  const y = Math.max(bounds.y, Math.min(ay, by));
  return { x, y, width: Math.max(0, Math.min(bounds.x + bounds.width, Math.max(ax, bx)) - x), height: Math.max(0, Math.min(bounds.y + bounds.height, Math.max(ay, by)) - y) };
}

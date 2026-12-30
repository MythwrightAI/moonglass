// A graph's boxes and lines (decision 0222), pure, all in pixels on the screen: how large each thing's box is, which
// things have room to be one, what a point is over, and where a line between two marks begins and ends. A box's size
// is worked out thing by thing (`boxSize`); every rule here goes by that size, never by one height for all.

import type { GraphPicture, Point } from './graph.ts';

export interface BoxSize {
  width: number;
  height: number;
  /** The title and the second line as they fit, cut with three dots where longer. */
  title: string;
  second?: string;
  /** Whether it holds its thing's picture over the words. */
  picture?: true;
}

/** Whether a thing's picture has a shape to draw: one with no steps, or only empty ones, is none. */
export function pictured(picture: GraphPicture | undefined): boolean {
  return !!picture?.steps.some((step) => step.marks.length > 0);
}

/** A box's place: its middle and its size. */
export interface Box extends Point {
  id: string;
  width: number;
  height: number;
}

/**
 * A box's measures: at most this wide; `pad` at each side, the kind's mark and the gap after it before the words; a
 * picture's room over them, 5 to 3 as the field its shapes stand in.
 */
export const BOX = { most: 200, pad: 10, mark: 8, gap: 6, one: 30, two: 46, picture: { width: 160, height: 96 } } as const;

/** Words cut to `room` pixels, ending in three dots. */
export function cutToFit(text: string, room: number, measure: (text: string) => number): string {
  if (measure(text) <= room) return text;
  let low = 0;
  let high = text.length;
  while (low < high) {
    const half = Math.ceil((low + high) / 2);
    if (measure(`${text.slice(0, half).trimEnd()}…`) <= room) low = half;
    else high = half - 1;
  }
  return `${text.slice(0, low).trimEnd()}…`;
}

export function boxSize(title: string, second: string | undefined, measure: (text: string, line: 'title' | 'second') => number, picture = false): BoxSize {
  const lead = BOX.pad + BOX.mark + BOX.gap;
  const room = BOX.most - lead - BOX.pad;
  const first = cutToFit(title, room, (text) => measure(text, 'title'));
  const under = second ? cutToFit(second, room, (text) => measure(text, 'second')) : undefined;
  const words = Math.max(measure(first, 'title'), under ? measure(under, 'second') : 0);
  const width = Math.min(BOX.most, Math.ceil(lead + words + BOX.pad));
  const height = under ? BOX.two : BOX.one;
  return {
    width: picture ? Math.max(BOX.picture.width, width) : width,
    height: picture ? BOX.picture.height + height : height,
    title: first,
    ...(under ? { second: under } : {}),
    ...(picture ? { picture: true as const } : {}),
  };
}

/** Boxes kept in a grid of cells as large as the largest, so only those in the cells round a place are looked at. */
export function boxGrid(cellWidth: number, cellHeight: number): { add(box: Box): void; covers(x: number, y: number, width: number, height: number): boolean } {
  const cells = new Map<string, Box[]>();
  return {
    add(box) {
      const key = `${Math.floor(box.x / cellWidth)} ${Math.floor(box.y / cellHeight)}`;
      (cells.get(key) ?? cells.set(key, []).get(key)!).push(box);
    },
    /** Whether a box of this size about this middle would cover one kept. */
    covers(x, y, width, height) {
      const across = Math.ceil((width + cellWidth) / 2 / cellWidth);
      const down = Math.ceil((height + cellHeight) / 2 / cellHeight);
      const cx = Math.floor(x / cellWidth);
      const cy = Math.floor(y / cellHeight);
      for (let i = cx - across; i <= cx + across; i += 1) {
        for (let j = cy - down; j <= cy + down; j += 1) {
          for (const one of cells.get(`${i} ${j}`) ?? []) if (Math.abs(one.x - x) * 2 < one.width + width && Math.abs(one.y - y) * 2 < one.height + height) return true;
        }
      }
      return false;
    },
  };
}

/** A grid as coarse as the largest of these boxes, with them in it. */
export function gridOf(boxes: readonly Box[]): ReturnType<typeof boxGrid> {
  const grid = boxGrid(Math.max(1, ...boxes.map((one) => one.width)), Math.max(1, ...boxes.map((one) => one.height)));
  for (const one of boxes) grid.add(one);
  return grid;
}

/**
 * Which things are boxes: in the order given, each that covers none taken before it (`gap` pixels between), the
 * chosen one first and always. It goes by where things stand to each other, so a pan changes nothing. Where things come
 * and go (decision 0224), those `held` (the boxes there were at this zoom) are taken next, so that what comes at the
 * edges changes nothing further in; `blocks` are marks no box but the chosen one's may cover.
 */
export function boxesChosen(all: readonly Box[], chosen: string | null, gap = 2, held?: ReadonlySet<string>, blocks: readonly Box[] = []): Set<string> {
  let width = 1;
  let height = 1;
  for (const many of [all, blocks]) {
    for (const one of many) {
      width = Math.max(width, one.width + gap);
      height = Math.max(height, one.height + gap);
    }
  }
  const grid = boxGrid(width, height);
  const taken = new Set<string>();
  const block = (one: Box) => grid.add({ ...one, width: one.width + gap, height: one.height + gap });
  const take = (one: Box) => {
    block(one);
    taken.add(one.id);
  };
  const room = (one: Box) => !taken.has(one.id) && !grid.covers(one.x, one.y, one.width + gap, one.height + gap);
  const first = chosen === null ? undefined : all.find((one) => one.id === chosen);
  if (first) take(first);
  for (const one of blocks) block(one);
  if (held) for (const one of all) if (held.has(one.id) && room(one)) take(one);
  for (const one of all) if (room(one)) take(one);
  return taken;
}

/** The box a point is in (they cover none of one another, but the chosen one is never covered either way). */
export function boxAt(point: Point, boxes: Iterable<Box>): string | null {
  for (const one of boxes) if (Math.abs(point.x - one.x) * 2 <= one.width && Math.abs(point.y - one.y) * 2 <= one.height) return one.id;
  return null;
}

/** A mark's outline: a box or square by its size, or a dot by its radius. */
export type Shape = { width: number; height: number } | { radius: number };

/** How far along the way from a mark's middle to `toward` its edge is, as a share of that way. */
function leaves(at: Point, shape: Shape, toward: Point): number {
  const dx = Math.abs(toward.x - at.x);
  const dy = Math.abs(toward.y - at.y);
  if (!dx && !dy) return 1;
  if ('radius' in shape) return shape.radius / Math.hypot(dx, dy);
  return Math.min(dx ? shape.width / 2 / dx : Infinity, dy ? shape.height / 2 / dy : Infinity);
}

/** The line between two marks, from the edge of one to the edge of the other; `touching` where none is left between. */
export function lineBetween(a: Point, from: Shape, b: Point, to: Shape): { from: Point; to: Point; touching: boolean } {
  const s = leaves(a, from, b);
  const t = leaves(b, to, a);
  const at = (share: number) => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });
  return { from: at(s), to: at(1 - t), touching: s + t >= 1 };
}

/** How far a point is from the line between two ends. */
export function nearLine(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const share = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(point.x - a.x - dx * share, point.y - a.y - dy * share);
}

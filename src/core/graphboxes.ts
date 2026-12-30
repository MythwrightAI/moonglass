// A graph's boxes and lines (decision 0222), pure, all in pixels on the screen: how large each thing's box is, which
// things have room to be one, what a point is over, and where a line between two marks begins and ends. A box's size
// is worked out thing by thing (`boxSize`); every rule here goes by that size, never by one height for all.

import type { GraphPicture, Point } from './graph.ts';
import { wrapped } from './sketchpaint.ts';

export interface BoxSize {
  width: number;
  height: number;
  /** The title and the second line as they fit, cut with three dots where longer. */
  title: string;
  /** The title's lines, only where it takes more than one (decision 0228). */
  lines?: string[];
  second?: string;
  /** The room its thing's picture has over the words, where it holds one. */
  picture?: PictureSize;
  /** How far its middle stands from its thing's place, in pixels on the screen (decision 0230); on it where not said. */
  beside?: Point;
}

/** The size of the pictures in a graph's boxes, in pixels on the screen. */
export interface PictureSize {
  width: number;
  height: number;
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
 * A box's measures: at most this wide (wider only for a wider picture); `pad` at each side, the kind's mark and the gap
 * after it before the words; a picture's room over them where the app says no other, 5 to 3 as the field its shapes
 * stand in; `line` for each title line past the first.
 */
export const BOX = { most: 200, pad: 10, mark: 8, gap: 6, one: 30, two: 46, line: 17, picture: { width: 160, height: 96 } } as const;

/** The number of lines a graph's titles may take (decision 0228): 1, 2 or 3, and 1 where not said. */
export function titleLinesOf(said: number | undefined): number {
  return said !== undefined && Number.isFinite(said) ? Math.max(1, Math.min(3, Math.round(said))) : 1;
}

/**
 * The size of a picture (decision 0227): whole pixels, 40 to 320 across and 24 to 240 down, `usual` for a side not said
 * or not finite. The largest keeps half a box within the margin round the stage that is still drawn. A graph's usual is
 * the kit's; a picture's own (decision 0230) is its graph's.
 */
export function pictureSizeOf(said: Partial<PictureSize> | undefined, usual: PictureSize = BOX.picture): PictureSize {
  const side = (value: number | undefined, least: number, most: number, not: number) => (value !== undefined && Number.isFinite(value) ? Math.max(least, Math.min(most, Math.round(value))) : not);
  return { width: side(said?.width, 40, 320, usual.width), height: side(said?.height, 24, 240, usual.height) };
}

/** The pixels of the still pictures kept, in CSS pixels: those of 200 usual ones. */
const STILL_PIXELS = 200 * BOX.picture.width * BOX.picture.height;

/** What a still picture is kept by: what it shows, at its size. */
export function stillKey(shows: string, size: PictureSize): string {
  return `${size.width}×${size.height} ${shows}`;
}

/**
 * The stills to let go of, of those given the least lately used first: from the first on while they hold more pixels
 * than are kept, and never one drawn in this frame. `held`: the pixels of them all, where the caller keeps count.
 */
export function stillsOver(stills: Iterable<readonly [string, { size: PictureSize; frame: number }]>, frame: number, held?: number): string[] {
  if (held === undefined) {
    stills = [...stills];
    held = 0;
    for (const [, one] of stills) held += one.size.width * one.size.height;
  }
  const out: string[] = [];
  for (const [key, one] of stills) {
    if (held <= STILL_PIXELS || one.frame === frame) break;
    held -= one.size.width * one.size.height;
    out.push(key);
  }
  return out;
}

/** The furthest a box stands from its place, each way, in pixels on the screen (decision 0230). */
export const BESIDE_MOST = 240;

/** The radius of the dot of a thing that stands off its place: the same at every zoom and with any number of links. */
export const BESIDE_DOT = 5;

/** How far a box stands from its place as the kit takes it; undefined where it stands on it. */
export function besideOf(said: Partial<Point> | undefined): Point | undefined {
  if (!said) return undefined;
  const side = (value: number | undefined) => (value !== undefined && Number.isFinite(value) ? Math.max(-BESIDE_MOST, Math.min(BESIDE_MOST, value)) : 0);
  const out = { x: side(said.x), y: side(said.y) };
  return out.x || out.y ? out : undefined;
}

/** A box's middle, and the stem from its place's dot to it; no stem is no dot. */
export interface Standing extends Point {
  stem: { from: Point; to: Point } | null;
}

/**
 * Where a thing's box stands, all in pixels on the screen: `beside` from its place. The place keeps a dot of `radius`,
 * with a stem from the dot's edge to the nearest point of the box, unless the box covers the place or comes nearer to it
 * than the dot and 4 px.
 */
export function besidePlace(place: Point, beside: Point | undefined, size: { width: number; height: number }, radius: number): Standing {
  if (!beside) return { x: place.x, y: place.y, stem: null };
  const x = place.x + beside.x;
  const y = place.y + beside.y;
  const to = { x: Math.max(x - size.width / 2, Math.min(x + size.width / 2, place.x)), y: Math.max(y - size.height / 2, Math.min(y + size.height / 2, place.y)) };
  const far = Math.hypot(to.x - place.x, to.y - place.y);
  if (far < radius + 4) return { x, y, stem: null };
  return { x, y, stem: { from: { x: place.x + ((to.x - place.x) / far) * radius, y: place.y + ((to.y - place.y) / far) * radius }, to } };
}

/** What a thing takes on the stage: its box and, where it has one, its place's dot, as the middle and size of both. */
export function bothOf(place: Point, standing: Standing, size: { width: number; height: number }, radius: number): { x: number; y: number; width: number; height: number } {
  if (!standing.stem) return { x: standing.x, y: standing.y, width: size.width, height: size.height };
  const left = Math.min(standing.x - size.width / 2, place.x - radius);
  const right = Math.max(standing.x + size.width / 2, place.x + radius);
  const top = Math.min(standing.y - size.height / 2, place.y - radius);
  const foot = Math.max(standing.y + size.height / 2, place.y + radius);
  return { x: (left + right) / 2, y: (top + foot) / 2, width: right - left, height: foot - top };
}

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

/**
 * A title broken at spaces into at most `most` lines of `room` pixels, a line break in it counting as a space; what
 * does not fit is cut at the end of the last line, and a word wider than the room where it stands.
 */
function broken(title: string, room: number, most: number, measure: (text: string) => number): string[] {
  // Not `\s`: a space that may not break stays in its word.
  const lines = wrapped(title.replace(/[ \t\r\n\f\v]+/g, ' ').trim(), room, measure);
  if (lines.length > most) lines.splice(most - 1, lines.length, lines.slice(most - 1).join(' '));
  return lines.map((line) => cutToFit(line, room, measure));
}

/**
 * A thing's box. `picture`: the size of the picture it holds (`true` for the usual one), false for none. `lines`: how
 * many its title may take.
 */
export function boxSize(title: string, second: string | undefined, measure: (text: string, line: 'title' | 'second') => number, picture: PictureSize | boolean = false, lines = 1): BoxSize {
  const held = picture === true ? BOX.picture : picture || undefined;
  const lead = BOX.pad + BOX.mark + BOX.gap;
  const most = Math.max(BOX.most, held?.width ?? 0);
  const room = most - lead - BOX.pad;
  const titleWidth = (text: string) => measure(text, 'title');
  const rows = lines > 1 ? broken(title, room, lines, titleWidth) : [cutToFit(title, room, titleWidth)];
  const under = second ? cutToFit(second, room, (text) => measure(text, 'second')) : undefined;
  const words = Math.max(...rows.map(titleWidth), under ? measure(under, 'second') : 0);
  const width = Math.min(most, Math.ceil(lead + words + BOX.pad));
  const height = (under ? BOX.two : BOX.one) + (rows.length - 1) * BOX.line;
  return {
    width: held ? Math.max(held.width, width) : width,
    height: held ? held.height + height : height,
    title: rows.join(' '),
    ...(rows.length > 1 ? { lines: rows } : {}),
    ...(under ? { second: under } : {}),
    ...(held ? { picture: { width: held.width, height: held.height } } : {}),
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

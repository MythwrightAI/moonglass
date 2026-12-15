// A sketch canvas's rules (moonglass-120, decision 0163), as plain values: the shapes drawn on a blank slate (a box, a
// text, a line, a picture's placeholder), each with its kind, its place and size, its words, its colours and its order;
// what a drag or the keys make of them; where what moves is brought onto the others' edges and middles (the design
// canvas's `snapped`) or onto the grid; and the list an app is given and seeds it with, each wrong shape refused in a
// sentence. The part (`SketchCanvas`) draws and listens; nothing here knows of a page.

import type { Box, Guide, Moving } from './snapping.ts';
import { snapped } from './snapping.ts';
import { readColourAlpha } from './field.ts';

export type SketchKind = 'box' | 'text' | 'line' | 'picture';
export type SketchTool = 'select' | SketchKind;

/**
 * A shape on the slate, in the slate's pixels. A box, a text and a picture are `w` by `h` from `x`, `y`; a line runs
 * from `x`, `y` to `x + w`, `y + h`, so its `w` and `h` may be below nothing. `order` is its place from the back (0).
 * `fill` is a box's ground (a text's, behind its words; a line has none), `stroke` its edge (a text's words, a line).
 */
export interface SketchShape {
  id: string;
  kind: SketchKind;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  fill: string;
  stroke: string;
  order: number;
}

export const SKETCH_KINDS: readonly SketchKind[] = ['box', 'text', 'line', 'picture'];

/** The tools, in the toolbar's order, each with its name and its key. */
export const SKETCH_TOOLS: readonly { id: SketchTool; name: string; keys: string }[] = [
  { id: 'select', name: 'Select', keys: 'v' },
  { id: 'box', name: 'Box', keys: 'b' },
  { id: 'text', name: 'Text', keys: 't' },
  { id: 'line', name: 'Line', keys: 'l' },
  { id: 'picture', name: 'Picture', keys: 'p' },
];

/** What a kind is called where a person reads it. */
export const KIND_NAMES: Record<SketchKind, string> = { box: 'Box', text: 'Text', line: 'Line', picture: 'Picture' };

/** The size a shape is given where it is put by a press, or by Enter twice in one place: no size drawn. */
export const SIZE_GIVEN: Record<SketchKind, { w: number; h: number }> = { box: { w: 120, h: 80 }, text: { w: 160, h: 32 }, line: { w: 120, h: 0 }, picture: { w: 160, h: 120 } };

/** A drag shorter than this, on the screen, is a press. */
export const PRESS_WITHIN = 3;

/** A text's ground where it is first drawn: none, so its words stand on what is under it. */
export const SEE_THROUGH = '#00000000';

export interface Point {
  x: number;
  y: number;
}

/** What a shape covers, its size never below nothing (a line's box from end to end). */
export function boxOf(shape: Pick<SketchShape, 'x' | 'y' | 'w' | 'h'>): Box {
  return { x: Math.min(shape.x, shape.x + shape.w), y: Math.min(shape.y, shape.y + shape.h), width: Math.abs(shape.w), height: Math.abs(shape.h) };
}

/**
 * A shape put into `box` (moved or resized), keeping a line's direction: one drawn up and to the left is still drawn
 * from its lower right end.
 */
export function intoBox(shape: SketchShape, box: Box): SketchShape {
  if (shape.kind !== 'line') return { ...shape, x: box.x, y: box.y, w: box.width, h: box.height };
  const w = shape.w < 0 ? -box.width : box.width;
  const h = shape.h < 0 ? -box.height : box.height;
  return { ...shape, x: shape.w < 0 ? box.x + box.width : box.x, y: shape.h < 0 ? box.y + box.height : box.y, w, h };
}

/** The place and size drawn from `from` to `to`: a line keeps its ends, anything else the box between them. */
export function drawnBetween(kind: SketchKind, from: Point, to: Point): Pick<SketchShape, 'x' | 'y' | 'w' | 'h'> {
  if (kind === 'line') return { x: from.x, y: from.y, w: to.x - from.x, h: to.y - from.y };
  return { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), w: Math.abs(to.x - from.x), h: Math.abs(to.y - from.y) };
}

/** Which edges of a box drawn from `from` to `to` follow the moving corner, for `snapped`. */
export function drawnMoving(from: Point, to: Point): Moving {
  return { x: to.x >= from.x ? 'end' : 'start', y: to.y >= from.y ? 'end' : 'start' };
}

/** A shape given no size (a press, Enter twice in one place) is given its kind's, from where it was put. */
export function sized(kind: SketchKind, place: Pick<SketchShape, 'x' | 'y' | 'w' | 'h'>): Pick<SketchShape, 'x' | 'y' | 'w' | 'h'> {
  const none = kind === 'line' ? Math.hypot(place.w, place.h) < PRESS_WITHIN : place.w < PRESS_WITHIN || place.h < PRESS_WITHIN;
  return none ? { x: place.x, y: place.y, ...SIZE_GIVEN[kind] } : place;
}

/** A point kept on the slate. */
export const onSlate = (point: Point, size: { width: number; height: number }): Point => ({ x: Math.max(0, Math.min(size.width, point.x)), y: Math.max(0, Math.min(size.height, point.y)) });

/** A box moved back onto the slate where it went past an edge, its size kept (or made the slate's, where larger). */
export function keptOn(box: Box, size: { width: number; height: number }): Box {
  const width = Math.min(box.width, size.width);
  const height = Math.min(box.height, size.height);
  return { x: Math.max(0, Math.min(size.width - width, box.x)), y: Math.max(0, Math.min(size.height - height, box.y)), width, height };
}

/** A box resized and kept inside the slate: an edge past the slate's stops at it. */
export function cutTo(box: Box, size: { width: number; height: number }): Box {
  const x = Math.max(0, box.x);
  const y = Math.max(0, box.y);
  return { x, y, width: Math.max(1, Math.min(size.width, box.x + box.width) - x), height: Math.max(1, Math.min(size.height, box.y + box.height) - y) };
}

/** The shapes from the back to the front, their `order` counted again from 0. */
export function inOrder(shapes: readonly SketchShape[]): SketchShape[] {
  return [...shapes].sort((a, b) => a.order - b.order).map((one, order) => (one.order === order ? one : { ...one, order }));
}

/** An id for a new shape of `kind` that none of `shapes` has: `box-1`, `box-2`… */
export function newId(shapes: readonly SketchShape[], kind: SketchKind): string {
  const taken = new Set(shapes.map((one) => one.id));
  let n = 1;
  while (taken.has(`${kind}-${n}`)) n += 1;
  return `${kind}-${n}`;
}

/** `shape` put at the front. */
export const added = (shapes: readonly SketchShape[], shape: SketchShape): SketchShape[] => inOrder([...shapes, { ...shape, order: shapes.length }]);

/** The shape `id` changed by `change`; the same list where there is no such shape. */
export function changed(shapes: readonly SketchShape[], id: string, change: (shape: SketchShape) => SketchShape): readonly SketchShape[] {
  const at = shapes.findIndex((one) => one.id === id);
  if (at < 0) return shapes;
  const next = [...shapes];
  next[at] = change(shapes[at]!);
  return next;
}

/** The list without the shape `id`, the rest counted again. */
export const removed = (shapes: readonly SketchShape[], id: string): SketchShape[] => inOrder(shapes.filter((one) => one.id !== id));

/** The shape `id` brought `by` places toward the front (below nothing, toward the back), never past either end. */
export function reordered(shapes: readonly SketchShape[], id: string, by: number): readonly SketchShape[] {
  const list = inOrder(shapes);
  const at = list.findIndex((one) => one.id === id);
  const to = Math.max(0, Math.min(list.length - 1, at + by));
  if (at < 0 || to === at) return shapes;
  const [one] = list.splice(at, 1);
  list.splice(to, 0, one!);
  return list.map((shape, order) => ({ ...shape, order }));
}

/** The shape after (`step` 1) or before (-1) `id` from the back to the front, for Tab; the first or last from none; null past an end. */
export function stepped(shapes: readonly SketchShape[], id: string | null, step: 1 | -1): string | null {
  const list = inOrder(shapes);
  if (!list.length) return null;
  if (id === null) return (step === 1 ? list[0] : list[list.length - 1])!.id;
  const at = list.findIndex((one) => one.id === id);
  return list[at + step]?.id ?? null;
}

/** The front-most shape at `point`, for a press: a line within a few pixels of it, anything else inside its box. */
export function shapeAt(shapes: readonly SketchShape[], point: Point, near = 5): SketchShape | null {
  const list = inOrder(shapes);
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const one = list[i]!;
    if (one.kind === 'line') {
      const length = Math.hypot(one.w, one.h);
      const t = length ? Math.max(0, Math.min(1, ((point.x - one.x) * one.w + (point.y - one.y) * one.h) / (length * length))) : 0;
      if (Math.hypot(point.x - (one.x + t * one.w), point.y - (one.y + t * one.h)) <= near) return one;
      continue;
    }
    const box = boxOf(one);
    if (point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height) return one;
  }
  return null;
}

/** A value brought onto the grid of `step`. */
export const onGrid = (value: number, step: number): number => (step > 0 ? Math.round(value / step) * step : value);

/**
 * `box` brought onto what is near, as the design canvas brings it (`snapped`): the edges and middles of `others` and
 * of the slate within `within`; then, where the grid is shown (`grid` above 0), each moving edge that met no other onto
 * the grid. The guides say where it met the others.
 */
export function snapSketch(box: Box, moving: Moving, others: readonly Box[], slate: { width: number; height: number }, within: number, grid = 0): { box: Box; guides: Guide[] } {
  const met = snapped(box, moving, [...others, { x: 0, y: 0, width: slate.width, height: slate.height }], within);
  if (grid <= 0) return met;
  const next = { ...met.box };
  for (const axis of ['x', 'y'] as const) {
    if (met.guides.some((one) => one.axis === axis)) continue;
    const [start, size] = axis === 'x' ? (['x', 'width'] as const) : (['y', 'height'] as const);
    const how = moving[axis];
    if (how === 'both') next[start] = onGrid(next[start], grid);
    else if (how === 'start') {
      const end = next[start] + next[size];
      next[start] = onGrid(next[start], grid);
      next[size] = Math.max(1, end - next[start]);
    } else if (how === 'end') next[size] = Math.max(1, onGrid(next[start] + next[size], grid) - next[start]);
  }
  return { box: next, guides: met.guides };
}

/** A shape said in words: what it is, its size and where, for the reader and the part's line of what is chosen. */
export function shapeSaid(shape: SketchShape): string {
  const round = (n: number) => Math.round(n);
  const name = `${KIND_NAMES[shape.kind]}${shape.kind === 'text' && shape.text ? ` “${shape.text}”` : ''}`;
  if (shape.kind === 'line') return `${name} from ${round(shape.x)}, ${round(shape.y)} to ${round(shape.x + shape.w)}, ${round(shape.y + shape.h)}`;
  return `${name} ${round(shape.w)} by ${round(shape.h)} at ${round(shape.x)}, ${round(shape.y)}`;
}

/**
 * The shapes an app seeds the slate with, read whole: each must have a kind of the four, numbers for its place and
 * size (a box's at least a pixel), colours a browser reads and words where it has any. Ids missing or twice are made
 * anew and the order counted again. A list with anything wrong is refused whole, in a sentence naming the first wrong
 * shape, so nothing is drawn half.
 */
export function readShapes(value: unknown): { shapes: SketchShape[] } | { refused: string } {
  if (!Array.isArray(value)) return { refused: 'Shapes are given as a list.' };
  const out: SketchShape[] = [];
  const ids = new Set<string>();
  for (const [index, one] of value.entries()) {
    const at = `Shape ${index + 1}`;
    if (!one || typeof one !== 'object') return { refused: `${at} is not a shape: give its kind, x, y, w and h.` };
    const shape = one as Record<string, unknown>;
    if (!SKETCH_KINDS.includes(shape.kind as SketchKind)) return { refused: `${at} has no kind a sketch draws: say box, text, line or picture.` };
    const kind = shape.kind as SketchKind;
    for (const key of ['x', 'y', 'w', 'h'] as const) if (typeof shape[key] !== 'number' || !Number.isFinite(shape[key])) return { refused: `${at} needs a number for ${key}.` };
    if (kind !== 'line' && ((shape.w as number) < 1 || (shape.h as number) < 1)) return { refused: `${at} is a ${kind} of no size: its w and h are a pixel at least.` };
    for (const key of ['fill', 'stroke'] as const) if (typeof shape[key] !== 'string' || !readColourAlpha(shape[key] as string)) return { refused: `${at}'s ${key} is not a colour: write it as hex or rgb().` };
    if (shape.text !== undefined && typeof shape.text !== 'string') return { refused: `${at}'s text is not words.` };
    let id = typeof shape.id === 'string' && shape.id.trim() ? shape.id.trim() : '';
    if (!id || ids.has(id)) id = newId([...out, ...[...ids].map((taken) => ({ id: taken }) as SketchShape)], kind);
    ids.add(id);
    const order = typeof shape.order === 'number' && Number.isFinite(shape.order) ? shape.order : index;
    out.push({ id, kind, x: shape.x as number, y: shape.y as number, w: shape.w as number, h: shape.h as number, ...(typeof shape.text === 'string' ? { text: shape.text } : {}), fill: shape.fill as string, stroke: shape.stroke as string, order });
  }
  return { shapes: inOrder(out) };
}

/**
 * A colour as a browser computes it (`rgb()`, `rgba()`, or `color(srgb …)` for a mix) written as hex, eight digits
 * where it is see-through; null where it cannot be read. The look's colours are given to shapes so.
 */
export function hexOfComputed(text: string): string | null {
  const words = text.trim().toLowerCase();
  const srgb = /^color\(srgb\s+([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)(?:\s*\/\s*([0-9.]+%?))?\)$/.exec(words);
  const read = srgb
    ? { rgb: { r: Number(srgb[1]) * 255, g: Number(srgb[2]) * 255, b: Number(srgb[3]) * 255 }, a: srgb[4] === undefined ? 1 : srgb[4].endsWith('%') ? Number(srgb[4].slice(0, -1)) / 100 : Number(srgb[4]) }
    : readColourAlpha(words);
  if (!read) return null;
  const two = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
  const hex = `#${two(read.rgb.r)}${two(read.rgb.g)}${two(read.rgb.b)}`;
  return read.a >= 1 ? hex : `${hex}${two(read.a * 255)}`;
}

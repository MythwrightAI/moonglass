// What is on a stage an app draws, picked, carried and pulled larger, pure (decision 0237): a thing is a box in the
// field's units that may be turned about its middle. Which is under a point, and a finger's reach; the field fitted into
// a room as a scene is; the things carried or pulled and brought onto the others' edges and middles, as the frames of a
// board are (`movedBy`, `resizedBy`); and which handle a press takes. What a press chooses, the keys' nudges, what is
// told the app and what a refusal says are the board's own (`chosenBy`, `nudged`, `changesOf`, `refusalOf`).

import type { BoardFrame, Moved } from './frameboard.ts';
import { BOARD, movedBy, resizedBy } from './frameboard.ts';
import type { Box, Handle, Moving } from './snapping.ts';
import { gaps, HANDLES, SNAP, snapped, snapWithin } from './snapping.ts';

/** A thing on a stage, as the app has it now. */
export interface StageThing {
  id: string;
  name: string;
  /** In the field's units. */
  box: Box;
  /** How far it stands turned about the middle of its box, in radians, as a scene's marks do. */
  angle?: number;
  /** It may be chosen, and not moved or resized. */
  locked?: boolean;
  /**
   * How far a point is from the thing, in the field's units, 0 on it: the app's own answer where a box says too much
   * (a ring, a thin line), asked only inside the turned box widened by the reach. One that only knows yes or no says 0
   * or `Infinity`, and has no reach.
   */
  distance?: (point: Point) => number;
  /** It keeps its proportions as it is pulled (a circle, an icon, words). */
  even?: boolean;
}

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

/**
 * In screen pixels: how near a pointer and a finger take a handle (a finger also a thing), and the side under which a
 * box has its handles taken from outside only.
 */
export const STAGE = { pointer: SNAP, finger: 22, small: 48 } as const;

/** The one scale and the margins with which `field` stands whole and in the middle of `room`; none in no room. */
export function fittedIn(field: Size, room: Size): { scale: number; x: number; y: number } | null {
  const scale = Math.min(room.width / field.width, room.height / field.height);
  if (!(field.width > 0 && field.height > 0 && scale > 0 && Number.isFinite(scale))) return null;
  return { scale, x: (room.width - field.width * scale) / 2, y: (room.height - field.height * scale) / 2 };
}

/** How far a point is from a box turned by `angle` about its middle: nought inside it and on its edge. */
function distanceFrom(box: Box, angle: number, point: Point): number {
  const dx = point.x - box.x - box.width / 2;
  const dy = point.y - box.y - box.height / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const across = Math.max(0, Math.abs(dx * cos + dy * sin) - box.width / 2);
  const down = Math.max(0, Math.abs(dy * cos - dx * sin) - box.height / 2);
  return Math.hypot(across, down);
}

/**
 * The thing at a point, of things from back to front: the front one on it, which is inside its turned box, or where its
 * own `distance` says 0. With a reach, and only where none is on it, the nearest within it; of two as near, the front
 * one.
 */
export function thingAt<T extends StageThing>(things: readonly T[], point: Point, reach = 0): T | null {
  let nearest: T | null = null;
  let least = Infinity;
  for (let i = things.length - 1; i >= 0; i -= 1) {
    const one = things[i]!;
    const angle = one.angle ?? 0;
    let away = Infinity;
    // A turned box's corners are not exact numbers.
    if (!one.distance) away = distanceFrom(one.box, angle, point);
    else if (distanceFrom(widened(one.box, reach), angle, point) < 1e-9) away = one.distance(point);
    if (away < 1e-9) return one;
    if (reach > 0 && away <= reach && away < least) {
      nearest = one;
      least = away;
    }
  }
  return nearest;
}

const widened = (box: Box, by: number): Box => ({ x: box.x - by, y: box.y - by, width: box.width + by * 2, height: box.height + by * 2 });

/** The upright box round a box turned by `angle` about its middle. */
export function roundOf(box: Box, angle = 0): Box {
  if (!angle) return box;
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const width = box.width * cos + box.height * sin;
  const height = box.width * sin + box.height * cos;
  return { x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2, width, height };
}

/** Whether a thing at `angle` stands turned: a whole turn, or several, is upright. */
export const turned = (angle = 0): boolean => Math.abs(Math.sin(angle / 2)) > 1e-9;

/** Things as a board's frames: a turned one by the box round it. */
const framed = (things: readonly StageThing[]): BoardFrame[] =>
  things.map(({ id, name, box, angle, locked }) => ({ id, name, locked, box: turned(angle) ? roundOf(box, angle) : box }));

/** A number with the dust of a division and a multiplication taken off. */
const clean = (value: number) => +value.toPrecision(12);

/** Things as a board's frames measured in steps. */
const inSteps = (things: readonly StageThing[], step: number): BoardFrame[] =>
  framed(things).map((one) => ({ ...one, box: over(one.box, step) }));

const over = ({ x, y, width, height }: Box, step: number): Box =>
  step === 1 ? { x, y, width, height } : { x: clean(x / step), y: clean(y / step), width: clean(width / step), height: clean(height / step) };

/** What was worked out in steps, in the field's units again. */
function inUnits(moved: Moved, boxes: Map<string, Box>, step: number): Moved {
  const at = (value: number) => clean(value * step);
  return {
    boxes,
    guides: moved.guides.map((one) => ({ axis: one.axis, at: at(one.at), from: at(one.from), to: at(one.to) })),
    gaps: moved.gaps.map((one) => ({ axis: one.axis, at: at(one.at), from: at(one.from), to: at(one.to) })),
  };
}

/** A thing's own box changed as its frame in steps was, what did not change kept to the last digit. */
function changed(box: Box, was: Box, to: Box, step: number): Box {
  const next = { ...box };
  for (const side of ['x', 'y', 'width', 'height'] as const) {
    if (to[side] !== was[side]) next[side] = clean(box[side] + (to[side] - was[side]) * step);
  }
  return next;
}

/**
 * The things `ids` carried `dx`, `dy` of the field's units at `zoom` screen pixels to a unit, as `movedBy` carries
 * frames, in whole steps of `step` units. Each box given back is the thing's own, moved: a turned one snaps by the box
 * round it and keeps its size.
 */
export function carried(things: readonly StageThing[], ids: readonly string[], dx: number, dy: number, zoom: number, step = 1): Moved {
  const frames = inSteps(things, step);
  const moved = movedBy(frames, ids, dx / step, dy / step, zoom * step);
  const boxes = new Map<string, Box>();
  things.forEach((one, i) => {
    const to = moved.boxes.get(one.id);
    if (to) boxes.set(one.id, changed(one.box, frames[i]!.box, to, step));
  });
  return inUnits(moved, boxes, step);
}

/**
 * The thing `id` pulled from its handle `side`, as `resizedBy` resizes a frame, in whole steps of `step` units; one that
 * is `even` keeps its proportions. A turned one cannot be pulled.
 */
export function pulled(things: readonly StageThing[], id: string, side: Handle, dx: number, dy: number, zoom: number, step = 1): Moved {
  const at = things.findIndex((one) => one.id === id);
  const thing = things[at];
  const frames = inSteps(things, step);
  // What has no width or no height (words that are empty) has no proportions to keep.
  const flat = thing?.even && !(thing.box.width > 0 && thing.box.height > 0);
  if (!thing || thing.locked || flat || turned(thing.angle)) return { boxes: new Map(), guides: [], gaps: [] };
  const moved = thing.even
    ? evenly(frames, id, side, Math.round(dx / step), Math.round(dy / step), zoom * step)
    : resizedBy(frames, id, side, dx / step, dy / step, zoom * step);
  const to = moved.boxes.get(id)!;
  return inUnits(moved, new Map([[id, changed(thing.box, frames[at]!.box, to, step)]]), step);
}

/**
 * The thing `id` made `dw` wider and `dh` taller by a key, in the field's units and in whole steps of `step`: its upper
 * left corner stays and nothing snaps, as with a nudge. A side is never under `BOARD.smallest` steps, or under what it
 * had where that was less. One that is `even` grows as a whole, as much as the side the key names says. A locked one, a
 * turned one and an `even` one with no width or height give nothing.
 */
export function grown(things: readonly StageThing[], id: string, dw: number, dh: number, step = 1): Map<string, Box> {
  const thing = things.find((one) => one.id === id);
  const flat = thing?.even && !(thing.box.width > 0 && thing.box.height > 0);
  if (!thing || thing.locked || flat || turned(thing.angle)) return new Map();
  const start = over(thing.box, step);
  const least = { width: Math.min(BOARD.smallest, start.width), height: Math.min(BOARD.smallest, start.height) };
  const to = {
    ...start,
    width: Math.max(least.width, start.width + Math.round(dw / step)),
    height: Math.max(least.height, start.height + Math.round(dh / step)),
  };
  if (thing.even) {
    const named = dw ? (start.width + Math.round(dw / step)) / start.width : (start.height + Math.round(dh / step)) / start.height;
    const factor = Math.max(named, least.width / start.width, least.height / start.height);
    to.width = start.width * factor;
    to.height = start.height * factor;
  }
  return new Map([[id, changed(thing.box, start, to, step)]]);
}

/**
 * A frame pulled with its proportions kept. From a side, that side says how much larger it gets and the other grows as
 * much about its middle; from a corner the side that grew more says it and the corner across stays. Only the side that
 * says it is snapped.
 */
function evenly(frames: readonly BoardFrame[], id: string, side: Handle, dx: number, dy: number, zoom: number): Moved {
  const start = frames.find((one) => one.id === id)!.box;
  const others = frames.filter((one) => one.id !== id).map((one) => one.box);
  const across = side.includes('e') ? 1 : side.includes('w') ? -1 : 0;
  const down = side.includes('s') ? 1 : side.includes('n') ? -1 : 0;
  const wider = across ? (start.width + across * dx) / start.width : -Infinity;
  const higher = down ? (start.height + down * dy) / start.height : -Infinity;
  const saying = wider >= higher ? 'x' : 'y';
  // Neither side under the board's smallest, or under what it had where that was less.
  const least = Math.max(Math.min(BOARD.smallest, start.width) / start.width, Math.min(BOARD.smallest, start.height) / start.height);
  const sized = (factor: number): Box => {
    const width = start.width * factor;
    const height = start.height * factor;
    return {
      x: start.x + (across > 0 ? 0 : across < 0 ? start.width - width : (start.width - width) / 2),
      y: start.y + (down > 0 ? 0 : down < 0 ? start.height - height : (start.height - height) / 2),
      width,
      height,
    };
  };
  const moving: Moving = {
    x: saying === 'x' ? (across > 0 ? 'end' : 'start') : 'none',
    y: saying === 'y' ? (down > 0 ? 'end' : 'start') : 'none',
  };
  const within = snapWithin(zoom);
  const met = snapped(sized(Math.max(least, wider, higher)), moving, others, within).box;
  const box = sized(Math.max(least, saying === 'x' ? met.width / start.width : met.height / start.height));
  // Asked again where it ends, for the guide to run the whole of the box as it now is.
  return { boxes: new Map([[id, box]]), guides: snapped(box, moving, others, 1e-9).guides, gaps: gaps(box, others) };
}

/**
 * Which handle of an upright box a press at `point` takes, within `reach` of it, or none. Inside the box a handle
 * reaches no further in than a quarter of that side, so that the middle carries it. Where a side of the box is under
 * `room`, a handle is taken only from outside the box, so that a small thing can still be carried. All in the box's
 * units: the screen's `STAGE` pixels divided by the scale.
 */
export function handleAt(box: Box, point: Point, reach: number, room: number): Handle | null {
  const right = box.x + box.width;
  const foot = box.y + box.height;
  const small = box.width < room || box.height < room;
  const inside = point.x > box.x && point.x < right && point.y > box.y && point.y < foot;
  if (small && inside) return null;
  const across = inside ? Math.min(reach, box.width / 4) : reach;
  const down = inside ? Math.min(reach, box.height / 4) : reach;
  let taken: Handle | null = null;
  let least = Infinity;
  for (const side of HANDLES) {
    const dx = point.x - (side.includes('w') ? box.x : side.includes('e') ? right : box.x + box.width / 2);
    const dy = point.y - (side.includes('n') ? box.y : side.includes('s') ? foot : box.y + box.height / 2);
    if (Math.abs(dx) <= across && Math.abs(dy) <= down && Math.hypot(dx, dy) < least) {
      taken = side;
      least = Math.hypot(dx, dy);
    }
  }
  return taken;
}

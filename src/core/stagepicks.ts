// What is on a stage an app draws, picked, carried and pulled larger, pure (decision 0237): a thing is a box in the
// field's units that may be turned about its middle. Which is under a point, and a finger's reach; the field fitted into
// a room as a scene is; the things carried or pulled and brought onto the others' edges and middles, as the frames of a
// board are (`movedBy`, `resizedBy`); and which handle a press takes. What a press chooses, the keys' nudges, what is
// told the app and what a refusal says are the board's own (`chosenBy`, `nudged`, `changesOf`, `refusalOf`).

import type { BoardFrame, Moved } from './frameboard.ts';
import { movedBy, resizedBy } from './frameboard.ts';
import type { Box, Handle } from './snapping.ts';
import { HANDLES, SNAP } from './snapping.ts';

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
  /** The app's own answer where a box says too much (a ring, a thin line), asked only in or near the box. */
  hit?: (point: Point) => boolean;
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
 * The thing at a point, of things from back to front: the front one whose turned box, or whose own `hit`, holds it. With
 * a reach, and only where none holds it, the nearest within it; of two as near, the front one. One with a `hit` of its
 * own that said no inside its box is not reached either: its box says too much there.
 */
export function thingAt<T extends StageThing>(things: readonly T[], point: Point, reach = 0): T | null {
  let nearest: T | null = null;
  let least = Infinity;
  for (let i = things.length - 1; i >= 0; i -= 1) {
    const one = things[i]!;
    const away = distanceFrom(one.box, one.angle ?? 0, point);
    // A turned box's corners are not exact numbers.
    const inside = away < 1e-9;
    // Widened by the reach on each side, so past a corner too.
    if (one.hit ? distanceFrom(widened(one.box, reach), one.angle ?? 0, point) < 1e-9 && one.hit(point) : inside) return one;
    if (reach > 0 && !(one.hit && inside) && away <= reach && away < least) {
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

/**
 * The things `ids` carried `dx`, `dy` of the field's units at `zoom` screen pixels to a unit, as `movedBy` carries
 * frames. Each box given back is the thing's own, moved: a turned one snaps by the box round it and keeps its size.
 */
export function carried(things: readonly StageThing[], ids: readonly string[], dx: number, dy: number, zoom: number): Moved {
  const round = framed(things);
  const moved = movedBy(round, ids, dx, dy, zoom);
  const boxes = new Map<string, Box>();
  things.forEach((one, i) => {
    const to = moved.boxes.get(one.id);
    if (to) boxes.set(one.id, { ...one.box, x: one.box.x + (to.x - round[i]!.box.x), y: one.box.y + (to.y - round[i]!.box.y) });
  });
  return { ...moved, boxes };
}

/** The thing `id` pulled from its handle `side`, as `resizedBy` resizes a frame. A turned one cannot be pulled. */
export function pulled(things: readonly StageThing[], id: string, side: Handle, dx: number, dy: number, zoom: number): Moved {
  const stands = things.some((one) => one.id === id && turned(one.angle));
  return resizedBy(framed(things), stands ? '' : id, side, dx, dy, zoom);
}

/**
 * Which handle of an upright box a press at `point` takes, within `reach` of it, or none. Where a side of the box is
 * under `room`, a handle is taken only from outside the box, so that a small thing can still be carried. All in the
 * box's units: the screen's `STAGE` pixels divided by the scale.
 */
export function handleAt(box: Box, point: Point, reach: number, room: number): Handle | null {
  const right = box.x + box.width;
  const foot = box.y + box.height;
  const small = box.width < room || box.height < room;
  if (small && point.x > box.x && point.x < right && point.y > box.y && point.y < foot) return null;
  let taken: Handle | null = null;
  let least = Infinity;
  for (const side of HANDLES) {
    const dx = point.x - (side.includes('w') ? box.x : side.includes('e') ? right : box.x + box.width / 2);
    const dy = point.y - (side.includes('n') ? box.y : side.includes('s') ? foot : box.y + box.height / 2);
    if (Math.abs(dx) <= reach && Math.abs(dy) <= reach && Math.hypot(dx, dy) < least) {
      taken = side;
      least = Math.hypot(dx, dy);
    }
  }
  return taken;
}

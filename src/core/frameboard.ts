// The board of `FrameCanvas` (decision 0068, moonglass-12), pure: frames of HTML the app hands in, each a box on an
// endless board in its own pixels. Which are in sight (only those are drawn), which is under a point, what a press
// chooses, frames carried or resized from a handle and brought onto the others' edges and middles (`snapping.ts`, six
// pixels on the screen at any zoom), the keys' nudges, what is told the app, and a ruler's marks. The board keeps no
// frame of its own: what is moved is shown as moved until the app answers, and the app's frames are the truth.

import type { View2D } from './navigate.ts';
import type { Box, Gap, Guide, Handle } from './snapping.ts';
import { gaps, resizedFrom, snapped, snapWithin } from './snapping.ts';

/** A frame on the board: its box in the board's pixels, its name, and whether it may not be moved or resized. */
export interface BoardFrame {
  id: string;
  box: Box;
  name: string;
  locked?: boolean;
}

/**
 * The board's measures: how far it zooms out and in; how many screen pixels round the window frames are kept drawn, so
 * a pan shows none appearing; how far a press may move and still be a press; the least a frame is resized to, in the
 * board's pixels; and how far apart a ruler's numbers are at least, in screen pixels.
 */
export const BOARD = { min: 0.05, max: 8, margin: 240, still: 3, smallest: 8, ruler: 64 } as const;

/** The nearest frame centre, keeping board order for a tie, including frames beyond the drawing margin. */
export function nearestFrame(frames: readonly BoardFrame[], point: { x: number; y: number }): BoardFrame | null {
  let nearest: BoardFrame | null = null;
  let least = Infinity;
  for (const frame of frames) {
    const { x, y, width, height } = frame.box;
    const distance = Math.hypot(x + width / 2 - point.x, y + height / 2 - point.y);
    if (distance < least) {
      least = distance;
      nearest = frame;
    }
  }
  return nearest;
}

/** Where `box` lies on the screen in `view`. */
export const onScreen = (box: Box, view: View2D): Box => ({ x: (box.x - view.x) * view.scale, y: (box.y - view.y) * view.scale, width: box.width * view.scale, height: box.height * view.scale });

/** The frames in a window of `width` by `height` and `margin` screen pixels round it, in their order. */
export function inSight<T extends BoardFrame>(frames: readonly T[], view: View2D, width: number, height: number, margin: number = BOARD.margin): T[] {
  return frames.filter((one) => {
    const box = onScreen(one.box, view);
    return box.x < width + margin && box.x + box.width > -margin && box.y < height + margin && box.y + box.height > -margin;
  });
}

/** The frame under a point of the board: the last drawn there, or none on the ground. */
export function frameAt<T extends BoardFrame>(frames: readonly T[], x: number, y: number): T | null {
  for (let i = frames.length - 1; i >= 0; i -= 1) {
    const { box } = frames[i]!;
    if (x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height) return frames[i]!;
  }
  return null;
}

/**
 * What is chosen after a press on `id` (null: the ground). A press chooses it alone, unless it is chosen already, when
 * the rest stay chosen to be carried with it; with Shift it is added or taken away. The ground lets all go, but with Shift.
 */
export function chosenBy(chosen: readonly string[], id: string | null, adding: boolean): string[] {
  if (id === null) return adding ? [...chosen] : [];
  if (adding) return chosen.includes(id) ? chosen.filter((one) => one !== id) : [...chosen, id];
  return chosen.includes(id) ? [...chosen] : [id];
}

/** The box round `boxes`, or none round nothing. */
export function boundsOf(boxes: readonly Box[]): Box | null {
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map((one) => one.x));
  const y = Math.min(...boxes.map((one) => one.y));
  return { x, y, width: Math.max(...boxes.map((one) => one.x + one.width)) - x, height: Math.max(...boxes.map((one) => one.y + one.height)) - y };
}

/** Frames as they would stand: each moved one's box, the guides where edges met, and the room to the nearest frames. */
export interface Moved {
  boxes: Map<string, Box>;
  guides: Guide[];
  gaps: Gap[];
}

const NOTHING: Moved = { boxes: new Map(), guides: [], gaps: [] };
const movable = (frames: readonly BoardFrame[], ids: readonly string[]) => frames.filter((one) => ids.includes(one.id) && !one.locked);

/**
 * The frames `ids` carried `dx`, `dy` of the board's pixels at `zoom`: in whole pixels, together, their bounds brought
 * onto the edges and middles of the frames not carried within six pixels of the screen. A locked one stays.
 */
export function movedBy(frames: readonly BoardFrame[], ids: readonly string[], dx: number, dy: number, zoom: number): Moved {
  const going = movable(frames, ids);
  const bounds = boundsOf(going.map((one) => one.box));
  if (!bounds) return NOTHING;
  const others = frames.filter((one) => !ids.includes(one.id)).map((one) => one.box);
  const met = snapped({ ...bounds, x: bounds.x + Math.round(dx), y: bounds.y + Math.round(dy) }, { x: 'both', y: 'both' }, others, snapWithin(zoom));
  const by = { x: met.box.x - bounds.x, y: met.box.y - bounds.y };
  return { boxes: new Map(going.map((one) => [one.id, { ...one.box, x: one.box.x + by.x, y: one.box.y + by.y }])), guides: met.guides, gaps: gaps(met.box, others) };
}

/**
 * The frame `id` resized from its handle `side` by `dx`, `dy` of the board's pixels at `zoom`: in whole pixels, the
 * edges it moves brought onto the other frames', the edges it does not move kept. A side it moves is never smaller than
 * `BOARD.smallest`, or than it was where that was smaller still; a side it does not move stays as it is.
 */
export function resizedBy(frames: readonly BoardFrame[], id: string, side: Handle, dx: number, dy: number, zoom: number): Moved {
  const one = movable(frames, [id])[0];
  if (!one) return NOTHING;
  const others = frames.filter((each) => each.id !== id).map((each) => each.box);
  const sized = resizedFrom(one.box, side, Math.round(dx), Math.round(dy));
  const met = snapped(sized.box, sized.moving, others, snapWithin(zoom));
  const box = { ...met.box };
  const start = one.box;
  const least = { width: Math.min(BOARD.smallest, start.width), height: Math.min(BOARD.smallest, start.height) };
  // `resizedFrom` holds a side to a pixel: one that had less, not moved, is as it was.
  if (start.width < 1 && !Math.round(dx)) box.width = start.width;
  if (start.height < 1 && !Math.round(dy)) box.height = start.height;
  if (sized.moving.x !== 'none' && box.width < least.width) {
    box.width = least.width;
    if (sized.moving.x === 'start') box.x = start.x + start.width - least.width;
  }
  if (sized.moving.y !== 'none' && box.height < least.height) {
    box.height = least.height;
    if (sized.moving.y === 'start') box.y = start.y + start.height - least.height;
  }
  return { boxes: new Map([[id, box]]), guides: met.guides, gaps: gaps(box, others) };
}

/** The frames `ids` moved by the keys, `dx`, `dy` of the board's pixels, nothing snapped. */
export function nudged(frames: readonly BoardFrame[], ids: readonly string[], dx: number, dy: number): Map<string, Box> {
  return new Map(movable(frames, ids).map((one) => [one.id, { ...one.box, x: one.box.x + dx, y: one.box.y + dy }]));
}

/** A place told the app: the box, whether the app has answered that it keeps it, and the app's frames as it was told. */
export interface Told {
  box: Box;
  answered: boolean;
  frames: readonly BoardFrame[];
}

/**
 * The frames where they are seen: each told the app and not yet standing there at the place told, the rest where the app
 * has them. What is moved next is moved from here, and what is told next is what differs from here.
 */
export function standing<T extends BoardFrame>(frames: readonly T[], waiting: ReadonlyMap<string, { box: Box }>): T[] {
  return frames.map((one) => {
    const told = waiting.get(one.id);
    return told ? { ...one, box: told.box } : one;
  });
}

/**
 * Whether the frame `id` is still shown where it was told to stand: until the app has it there, or has answered and
 * handed its frames in anew, when its place is the truth though it be another (put on a grid, held to an edge).
 */
export function stillWaiting(id: string, told: Told, frames: readonly BoardFrame[]): boolean {
  const app = frames.find((one) => one.id === id)?.box;
  if (!app || (app.x === told.box.x && app.y === told.box.y && app.width === told.box.width && app.height === told.box.height)) return false;
  return !(told.answered && frames !== told.frames);
}

/** A change told the app: a frame and the box it is to have. */
export interface FrameChange {
  id: string;
  box: Box;
}

/** What of `boxes` differs from `frames`: those where they are seen (`standing`), so one moved back is told too. */
export function changesOf(frames: readonly BoardFrame[], boxes: ReadonlyMap<string, Box>): FrameChange[] {
  const out: FrameChange[] = [];
  for (const one of frames) {
    const box = boxes.get(one.id);
    if (box && (box.x !== one.box.x || box.y !== one.box.y || box.width !== one.box.width || box.height !== one.box.height)) out.push({ id: one.id, box });
  }
  return out;
}

/** A mark of a ruler: where it is along the ruler in screen pixels, the board's number there, and whether it is said. */
export interface Tick {
  at: number;
  value: number;
  major: boolean;
}

/**
 * The marks of a ruler `length` screen pixels long whose start is the board's `origin` at `scale`: numbers on round
 * values (1, 2 or 5 times a power of ten) at least `least` screen pixels apart, and four marks unsaid between each
 * where they stand 8 pixels apart or more.
 */
export function rulerTicks(origin: number, scale: number, length: number, least: number = BOARD.ruler): Tick[] {
  if (!(scale > 0 && length > 0)) return [];
  const want = least / scale;
  const power = 10 ** Math.floor(Math.log10(want));
  const step = [1, 2, 5, 10].map((one) => one * power).find((one) => one >= want - 1e-9)!;
  const minor = (step / 5) * scale >= 8 ? step / 5 : step;
  const out: Tick[] = [];
  const end = origin + length / scale;
  for (let n = Math.ceil(origin / minor - 1e-9); n * minor <= end + 1e-9; n += 1) {
    const value = +(n * minor).toPrecision(12);
    out.push({ at: (value - origin) * scale, value, major: Math.abs(value / step - Math.round(value / step)) < 1e-9 });
  }
  return out;
}

/** What is said where the app's answer failed with no words of its own. */
export const NOT_KEPT = 'The change was not kept: the app could not answer it. Try again.';

/**
 * The sentence an answer refuses with, or nothing where it keeps the change. An answer (`failed` false) refuses only by
 * words; a failure (a promise rejected, or `onChange` throwing) always refuses, in its words where it has them.
 */
export function refusalOf(answer: unknown, failed: boolean): string {
  if (!failed) return typeof answer === 'string' ? answer : '';
  if (typeof answer === 'string' && answer) return answer;
  if (answer instanceof Error && answer.message) return answer.message;
  return NOT_KEPT;
}

// What of a flat graph is in sight (decision 0224), pure: what reaches the stage and is drawn, the box in sight an app
// is told, the view that shows a box, when the app is told of the view, which things glide as others come and go, and
// how large a thing that stands for many is drawn. `graph.tsx` and `graphpaint.ts` go by these.

import type { GraphNode, GraphView, Point, Room } from './graph.ts';
import { givenPlaces, kept } from './graph.ts';
import { besideOf, besidePlace, BOX, pictured, pictureSizeOf, type PictureSize } from './graphboxes.ts';

/** A box by its top left corner, in the app's units or in pixels. */
export interface GraphBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How far round the stage, in pixels, a thing is still drawn and its title still takes room. */
export const SIGHT = 160;

/** Whether a thing whose mark and title stand this far about its middle reaches the stage, or the margin round it. */
export function reaches(at: Point, reach: { left: number; right: number; up: number; down: number }, width: number, height: number, margin = SIGHT): boolean {
  return at.x + reach.right >= -margin && at.x - reach.left <= width + margin && at.y + reach.down >= -margin && at.y - reach.up <= height + margin;
}

/** Whether the line from `a` to `b` crosses the stage, or the margin round it: both its ends may be outside. */
export function crosses(a: Point, b: Point, width: number, height: number, margin = SIGHT): boolean {
  let from = 0;
  let to = 1;
  // The line cut by each side in turn; nothing left of it, and it passes the stage by.
  const cut = (along: number, room: number) => {
    if (!along) return room >= 0;
    const share = room / along;
    if (along < 0) from = Math.max(from, share);
    else to = Math.min(to, share);
    return from <= to;
  };
  const x = b.x - a.x;
  const y = b.y - a.y;
  return cut(-x, a.x + margin) && cut(x, width + margin - a.x) && cut(-y, a.y + margin) && cut(y, height + margin - a.y);
}

/** The box of the graph a stage of this size shows. */
export function boxSeen(view: GraphView, width: number, height: number): GraphBox {
  const across = width / view.scale;
  const down = height / (view.down ?? view.scale);
  return { x: view.x - across / 2, y: view.y - down / 2, width: across, height: down };
}

/**
 * The view that shows the whole of `box` in the room (its size, and how far its middle stands from the stage's), as
 * large as the limits let it; a box with no size keeps the zoom at `scale`. `across` scales each axis alone, down at
 * most 1. Null for a box that is no finite one.
 */
export function viewShowing(box: GraphBox, room: { width: number; height: number; dx: number; dy: number }, limits: { min: number; max: number }, across: boolean, scale: number): GraphView | null {
  if (![box.x, box.y, box.width, box.height].every(Number.isFinite)) return null;
  const held = (value: number, most: number) => Math.max(limits.min, Math.min(most, value));
  const wide = box.width > 0 ? room.width / box.width : Infinity;
  const tall = box.height > 0 ? room.height / box.height : Infinity;
  const fit = (value: number, most: number) => (Number.isFinite(value) ? held(value, most) : scale);
  const sideways = fit(across ? wide : Math.min(wide, tall), limits.max);
  const down = across ? fit(tall, Math.min(1, limits.max)) : sideways;
  return { x: box.x + box.width / 2 - room.dx / sideways, y: box.y + box.height / 2 - room.dy / down, scale: sideways, ...(across ? { down } : {}) };
}

/**
 * The view part of the way (`t`, 0 to 1) from one to another. The middle moves so that, between two zooms, one point of
 * the stage stays where it is: the way there goes straight, at every zoom between.
 */
export function between(from: GraphView, to: GraphView, t: number): GraphView {
  if (t >= 1) return to;
  const axis = (a: number, b: number) => {
    const scale = a * (b / a) ** t;
    return { scale, share: Math.abs(b - a) < 1e-9 ? t : (1 / a - 1 / scale) / (1 / a - 1 / b) };
  };
  const across = axis(from.scale, to.scale);
  const down = axis(from.down ?? from.scale, to.down ?? to.scale);
  return {
    x: from.x + (to.x - from.x) * across.share,
    y: from.y + (to.y - from.y) * down.share,
    scale: across.scale,
    ...(to.down === undefined && from.down === undefined ? {} : { down: down.scale }),
  };
}

/** How far boxes stand from their places each way, in pixels: the furthest, none below nothing. */
export interface BesideReach {
  left: number;
  right: number;
  up: number;
  down: number;
}

/**
 * What has been handed over of a graph so far that the fit of the whole leaves room for: how far boxes stand off each
 * way, and the pictures' sizes (the largest side any says for itself, and whether any leaves a side to the graph).
 */
export interface Handed extends BesideReach {
  width: number;
  height: number;
  widthLeft: boolean;
  heightLeft: boolean;
}

export function handedNothing(): Handed {
  return { left: 0, right: 0, up: 0, down: 0, width: 0, height: 0, widthLeft: false, heightLeft: false };
}

/** `handed` with these things' offsets and pictures, too. */
export function handedSoFar(handed: Handed, nodes: readonly GraphNode[]): void {
  for (const node of nodes) {
    if (manyOf(node) !== undefined) continue;
    const beside = besideOf(node.beside);
    if (beside) {
      handed.left = Math.max(handed.left, -beside.x);
      handed.right = Math.max(handed.right, beside.x);
      handed.up = Math.max(handed.up, -beside.y);
      handed.down = Math.max(handed.down, beside.y);
    }
    if (!pictured(node.picture)) continue;
    // A side of 0 is one not said.
    const own = pictureSizeOf(node.picture!.size, { width: 0, height: 0 });
    handed.width = Math.max(handed.width, own.width);
    handed.height = Math.max(handed.height, own.height);
    handed.widthLeft ||= !own.width;
    handed.heightLeft ||= !own.height;
  }
}

/** The largest width and height of the pictures handed over so far, `graph` being the graph's size; false with none. */
export function mostPictures(handed: Handed, graph: PictureSize): PictureSize | false {
  const width = Math.max(handed.width, handed.widthLeft ? graph.width : 0);
  const height = Math.max(handed.height, handed.heightLeft ? graph.height : 0);
  return width ? { width, height } : false;
}

/**
 * What a fit by the app's box round everything goes by: its two corners, each with room for the largest mark that may
 * stand there. Among boxes that is one with a second line under a title of `lines` lines, and a picture over them
 * where any thing has one (`picture`: its size, `true` for the usual one); else `about`. Where boxes stand off their
 * places (`beside`), the corners again, as far out as the furthest of them.
 */
export function cornersOf(all: GraphBox, marks: 'boxes' | 'others', picture: PictureSize | boolean, about: number, lines = 1, beside?: BesideReach): Room[] {
  const held = picture === true ? BOX.picture : picture || undefined;
  const size = marks === 'boxes' ? { width: Math.max(BOX.most, held?.width ?? 0) + 16, height: BOX.two + (lines - 1) * BOX.line + (held?.height ?? 0) + 24 } : { width: about, height: about };
  const corners: Room[] = [{ x: all.x, y: all.y, ...size }, { x: all.x + all.width, y: all.y + all.height, ...size }];
  if (marks !== 'boxes' || !beside || !(beside.left || beside.right || beside.up || beside.down)) return corners;
  return [...corners, { ...corners[0]!, dx: 0 - beside.left, dy: 0 - beside.up }, { ...corners[1]!, dx: beside.right, dy: beside.down }];
}

/**
 * What a fit among boxes goes by where each box is known: each with a little round it, and for one beside its place
 * (decision 0230) the box where it stands off and, where it keeps one, the dot (`radius`, by the thing's id).
 */
export function boxRooms(boxes: readonly (Point & { id: string; width: number; height: number; beside?: Point })[], radius: (id: string) => number): Room[] {
  const out: Room[] = [];
  for (const { id, x, y, width, height, beside } of boxes) {
    const room = { x, y, width: width + 16, height: height + 24 };
    if (!beside) {
      out.push(room);
      continue;
    }
    out.push({ ...room, dx: beside.x, dy: beside.y });
    const r = radius(id);
    if (besidePlace({ x: 0, y: 0 }, beside, { width, height }, r).stem) out.push({ x, y, width: r * 2 + 16, height: r * 2 + 16 });
  }
  return out;
}

/** How long a view must stand before the app is told that it rests. */
export const REST_MS = 150;

/**
 * When the app is told of the view: as it is first seen (at rest), then each time it is seen changed (at most once a
 * frame, as it is called), and once more when it has stood for `REST_MS`. A view that stays is not told again.
 */
export function viewTeller(
  tell: (view: GraphView, width: number, height: number, resting: boolean) => void,
  clock: { later: (work: () => void, ms: number) => number; cancel: (id: number) => void } = { later: (work, ms) => setTimeout(work, ms) as unknown as number, cancel: (id) => clearTimeout(id) },
): { saw(view: GraphView, width: number, height: number): void; stop(): void } {
  let last: string | null = null;
  let waiting: number | null = null;
  const stop = () => {
    if (waiting !== null) clock.cancel(waiting);
    waiting = null;
  };
  return {
    saw(view, width, height) {
      const key = `${view.x} ${view.y} ${view.scale} ${view.down ?? view.scale} ${width} ${height}`;
      if (key === last) return;
      const first = last === null;
      last = key;
      stop();
      if (!first) waiting = clock.later(() => ((waiting = null), tell(view, width, height, true)), REST_MS);
      tell(view, width, height, first);
    },
    stop,
  };
}

/** How long a thing whose place changed takes to glide there, in seconds. */
const GLIDE_S = 0.32;

/**
 * The places drawn where things come and go: only a thing whose own place changed glides. One that only came is at its
 * place at once, one that went is gone at once.
 */
export class PlaceGlide {
  private last?: ReadonlyMap<string, Point>;
  private drawn?: ReadonlyMap<string, Point>;
  private running = new Map<string, { from: Point; done: number }>();

  /** The places as drawn `dt` seconds on; null where nothing glides, and each thing stands at its place. */
  frame(places: ReadonlyMap<string, Point>, dt: number): { places: ReadonlyMap<string, Point>; active: boolean } | null {
    if (places !== this.last) {
      for (const [id, to] of places) {
        const was = this.last?.get(id);
        if (was && (was.x !== to.x || was.y !== to.y)) this.running.set(id, { from: this.drawn?.get(id) ?? was, done: 0 });
      }
      for (const id of this.running.keys()) if (!places.has(id)) this.running.delete(id);
      this.last = places;
    }
    if (!this.running.size) {
      this.drawn = undefined;
      return null;
    }
    const out = new Map(places);
    for (const [id, one] of this.running) {
      one.done = Math.min(1, one.done + dt / GLIDE_S);
      const t = 1 - (1 - one.done) ** 2;
      const to = places.get(id)!;
      out.set(id, { x: one.from.x + (to.x - one.from.x) * t, y: one.from.y + (to.y - one.from.y) * t });
      if (one.done >= 1) this.running.delete(id);
    }
    this.drawn = out;
    return { places: out, active: this.running.size > 0 };
  }
}

/** How many a thing stands for, where it says a number of one or more. */
export function manyOf(node: GraphNode): number | undefined {
  return node.many !== undefined && Number.isFinite(node.many) && node.many >= 1 ? Math.round(node.many) : undefined;
}

/** How many each thing that stands for many stands for. */
export function manyIn(nodes: readonly GraphNode[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const node of nodes) {
    const many = manyOf(node);
    if (many !== undefined) out.set(node.id, many);
  }
  return out;
}

/** The things shown: those the kinds and words keep and, where the app gives the places, that have one. */
export function shownOf(nodes: readonly GraphNode[], kinds: readonly string[], off: ReadonlySet<string>, words: string, given: boolean): Set<string> {
  const shown = kept(nodes, off.size ? new Set(kinds.filter((one) => !off.has(one))) : null, words);
  if (given) {
    const placed = givenPlaces(nodes);
    for (const id of shown) if (!placed.has(id)) shown.delete(id);
  }
  return shown;
}

/** What an app is told of the view of a graph whose places it gives (`onView`), and what it steers the view with. */
export interface GraphSeen {
  /** The box in sight, in the units of the places. */
  box: GraphBox;
  /** Pixels a unit across, and down (the same but for a zoom across alone). */
  scale: number;
  down: number;
  /** The stage's size in pixels. */
  size: { width: number; height: number };
  /** True as it is first fitted and once the view has stood still; false while it changes. */
  resting: boolean;
  /** The whole graph in view, as the 0 key; by the source's `extent` where it says one. */
  whole(): void;
  /** `box` (in the units of the places) whole in view: how an app goes nearer to what a thing stands for. */
  show(box: GraphBox): void;
}

/** The radius of the mark of a thing that stands for many, the same at every zoom: by how many, and to hold the number. */
export function manyRadius(many: number): number {
  return Math.max(11 + 3 * Math.log10(many), String(many).length * 3.5 + 5);
}

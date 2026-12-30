// A graph (decision 0032), pure: things and the links between them, laid out by forces (linked things pulled together,
// every thing pushed off its neighbours through a grid, so thousands lay out in time), the same each time for the same
// graph; where the keyboard goes from a thing along its links (the nearest linked one in the arrow's direction); its
// labels placed so none covers another; what a point is over; a graph filtered by kind and by words. The binding
// (`src/preact/graph.tsx`) draws it on a canvas in the app's frames.

import type { MoonGlass } from './app.ts';
import type { Step } from './scene.ts';
import { graphLayoutKit } from './graphkit.ts';
import type { LayoutForces } from './graphkit.ts';

export type { LayoutForces };

export interface GraphNode {
  id: string;
  label: string;
  /** What kind of thing it is (a page, a card), drawn in its own colour and filtered by. */
  kind?: string;
  /** A second line under the title in a box (`marks="boxes"`); searched with the title. */
  second?: string;
  /** Where it stands, where the app gives the places (`places="given"`): one unit is a pixel at a scale of 1. */
  at?: Point;
  /** A small picture over the words of its box (`marks="boxes"`), played once as the thing is chosen. */
  picture?: GraphPicture;
  /** How many things it stands for: a round mark sized by it with the number in it, on the flat stage (decision 0224). */
  many?: number;
  /**
   * How far its box's middle stands from its place, in pixels on the screen, right and down, the same at every zoom
   * (`marks="boxes"`, decision 0230). The place keeps a dot, with a stem to the box.
   */
  beside?: { x: number; y: number };
}

/** A thing's picture: its steps, the last standing still, and what it shows in words. */
export interface GraphPicture {
  steps: readonly Step[];
  label?: string;
  /** Its own size, where not the graph's `pictureSize`; a side not said is the graph's (decision 0230). */
  size?: { width: number; height: number };
}

export interface GraphLink {
  /** Moving dots from source to destination on the 2D canvas. */
  flow?: boolean;
  /** A dashed line, on the 2D canvas. */
  dashed?: boolean;
  /** An arrowhead at `to`, on the 2D canvas. */
  arrow?: boolean;
  from: string;
  to: string;
}

/** Where a graph's things and links come from, and a way to hear them change. */
export interface GraphSource {
  nodes(): readonly GraphNode[];
  links(): readonly GraphLink[];
  listen?(heard: () => void): () => void;
  /**
   * The box round everything there is, in the units of the places, where only what is in sight is handed over
   * (`places="given"`, decision 0224): the first fit and 0 go by it.
   */
  extent?(): { x: number; y: number; width: number; height: number } | null | undefined;
}

export interface Point {
  x: number;
  y: number;
  /** In three dimensions, how near (gap 65). */
  z?: number;
}

const kit = graphLayoutKit();

/**
 * Each thing's first place: on a disc as wide as the graph needs (in a ball, in three dimensions), from its id, so a
 * graph lays out the same each time.
 */
export function placesOf(nodes: readonly GraphNode[], dims: 2 | 3 = 2): Map<string, Point> {
  const xy = kit.firstPlaces(
    nodes.map((one) => one.id),
    dims,
  );
  if (dims === 3) return new Map(nodes.map((one, i) => [one.id, { x: xy[i * 3]!, y: xy[i * 3 + 1]!, z: xy[i * 3 + 2]! }]));
  return new Map(nodes.map((one, i) => [one.id, { x: xy[i * 2]!, y: xy[i * 2 + 1]! }]));
}

/** The forces' strengths: how far things keep apart, how hard links pull, how much each step is damped. */
export const FORCES = kit.forces;

/** A graph as the kit lays it out: its places side by side, its links as pairs of places, each thing's jitter. */
export interface Arranged {
  ids: string[];
  at: Map<string, number>;
  xy: Float64Array;
  links: Int32Array;
  jitter: Float64Array;
}

/** `places` and `links` as the kit takes them (`dims` numbers a thing); a link to a thing not there is left out. */
export function arranged(places: ReadonlyMap<string, Point>, links: readonly GraphLink[], dims: 2 | 3 = 2): Arranged {
  const ids = [...places.keys()];
  const at = new Map(ids.map((id, i) => [id, i]));
  const xy = new Float64Array(ids.length * dims);
  ids.forEach((id, i) => {
    const one = places.get(id)!;
    xy[i * dims] = one.x;
    xy[i * dims + 1] = one.y;
    if (dims === 3) xy[i * 3 + 2] = one.z ?? 0;
  });
  const pairs: number[] = [];
  for (const link of links) {
    const a = at.get(link.from);
    const b = at.get(link.to);
    if (a !== undefined && b !== undefined) pairs.push(a, b);
  }
  return { ids, at, xy, links: Int32Array.from(pairs), jitter: kit.jitterOf(ids) };
}

/** The kit's places written back onto `places` (`dims` numbers a thing), each point moved in place. */
export function placedBack(places: Map<string, Point>, ids: readonly string[], xy: Float64Array, dims: 2 | 3 = 2): void {
  ids.forEach((id, i) => {
    const one = places.get(id);
    if (one) {
      one.x = xy[i * dims]!;
      one.y = xy[i * dims + 1]!;
      if (dims === 3) one.z = xy[i * 3 + 2]!;
    }
  });
}

/**
 * One step of the forces on `places` (moved in place): every link pulls its ends towards `spacing` apart; every thing
 * pushes its neighbours within three spacings off (found through a grid, so a step costs about as much as the things
 * do); a faint pull to the middle keeps parts together. Hands back how far the most moved thing went. (A surface
 * laying out many steps keeps the arrays of `arranged` and calls the kit itself.)
 */
export function layoutStep(places: Map<string, Point>, links: readonly GraphLink[], strength = 1, forces?: Partial<LayoutForces>, dims: 2 | 3 = 2): number {
  const made = arranged(places, links, dims);
  const most = (forces ? graphLayoutKit(forces) : kit).step(made.xy, made.links, made.jitter, strength, dims);
  placedBack(places, made.ids, made.xy, dims);
  return most;
}

/** How many steps a graph is given, and the strength each step has as they go (cooling, so it settles). */
export const STEPS = kit.steps;
export function strengthAt(step: number, steps = STEPS): number {
  return kit.strengthAt(step, steps);
}

/** Each thing's linked things, both ways. */
export function neighboursOf(links: readonly GraphLink[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const link of links) {
    (out.get(link.from) ?? out.set(link.from, new Set()).get(link.from)!).add(link.to);
    (out.get(link.to) ?? out.set(link.to, new Set()).get(link.to)!).add(link.from);
  }
  return out;
}

/**
 * Where an arrow goes from a thing: to the linked thing nearest it whose way lies within a right angle of the arrow's
 * (→ right, ↓ down on the screen); null where none lies that way.
 */
export function linkedToward(from: string, key: string, places: ReadonlyMap<string, Point>, neighbours: ReadonlyMap<string, ReadonlySet<string>>): string | null {
  const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[key];
  const at = places.get(from);
  if (!way || !at) return null;
  let best: string | null = null;
  let score = Infinity;
  for (const id of neighbours.get(from) ?? []) {
    const there = places.get(id);
    if (!there) continue;
    const x = there.x - at.x;
    const y = there.y - at.y;
    const d = Math.hypot(x, y) || 1;
    const along = (x * way[0]! + y * way[1]!) / d;
    if (along < Math.SQRT1_2) continue;
    // Nearer, and straighter along the arrow, first.
    const weighed = d * (2 - along);
    if (weighed < score) [best, score] = [id, weighed];
  }
  return best;
}

export type ArrowKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';

/**
 * An app's own order for the arrows (decision 0228): the thing an arrow goes to from the chosen one, null for none, or
 * undefined to leave it to the links.
 */
export type NextThing = (from: string, key: ArrowKey) => string | null | undefined;

/**
 * Where an arrow goes from the chosen thing: where `next` says (`named`), and along the links where it says undefined
 * or there is none. Nowhere (`to` null) for a thing not shown.
 */
export function arrowToward(from: string, key: ArrowKey, places: ReadonlyMap<string, Point>, neighbours: ReadonlyMap<string, ReadonlySet<string>>, shown: { has(id: string): boolean }, next?: NextThing): { to: string | null; named: boolean } {
  const said = next?.(from, key);
  const to = said === undefined ? linkedToward(from, key, places, neighbours) : said;
  return { to: to !== null && shown.has(to) ? to : null, named: said !== undefined };
}

/** A view of the graph: where its middle is drawn, and how large. */
export interface GraphView {
  x: number;
  y: number;
  scale: number;
  /** The scale down the stage, where it is not the scale across (zoomed across alone). */
  down?: number;
}

/** Where a place in the graph is drawn on a canvas of `width` × `height`. */
export function onScreen(at: Point, view: GraphView, width: number, height: number): Point {
  return { x: width / 2 + (at.x - view.x) * view.scale, y: height / 2 + (at.y - view.y) * (view.down ?? view.scale) };
}

/** The places the app gave, copied: a thing with none, or with one that is no finite number, has no place. */
export function givenPlaces(nodes: readonly GraphNode[], dims: 2 | 3 = 2): Map<string, Point> {
  const out = new Map<string, Point>();
  for (const { id, at } of nodes) {
    if (!at || !Number.isFinite(at.x) || !Number.isFinite(at.y)) continue;
    out.set(id, dims === 3 ? { x: at.x, y: at.y, z: Number.isFinite(at.z) ? at.z! : 0 } : { x: at.x, y: at.y });
  }
  return out;
}

/**
 * A place with the room it takes on the screen, the same at every zoom: `width` × `height` pixels about it, or about a
 * point `dx` and `dy` pixels from it.
 */
export interface Room extends Point {
  width: number;
  height: number;
  dx?: number;
  dy?: number;
}

/** How far apart, in pixels, middles fitted into a room too small for the marks stay from its edges, both together. */
const MARGIN = 16;

/**
 * The places as they are seen, for what goes by where things stand on the screen (the arrows): the same places, unless
 * the view is stretched across alone.
 */
export function asSeen(places: ReadonlyMap<string, Point>, view: GraphView): ReadonlyMap<string, Point> {
  const { scale, down = scale } = view;
  if (down === scale) return places;
  return new Map([...places].map(([id, at]) => [id, { x: at.x * scale, y: at.y * down }]));
}

/** Whether a mark of `size`, its middle `at` on the canvas, is whole inside `room`. */
export function inSight(at: Point, size: { width: number; height: number }, room: Room): boolean {
  return at.x - size.width / 2 >= room.x && at.x + size.width / 2 <= room.x + room.width && at.y - size.height / 2 >= room.y && at.y + size.height / 2 <= room.y + room.height;
}

/**
 * The largest scale in `min`…`max`, and the middle, at which everything stands whole in `width` × `height`; null with
 * nothing to fit. Where even `min` is too large, `min`. `across` scales each axis alone, down at most 1.
 *
 * With `middles`, a room too small for the marks however far out does not shrink the graph to a point: along such an
 * axis the middles are fitted with a small margin (a scale of 1 where the room is smaller than that, or all stand at one
 * place), and the view says it is `cramped`.
 */
export function fitView(things: readonly Room[], width: number, height: number, options: { min: number; max: number; across?: boolean; middles?: boolean }): (GraphView & { cramped?: true }) | null {
  if (!things.length) return null;
  const floor = options.middles ? 0 : options.min;
  // Along one axis: from too large a scale down to where the two that stand furthest out just fit.
  // What stands off its place along an axis does so by as many pixels at every scale.
  const off = (one: Room, key: 'x' | 'y') => (key === 'x' ? one.dx : one.dy) ?? 0;
  const along = (key: 'x' | 'y', size: 'width' | 'height', room: number, most: number) => {
    let scale = most;
    for (let turn = 0; ; turn += 1) {
      let low = things[0]!;
      let high = things[0]!;
      for (const one of things) {
        if (one[key] * scale + off(one, key) + one[size] / 2 > high[key] * scale + off(high, key) + high[size] / 2) high = one;
        if (one[key] * scale + off(one, key) - one[size] / 2 < low[key] * scale + off(low, key) - low[size] / 2) low = one;
      }
      const taken = off(high, key) - off(low, key) + (high[size] + low[size]) / 2;
      const over = (high[key] - low[key]) * scale + taken - room;
      const next = (room - taken) / (high[key] - low[key]);
      // Where one place holds what stands furthest out both ways, by its offsets, no smaller scale helps.
      if (over <= 1e-6 || !(next < scale) || turn > 60 || (high[key] === low[key] && (off(high, key) || off(low, key)))) return scale;
      scale = Math.max(floor, next, 1e-9);
      if (scale <= Math.max(floor, 1e-9)) return scale;
    }
  };
  // With `middles`: the scale the marks fit at along one axis (none where all stand at one place), or, where they fit
  // at none, the scale the middles fit at.
  const held = (key: 'x' | 'y', size: 'width' | 'height', room: number, most: number): { scale: number | null; cramped: boolean } => {
    let low = Infinity;
    let high = -Infinity;
    // What the marks take along this axis were they all at one place.
    let first = Infinity;
    let last = -Infinity;
    for (const one of things) {
      low = Math.min(low, one[key]);
      high = Math.max(high, one[key]);
      first = Math.min(first, off(one, key) - one[size] / 2);
      last = Math.max(last, off(one, key) + one[size] / 2);
    }
    const range = high - low;
    if (!range) return { scale: null, cramped: last - first > room };
    const scale = along(key, size, room, most);
    let from = Infinity;
    let to = -Infinity;
    for (const one of things) {
      from = Math.min(from, one[key] * scale + off(one, key) - one[size] / 2);
      to = Math.max(to, one[key] * scale + off(one, key) + one[size] / 2);
    }
    // Marks squeezed until their middles are a few pixels apart are no graph to look at. Things that stand nearly level
    // are as far apart as they get: nothing is squeezed there.
    if (to - from <= room + 1e-6 && (scale >= most || scale * range >= Math.min(2 * MARGIN, room - MARGIN))) return { scale, cramped: false };
    return { scale: room > MARGIN ? Math.min(most, (room - MARGIN) / range) : 1, cramped: true };
  };
  const middle = (key: 'x' | 'y', size: 'width' | 'height', scale: number) => {
    let low = Infinity;
    let high = -Infinity;
    for (const one of things) {
      low = Math.min(low, one[key] * scale + off(one, key) - one[size] / 2);
      high = Math.max(high, one[key] * scale + off(one, key) + one[size] / 2);
    }
    return (low + high) / 2 / scale;
  };
  const most = options.across ? Math.min(1, options.max) : options.max;
  if (!options.middles) {
    const sideways = along('x', 'width', width, options.max);
    const upright = along('y', 'height', height, most);
    const scale = options.across ? sideways : Math.min(sideways, upright);
    const down = options.across ? upright : scale;
    return { x: middle('x', 'width', scale), y: middle('y', 'height', down), scale, ...(options.across ? { down } : {}) };
  }
  const sideways = held('x', 'width', width, options.max);
  const upright = held('y', 'height', height, most);
  const cramped = sideways.cramped || upright.cramped;
  const clamp = (scale: number) => Math.max(options.min, scale);
  const alone = (one: { scale: number | null }, top: number) => clamp(one.scale ?? (cramped ? Math.min(1, top) : top));
  const said = [sideways.scale, upright.scale].filter((one) => one !== null);
  const scale = options.across ? alone(sideways, options.max) : clamp(said.length ? Math.min(...said) : cramped ? Math.min(1, options.max) : options.max);
  const down = options.across ? alone(upright, most) : scale;
  // Along a cramped axis the marks are not fitted, so the middles are centred and not the marks' edges.
  const centre = (key: 'x' | 'y', size: 'width' | 'height', at: number, tight: boolean) => {
    if (!tight) return middle(key, size, at);
    let low = Infinity;
    let high = -Infinity;
    for (const one of things) {
      low = Math.min(low, one[key]);
      high = Math.max(high, one[key]);
    }
    return (low + high) / 2;
  };
  return { x: centre('x', 'width', scale, sideways.cramped), y: centre('y', 'height', down, upright.cramped), scale, ...(options.across ? { down } : {}), ...(cramped ? { cramped: true as const } : {}) };
}

/**
 * The thing under a point on the canvas (within `reach` pixels of its middle, or each thing's own reach where it is a
 * function of the thing's id), nearest first; null where none.
 */
export function hitAt(point: Point, places: ReadonlyMap<string, Point>, view: GraphView, width: number, height: number, reach: number | ((id: string) => number) = 8, shown?: { has(id: string): boolean }): string | null {
  let best: string | null = null;
  let near = typeof reach === 'number' ? reach * reach : Infinity;
  for (const [id, at] of places) {
    if (shown && !shown.has(id)) continue;
    const s = onScreen(at, view, width, height);
    const d2 = (s.x - point.x) ** 2 + (s.y - point.y) ** 2;
    if (typeof reach !== 'number' && d2 > reach(id) ** 2) continue;
    if (d2 <= near) [best, near] = [id, d2];
  }
  return best;
}

/**
 * The labels drawn, as boxes on the canvas: those asked for first (the thing chosen, its neighbours), then the rest in
 * order, each placed only where it covers no label placed before it. `measure` gives a label's width in pixels. Beside
 * (the usual), a label stands to the right of its thing; `under` (gap 65), centred under its thing's mark (`r` its
 * radius), else over it, the first in the order (the one chosen) under it whatever it covers. At most `most` are placed
 * of those `counts` says count (all, where not said).
 */
export function labelsPlaced(order: readonly { id: string; label: string; at: Point; r?: number }[], measure: (label: string) => number, height = 14, most = 400, where: 'beside' | 'under' = 'beside', free?: (x: number, y: number, width: number, height: number) => boolean, counts?: (one: { at: Point }) => boolean): { id: string; x: number; y: number; width: number }[] {
  const placed: { id: string; x: number; y: number; width: number }[] = [];
  let counted = 0;
  const clear = (box: { x: number; y: number; width: number }) => (!free || free(box.x, box.y, box.width, height)) && !placed.some((other) => box.x < other.x + other.width + 4 && box.x + box.width + 4 > other.x && box.y < other.y + height && box.y + height > other.y);
  for (const one of order) {
    if (counted >= most) break;
    const width = measure(one.label);
    let box: { id: string; x: number; y: number; width: number } | null;
    if (where === 'under') {
      const r = one.r ?? 4;
      const under = { id: one.id, x: one.at.x - width / 2, y: one.at.y + r + 3, width };
      const over = { id: one.id, x: under.x, y: one.at.y - r - 3 - height, width };
      box = (placed.length === 0 && !free) || clear(under) ? under : clear(over) ? over : null;
    } else {
      const beside = { id: one.id, x: one.at.x + 7, y: one.at.y - height / 2, width };
      box = clear(beside) ? beside : null;
    }
    if (!box) continue;
    placed.push(box);
    if (!counts || counts(one)) counted += 1;
  }
  return placed;
}

/**
 * How large a thing's round mark is drawn (gap 65), as Mythwright's graph draws one: by how many links it has, from 3.5 px
 * to at most 16, grown by the square root of the view's scale so a zoom in shows it larger but not as much.
 */
export function dotRadius(links: number, scale = 1): number {
  return Math.min(16, 3.5 + 1.8 * Math.sqrt(Math.max(0, links))) * Math.sqrt(Math.max(0.01, scale));
}

/** The things a filter keeps: of the kinds on (all where none is said), with every word in the label or second line. */
export function kept(nodes: readonly GraphNode[], kinds: ReadonlySet<string> | null, words: string): Set<string> {
  const all = words.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const said = (one: GraphNode) => `${one.label}\n${one.second ?? ''}`.toLowerCase();
  return new Set(nodes.filter((one) => (!kinds || kinds.has(one.kind ?? '')) && (!all.length || all.every((word) => said(one).includes(word)))).map((one) => one.id));
}

/**
 * What a graph in three dimensions is shown of the graph (gap 65): `GraphCanvas` lays it out (each place's `z` too) and
 * keeps what is shown and chosen; a painter (`graphIn3d` of the three module) draws it and says where each is seen.
 */
export interface GraphDeepView {
  app: MoonGlass;
  nodes(): readonly GraphNode[];
  links(): readonly GraphLink[];
  places(): ReadonlyMap<string, Point>;
  shown(): ReadonlySet<string>;
  chosen(): string | null;
  /** Whether what is not lit goes quiet while one thing is chosen (the usual), or keeps its colour (decision 0227). */
  rest?(): 'quiet' | 'lit';
  colour(kind: string): string;
  /** A thing's mark's radius at a scale of one, in the layout's units. */
  radius(id: string): number;
  /** Whether a thing's title is written beside it in the scene (all of a small graph, the most linked of a larger). */
  named(id: string): boolean;
  /** Where its titles stand: over each thing (the usual), or under it, as the flat stage's `titles` (gap 97). */
  titles?: 'beside' | 'under';
  choose(id: string | null): void;
  open(id: string): void;
}

export interface GraphDeepHandle {
  /** The places moved, or what is shown or chosen changed: drawn again. */
  moved(): void;
  /** Where a thing is seen on the stage, from its top left; null where it is behind whoever looks. */
  seen(id: string): Point | null;
  /** The whole graph in view. */
  home(): void;
  resize(width: number, height: number, ratio: number): void;
  dispose(): void;
}

/** A painter of a graph in three dimensions, mounted into an element of the stage. */
export type GraphDeep = (into: HTMLElement, view: GraphDeepView) => GraphDeepHandle;

/** The usual ink where a kind's ink names a look's token that says nothing and gives no fallback of its own. */
export const INK_UNSAID = '#888888';

/**
 * A kind's ink as a canvas takes it: a look's token written `var(--mg-record)` (with a fallback after a comma, itself
 * an ink or a token) read through `read` (the page's computed value of a custom property), anything else as given. A
 * canvas cannot read `var()` itself, and a graph whose inks are the look's tokens follows the look.
 */
export function inkOf(ink: string, read: (name: string) => string, depth = 0): string {
  const token = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+?))?\s*\)$/.exec(ink.trim());
  if (!token) return ink;
  const said = read(token[1]!).trim();
  if (said) return depth < 4 ? inkOf(said, read, depth + 1) : INK_UNSAID;
  return token[2] && depth < 4 ? inkOf(token[2], read, depth + 1) : INK_UNSAID;
}

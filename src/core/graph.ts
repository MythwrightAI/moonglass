// A graph (decision 0032), pure: things and the links between them, laid out by forces (linked things pulled together,
// every thing pushed off its neighbours through a grid, so thousands lay out in time), the same each time for the same
// graph; where the keyboard goes from a thing along its links (the nearest linked one in the arrow's direction); its
// labels placed so none covers another; what a point is over; a graph filtered by kind and by words. The binding
// (`src/preact/graph.tsx`) draws it on a canvas in the app's frames.

import { graphLayoutKit } from './graphkit.ts';

export interface GraphNode {
  id: string;
  label: string;
  /** What kind of thing it is (a page, a card), drawn in its own colour and filtered by. */
  kind?: string;
}

export interface GraphLink {
  from: string;
  to: string;
}

/** Where a graph's things and links come from, and a way to hear them change. */
export interface GraphSource {
  nodes(): readonly GraphNode[];
  links(): readonly GraphLink[];
  listen?(heard: () => void): () => void;
}

export interface Point {
  x: number;
  y: number;
}

const kit = graphLayoutKit();

/** Each thing's first place: on a disc as wide as the graph needs, from its id, so a graph lays out the same each time. */
export function placesOf(nodes: readonly GraphNode[]): Map<string, Point> {
  const xy = kit.firstPlaces(nodes.map((one) => one.id));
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

/** `places` and `links` as the kit takes them; a link to a thing not there is left out. */
export function arranged(places: ReadonlyMap<string, Point>, links: readonly GraphLink[]): Arranged {
  const ids = [...places.keys()];
  const at = new Map(ids.map((id, i) => [id, i]));
  const xy = new Float64Array(ids.length * 2);
  ids.forEach((id, i) => {
    const one = places.get(id)!;
    xy[i * 2] = one.x;
    xy[i * 2 + 1] = one.y;
  });
  const pairs: number[] = [];
  for (const link of links) {
    const a = at.get(link.from);
    const b = at.get(link.to);
    if (a !== undefined && b !== undefined) pairs.push(a, b);
  }
  return { ids, at, xy, links: Int32Array.from(pairs), jitter: kit.jitterOf(ids) };
}

/** The kit's places written back onto `places`, each point moved in place. */
export function placedBack(places: Map<string, Point>, ids: readonly string[], xy: Float64Array): void {
  ids.forEach((id, i) => {
    const one = places.get(id);
    if (one) {
      one.x = xy[i * 2]!;
      one.y = xy[i * 2 + 1]!;
    }
  });
}

/**
 * One step of the forces on `places` (moved in place): every link pulls its ends towards `spacing` apart; every thing
 * pushes its neighbours within three spacings off (found through a grid, so a step costs about as much as the things
 * do); a faint pull to the middle keeps parts together. Hands back how far the most moved thing went. (A surface
 * laying out many steps keeps the arrays of `arranged` and calls the kit itself.)
 */
export function layoutStep(places: Map<string, Point>, links: readonly GraphLink[], strength = 1): number {
  const made = arranged(places, links);
  const most = kit.step(made.xy, made.links, made.jitter, strength);
  placedBack(places, made.ids, made.xy);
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

/** A view of the graph: where its middle is drawn, and how large. */
export interface GraphView {
  x: number;
  y: number;
  scale: number;
}

/** Where a place in the graph is drawn on a canvas of `width` × `height`. */
export function onScreen(at: Point, view: GraphView, width: number, height: number): Point {
  return { x: width / 2 + (at.x - view.x) * view.scale, y: height / 2 + (at.y - view.y) * view.scale };
}

/** The thing under a point on the canvas (within `reach` pixels of its middle), nearest first; null where none. */
export function hitAt(point: Point, places: ReadonlyMap<string, Point>, view: GraphView, width: number, height: number, reach = 8, shown?: ReadonlySet<string>): string | null {
  let best: string | null = null;
  let near = reach * reach;
  for (const [id, at] of places) {
    if (shown && !shown.has(id)) continue;
    const s = onScreen(at, view, width, height);
    const d2 = (s.x - point.x) ** 2 + (s.y - point.y) ** 2;
    if (d2 <= near) [best, near] = [id, d2];
  }
  return best;
}

/**
 * The labels drawn, as boxes on the canvas: those asked for first (the thing chosen, its neighbours), then the rest in
 * order, each placed to the right of its thing only where it covers no label placed before it. `measure` gives a
 * label's width in pixels.
 */
export function labelsPlaced(order: readonly { id: string; label: string; at: Point }[], measure: (label: string) => number, height = 14, most = 400): { id: string; x: number; y: number; width: number }[] {
  const placed: { id: string; x: number; y: number; width: number }[] = [];
  for (const one of order) {
    if (placed.length >= most) break;
    const box = { id: one.id, x: one.at.x + 7, y: one.at.y - height / 2, width: measure(one.label) };
    const covers = placed.some((other) => box.x < other.x + other.width + 4 && box.x + box.width + 4 > other.x && box.y < other.y + height && box.y + height > other.y);
    if (!covers) placed.push(box);
  }
  return placed;
}

/** The things a filter keeps: of the kinds on (all where none is said), with every word in the label. */
export function kept(nodes: readonly GraphNode[], kinds: ReadonlySet<string> | null, words: string): Set<string> {
  const all = words.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return new Set(nodes.filter((one) => (!kinds || kinds.has(one.kind ?? '')) && all.every((word) => one.label.toLowerCase().includes(word))).map((one) => one.id));
}

// A graph (decision 0032), pure: things and the links between them, laid out by forces (linked things pulled together,
// every thing pushed off its neighbours through a grid, so thousands lay out in time), the same each time for the same
// graph; where the keyboard goes from a thing along its links (the nearest linked one in the arrow's direction); its
// labels placed so none covers another; what a point is over; a graph filtered by kind and by words. The binding
// (`src/preact/graph.tsx`) draws it on a canvas in the app's frames.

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

/** A number from a string, the same each time: a thing's first place comes from its id. */
function seeded(text: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}

/** Each thing's first place: on a disc as wide as the graph needs, from its id, so a graph lays out the same each time. */
export function placesOf(nodes: readonly GraphNode[]): Map<string, Point> {
  const radius = 40 * Math.sqrt(nodes.length + 1);
  return new Map(
    nodes.map((one) => {
      const angle = seeded(one.id, 1) * Math.PI * 2;
      const far = Math.sqrt(seeded(one.id, 2)) * radius;
      return [one.id, { x: Math.cos(angle) * far, y: Math.sin(angle) * far }];
    }),
  );
}

/** The forces' strengths: how far things keep apart, how hard links pull, how much each step is damped. */
export const FORCES = { spacing: 60, pull: 0.04, push: 1600, damping: 0.6, most: 40 } as const;

/**
 * One step of the forces on `places` (moved in place): every link pulls its ends towards `spacing` apart; every thing
 * pushes its neighbours within three spacings off (found through a grid, so a step costs about as much as the things
 * do); a faint pull to the middle keeps parts together. Hands back how far the most moved thing went.
 */
export function layoutStep(places: Map<string, Point>, links: readonly GraphLink[], strength = 1): number {
  const moves = new Map<string, Point>();
  for (const id of places.keys()) moves.set(id, { x: 0, y: 0 });
  const cell = FORCES.spacing * 3;
  const grid = new Map<string, string[]>();
  for (const [id, at] of places) {
    const key = `${Math.floor(at.x / cell)},${Math.floor(at.y / cell)}`;
    (grid.get(key) ?? grid.set(key, []).get(key)!).push(id);
  }
  for (const [id, at] of places) {
    const gx = Math.floor(at.x / cell);
    const gy = Math.floor(at.y / cell);
    const move = moves.get(id)!;
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (const other of grid.get(`${gx + dx},${gy + dy}`) ?? []) {
          if (other === id) continue;
          const there = places.get(other)!;
          let x = at.x - there.x;
          let y = at.y - there.y;
          let d2 = x * x + y * y;
          if (d2 < 0.01) [x, y, d2] = [seeded(id, 3) - 0.5, seeded(other, 3) - 0.5, 0.5];
          if (d2 > cell * cell) continue;
          const push = FORCES.push / d2;
          const d = Math.sqrt(d2);
          move.x += (x / d) * push;
          move.y += (y / d) * push;
        }
      }
    }
    move.x -= at.x * 0.002;
    move.y -= at.y * 0.002;
  }
  for (const link of links) {
    const a = places.get(link.from);
    const b = places.get(link.to);
    if (!a || !b || a === b) continue;
    const x = b.x - a.x;
    const y = b.y - a.y;
    const d = Math.max(0.01, Math.hypot(x, y));
    const pull = (d - FORCES.spacing) * FORCES.pull;
    moves.get(link.from)!.x += (x / d) * pull;
    moves.get(link.from)!.y += (y / d) * pull;
    moves.get(link.to)!.x -= (x / d) * pull;
    moves.get(link.to)!.y -= (y / d) * pull;
  }
  let most = 0;
  for (const [id, move] of moves) {
    const at = places.get(id)!;
    const length = Math.hypot(move.x, move.y);
    const kept = Math.min(length, FORCES.most) * FORCES.damping * strength;
    if (length > 0) {
      at.x += (move.x / length) * kept;
      at.y += (move.y / length) * kept;
    }
    most = Math.max(most, kept);
  }
  return most;
}

/** How many steps a graph is given, and the strength each step has as they go (cooling, so it settles). */
export const STEPS = 300;
export function strengthAt(step: number, steps = STEPS): number {
  return Math.max(0.05, 1 - step / steps);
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

// A diagram as plain values, laid out (moonglass-126, M8; decision 0171): the app reads a diagram's text (a mermaid
// block, a flow it keeps) into things and the links between them, and the kit lays them out in layers and draws them.
// What Mythwright's client says of a diagram is kept here too (`diagrams.ts` there): the hues told apart, how wide one is
// drawn in its column, and when it is fitted or scrolled instead.

/** A thing in a diagram: its words, its shape, and a hue of the eight by its place (`tone`), or the page's grey. */
export interface DiagramNode {
  id: string;
  label: string;
  shape?: 'box' | 'round' | 'diamond';
  tone?: number;
}

/** A link from one thing to another, with words on it or none, drawn dashed where it is said so. */
export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

/** What the app read a diagram's text into: down the page (the usual) or across it. */
export interface Diagram {
  name?: string;
  direction?: 'down' | 'right';
  nodes: readonly DiagramNode[];
  edges: readonly DiagramEdge[];
}

export interface LaidNode extends DiagramNode {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Its layer, from the first. */
  rank: number;
}

export interface LaidEdge extends DiagramEdge {
  /** Through the layers between, from the edge of one thing to the edge of the other. */
  points: readonly (readonly [number, number])[];
  /** Where its words stand, where it has any. */
  at: readonly [number, number] | null;
}

export interface LaidDiagram {
  width: number;
  height: number;
  nodes: readonly LaidNode[];
  edges: readonly LaidEdge[];
}

/** How far apart the layers stand, and the things in a layer; the room round the whole. */
export const RANK_GAP = 48;
export const NODE_GAP = 28;
export const ROOM = 8;
/** How far links between the same two things bow apart from their middle line, each. */
export const BOW = 14;
/** At an angle a rear corner can reach hypot(12, 6) px from the tip. Allow 2 px more for the outline of the words. */
export const HEAD = 16;
/** Each thing's words have this much room inside its edge, across and down. */
export const NODE_PAD = [12, 8] as const;

/**
 * The colours told apart (a thing's `tone`), in a fixed order, as Mythwright's client has them: eight hues with clear
 * contrast against the page, the same hues in light and dark, a step lighter or darker for the page they are on.
 */
export const CATEGORICAL = {
  light: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'],
  dark: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#0ca30c', '#9085e9', '#e66767'],
} as const;
/** The words on a coloured thing: dark on every hue, light and dark alike. */
export const ON_COLOUR = '#111111';

/** A thing's hue, or null for the page's own grey (no tone, or a ninth and after). */
export function toneColour(tone: number | undefined, light: boolean): string | null {
  if (tone === undefined || !Number.isInteger(tone) || tone < 0) return null;
  return (light ? CATEGORICAL.light : CATEGORICAL.dark)[tone] ?? null;
}

/** The smallest a diagram's words are drawn at, fitted to its column; how many times wider than its column it may be. */
export const READABLE = 10;
export const MOST_FITTED = 1.6;

/**
 * How wide a diagram is drawn in its column, as Mythwright's client draws one: as it is where it fits; made as small as
 * the column where it is at most `MOST_FITTED` times as wide and its words still read; else as large as it is, scrolled.
 */
export function diagramWidth(natural: number, column: number, text: number): { width: number; scrolls: boolean } {
  if (!(Number.isFinite(natural) && natural > 0)) return { width: 0, scrolls: false };
  if (!(Number.isFinite(column) && column > 0) || natural <= column) return { width: Math.round(natural), scrolls: false };
  const fit = column / natural;
  const said = Number.isFinite(text) && text > 0 ? text : 16;
  if (fit * MOST_FITTED >= 1 && fit * said >= READABLE) return { width: Math.floor(column), scrolls: false };
  return { width: Math.round(natural), scrolls: true };
}

/** What is wrong with a diagram, in a sentence, or null: a link to a thing it does not have, or two things of one id. */
export function diagramFault(diagram: Diagram): string | null {
  const ids = new Set<string>();
  for (const one of diagram.nodes) {
    if (ids.has(one.id)) return `Two things are called ${one.id}: give each its own name.`;
    ids.add(one.id);
  }
  const missing = diagram.edges.find((one) => !ids.has(one.from) || !ids.has(one.to));
  if (missing) return `A link goes ${ids.has(missing.from) ? 'to' : 'from'} ${ids.has(missing.from) ? missing.to : missing.from}, which is not in the diagram.`;
  return null;
}

/** The diagram said in words, for whoever hears it read: its name, then each link. */
export function diagramSaid(diagram: Diagram): string {
  const named = new Map(diagram.nodes.map((one) => [one.id, one.label]));
  const links = diagram.edges.map((one) => `${named.get(one.from) ?? one.from} to ${named.get(one.to) ?? one.to}${one.label ? ` (${one.label})` : ''}`);
  const things = `${diagram.nodes.length} ${diagram.nodes.length === 1 ? 'thing' : 'things'}`;
  return `${diagram.name ?? 'Diagram'}: ${things}${links.length ? `; ${links.join('; ')}` : ''}.`;
}

type Size = { width: number; height: number };

/**
 * Lays a diagram out in layers along its direction: links that turn back are taken as forward for the layering, each
 * thing goes one layer past the furthest that links to it, a link past a layer passes through a point in each, the
 * things in a layer are ordered by their neighbours' places, sweep by sweep, and placed under them where there is room.
 * `measure` sizes a thing's words and `measureLink` the words on its arrows; the same diagram and sizes always lay out the same.
 */
export function layDiagram(diagram: Diagram, measure: (label: string) => Size, measureLink = measure): LaidDiagram {
  const across = diagram.direction === 'right';
  const ids = diagram.nodes.map((one) => one.id);
  const known = new Set(ids);
  const edges = diagram.edges.filter((one) => known.has(one.from) && known.has(one.to) && one.from !== one.to);
  // Links that turn back, found in the order the things are written, taken the other way for the layering.
  const forward = turnedForward(ids, edges);
  const rank = new Map<string, number>(ids.map((id) => [id, 0]));
  const into = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const [from, to] of forward) into.get(to)!.push(from);
  const order = topological(ids, forward);
  for (const id of order) for (const from of into.get(id)!) rank.set(id, Math.max(rank.get(id)!, rank.get(from)! + 1));
  // Sizes: along the layer (breadth) and across the layers (depth).
  const size = new Map<string, Size>();
  for (const one of diagram.nodes) {
    const words = measure(one.label);
    const width = Math.ceil(words.width + 2 * NODE_PAD[0] + (one.shape === 'diamond' ? words.height + NODE_PAD[1] : 0));
    const height = Math.ceil(words.height + 2 * NODE_PAD[1] + (one.shape === 'diamond' ? words.height : 0));
    size.set(one.id, { width, height });
  }
  const breadthOf = (id: string) => (across ? size.get(id)?.height : size.get(id)?.width) ?? 0;
  const depthOf = (id: string) => (across ? size.get(id)?.width : size.get(id)?.height) ?? 0;
  // A link past a layer passes through a point in each layer between.
  const layers: string[][] = [];
  const put = (id: string, at: number) => (layers[at] ??= []).push(id);
  for (const id of ids) put(id, rank.get(id)!);
  const chains: { edge: DiagramEdge; through: string[]; turned: boolean }[] = [];
  let points = 0;
  for (const edge of edges) {
    const turned = !forward.some(([from, to]) => from === edge.from && to === edge.to);
    const [from, to] = turned ? [edge.to, edge.from] : [edge.from, edge.to];
    const through: string[] = [];
    for (let at = rank.get(from)! + 1; at < rank.get(to)!; at += 1) {
      const point = `\u0000${points++}`;
      rank.set(point, at);
      put(point, at);
      through.push(point);
    }
    chains.push({ edge, through: [from, ...through, to], turned });
  }
  for (let at = 0; at < layers.length; at += 1) layers[at] ??= [];
  const up = new Map<string, string[]>();
  const down = new Map<string, string[]>();
  for (const { through } of chains) {
    for (let i = 1; i < through.length; i += 1) {
      (down.get(through[i - 1]!) ?? down.set(through[i - 1]!, []).get(through[i - 1]!)!).push(through[i]!);
      (up.get(through[i]!) ?? up.set(through[i]!, []).get(through[i]!)!).push(through[i - 1]!);
    }
  }
  // Ordered by the mean place of their neighbours, sweeping down then up, four times.
  const placeIn = () => new Map(layers.flatMap((layer) => layer.map((id, at) => [id, at] as const)));
  for (let sweep = 0; sweep < 4; sweep += 1) {
    const going = sweep % 2 === 0;
    const range = going ? layers.map((_, at) => at).slice(1) : layers.map((_, at) => at).slice(0, -1).reverse();
    for (const at of range) {
      const place = placeIn();
      const near = going ? up : down;
      const mean = (id: string) => {
        const them = near.get(id) ?? [];
        return them.length ? them.reduce((sum, one) => sum + place.get(one)!, 0) / them.length : place.get(id)!;
      };
      layers[at] = [...layers[at]!].sort((a, b) => mean(a) - mean(b) || place.get(a)! - place.get(b)!);
    }
  }
  // Placed side by side, then each moved towards its neighbours' middle where its layer leaves room, a few times.
  const middle = new Map<string, number>();
  for (const layer of layers) {
    let edge = 0;
    for (const id of layer) {
      const breadth = breadthOf(id);
      middle.set(id, edge + breadth / 2);
      edge += breadth + (breadth ? NODE_GAP : NODE_GAP / 2);
    }
  }
  for (let pass = 0; pass < 6; pass += 1) {
    const going = pass % 2 === 0;
    const range = going ? layers.map((_, at) => at).slice(1) : layers.map((_, at) => at).slice(0, -1).reverse();
    for (const at of range) {
      const layer = layers[at]!;
      const near = going ? up : down;
      const wanted = layer.map((id) => {
        const them = near.get(id) ?? [];
        return them.length ? them.reduce((sum, one) => sum + middle.get(one)!, 0) / them.length : middle.get(id)!;
      });
      const gapOf = (a: string, b: string) => (breadthOf(a) + breadthOf(b)) / 2 + (breadthOf(a) && breadthOf(b) ? NODE_GAP : NODE_GAP / 2);
      const placed = spread(wanted, layer.map((id, i) => (i === 0 ? 0 : gapOf(layer[i - 1]!, id))));
      layer.forEach((id, i) => middle.set(id, placed[i]!));
    }
  }
  // Layers one after another, each as deep as its deepest thing.
  const depths = layers.map((layer) => Math.max(0, ...layer.map(depthOf)));
  const pairOf = (edge: DiagramEdge) => [edge.from, edge.to].sort().join('\u0000');
  const pairs = new Map<string, number>();
  for (const { edge } of chains) pairs.set(pairOf(edge), (pairs.get(pairOf(edge)) ?? 0) + 1);
  const seen = new Map<string, number>();
  // Work in depth and breadth until the gaps are known. The middle stretch of a long
  // link has a point at either end in place of a box. In a tie use the earlier gap.
  const gaps = layers.map(() => [] as Caption[]);
  // At which ends of a gap an arrow arrives: words keep off its head there, their own arrow's or another's.
  const heads = layers.map(() => ({ before: false, after: false }));
  for (const { through, turned } of chains) {
    if (turned) heads[rank.get(through[0]!)!]!.before = true;
    else heads[rank.get(through.at(-1)!)! - 1]!.after = true;
  }
  const routes = chains.map(({ edge, through }) => {
    const key = pairOf(edge);
    const index = seen.get(key) ?? 0;
    seen.set(key, index + 1);
    const bow = through.length === 2 ? (index - (pairs.get(key)! - 1) / 2) * 2 * BOW : 0;
    if (!edge.label) return { bow };
    const i = Math.floor((through.length - 2) / 2);
    const a = through[i]!, b = through[i + 1]!;
    const gap = rank.get(a)!;
    const words = measureLink(edge.label);
    const left = (depths[gap]! - depthOf(a)) / 2;
    const right = (depths[gap + 1]! - depthOf(b)) / 2;
    const y = middle.get(a)!, rise = middle.get(b)! - y;
    const offset = (span: number) => (across ? bow : -bow) / Math.hypot(span, rise);
    const caption: Caption = {
      depth: across ? words.width : words.height,
      breadth: across ? words.height : words.width,
      deep: 0, along: 0,
      preferred(room) {
        const span = left + room + right;
        return span / 2 - left - rise * offset(span);
      },
      // Interpolate on the actual stretch, including the inset of a smaller box
      // from the layer's rim and the bend of a parallel link.
      position(x, room) {
        const span = left + room + right;
        if (!bow) return y + rise * ((x + left) / span);
        const bend = span / 2 - rise * offset(span);
        const high = rise / 2 + span * offset(span);
        return x + left <= bend ? y + high * ((x + left) / bend)
          : y + rise - (rise - high) * ((span - x - left) / (span - bend));
      },
    };
    gaps[gap]!.push(caption);
    return { bow, caption, gap };
  });
  const start: number[] = [];
  let depth = ROOM;
  for (const one of depths) {
    start.push(depth);
    depth += one + placeCaptions(gaps[start.length - 1]!, heads[start.length - 1]!);
  }
  const least = Math.min(...[...middle.entries()].map(([id, mid]) => mid - breadthOf(id) / 2), 0);
  const captions = gaps.flat();
  const shift = ROOM - Math.min(least, ...captions.map(c => c.along - c.breadth / 2));
  const centre = (id: string): [number, number] => {
    const along = middle.get(id)! + shift;
    const r = rank.get(id)!;
    const deep = start[r]! + depths[r]! / 2;
    return across ? [deep, along] : [along, deep];
  };
  const laidNodes: LaidNode[] = diagram.nodes.map((one) => {
    const [cx, cy] = centre(one.id);
    const { width, height } = size.get(one.id)!;
    return { ...one, x: cx - width / 2, y: cy - height / 2, width, height, rank: rank.get(one.id)! };
  });
  const byId = new Map(laidNodes.map((one) => [one.id, one]));
  // From the edge of one thing, through the points between, to the edge of the other.
  const rim = (id: string, toward: 'out' | 'in'): [number, number] => {
    const one = byId.get(id)!;
    const [cx, cy] = centre(id);
    const sign = toward === 'out' ? 1 : -1;
    return across ? [cx + (sign * one.width) / 2, cy] : [cx, cy + (sign * one.height) / 2];
  };
  // Links between the same two things bow apart, so one back beside one forward are two lines, not one with two heads.
  const laidEdges: LaidEdge[] = chains.map(({ edge, through, turned }, index) => {
    const inner = through.slice(1, -1).map((id) => centre(id));
    let line: [number, number][] = [rim(through[0]!, 'out'), ...inner, rim(through[through.length - 1]!, 'in')];
    const { bow, caption, gap } = routes[index]!;
    if (pairs.get(pairOf(edge))! > 1 && line.length === 2) {
      const [a, b] = line as [[number, number], [number, number]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      line = [a, [(a[0] + b[0]) / 2 + (-(b[1] - a[1]) / length) * bow, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / length) * bow], b];
    }
    if (turned) line = line.reverse();
    if (!caption) return { ...edge, points: line, at: null };
    const deep = start[gap]! + depths[gap]! + caption.deep;
    const along = caption.along + shift;
    return { ...edge, points: line, at: across ? [deep, along] : [along, deep] };
  });
  const extent = Math.max(0, ...captions.map(c => c.along + shift + c.breadth / 2 + ROOM));
  const width = Math.max(across ? 0 : extent, ROOM * 2, ...laidNodes.map((one) => one.x + one.width + ROOM), ...laidEdges.flatMap((one) => one.points.map((p) => p[0] + ROOM)));
  const height = Math.max(across ? extent : 0, ROOM * 2, ...laidNodes.map((one) => one.y + one.height + ROOM), ...laidEdges.flatMap((one) => one.points.map((p) => p[1] + ROOM)));
  return { width: Math.ceil(width), height: Math.ceil(height), nodes: laidNodes, edges: laidEdges };
}

interface Caption {
  depth: number;
  breadth: number;
  deep: number;
  along: number;
  preferred(room: number): number;
  position(x: number, room: number): number;
}

/** Try the middle first, then slide along the link. Retry from the rim so a
 * centred label cannot waste room on both sides. At worst each gets a strip. */
function placeCaptions(words: Caption[], heads: { before: boolean; after: boolean }): number {
  const pad = 4;
  const [before, after] = [heads.before ? HEAD : pad, heads.after ? HEAD : pad];
  words.sort((a, b) => b.depth - a.depth);
  const fit = (room: number, centred: boolean) => {
    for (const [index, word] of words.entries()) {
      const first = before + word.depth / 2;
      const last = room - after - word.depth / 2;
      const previous = words.slice(0, index);
      const candidates = [first, last];
      for (const other of previous) {
        const distance = (other.depth + word.depth) / 2 + pad;
        candidates.push(other.deep - distance, other.deep + distance);
      }
      if (centred) {
        candidates.push(room / 2);
        candidates.sort((a, b) => Math.abs(a - room / 2) - Math.abs(b - room / 2));
        candidates.unshift(word.preferred(room));
      } else candidates.sort((a, b) => a - b);
      const found = candidates.some(x => {
        if (x < first - 1e-6 || x > last + 1e-6) return false;
        const y = word.position(x, room);
        if (previous.some(other => Math.abs(other.deep - x) < (other.depth + word.depth) / 2 + pad - 1e-6 &&
          Math.abs(other.along - y) < (other.breadth + word.breadth) / 2 + pad)) return false;
        word.deep = x;
        word.along = y;
        return true;
      });
      if (!found) return false;
    }
    return true;
  };
  const fits = (room: number) => fit(room, true) || fit(room, false);
  let room = Math.max(RANK_GAP, words.length ? words[0]!.depth + before + after : 0);
  if (fits(room)) return room;
  // Bound the retries even for very long text. A strip per label always fits
  // when packed from the rim. Narrow the first successful gap to within a pixel.
  const limit = words.reduce((sum, word) => sum + word.depth + pad, before + after - pad);
  let low = room;
  while (room < limit) {
    room = Math.min(limit, room * 1.25);
    if (fits(room)) break;
    low = room;
  }
  while (room - low > 1) {
    const mid = (room + low) / 2;
    if (fits(mid)) room = mid;
    else low = mid;
  }
  fits(room);
  return room;
}

/** The links, each kept or taken the other way so that none closes a loop, by a walk in the order things are written. */
function turnedForward(ids: readonly string[], edges: readonly DiagramEdge[]): [string, string][] {
  const out = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const one of edges) out.get(one.from)!.push(one.to);
  const state = new Map<string, 1 | 2>();
  const back = new Set<string>();
  const walk = (id: string) => {
    state.set(id, 1);
    for (const to of out.get(id)!) {
      if (state.get(to) === 1) back.add(`${id}\u0000${to}`);
      else if (!state.has(to)) walk(to);
    }
    state.set(id, 2);
  };
  for (const id of ids) if (!state.has(id)) walk(id);
  return edges.map((one) => (back.has(`${one.from}\u0000${one.to}`) ? [one.to, one.from] : [one.from, one.to]));
}

/** The things in an order where each comes after all that link to it. */
function topological(ids: readonly string[], forward: readonly [string, string][]): string[] {
  const count = new Map<string, number>(ids.map((id) => [id, 0]));
  const out = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const [from, to] of forward) {
    count.set(to, count.get(to)! + 1);
    out.get(from)!.push(to);
  }
  const ready = ids.filter((id) => count.get(id) === 0);
  const order: string[] = [];
  while (ready.length) {
    const id = ready.shift()!;
    order.push(id);
    for (const to of out.get(id)!) {
      count.set(to, count.get(to)! - 1);
      if (count.get(to) === 0) ready.push(to);
    }
  }
  return order;
}

/**
 * Places in a row as near as each wants while each stays at least its gap after the one before (`gaps[0]` unused):
 * runs that crowd are pooled and placed round their mean.
 */
export function spread(wanted: readonly number[], gaps: readonly number[]): number[] {
  // In terms of each one's offset from the first: wanted minus the gaps before it, kept non-decreasing by pooling.
  const before: number[] = [];
  let sum = 0;
  for (let i = 0; i < wanted.length; i += 1) {
    if (i > 0) sum += gaps[i]!;
    before.push(sum);
  }
  const blocks: { total: number; count: number }[] = [];
  for (let i = 0; i < wanted.length; i += 1) {
    blocks.push({ total: wanted[i]! - before[i]!, count: 1 });
    while (blocks.length > 1 && blocks[blocks.length - 2]!.total / blocks[blocks.length - 2]!.count > blocks[blocks.length - 1]!.total / blocks[blocks.length - 1]!.count) {
      const last = blocks.pop()!;
      blocks[blocks.length - 1]!.total += last.total;
      blocks[blocks.length - 1]!.count += last.count;
    }
  }
  const out: number[] = [];
  for (const block of blocks) for (let k = 0; k < block.count; k += 1) out.push(block.total / block.count + before[out.length]!);
  return out;
}

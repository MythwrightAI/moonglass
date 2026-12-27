// A diagram as plain values, laid out (moonglass-126, M8; decision 0171): the app reads a diagram's text (a mermaid
// block, a flow it keeps) into things and the links between them, and the kit lays them out in layers and draws them.
// What Mythwright's client says of a diagram is kept here too (`diagrams.ts` there): the hues told apart, how wide one is
// drawn in its column, and when it is fitted or scrolled instead.

import { placeWords } from './diagramwords.ts';
export { HEAD } from './diagramwords.ts';

/** A thing in a diagram: its words, its shape, and a hue of the eight by its place (`tone`), or the page's grey. */
export interface DiagramNode {
  id: string;
  label: string;
  shape?: 'box' | 'round' | 'diamond';
  tone?: number;
  /** Draw with a dashed outline and no fill. Words say why it is hollow when read aloud. An empty string leaves it filled. */
  hollow?: boolean | string;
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
  /** Present only when the label was split. */
  lines?: string[];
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
  const groups = new Map<string, string[]>();
  for (const { hollow, label } of diagram.nodes) {
    if (!hollow) continue;
    const meaning = hollow === true ? 'drawn hollow' : hollow;
    const group = groups.get(meaning);
    if (group) group.push(label);
    else groups.set(meaning, [label]);
  }
  for (const [meaning, labels] of groups) links.push(`${meaning}: ${labels.join(', ')}`);
  const things = `${diagram.nodes.length} ${diagram.nodes.length === 1 ? 'thing' : 'things'}`;
  return `${diagram.name ?? 'Diagram'}: ${things}${links.length ? `; ${links.join('; ')}` : ''}.`;
}

type Size = { width: number; height: number };

/** Split only at spaces. Measure both sides since the letters need not have equal widths. */
export function diagramLines(label: string, measure: (label: string) => Size): string[] {
  const text = label.trim();
  let best = Infinity;
  let lines = [label];
  for (const gap of text.matchAll(/ +/g)) {
    const left = text.slice(0, gap.index);
    const right = text.slice(gap.index + gap[0].length);
    const width = Math.max(measure(left).width, measure(right).width);
    if (width < best) {
      best = width;
      lines = [left, right];
    }
  }
  return lines;
}

function wrappedBox(one: LaidNode, measure: (label: string) => Size) {
  const lines = diagramLines(one.label, measure);
  if (lines.length < 2) return;
  const sizes = lines.map(measure);
  const line = Math.max(...sizes.map(s => s.height));
  const words = Math.max(...sizes.map(s => s.width));
  // At a third of the diamond's half-height, two thirds of its width remain.
  const diamond = one.shape === 'diamond';
  const width = Math.ceil(diamond ? 1.5 * words + 2 * NODE_PAD[0]
    : words + 2 * NODE_PAD[0] + (one.shape === 'round' ? line : 0));
  const height = Math.ceil(diamond ? 6 * line : 2 * line + 2 * NODE_PAD[1]);
  // Require at least a line's height back in width to pay for the extra line.
  if (one.width - width >= line) return { width, height, lines };
}

/**
 * Lays a diagram out in layers along its direction: links that turn back are taken as forward for the layering, each
 * thing goes one layer past the furthest that links to it, a link past a layer passes through a point in each, the
 * things in a layer are ordered by their neighbours' places, sweep by sweep, and placed under them where there is room.
 * `measure` sizes a thing's words and `measureLink` the words on its arrows; the same diagram and sizes always lay out the same.
 */
export function layDiagram(diagram: Diagram, measure: (label: string) => Size, measureLink = measure, wrapAt = 0): LaidDiagram {
  const plain = layout(diagram, measure, measureLink);
  if (!(wrapAt > 0 && plain.width > wrapAt)) return plain;
  const boxes = new Map<string, Size & { lines: string[] }>();
  for (const one of plain.nodes) {
    const box = wrappedBox(one, measure);
    if (box) boxes.set(one.id, box);
  }
  if (!boxes.size) return plain;
  const wrapped = layout(diagram, measure, measureLink, boxes);
  return wrapped.width < plain.width ? wrapped : plain;
}

function layout(diagram: Diagram, measure: (label: string) => Size, measureLink: (label: string) => Size,
  wrapped?: Map<string, Size & { lines: string[] }>): LaidDiagram {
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
    const box = wrapped?.get(one.id);
    if (box) {
      size.set(one.id, box);
      continue;
    }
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
  const bows = chains.map(({ edge, through }) => {
    const key = pairOf(edge);
    const index = seen.get(key) ?? 0;
    seen.set(key, index + 1);
    return through.length === 2 ? (index - (pairs.get(key)! - 1) / 2) * 2 * BOW : 0;
  });
  // Where the words on the arrows stand, and the room after each layer that they need.
  const boxes = ids.map((id) => ({ layer: rank.get(id)!, along: middle.get(id)!, depth: depthOf(id), breadth: breadthOf(id) }));
  const words = placeWords(depths, boxes, chains.map(({ edge, through, turned }, index) => {
    const size = edge.label ? measureLink(edge.label) : null;
    return {
      through: through.map((id) => ({ layer: rank.get(id)!, along: middle.get(id)!, depth: depthOf(id) })),
      bow: across ? bows[index]! : -bows[index]!, turned,
      words: size && { depth: across ? size.width : size.height, breadth: across ? size.height : size.width },
    };
  }), RANK_GAP);
  const start: number[] = [];
  let depth = ROOM;
  for (const [at, one] of depths.entries()) {
    start.push(depth);
    depth += one + words.gaps[at]!;
  }
  const least = middle.size ? Math.min(...[...middle].map(([id, mid]) => mid - breadthOf(id) / 2)) : 0;
  // How far each arrow's words reach across the layers, before and after.
  const reach = words.at.flatMap((at, index) => {
    if (!at) return [];
    const size = measureLink(chains[index]!.edge.label!);
    const half = (across ? size.height : size.width) / 2;
    return [[at[1] - half, at[1] + half] as const];
  });
  const shift = ROOM - Math.min(least, ...reach.map(([before]) => before));
  const centre = (id: string): [number, number] => {
    const along = middle.get(id)! + shift;
    const r = rank.get(id)!;
    const deep = start[r]! + depths[r]! / 2;
    return across ? [deep, along] : [along, deep];
  };
  const laidNodes: LaidNode[] = diagram.nodes.map((one) => {
    const [cx, cy] = centre(one.id);
    const { width, height } = size.get(one.id)!;
    return { ...one, ...wrapped?.get(one.id), x: cx - width / 2, y: cy - height / 2, width, height, rank: rank.get(one.id)! };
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
  let overhang = 0;
  const laidEdges = chains.map(({ edge, through, turned }, index) => {
    const inner = through.slice(1, -1).map((id) => centre(id));
    let line: [number, number][] = [rim(through[0]!, 'out'), ...inner, rim(through[through.length - 1]!, 'in')];
    const bow = bows[index]!;
    if (pairs.get(pairOf(edge))! > 1 && line.length === 2) {
      const [a, b] = line as [[number, number], [number, number]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      line = [a, [(a[0] + b[0]) / 2 + (-(b[1] - a[1]) / length) * bow, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / length) * bow], b];
      // A bow can reach past both boxes, even past the words on the link.
      overhang = Math.max(overhang, ROOM - line[1]![across ? 1 : 0]);
    }
    if (turned) line = line.reverse();
    if (!words.at[index]) return { ...edge, points: line, at: null };
    const deep = ROOM + words.at[index][0];
    const along = words.at[index][1] + shift;
    const at: [number, number] = across ? [deep, along] : [along, deep];
    return { ...edge, points: line, at };
  });
  if (overhang > 0) {
    const axis = across ? 1 : 0;
    for (const node of laidNodes) node[across ? 'y' : 'x'] += overhang;
    for (const edge of laidEdges) {
      for (const point of edge.points) point[axis] += overhang;
      if (edge.at) edge.at[axis] += overhang;
    }
  }
  const extent = Math.max(0, ...reach.map(([, after]) => after + shift + overhang + ROOM));
  const width = Math.max(across ? 0 : extent, ROOM * 2, ...laidNodes.map((one) => one.x + one.width + ROOM), ...laidEdges.flatMap((one) => one.points.map((p) => p[0] + ROOM)));
  const height = Math.max(across ? extent : 0, ROOM * 2, ...laidNodes.map((one) => one.y + one.height + ROOM), ...laidEdges.flatMap((one) => one.points.map((p) => p[1] + ROOM)));
  return { width: Math.ceil(width), height: Math.ceil(height), nodes: laidNodes, edges: laidEdges };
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

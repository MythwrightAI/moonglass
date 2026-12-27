// The dock in a narrow window (moonglass-172, decision 0186), pure: panels sized in pixels keep their size while the window
// narrows, and what is between them gave way until nothing in it could be read. The middle keeps a least now. The panels
// beside it give way down to a least of their own, and then are put away one at a time, the right one first, to a strip
// of their tabs' marks. The layout kept is untouched: in a wide window all is as it was.

import type { DockNode, Sizing, Split } from './dock.ts';

export interface NarrowLeasts {
  /** What the middle is to keep, in pixels; 0 lets the panels squeeze it as they will. */
  middle: number;
  /** How narrow a panel beside it gets before it is put away (its own width, where that is less). */
  panel: number;
  /** How wide a panel put away is, its strip. */
  strip: number;
  /** The room between two panels. */
  edge: number;
}

export interface Narrowed {
  /** The width of a split's part that is sized in pixels, where it is less than its own. */
  widths: ReadonlyMap<string, number>;
  /** The splits whose part sized in pixels is put away, and which of the two parts that is. */
  away: ReadonlyMap<string, 'first' | 'second'>;
}

/** Nothing narrowed. */
export const WIDE: Narrowed = { widths: new Map(), away: new Map() };

/** Which part of a split is sized in pixels, if one is. */
export const sideOf = (sizing: Sizing): 'first' | 'second' | null => ('firstPx' in sizing ? 'first' : 'secondPx' in sizing ? 'second' : null);
const pxOf = (sizing: Sizing): number => ('firstPx' in sizing ? sizing.firstPx : 'secondPx' in sizing ? sizing.secondPx : 0);

interface Side {
  split: Split;
  at: 'first' | 'second';
  part: DockNode;
  px: number;
  /** Folded by the person: a strip already, and left so. */
  folded: boolean;
}

/** A signature of the split sizes, independent of folded groups. */
export function sizesOf(root: DockNode): string {
  return root.kind === 'group' ? '' : `${root.id}:${JSON.stringify(root.sizing)}(${sizesOf(root.first)},${sizesOf(root.second)})`;
}

/** The last edge moved in each horizontal band, for this window only. */
export type Moves = ReadonlyMap<string, { edge: string; middle: number; given: ReadonlyMap<string, number | 'strip'> }>;

function band(node: Split, strip: number) {
  const sides: Side[] = [];
  let middle: DockNode = node;
  while (middle.kind === 'split' && middle.dir === 'row') {
    const at = sideOf(middle.sizing);
    if (!at) break;
    const part = middle[at];
    const folded = part.kind === 'group' && part.folded === true;
    sides.push({ split: middle, at, part, px: folded ? strip : pxOf(middle.sizing), folded });
    middle = middle[at === 'first' ? 'second' : 'first'];
  }
  return { sides, middle };
}

/** Read the middle at release. Neighbours are still at the widths on screen, including strips. */
export function afterMove(root: DockNode, width: number, leasts: NarrowLeasts, before: Narrowed, moves: Moves, edge: string): Moves {
  const next = new Map(moves);
  visitMiddles(root, width, leasts.edge, leasts.strip, before, edge, (id, rest, given) => {
    next.set(id, { edge, middle: rest < leasts.middle ? Math.max(0, rest) : Infinity, given });
  });
  return next;
}

/** The narrowest middle at the given width, with no automatic narrowing. */
export function laidMiddle(root: DockNode, width: number, edge: number): number {
  let least = Infinity;
  visitMiddles(root, width, edge, 0, WIDE, null, (_, rest) => { least = Math.min(least, rest); });
  return least;
}

function visitMiddles(root: DockNode, width: number, gap: number, strip: number, before: Narrowed, edge: string | null,
  visit: (id: string, rest: number, given: Map<string, number | 'strip'>) => void) {
  const walk = (node: DockNode, wide: number): void => {
    if (node.kind === 'group') return;
    if (node.dir === 'column') return void (walk(node.first, wide), walk(node.second, wide));
    const { sides, middle } = band(node, strip);
    if (!sides.length) {
      const ratio = 'ratio' in node.sizing ? node.sizing.ratio : 0.5;
      return void (walk(node.first, (wide - gap) * ratio), walk(node.second, (wide - gap) * (1 - ratio)));
    }
    let rest = wide - sides.length * gap;
    const given = new Map<string, number | 'strip'>();
    for (const one of sides) {
      const id = one.split.id;
      const away = before.away.has(id);
      const px = away ? strip : id === edge ? one.px : before.widths.get(id) ?? one.px;
      rest -= px;
      if (away) given.set(id, 'strip');
      if (!away && !one.folded) {
        if (px < one.px) given.set(id, px);
        walk(one.part, px);
      }
    }
    if (!edge || sides.some(one => one.split.id === edge)) visit(node.id, rest, given);
    walk(middle, rest);
  };
  walk(root, width);
}

/** What gives way in a dock `width` wide, so that what is between its panels keeps its least. */
export function narrowed(root: DockNode, width: number, leasts: NarrowLeasts, moves?: Moves): Narrowed {
  if (!(leasts.middle > 0) || !(width > 0)) return WIDE;
  const widths = new Map<string, number>();
  const away = new Map<string, 'first' | 'second'>();
  const walk = (node: DockNode, wide: number): void => {
    if (node.kind === 'group') return;
    if (node.dir === 'column') return void (walk(node.first, wide), walk(node.second, wide));
    const { sides, middle } = band(node, leasts.strip);
    if (!sides.length) {
      // Two parts sharing the room by a ratio have no middle of their own.
      const ratio = 'ratio' in node.sizing ? node.sizing.ratio : 0.5;
      return void (walk(node.first, (wide - leasts.edge) * ratio), walk(node.second, (wide - leasts.edge) * (1 - ratio)));
    }
    const last = moves?.get(node.id);
    const moved = sides.some(one => one.split.id === last?.edge) ? last : undefined;
    const keep = Math.min(leasts.middle, moved?.middle ?? Infinity);
    const room = wide - sides.length * leasts.edge;
    // Put away in this order as it must be: those at the right first, the outermost before one nearer the middle.
    const order = [...sides.filter((one) => one.at === 'second'), ...sides.filter((one) => one.at === 'first')].filter((one) => !one.folded);
    const given = new Map<Side, number>();
    for (let put = 0; put <= order.length; put += 1) {
      const strips = new Set(order.slice(0, put));
      const open = order.slice(put);
      const taken = sides.filter((one) => one.folded || strips.has(one)).length * leasts.strip;
      const asked = open.reduce((sum, one) => sum + one.px, 0);
      const least = open.reduce((sum, one) => sum + Math.min(one.px, leasts.panel), 0);
      const left = room - taken - keep;
      if (put < order.length && left < least) continue;
      // First give back the space neighbours had already yielded at release. Below that
      // width everyone gives way by their remaining share, above it neighbours grow back.
      const floor = (one: Side) => Math.min(one.px, leasts.panel);
      const atRelease = (one: Side) => {
        const px = moved?.given.get(one.split.id);
        return px === 'strip' ? floor(one) : Math.min(one.px, Math.max(floor(one), px ?? one.px));
      };
      const released = open.reduce((sum, one) => sum + atRelease(one), 0);
      // Reopening a strip must not take the room just given to the moved panel.
      if (left < released && open.some(one => moved?.given.get(one.split.id) === 'strip')) continue;
      for (const one of strips) away.set(one.split.id, one.at);
      const smaller = left < released;
      const slack = smaller ? released - least : asked - released;
      const over = Math.max(0, (smaller ? released : asked) - left);
      for (const one of open) {
        const high = smaller ? atRelease(one) : one.px;
        const low = smaller ? floor(one) : atRelease(one);
        given.set(one, Math.round(high - (slack > 0 ? over * (high - low) / slack : 0)));
      }
      break;
    }
    let rest = room;
    for (const one of sides) {
      const now = given.get(one) ?? leasts.strip;
      rest -= now;
      if (!given.has(one)) continue;
      if (now < one.px) widths.set(one.split.id, now);
      walk(one.part, now);
    }
    walk(middle, rest);
  };
  walk(root, width);
  return widths.size || away.size ? { widths, away } : WIDE;
}

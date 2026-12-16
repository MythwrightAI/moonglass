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

/** The sizes the person gave the dock's splits: what a drag of an edge changes, and nothing else does. */
export function sizesOf(root: DockNode): string {
  return root.kind === 'group' ? '' : `${root.id}:${JSON.stringify(root.sizing)}(${sizesOf(root.first)},${sizesOf(root.second)})`;
}

/**
 * The narrowest middle the layout itself gives, `width` wide, with nothing given way: what a person who drags an edge in
 * asks the middle to be, which a narrow window then keeps to and the least never undoes.
 */
export function laidMiddle(root: DockNode, width: number, edge: number): number {
  let least = Infinity;
  const walk = (node: DockNode, wide: number): void => {
    if (node.kind === 'group') return;
    if (node.dir === 'column') return void (walk(node.first, wide), walk(node.second, wide));
    let [middle, rest, sides]: [DockNode, number, number] = [node, wide, 0];
    while (middle.kind === 'split' && middle.dir === 'row' && sideOf(middle.sizing)) {
      const at: 'first' | 'second' = sideOf(middle.sizing)!;
      const part = middle[at];
      const px = part.kind === 'group' && part.folded ? 0 : pxOf(middle.sizing);
      rest -= px;
      walk(part, px);
      sides += 1;
      middle = middle[at === 'first' ? 'second' : 'first'];
    }
    if (!sides) {
      const ratio = 'ratio' in node.sizing ? node.sizing.ratio : 0.5;
      return void (walk(node.first, (wide - edge) * ratio), walk(node.second, (wide - edge) * (1 - ratio)));
    }
    least = Math.min(least, rest - sides * edge);
    walk(middle, rest - sides * edge);
  };
  walk(root, width);
  return least;
}

/** What gives way in a dock `width` wide, so that what is between its panels keeps its least. */
export function narrowed(root: DockNode, width: number, leasts: NarrowLeasts): Narrowed {
  if (!(leasts.middle > 0) || !(width > 0)) return WIDE;
  const widths = new Map<string, number>();
  const away = new Map<string, 'first' | 'second'>();
  const walk = (node: DockNode, wide: number): void => {
    if (node.kind === 'group') return;
    if (node.dir === 'column') return void (walk(node.first, wide), walk(node.second, wide));
    const sides: Side[] = [];
    let middle: DockNode = node;
    while (middle.kind === 'split' && middle.dir === 'row') {
      const at = sideOf(middle.sizing);
      if (!at) break;
      const part = middle[at];
      const folded = part.kind === 'group' && part.folded === true;
      sides.push({ split: middle, at, part, px: folded ? leasts.strip : pxOf(middle.sizing), folded });
      middle = middle[at === 'first' ? 'second' : 'first'];
    }
    if (!sides.length) {
      // Two parts sharing the room by a ratio have no middle of their own.
      const ratio = 'ratio' in node.sizing ? node.sizing.ratio : 0.5;
      return void (walk(node.first, (wide - leasts.edge) * ratio), walk(node.second, (wide - leasts.edge) * (1 - ratio)));
    }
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
      const left = room - taken - leasts.middle;
      if (put < order.length && left < least) continue;
      for (const one of strips) away.set(one.split.id, one.at);
      // Each gives way by its share of what they have over their leasts.
      const over = Math.max(0, asked - left);
      const slack = asked - least;
      for (const one of open) given.set(one, Math.round(one.px - (slack > 0 ? (over * (one.px - Math.min(one.px, leasts.panel))) / slack : 0)));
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

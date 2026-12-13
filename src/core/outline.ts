// A side panel's outline (decision 0044), pure: things in a tree a person rearranges, by Alt and the arrows (up and
// down among their siblings, right into the one above, left out beside their parent) or by a drag that lands before,
// inside or after a line; every branch opened or shut at once; the things used lately kept, and the place of each.
// What the outline shows and where things go is the app's: `OutlineSource` answers a move yes or with a sentence.

import type { TreeLine, TreeNode } from './tree.ts';
import type { Answer } from './windowed.ts';

/** A column beside the names: a toggle (a box ticked or not), or a mark that turns through its marks. */
export interface OutlineColumn {
  id: string;
  name: string;
  kind: 'toggle' | 'mark';
  /** A mark column's marks, in turn; the first is none. */
  marks?: readonly string[];
}

export interface OutlineNode extends TreeNode {
  children?: OutlineNode[];
  /** Each column's value: a toggle's on or off, a mark's mark. */
  values?: Readonly<Record<string, boolean | string>>;
  /** A mark of its own before its name: ✓, a number, a letter. */
  mark?: string;
  /** A count of its own after its name. */
  count?: number | string;
  /**
   * Where it stands, as the app says it (`done`, `now`, `in-view`, `later`, or its own): the line's class `is-<state>`
   * and `data-state`. A line `now` is the current one where the outline is given none (`current`).
   */
  state?: string;
}

export interface OutlineSource {
  nodes(): readonly OutlineNode[];
  columns?: readonly OutlineColumn[];
  /** Asked to move a thing under `parent` (null: the top) at `index` among its children as they are without it. */
  move?(id: string, parent: string | null, index: number): Answer | Promise<Answer>;
  /** Asked to set a column of a thing. */
  set?(id: string, column: string, value: boolean | string): Answer | Promise<Answer>;
  listen?(heard: () => void): () => void;
}

/** Where a thing is: its parent (null at the top) and its place among the parent's children. */
export interface Place {
  parent: string | null;
  index: number;
}

/** Where `id` is, or null where it is not in the tree. */
export function placeOf(nodes: readonly OutlineNode[], id: string, parent: string | null = null): Place | null {
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i]!;
    if (node.id === id) return { parent, index: i };
    const below = node.children ? placeOf(node.children, id, node.id) : null;
    if (below) return below;
  }
  return null;
}

const find = (nodes: readonly OutlineNode[], id: string): OutlineNode | null => {
  for (const node of nodes) {
    if (node.id === id) return node;
    const below = node.children ? find(node.children, id) : null;
    if (below) return below;
  }
  return null;
};

/** The children of `parent` (the top where null). */
export function childrenOf(nodes: readonly OutlineNode[], parent: string | null): readonly OutlineNode[] {
  return parent === null ? nodes : (find(nodes, parent)?.children ?? []);
}

/** Whether `id` may go under `parent`: never under itself or anything within it. */
export function mayGo(nodes: readonly OutlineNode[], id: string, parent: string | null): boolean {
  if (parent === null) return true;
  if (parent === id) return false;
  const node = find(nodes, id);
  return !node || !find(node.children ?? [], parent);
}

/** The tree with `id` moved under `parent` at `index` (among the children as they are without it). */
export function moved(nodes: readonly OutlineNode[], id: string, parent: string | null, index: number): OutlineNode[] {
  const node = find(nodes, id);
  if (!node || !mayGo(nodes, id, parent)) return [...nodes];
  const without = (list: readonly OutlineNode[]): OutlineNode[] => list.filter((one) => one.id !== id).map((one) => (one.children ? { ...one, children: without(one.children) } : one));
  const into = (list: readonly OutlineNode[], under: string | null): OutlineNode[] => {
    if (under === null) return [...list.slice(0, index), node, ...list.slice(index)];
    return list.map((one) => (one.id === under ? { ...one, children: [...(one.children ?? []).slice(0, index), node, ...(one.children ?? []).slice(index)] } : one.children ? { ...one, children: into(one.children, under) } : one));
  };
  const rest = without(nodes);
  return parent === null ? into(rest, null) : into(rest, parent);
}

/** Where Alt and an arrow move `id`: up or down among its siblings, right into the one above as its last, left out after its parent. */
export function altMove(nodes: readonly OutlineNode[], id: string, key: string): Place | null {
  const at = placeOf(nodes, id);
  if (!at) return null;
  const siblings = childrenOf(nodes, at.parent);
  switch (key) {
    case 'ArrowUp':
      return at.index > 0 ? { parent: at.parent, index: at.index - 1 } : null;
    case 'ArrowDown':
      return at.index < siblings.length - 1 ? { parent: at.parent, index: at.index + 1 } : null;
    case 'ArrowRight': {
      const above = siblings[at.index - 1];
      return above ? { parent: above.id, index: above.children?.length ?? 0 } : null;
    }
    case 'ArrowLeft': {
      if (at.parent === null) return null;
      const outer = placeOf(nodes, at.parent)!;
      return { parent: outer.parent, index: outer.index + 1 };
    }
  }
  return null;
}

/** Where a drag over line `index` lands, by how far down the line the pointer is: before it, inside it, or after it. */
export function dropOn(lines: readonly TreeLine[], index: number, fraction: number): { line: string; where: 'before' | 'inside' | 'after' } | null {
  const line = lines[index];
  if (!line) return null;
  const where = fraction < 0.3 ? 'before' : fraction > 0.7 ? 'after' : 'inside';
  return { line: line.node.id, where };
}

/** The place a drop lands `id`: before or after a line among its siblings, or inside it as its last child. */
export function dropPlace(nodes: readonly OutlineNode[], id: string, drop: { line: string; where: 'before' | 'inside' | 'after' }): Place | null {
  if (drop.line === id) return null;
  if (drop.where === 'inside') return mayGo(nodes, id, drop.line) ? { parent: drop.line, index: (childrenOf(nodes, drop.line).filter((one) => one.id !== id)).length } : null;
  const at = placeOf(nodes, drop.line);
  if (!at || !mayGo(nodes, id, at.parent)) return null;
  const from = placeOf(nodes, id);
  // Among the siblings as they are without the thing moved.
  const shift = from && from.parent === at.parent && from.index < at.index ? 1 : 0;
  return { parent: at.parent, index: at.index - shift + (drop.where === 'after' ? 1 : 0) };
}

/** Every branch's id: what Expand all opens. */
export function branches(nodes: readonly OutlineNode[]): string[] {
  return nodes.flatMap((one) => (one.children?.length ? [one.id, ...branches(one.children)] : []));
}

/** The things opened lately, the last first, each once, at most `most`, and none no longer in the tree. */
export function opened(recent: readonly string[], id: string, most = 6): string[] {
  return [id, ...recent.filter((one) => one !== id)].slice(0, most);
}

/** A mark column's next mark after `now`, round to none. */
export function nextMark(column: OutlineColumn, now: string | boolean | undefined): string {
  const marks = column.marks ?? [''];
  const at = marks.indexOf(typeof now === 'string' ? now : '');
  return marks[(at + 1) % marks.length]!;
}

/** A thing by its id, for the sections that name things (Pinned, Recents). */
export function nodeOf(nodes: readonly OutlineNode[], id: string): OutlineNode | null {
  return find(nodes, id);
}

/** The current thing: the one given, else the first whose state is `now`; null where there is none. */
export function currentOf(nodes: readonly OutlineNode[], given?: string | null): string | null {
  if (given !== undefined) return given && nodeOf(nodes, given) ? given : null;
  const walk = (list: readonly OutlineNode[]): string | null => {
    for (const one of list) {
      if (one.state === 'now') return one.id;
      const below = walk(one.children ?? []);
      if (below) return below;
    }
    return null;
  };
  return walk(nodes);
}

/** The branches that hold `current` somewhere below them (its ancestors), outermost first. */
export function holding(nodes: readonly OutlineNode[], current: string | null): string[] {
  if (!current) return [];
  const way: string[] = [];
  const walk = (list: readonly OutlineNode[], trail: string[]): boolean => list.some((one) => (one.id === current ? (way.push(...trail), true) : walk(one.children ?? [], [...trail, one.id])));
  walk(nodes, []);
  return way;
}

/** The branches to show a dot on: those holding the current thing that are folded, so it cannot be seen. */
export function foldedHolding(nodes: readonly OutlineNode[], current: string | null, open: ReadonlySet<string>): Set<string> {
  return new Set(holding(nodes, current).filter((id) => !open.has(id)));
}

/** The branches open after one is opened or shut: a new set, the one given left as it is. */
export function toggled(open: ReadonlySet<string>, id: string, to: boolean): Set<string> {
  const next = new Set(open);
  if (to) next.add(id);
  else next.delete(id);
  return next;
}

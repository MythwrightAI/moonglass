// A side panel's outline (decision 0044), pure: things in a tree a person rearranges, by Alt and the arrows (up and
// down among their siblings, right into the one above, left out beside their parent) or by a drag that lands before,
// inside or after a line; every branch opened or shut at once; the things used lately kept, and the place of each.
// What the outline shows and where things go is the app's: `OutlineSource` answers a move yes or with a sentence.

import type { TreeLine, TreeMove, TreeNode } from './tree.ts';
import { treeKey } from './tree.ts';
import type { SaysStands } from './stands.ts';
import type { Answer } from './windowed.ts';

/** A column beside the names: a toggle (a box ticked or not), or a mark that turns through its marks. */
export interface OutlineColumn {
  id: string;
  name: string;
  /** A box to tick, a mark turned in turn, or words only read (a file's size, when it changed: gap 89). */
  kind: 'toggle' | 'mark' | 'words';
  /** A mark column's marks, in turn; the first is none. */
  marks?: readonly string[];
  /** A words column's width in pixels, its words at the right (by default 72). */
  width?: number;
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
   * Where it stands, as the app says it (`done`, `now`, `in-view`, `later`, or its own), or several at once (`['done',
   * 'in-view']`, decision 0073): a class `is-<state>` each, and `data-state` the list. A line `now` is the current one
   * where the outline is given none (`current`).
   */
  state?: string | readonly string[];
  /** Said to a screen reader after its name, never drawn (`Done`, `Asked again`). */
  note?: string;
  /**
   * Quiet words under its name, making it a line of two rows (gap 114, as Mythwright's Extensions panel draws a package):
   * its name at 600 over them, cut to one line.
   */
  said?: string;
  /** A dot at the line's end, always shown: `good` (in the good ink) or `off` (faint), as an extension's state (gap 114). */
  dot?: 'good' | 'off';
  /**
   * A picture it is drawn as, an address the page may load (moonglass-217): a tile beside the others, its name in a tip and read
   * out. One with none, or whose picture does not come, is a line by its name; what holds others is their head, and a line.
   */
  picture?: string | null;
  /** A short word drawn after its name, in a quiet tag (`new`, `draft`). */
  tag?: string;
  /** Drawn in bold (a group, a project at the top). */
  strong?: boolean;
  /** A lesser line (a member under its channel): shorter, its words smaller, by `outline-small-height` and `-size` (gap 43). */
  small?: boolean;
  /**
   * What the line is (decision 0073): a thing (the usual); an `action`, a quiet line that runs the app's action with
   * its `keys` shown, never opened, pinned or kept among the recents; or a `section`, a heading over its children with
   * its count at the right.
   */
  line?: 'thing' | 'action' | 'section';
  /** An action line's keys, as shown (`Ctrl+N`). */
  keys?: string;
  /**
   * Its children are fetched when it is first opened (decision 0067), through the source's `load`: a loading line
   * shows under it meanwhile, then the children, or the sentence that refused them.
   */
  lazy?: boolean;
  /** Drawn in place of children not yet had: `loading`, or `refused` with the sentence as its name. */
  placeholder?: 'loading' | 'refused';
  /**
   * The id of what the line opens where that is not itself (decision 0207): a folder that is one lesson opens the lesson.
   * Where the outline's `current` names that thing and no line of its own, this line is the current one (`lineOpening`).
   */
  opens?: string;
}

export interface OutlineSource extends SaysStands {
  nodes(): readonly OutlineNode[];
  columns?: readonly OutlineColumn[];
  /** Asked to move a thing under `parent` (null: the top) at `index` among its children as they are without it. */
  move?(id: string, parent: string | null, index: number): Answer | Promise<Answer>;
  /**
   * Asked to move several things together under `parent` at `index` (among its children as they are without them), in
   * the order they are drawn (decision 0203): told once, as `move` is for one. Without it, an outline that chooses
   * several still moves one thing at a time.
   */
  moveSeveral?(ids: readonly string[], parent: string | null, index: number): Answer | Promise<Answer>;
  /** Asked to set a column of a thing. */
  set?(id: string, column: string, value: boolean | string): Answer | Promise<Answer>;
  listen?(heard: () => void): () => void;
  /** Asked for the children of a `lazy` thing as it is first opened; refused by an error whose message is said. */
  load?(id: string): readonly OutlineNode[] | Promise<readonly OutlineNode[]>;
}

/** Where a lazy thing's children are: being fetched, refused with a sentence, or had. */
export type Loaded = { state: 'loading' } | { state: 'refused'; why: string } | { state: 'done'; children: readonly OutlineNode[] };

/** The id of the line drawn in place of a lazy thing's children. */
export const placeholderId = (id: string): string => `${id}\u0000children`;

/**
 * The tree with what lazy things have of their children laid in: the children had, or one line in their place (loading
 * where they are being fetched or not yet asked for, so the thing opens; refused with the sentence where they were).
 * Children the app gives a lazy thing itself are its own and stay.
 */
export function withLoaded(nodes: readonly OutlineNode[], loads: ReadonlyMap<string, Loaded>): OutlineNode[] {
  return nodes.map((node) => {
    const below = node.children ? withLoaded(node.children, loads) : undefined;
    if (!node.lazy || below?.length) return below === node.children ? node : { ...node, children: below };
    const loaded = loads.get(node.id);
    if (loaded?.state === 'done') return { ...node, children: withLoaded(loaded.children, loads) };
    const line: OutlineNode =
      loaded?.state === 'refused'
        ? { id: placeholderId(node.id), name: loaded.why, placeholder: 'refused' }
        : { id: placeholderId(node.id), name: 'Loading…', placeholder: 'loading' };
    return { ...node, children: [line] };
  });
}

/** The lazy things open whose children have not been asked for: those to fetch now. */
export function toLoad(nodes: readonly OutlineNode[], open: ReadonlySet<string>, loads: ReadonlyMap<string, Loaded>): string[] {
  const out: string[] = [];
  const walk = (list: readonly OutlineNode[]) => {
    for (const node of list) {
      if (node.lazy && !node.children?.length && open.has(node.id) && !loads.has(node.id)) out.push(node.id);
      if (node.children) walk(node.children);
      const loaded = loads.get(node.id);
      if (loaded?.state === 'done') walk(loaded.children);
    }
  };
  walk(nodes);
  return out;
}

/** A refusal said in the sentence an app gave, or one of its own. */
export function loadRefusal(failed: unknown): string {
  if (failed instanceof Error && failed.message) return failed.message;
  if (typeof failed === 'string' && failed.trim()) return failed;
  return 'These could not be had: open it again to ask once more.';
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
  if (given !== undefined) return given ? (nodeOf(nodes, given) ? given : lineOpening(nodes, given)) : null;
  const walk = (list: readonly OutlineNode[]): string | null => {
    for (const one of list) {
      if (statesOf(one).includes('now')) return one.id;
      const below = walk(one.children ?? []);
      if (below) return below;
    }
    return null;
  };
  return walk(nodes);
}

/**
 * The line that stands for a thing (decision 0207): its own line where it has one, else the first, in the tree's order,
 * whose `opens` names it; null where neither is.
 */
export function lineOpening(nodes: readonly OutlineNode[], id: string): string | null {
  if (nodeOf(nodes, id)) return id;
  const walk = (list: readonly OutlineNode[]): string | null => {
    for (const one of list) {
      if (one.opens === id) return one.id;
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

/** A line's states as a list, whether the app gave one or several. */
export function statesOf(node: { state?: string | readonly string[] }): string[] {
  return node.state === undefined ? [] : typeof node.state === 'string' ? [node.state] : [...node.state];
}

/** Whether a thing is opened and kept among the recents: an action line or a placeholder is neither. */
export function opens(node: OutlineNode): boolean {
  return node.line !== 'action' && !node.placeholder;
}

/**
 * The line lit: the one asked for (by the app or the person), else the current thing, each where it shows; none in an outline
 * nobody has come to yet (moonglass-208).
 */
export function litOf(lines: readonly TreeLine[], asked: string | null | undefined, current: string | null): string | null {
  const shows = (id: string | null | undefined) => Boolean(id && lines.some((line) => line.node.id === id));
  return shows(asked) ? asked! : shows(current) ? current : null;
}

/**
 * The line with the keyboard: the one asked for (by the app or the person) where it shows, else the current thing
 * where it shows (the outline's autofocus target, decision 0073), else the first line.
 */
export function cursorOf(lines: readonly TreeLine[], asked: string | null | undefined, current: string | null): string | null {
  return litOf(lines, asked, current) ?? lines[0]?.node.id ?? null;
}

/**
 * What a key does on an outline's line (`treeKey`), with ← and → on a leaf left to the page where `side` is
 * `branches` (decision 0073): they open and shut branches only, and a page that moves between its steps by them has
 * them back.
 */
export function outlineKey(lines: readonly TreeLine[], at: string, key: string, side: 'all' | 'branches' = 'all'): TreeMove {
  const line = lines.find((one) => one.node.id === at);
  if (side === 'branches' && line && !line.branch && (key === 'ArrowLeft' || key === 'ArrowRight')) return null;
  return treeKey(lines, at, key);
}

/** One step of a tree's guide lines at a depth: a line running down past this one, or nothing. */
export type Guide = 'through' | 'none';

/**
 * The guide lines drawn before a line, as a tree draws them (decision 0073): for each depth above its own, whether a
 * line runs down past it (an ancestor there has a sibling after it), and its own joint, `tee` where siblings follow it
 * and `last` where none do. A line at the top has none.
 */
export function guidesOf(lines: readonly TreeLine[]): { guides: Guide[]; joint: 'tee' | 'last' | null }[] {
  // Whether each line has a sibling after it, among the lines shown: the next line at its depth before any shallower.
  const later = lines.map((line, at) => {
    for (let next = at + 1; next < lines.length; next += 1) {
      if (lines[next]!.depth < line.depth) return false;
      if (lines[next]!.depth === line.depth) return true;
    }
    return false;
  });
  const out: { guides: Guide[]; joint: 'tee' | 'last' | null }[] = [];
  const open: boolean[] = [];
  lines.forEach((line, at) => {
    open.length = line.depth;
    // Depths 1 to depth - 1 carry their ancestor's line; depth 0 has no guide of its own.
    out.push({ guides: open.slice(1).map((one): Guide => (one ? 'through' : 'none')), joint: line.depth === 0 ? null : later[at] ? 'tee' : 'last' });
    open[line.depth] = later[at]!;
  });
  return out;
}

/**
 * Whether the app's words stand under a line (`underOf`, moonglass-195): under a section while it is open, put away with
 * what it holds as it is folded; under one with nothing in it yet, which cannot be folded, always.
 */
export function underShown(line: { node: OutlineNode; branch: boolean; open: boolean }): boolean {
  return line.node.line === 'section' && (line.open || !line.branch);
}

/** How a branch is marked as open or shut: an arrow, + and −, a triangle, or the two in a small box. */
export type FoldMark = 'chevron' | 'plus' | 'triangle' | 'box';

/**
 * The mark an outline folds by: the app's where it says one; else the boxed plus and minus where it has sections, the same
 * for them and for what is in them, as the classic client marks every section (moonglass-204), and the arrow where it has none.
 */
export function foldMarkOf(said: FoldMark | undefined, sections: 'line' | 'group', nodes: readonly OutlineNode[]): FoldMark {
  return said ?? (sections === 'group' || nodes.some((one) => one.line === 'section') ? 'box' : 'chevron');
}

/** Whether a group folds though it holds nothing yet: where the app's words stand under it, which folding puts away (moonglass-204). */
export function foldsBare(node: OutlineNode, sections: 'line' | 'group', words: boolean): boolean {
  return sections === 'group' && node.line === 'section' && !node.children?.length && words;
}

/**
 * Which of `count` lines `y` is over, the last begun above it, and how far down it, 0 to 1 (past its foot, 1). Lines stand in
 * the order of their tops, and `box` reads one line's as it is asked for: the search halves them, so a long outline's are not
 * all read on every move of a drag. Tiles side by side share a top, and the last of them is taken.
 */
export function overLine(count: number, box: (index: number) => { top: number; bottom: number }, y: number): { index: number; fraction: number } {
  let low = 0;
  let high = count - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (box(middle).top <= y) low = middle;
    else high = middle - 1;
  }
  const { top, bottom } = count > 0 ? box(low) : { top: 0, bottom: 1 };
  return { index: low, fraction: Math.max(0, Math.min(1, (y - top) / (bottom - top || 1))) };
}

/** `y`, or where it is over or under what is in sight, just inside it: nothing scrolled out of sight is pointed at. */
export function keptInSight(y: number, sight: { top: number; bottom: number }): number {
  return Math.max(sight.top, Math.min(sight.bottom - 0.5, y));
}

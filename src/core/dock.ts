// The dock: a split tree with tab groups, ported as a contract from Argo's dock model (`argo-ui/src/dock.rs`) and
// Mythwright's split tree (`ui/src/panes.ts`), neither of which is depended on.
//
// A leaf is a group: a row of tabs, one of them showing. Anything else is a split of two nodes, side by side (`row`)
// or one above the other (`column`), sharing the space by a sizing. A tab is a view's id from the views registry: a
// string, so a saved layout names what it holds and survives views being added. Sizing is Argo's: a ratio, or a
// pixel width kept by one side while the other takes the rest, so widening one side panel never resizes the other.
//
// Everything here returns a new dock and changes nothing, so it is tested without a screen.

export type Dir = 'row' | 'column';
export type Sizing = { ratio: number } | { firstPx: number } | { secondPx: number };

export interface Group {
  kind: 'group';
  id: string;
  tabs: string[];
  active: string | null;
  /** The views shown before the one showing, the latest last: a view leaving shows the one shown before it. */
  shown?: string[];
  /** Folded to a strip of its tabs' marks at the edge (decision 0044); unfolded, its size is as it was. */
  folded?: boolean;
  /**
   * Whether its tab strip is drawn (decision 0070): `false` for a group that shows one view at a time in place, as a
   * browser does, its views gone to by places, commands and keys.
   */
  strip?: boolean;
  /**
   * What it stands on (decision 0141): the panel's ground (the usual), or `page`, the page's own ground where a look
   * says one (`--mg-page-ground`), for the group that holds the pages beside groups of panels.
   */
  ground?: 'page';
}

export interface Split {
  kind: 'split';
  id: string;
  dir: Dir;
  sizing: Sizing;
  first: DockNode;
  second: DockNode;
}

export type DockNode = Group | Split;

/** Where a closed view was, so reopening puts it back. */
export interface Closed {
  view: string;
  group: string;
  index: number;
}

export interface Dock {
  root: DockNode;
  /** Views closed, the last closed last. */
  closed: Closed[];
  /** The arrangement including closed tabs, so collapsed splits can return in any order. */
  places?: DockNode;
  /** The next number for a new group's or split's id. */
  next: number;
}

/** Where on a group a tab is dropped: among its tabs, or at one of its edges, which splits it. */
export type Zone = 'center' | 'left' | 'right' | 'top' | 'bottom';

export function group(id: string, tabs: string[], active: string | null = tabs[0] ?? null): Group {
  return { kind: 'group', id, tabs, active };
}

export function split(id: string, dir: Dir, sizing: Sizing, first: DockNode, second: DockNode): Split {
  return { kind: 'split', id, dir, sizing, first, second };
}

export function dock(root: DockNode): Dock {
  return { root, closed: [], next: 1 };
}

export function groups(node: DockNode): Group[] {
  return node.kind === 'group' ? [node] : [...groups(node.first), ...groups(node.second)];
}

export function views(node: DockNode): string[] {
  return groups(node).flatMap((one) => one.tabs);
}

/** The group a view is in. */
export function groupOf(node: DockNode, view: string): Group | null {
  return groups(node).find((one) => one.tabs.includes(view)) ?? null;
}

function eachGroup(node: DockNode, change: (one: Group) => DockNode): DockNode {
  if (node.kind === 'group') return change(node);
  return { ...node, first: eachGroup(node.first, change), second: eachGroup(node.second, change) };
}

function eachSplit(node: DockNode, change: (one: Split) => Split): DockNode {
  if (node.kind === 'group') return node;
  return change({ ...node, first: eachSplit(node.first, change), second: eachSplit(node.second, change) });
}

/** Takes groups with no tabs away, giving their space to what was beside them. One group always remains. */
function tidy(node: DockNode): DockNode {
  if (node.kind === 'group') return node;
  const first = tidy(node.first);
  const second = tidy(node.second);
  const empty = (side: DockNode) => side.kind === 'group' && side.tabs.length === 0;
  if (empty(first)) return second;
  if (empty(second)) return first;
  return { ...node, first, second };
}

/** A group with its history of views shown set, the key left out where there is none. */
function remembering(one: Group, shown: string[]): Group {
  const { shown: _was, ...rest } = one;
  return shown.length ? { ...rest, shown } : rest;
}

/** A group showing `view`, the view it showed before remembered. */
function showing(one: Group, view: string): Group {
  if (one.active === view) return one;
  const shown = (one.shown ?? []).filter((tab) => tab !== view && tab !== one.active && one.tabs.includes(tab));
  if (one.active !== null && one.tabs.includes(one.active)) shown.push(one.active);
  return remembering({ ...one, active: view }, shown);
}

function without(one: Group, view: string): Group {
  const at = one.tabs.indexOf(view);
  if (at < 0) return one;
  const tabs = one.tabs.filter((tab) => tab !== view);
  const shown = (one.shown ?? []).filter((tab) => tab !== view && tabs.includes(tab));
  if (one.active !== view) return remembering({ ...one, tabs }, shown);
  // The view showing goes: the one shown before it comes back, or else the one beside it.
  const back = shown.pop() ?? tabs[Math.min(at, tabs.length - 1)] ?? null;
  return remembering({ ...one, tabs, active: back }, shown);
}

/** Shows a view that is open. */
export function activate(state: Dock, view: string): Dock {
  const holder = groupOf(state.root, view);
  if (!holder) return state;
  return { ...state, root: eachGroup(state.root, (one) => (one.id === holder.id ? showing(one, view) : one)) };
}

/** Recreate the nearest missing split whose other side still has a group in the live dock.
 * Wrap just the smallest subtree holding those groups, keeping any edits to it. */
function restoreGroup(root: DockNode, places: DockNode, own: Group, closed?: Closed[]): DockNode | undefined {
  const live = new Set(groups(root).map(one => one.id));
  const contains = (node: DockNode, id: string): boolean =>
    node.id === id || (node.kind === 'split' && (contains(node.first, id) || contains(node.second, id)));
  if (contains(root, own.id)) return;
  const path: Split[] = [];
  let part = places;
  while (part.kind === 'split') {
    path.push(part);
    part = contains(part.first, own.id) ? part.first : part.second;
  }
  for (const cut of path.reverse()) {
    const first = contains(cut.first, own.id);
    const neighbours = groups(first ? cut.second : cut.first);
    const beside = neighbours.map(one => one.id).filter(id => live.has(id));
    if (!beside.length) {
      // A closed neighbour can return later. A group removed by a move cannot.
      if (closed && !neighbours.some(group => closed.some(tab => tab.group === group.id))) return;
      continue;
    }
    if (contains(root, cut.id)) return;
    const wrap = (part: DockNode): DockNode => {
      if (part.kind === 'split') {
        if (beside.every(id => contains(part.first, id))) return { ...part, first: wrap(part.first) };
        if (beside.every(id => contains(part.second, id))) return { ...part, second: wrap(part.second) };
      }
      return split(cut.id, cut.dir, cut.sizing, first ? own : part, first ? part : own);
    };
    return wrap(root);
  }
}

/** Insert relative to the tabs still present. Absolute indices alone depend on the order of closing. */
function putBack(root: DockNode, view: string, id: string, places?: DockNode, index?: number, closed?: Closed[]): DockNode | undefined {
  const target = groups(root).find(one => one.id === id);
  const home = places && groups(places).find(one => one.id === id);
  if (!target) {
    if (!places || !home) return;
    const { shown, ...own } = home;
    return restoreGroup(root, places, { ...own, tabs: [view], active: view }, closed);
  }
  const tabs = [...target.tabs];
  const at = home?.tabs.indexOf(view) ?? -1;
  if (home && at >= 0) {
    const after = home.tabs.slice(at + 1).find(tab => tabs.includes(tab));
    index = after === undefined ? tabs.length : tabs.indexOf(after);
  }
  tabs.splice(index ?? tabs.length, 0, view);
  return eachGroup(root, one => one === target ? showing({ ...one, tabs }, view) : one);
}

/** Closes a view, remembering where it was. */
export function close(state: Dock, view: string): Dock {
  const holder = groupOf(state.root, view);
  if (!holder) return state;
  // Start with today's sizes and moves, filling in only the gaps left by earlier closes.
  let places = state.root;
  for (const was of state.closed) {
    places = putBack(places, was.view, was.group, state.places, was.index, state.closed) ?? places;
  }
  const closed = [...state.closed.filter((one) => one.view !== view), { view, group: holder.id, index: holder.tabs.indexOf(view) }];
  return { ...state, places, closed, root: tidy(eachGroup(state.root, (one) => (one.id === holder.id ? without(one, view) : one))) };
}

/** Opens and shows a view where it was, then in its starting home, then in the first group. */
export function open(state: Dock, view: string, into?: string, start?: DockNode): Dock {
  if (groupOf(state.root, view)) return activate(state, view);
  const was = state.closed.find(one => one.view === view);
  const home = into ?? (start && groupOf(start, view)?.id);
  const root = (was && putBack(state.root, view, was.group, state.places, was.index, state.closed))
    ?? (home !== undefined ? putBack(state.root, view, home, start) : undefined)
    ?? putBack(state.root, view, groups(state.root)[0]!.id)!;
  return withClosed({ ...state, root }, state.closed.filter(one => one.view !== view));
}

function withClosed(state: Dock, closed: Closed[]): Dock {
  const { places, ...rest } = state;
  return { ...rest, closed, ...(closed.length && places ? { places } : {}) };
}

/** Opens the view closed last; the dock as it was where none was. */
export function reopen(state: Dock): Dock {
  const last = state.closed[state.closed.length - 1];
  return last ? open(state, last.view) : state;
}

/**
 * Moves a view by dragging its tab: dropped among a group's tabs (`center`), it joins that group at `index` (at the
 * end where none is given); dropped on an edge, that group is split and the view is given a new group on that side.
 * A group's only tab dropped on its own edge stays where it is: there is nothing to split from.
 */
export function move(state: Dock, view: string, target: string, zone: Zone, index?: number): Dock {
  const from = groupOf(state.root, view);
  const into = groups(state.root).find((one) => one.id === target);
  if (!from || !into) return state;
  if (zone === 'center') {
    const root = eachGroup(state.root, (one) => {
      const left = without(one, view);
      if (one.id !== target) return left;
      const tabs = [...left.tabs];
      tabs.splice(Math.max(0, Math.min(index ?? tabs.length, tabs.length)), 0, view);
      return showing({ ...left, tabs }, view);
    });
    return { ...state, root: tidy(root) };
  }
  if (from.id === target && from.tabs.length === 1) return state;
  const root = splitAt(eachGroup(state.root, (one) => without(one, view)), target, zone, group(`g${state.next}`, [view]), state.next);
  return { ...state, root: tidy(root), next: state.next + 1 };
}

/** The tree with group `target` split on the side `zone`, `fresh` given that side. */
function splitAt(root: DockNode, target: string, zone: Exclude<Zone, 'center'>, fresh: Group, next: number, sizing: Sizing = { ratio: 0.5 }): DockNode {
  const dir: Dir = zone === 'left' || zone === 'right' ? 'row' : 'column';
  const leads = zone === 'left' || zone === 'top';
  return eachGroup(root, (one) => (one.id === target ? split(`s${next}`, dir, sizing, leads ? fresh : one, leads ? one : fresh) : one));
}

/**
 * Opens a view in a new group split off beside group `beside`, on the side `zone`, and shows it: moved there where it
 * is open elsewhere, made there where it is closed or new. Where that group is not there, it opens as `open` does.
 * `sizing` is the new split's (the new group is its second part on the right or below, its first on the left or above).
 */
export function openBeside(state: Dock, view: string, beside: string, zone: Exclude<Zone, 'center'>, sizing?: Sizing): Dock {
  if (!groups(state.root).some((one) => one.id === beside)) return open(state, view);
  const from = groupOf(state.root, view);
  if (from && from.id === beside && from.tabs.length === 1) return state;
  const left = eachGroup(state.root, (one) => without(one, view));
  if (from && !groups(tidy(left)).some((one) => one.id === beside)) return open(state, view);
  const root = splitAt(left, beside, zone, group(`g${state.next}`, [view]), state.next, sizing);
  return withClosed({ ...state, root: tidy(root), next: state.next + 1 }, state.closed.filter(one => one.view !== view));
}

/** Gives a split a new sizing. */
export function resize(state: Dock, splitId: string, sizing: Sizing): Dock {
  return { ...state, root: eachSplit(state.root, (one) => (one.id === splitId ? { ...one, sizing } : one)) };
}

/** Takes away views the registry does not know (a saved layout from before a view was removed), and tidies. */
export function known(state: Dock, knows: (view: string) => boolean): Dock {
  const root = tidy(eachGroup(state.root, (one) => one.tabs.filter((tab) => !knows(tab)).reduce(without, one)));
  return withClosed({ ...state, root }, state.closed.filter(one => knows(one.view)));
}

/** A sizing for a split `span` pixels long whose first part is asked to be `first` pixels, in the kind it was. */
export function sized(was: Sizing, first: number, span: number, least = 80): Sizing {
  const px = Math.max(least, Math.min(span - least, first));
  if ('firstPx' in was) return { firstPx: Math.round(px) };
  if ('secondPx' in was) return { secondPx: Math.round(span - px) };
  return { ratio: span > 0 ? px / span : 0.5 };
}

/** How many pixels the first part of a split `span` long takes. */
export function firstOf(sizing: Sizing, span: number): number {
  if ('firstPx' in sizing) return Math.min(span, sizing.firstPx);
  if ('secondPx' in sizing) return Math.max(0, span - sizing.secondPx);
  return span * sizing.ratio;
}

/** Closes a view that is open, or opens one that is not (into `into`, else as `open` places it). */
export function toggle(state: Dock, view: string, into?: string): Dock {
  return groupOf(state.root, view) ? close(state, view) : open(state, view, into);
}

/** Folds a group to a strip at its edge, or unfolds it (`to` where said, else the other way). */
export function fold(state: Dock, groupId: string, to?: boolean): Dock {
  const turn = (node: DockNode): DockNode => (node.kind === 'group' ? (node.id === groupId ? { ...node, folded: to ?? !node.folded } : node) : { ...node, first: turn(node.first), second: turn(node.second) });
  return { ...state, root: turn(state.root) };
}

/** A group with its tab strip drawn or not (decision 0070); the strip is drawn where nothing says otherwise. */
export function withStrip(state: Dock, groupId: string, on: boolean): Dock {
  const turn = (node: DockNode): DockNode => {
    if (node.kind !== 'group') return { ...node, first: turn(node.first), second: turn(node.second) };
    if (node.id !== groupId) return node;
    const { strip: _drop, ...rest } = node;
    return on ? rest : { ...rest, strip: false };
  };
  return { ...state, root: turn(state.root) };
}

/** Whether a group's tab strip is drawn. */
export const stripShown = (group: Group): boolean => group.strip !== false;

/**
 * Puts `next` in the place of `view`, at its index in its group, showing where `view` showed (decision 0046: a place
 * gone on to in the same tab). `next` is taken from wherever else it was; where `view` is not open, `next` opens as
 * `open` places it.
 */
export function swap(state: Dock, view: string, next: string): Dock {
  if (view === next) return activate(state, view);
  if (!groupOf(state.root, view)) return open(state, next);
  const elsewhere = groupOf(state.root, next);
  const root = elsewhere ? eachGroup(state.root, (one) => without(one, next)) : state.root;
  const holder = groupOf(root, view)!;
  const swapped = eachGroup(root, (one) => {
    if (one.id !== holder.id) return one;
    const tabs = one.tabs.map((tab) => (tab === view ? next : tab));
    const shown = (one.shown ?? []).filter((tab) => tab !== view);
    return remembering({ ...one, tabs, active: one.active === view ? next : one.active }, shown);
  });
  return withClosed({ ...state, root: tidy(swapped) }, state.closed.filter(one => one.view !== next));
}

/** Shows the group holding a view without changing the tab chosen in it. */
export function unfolded(state: Dock, view: string): Dock {
  const holder = groupOf(state.root, view);
  return holder?.folded ? fold(state, holder.id, false) : state;
}

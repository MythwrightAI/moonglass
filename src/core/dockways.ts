// Where each group of the dock is drawn (decisions 0218 and 0220): the way to it from the root, `0` for a split's first
// part and `1` for its second, or, in a part put away for want of room, the split it is put away from and the way from that
// part. A group whose way is the same stands where it was; one whose way changed has to be moved there. And which of a
// group's views are drawn: all of them while it is in sight, and hidden, those it has drawn before.

import type { DockNode, Group, Split } from './dock.ts';

export interface Drawn {
  /** The group's id, told apart where a layout says one id twice. */
  key: string;
  group: Group;
  way: string;
  /** The split whose part, put away for want of room, holds the group; none for one in the dock's tree. */
  away?: string;
}

/** The dock's groups, those of a part put away for want of room (`away`, by its split's id) with that split said. */
export function drawnGroups(root: DockNode, away: ReadonlyMap<string, 'first' | 'second'>): Drawn[] {
  const drawn: Drawn[] = [];
  const seen = new Map<string, number>();
  const walk = (node: DockNode, way: string, put?: string): void => {
    if (node.kind === 'group') {
      const before = seen.get(node.id) ?? 0;
      seen.set(node.id, before + 1);
      drawn.push({ key: before ? `${node.id} ${before}` : node.id, group: node, way, ...(put === undefined ? {} : { away: put }) });
      return;
    }
    const part = (at: keyof Pick<Split, 'first' | 'second'>, step: string) => (away.get(node.id) === at ? walk(node[at], '', node.id) : walk(node[at], way + step, put));
    part('first', '0');
    part('second', '1');
  };
  walk(root, '');
  return drawn;
}

/**
 * The views of a group to draw. In sight, all of them. Hidden (folded, or put away), those drawn `before` that are still
 * in it and that the app does not have taken down (`drops`): nothing is built before it is first seen.
 */
export function builtViews(tabs: readonly string[], before: ReadonlySet<string>, seen: boolean, drops: (view: string) => boolean): Set<string> {
  return new Set(seen ? tabs : tabs.filter((view) => before.has(view) && !drops(view)));
}

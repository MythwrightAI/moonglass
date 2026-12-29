// Where each group of the dock is drawn (decision 0218): the way to it from the root, `0` for a split's first part and `1`
// for its second. A group whose way is the same stands in the same element; one whose way changed has to be moved there.

import type { DockNode, Group, Split } from './dock.ts';

export interface Drawn {
  /** The group's id, told apart where a layout says one id twice. */
  key: string;
  group: Group;
  way: string;
}

/** The groups drawn in the dock's own tree: none of a part put away for want of room (`away`, by its split's id). */
export function drawnGroups(root: DockNode, away: ReadonlyMap<string, 'first' | 'second'>): Drawn[] {
  const drawn: Drawn[] = [];
  const seen = new Map<string, number>();
  const walk = (node: DockNode, way: string): void => {
    if (node.kind === 'group') {
      const before = seen.get(node.id) ?? 0;
      seen.set(node.id, before + 1);
      drawn.push({ key: before ? `${node.id} ${before}` : node.id, group: node, way });
      return;
    }
    const part = (at: keyof Pick<Split, 'first' | 'second'>, step: string) => away.get(node.id) !== at && walk(node[at], way + step);
    part('first', '0');
    part('second', '1');
  };
  walk(root, '');
  return drawn;
}

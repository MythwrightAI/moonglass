// The demo's Pages (decision 0044): the body line's pages as an outline kept in memory, rearranged as a server would
// let them be (the Handbook stays first), each with whether it is shown on the line's screens and a mark.

import type { OutlineColumn, OutlineNode, OutlineSource } from '../src/core/outline.ts';
import { moved, nodeOf, placeOf } from '../src/core/outline.ts';

function firstPages(): OutlineNode[] {
  const page = (id: string, name: string, children?: OutlineNode[], values?: Record<string, boolean | string>): OutlineNode => ({ id, name, kind: children ? 'group' : 'station', children, values });
  return [
    page('handbook', 'Handbook', [page('safety', 'Safety', undefined, { shown: true }), page('shifts', 'Shifts')]),
    page('stations', 'Stations', [page('frame', 'Frame', undefined, { shown: true }), page('drivetrain', 'Drivetrain'), page('body', 'Body', undefined, { flag: '!' }), page('paint', 'Paint'), page('wheels', 'Wheels')]),
    page('suppliers', 'Suppliers', [page('northgate', 'Northgate Metals'), page('kestrel', 'Kestrel Drives')]),
    page('changes', 'Changes this week'),
  ];
}

const COLUMNS: OutlineColumn[] = [
  { id: 'shown', name: 'Shown on the line', kind: 'toggle' },
  { id: 'flag', name: 'Flag', kind: 'mark', marks: ['', '!', '?'] },
];

/** The pages, refusing to move anything above the Handbook. */
export function pagesSource(): OutlineSource & { reset(): void } {
  let nodes = firstPages();
  const heard = new Set<() => void>();
  const tell = () => heard.forEach((one) => one());
  return {
    nodes: () => nodes,
    columns: COLUMNS,
    move(id, parent, index) {
      if (id === 'handbook' || (parent === null && index === 0)) return 'The Handbook stays first: put it elsewhere in another way.';
      if (!placeOf(nodes, id)) return 'That page is gone.';
      nodes = moved(nodes, id, parent, index);
      tell();
    },
    set(id, column, value) {
      const change = (list: OutlineNode[]): OutlineNode[] => list.map((one) => (one.id === id ? { ...one, values: { ...one.values, [column]: value } } : one.children ? { ...one, children: change(one.children) } : one));
      if (!nodeOf(nodes, id)) return 'That page is gone.';
      nodes = change(nodes);
      tell();
    },
    listen(one) {
      heard.add(one);
      return () => void heard.delete(one);
    },
    reset() {
      nodes = firstPages();
      tell();
    },
  };
}

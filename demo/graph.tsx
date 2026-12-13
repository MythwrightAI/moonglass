// The demo's Graph (decision 0032): the factory's stations, the parts each uses, who supplies them and the cars at each
// station, as things and links through a `GraphSource`, the same each time. A thing opened says so in a toast.

import type { GraphLink, GraphNode, GraphSource } from '../src/core/graph.ts';
import type { MoonGlass } from '../src/core/app.ts';
import { GraphCanvas } from '../src/preact/index.ts';

const STATIONS = ['Frame', 'Drivetrain', 'Body', 'Paint', 'Wheels'] as const;
const PARTS: Record<(typeof STATIONS)[number], string[]> = {
  Frame: ['Ladder rail', 'Cross member', 'Floor pan', 'Subframe'],
  Drivetrain: ['Motor unit', 'Gearbox', 'Half shaft', 'Battery module', 'Inverter'],
  Body: ['Door, left', 'Door, right', 'Bonnet', 'Roof panel', 'Tailgate', 'Wing'],
  Paint: ['Primer', 'Base coat, red', 'Base coat, blue', 'Base coat, gold', 'Clear coat'],
  Wheels: ['Rim 18"', 'Rim 19"', 'Tyre, summer', 'Tyre, winter', 'Wheel nut set'],
};
const SUPPLIERS = ['Northgate Metals', 'Kestrel Drives', 'Arc & Panel', 'Lumen Coatings', 'Roundhouse Wheels', 'Ferro Works'];
/** Which suppliers each station buys from, in order: a part goes to the first, every third to the second. */
const BUYS: Record<(typeof STATIONS)[number], number[]> = { Frame: [0, 5], Drivetrain: [1, 5], Body: [2, 0], Paint: [3, 2], Wheels: [4, 1] };

/** The supply graph: 5 stations, 25 parts, 6 suppliers and 30 cars, linked the same way every time. */
export function supplyGraph(): GraphSource {
  const nodes: GraphNode[] = [];
  const links: GraphLink[] = [];
  SUPPLIERS.forEach((name, i) => nodes.push({ id: `supplier-${i}`, label: name, kind: 'supplier' }));
  STATIONS.forEach((station) => {
    nodes.push({ id: `station-${station}`, label: station, kind: 'station' });
    PARTS[station].forEach((part, i) => {
      const id = `part-${part}`;
      nodes.push({ id, label: part, kind: 'part' });
      links.push({ from: id, to: `station-${station}` });
      links.push({ from: id, to: `supplier-${BUYS[station][i % 3 === 2 ? 1 : 0]}` });
    });
  });
  for (let i = 0; i < 30; i += 1) {
    const id = `VF-${String(1000 + i).padStart(5, '0')}`;
    nodes.push({ id, label: id, kind: 'car' });
    links.push({ from: id, to: `station-${STATIONS[(i * 3) % STATIONS.length]}` });
  }
  return { nodes: () => nodes, links: () => links };
}

/** The Graph view: what is opened is said in a toast. */
export function SupplyGraph({ app, source }: { app: MoonGlass; source: GraphSource }) {
  return <GraphCanvas app={app} source={source} label="Supply" onOpen={(node) => app.toasts.add(`${node.label}: a ${node.kind ?? 'thing'}`)} />;
}

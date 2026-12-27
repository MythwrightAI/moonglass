// The demo's tables, made up and the same every time: each row is worked out from its number when it is read, so
// 10,000 rows cost nothing until they are in sight.

import type { Row, TableSource } from '../src/core/windowed.ts';

const hash = (n: number, salt: number) => {
  const s = Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const pick = <T,>(list: readonly T[], n: number, salt: number): T => list[Math.floor(hash(n, salt) * list.length)]!;

const STATIONS = ['Frame', 'Drivetrain', 'Body', 'Paint', 'Wheels'] as const;
const PARTS: Record<(typeof STATIONS)[number], string[]> = {
  Frame: ['Ladder rail', 'Cross member', 'Floor pan', 'Subframe'],
  Drivetrain: ['Motor unit', 'Gearbox', 'Half shaft', 'Battery module', 'Inverter'],
  Body: ['Door, left', 'Door, right', 'Bonnet', 'Roof panel', 'Tailgate', 'Wing'],
  Paint: ['Primer', 'Base coat, red', 'Base coat, blue', 'Base coat, gold', 'Clear coat'],
  Wheels: ['Rim 18"', 'Rim 19"', 'Tyre, summer', 'Tyre, winter', 'Wheel nut set'],
};
const SUPPLIERS = ['Northgate Metals', 'Kestrel Drives', 'Arc & Panel', 'Lumen Coatings', 'Roundhouse Wheels', 'Ferro Works'];

export const stations: TableSource = {
  fields: [
    { id: 'time', name: 'Time', width: 96 },
    { id: 'station', name: 'Station', width: 110 },
    { id: 'part', name: 'Part', width: 150 },
    { id: 'car', name: 'Car', width: 90 },
    { id: 'qty', name: 'Qty', width: 60, kind: 'number' },
    { id: 'cost', name: 'Cost', width: 90, kind: 'number' },
    { id: 'supplier', name: 'Supplier', width: 160 },
  ],
  count: () => 10_000,
  read(from, to) {
    const rows: Row[] = [];
    for (let n = from; n < to; n++) {
      const station = STATIONS[n % STATIONS.length]!;
      const seconds = 6 * 3600 + n * 7;
      const qty = 1 + Math.floor(hash(n, 3) * 4);
      rows.push({
        time: `${String(Math.floor(seconds / 3600) % 24).padStart(2, '0')}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`,
        station,
        part: pick(PARTS[station], n, 1),
        car: `VF-${String(1000 + Math.floor(n / STATIONS.length)).padStart(5, '0')}`,
        qty,
        cost: (qty * (20 + hash(n, 4) * 480)).toFixed(2),
        supplier: pick(SUPPLIERS, n, 5),
      });
    }
    return rows;
  },
};

const MODELS = ['Coupe GT', 'Hatch E', 'Estate', 'Roadster', 'Van L2'];
const STATES = ['Queued', 'On the line', 'Painting', 'Testing', 'Shipped'];
export const DEALERS = ['Oslo', 'Lyon', 'Leeds', 'Porto', 'Graz', 'Turku', 'Bilbao'];

// What has been changed of the orders (a state set by a row action), over what each row is worked out to be.
const changedOrders = new Map<number, Row>();
const ordersHeard = new Set<() => void>();

/** Sets fields of the orders at `at` (places in the source), and tells the tables showing them. */
export function changeOrders(at: readonly number[], change: Row): void {
  for (const one of at) changedOrders.set(one, { ...(changedOrders.get(one) ?? {}), ...change });
  ordersHeard.forEach((one) => one());
}

export const orders: TableSource = {
  fields: [
    { id: 'order', name: 'Order', width: 100 },
    { id: 'model', name: 'Model', width: 110 },
    { id: 'colour', name: 'Colour', width: 90 },
    { id: 'state', name: 'State', width: 110, options: [...STATES, 'On hold'] },
    { id: 'dealer', name: 'Dealer', width: 100 },
    { id: 'due', name: 'Due', width: 100, kind: 'date' },
  ],
  count: () => 2_400,
  read(from, to) {
    const rows: Row[] = [];
    for (let n = from; n < to; n++) {
      const day = 1 + Math.floor(n / 80);
      rows.push({
        order: `SO-${String(52000 + n)}`,
        model: pick(MODELS, n, 7),
        colour: pick(['Red', 'Blue', 'Gold', 'Teal', 'Violet', 'White', 'Orange', 'Night'], n, 8),
        state: STATES[Math.min(4, Math.floor(hash(n, 9) * 2 + (n < 600 ? 3 : n < 1400 ? 1.5 : 0)))]!,
        dealer: pick(DEALERS, n, 10),
        due: `2027-${String(1 + (Math.floor(day / 28) % 12)).padStart(2, '0')}-${String(1 + (day % 28)).padStart(2, '0')}`,
        ...changedOrders.get(n),
      });
    }
    return rows;
  },
  listen(heard) {
    ordersHeard.add(heard);
    return () => void ordersHeard.delete(heard);
  },
};

/** The ledger: a million entries, fetched a page at a time from a server that takes a moment (made up here). */
export function ledgerRows(from: number, to: number): Row[] {
  const rows: Row[] = [];
  for (let n = from; n < to; n++) {
    rows.push({ entry: `L-${String(n + 1).padStart(7, '0')}`, part: pick(Object.values(PARTS).flat(), n, 21), supplier: pick(SUPPLIERS, n, 22), qty: 1 + Math.floor(hash(n, 23) * 40), cost: Math.round(hash(n, 24) * 90000) / 100 });
  }
  return rows;
}

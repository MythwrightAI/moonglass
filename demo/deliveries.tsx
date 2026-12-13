// The demo's Deliveries (decision 0063): cars handed to dealers at a time of day, on a week's calendar by their slot,
// a day's, a month's, or a table. A delivery is moved by a drag or by Alt and the arrows; the yard refuses a Sunday in
// a sentence, as a server would. Alt+V opens it.

import type { MoonGlass } from '../src/core/app.ts';
import type { View } from '../src/core/views.ts';
import type { Row, TableSource } from '../src/core/windowed.ts';
import { TableViews } from '../src/preact/index.ts';
import { DEALERS } from './data.ts';

const MODELS = ['Coupe GT', 'Van L2', 'Estate', 'Hatch E', 'Roadster'];
const COUNT = 120;
const moved = new Map<number, string>();
const heard = new Set<() => void>();

/** Where delivery `n` is first: a working day of January 2027, from eight to five on the quarter hour. */
function slotOf(n: number): string {
  const day = 4 + ((n * 7) % 26);
  const weekday = new Date(Date.UTC(2027, 0, day)).getUTCDay();
  const date = weekday === 0 ? day + 1 : day;
  // Every fourth at nine, so a day has deliveries at once, side by side.
  const minutes = n % 4 === 0 ? 9 * 60 : 8 * 60 + ((n * 53) % 36) * 15;
  return `2027-01-${String(date).padStart(2, '0')}T${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export const deliveries: TableSource = {
  fields: [
    { id: 'car', name: 'Car', width: 110 },
    { id: 'model', name: 'Model', width: 110 },
    { id: 'dealer', name: 'Dealer', width: 100 },
    { id: 'slot', name: 'Slot', width: 150, kind: 'date', editable: true },
  ],
  count: () => COUNT,
  read(from, to) {
    const rows: Row[] = [];
    for (let n = from; n < Math.min(to, COUNT); n++) {
      // A few on the same day stand at once, side by side; a few have only a day.
      rows.push({ car: `VF-${String(1200 + n)}`, model: MODELS[n % MODELS.length]!, dealer: DEALERS[(n * 3) % DEALERS.length]!, slot: moved.get(n) ?? (n % 17 === 5 ? slotOf(n).slice(0, 10) : slotOf(n)) });
    }
    return rows;
  },
  change(index, field, value) {
    if (field !== 'slot' || typeof value !== 'string') return 'Only a delivery’s slot is changed here.';
    if (new Date(`${value.slice(0, 10)}T00:00:00Z`).getUTCDay() === 0) return 'The yard is shut on Sundays: choose another day.';
    moved.set(index, value);
    heard.forEach((one) => one());
    return true;
  },
  listen(one) {
    heard.add(one);
    return () => void heard.delete(one);
  },
};

const VIEWS: View[] = [
  { id: 'week', name: 'Week', shared: false, layout: 'calendar', date: 'slot', title: 'car', span: 'week', colours: [{ colour: 'teal', rule: { field: 'model', op: 'is', value: 'Van L2' } }] },
  { id: 'all', name: 'All', shared: false },
];

/** Registers the Deliveries. */
export function addDeliveries(app: MoonGlass): void {
  const today = new URLSearchParams(location.search).get('today') ?? '2027-01-12';
  app.views.add({
    id: 'deliveries',
    title: 'Deliveries',
    glyph: 'orders',
    home: 'main',
    body: { kind: 'custom', component: () => <TableViews app={app} source={deliveries} label="Deliveries" views={VIEWS} today={today} onOpen={(row) => app.toasts.add(`${row.car}: ${row.dealer}, ${row.slot}`)} /> },
  });
}

// The demo's Coloured orders (from the palette): colours by a rule, as the classic client has them (moonglass-218). Over, a view
// whose own rules colour one cell (a stage that is paid, a total over 100) and a whole row (an order returned), as a table,
// cards, a list and a month; under, the same orders coloured by the app's own answer, with no rules of the view's.

import { useMemo } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { ColourRule, Tint, View } from '../src/preact/index.ts';
import type { Row, TableSource } from '../src/core/windowed.ts';
import { TableViews } from '../src/preact/index.ts';

const ORDERS: Row[] = [
  { title: 'Order 1001', stage: 'new', due: '2026-12-20', total: 42 },
  { title: 'Order 1002', stage: 'paid', due: '2026-12-19', total: 18.5 },
  { title: 'Order 1003', stage: 'sent', due: '2026-12-12', total: 240 },
  { title: 'Order 1004', stage: 'returned', due: '2026-12-01', total: 120 },
  { title: 'Order 1005', stage: 'paid', due: '2026-12-28', total: 77 },
  { title: 'Order 1006', stage: 'new', due: '2026-12-30', total: 9.9 },
];
const RULES: ColourRule[] = [
  { rule: { field: 'stage', op: 'is', value: 'paid' }, colour: 'green', on: 'cell' },
  { rule: { field: 'total', op: '>', value: '100' }, colour: 'green', on: 'cell' },
  { rule: { field: 'stage', op: 'is', value: 'returned' }, colour: 'red' },
];
const VIEWS: View[] = [
  { id: 'table', name: 'Table', shared: false, colours: RULES },
  { id: 'cards', name: 'Cards', shared: false, layout: 'gallery', colours: RULES },
  { id: 'list', name: 'List', shared: false, layout: 'list', colours: RULES },
  { id: 'month', name: 'Month', shared: false, layout: 'calendar', date: 'due', colours: RULES },
];
const PLAIN: View[] = VIEWS.map(({ colours: _rules, ...one }) => one);

/** The app's own: an order not yet paid by the 20th blue, a small total yellow. */
const tint: Tint = (row, field) => {
  if (!field) return row.stage === 'new' && String(row.due) <= '2026-12-20' ? 'blue' : null;
  return field.id === 'total' && Number(row.total) < 20 ? 'yellow' : null;
};

function Coloured({ app }: { app: MoonGlass }) {
  const source = useMemo<TableSource>(
    () => ({
      fields: [
        { id: 'title', name: 'Title' },
        { id: 'stage', name: 'Stage', kind: 'choice', options: ['new', 'paid', 'sent', 'returned'] },
        { id: 'due', name: 'Due', kind: 'date', dayAs: 'words' },
        { id: 'total', name: 'Total', kind: 'number' },
      ],
      count: () => ORDERS.length,
      read: (from, to) => ORDERS.slice(from, to),
    }),
    [],
  );
  return (
    <div class="demo-coloured">
      <div data-part="rules">
        <TableViews app={app} source={source} label="Orders by rules" rowKey={(row) => String(row.title)} bar="icons" views={VIEWS} today="2026-12-18" table={{ look: 'grid' }} />
      </div>
      <div data-part="app">
        <TableViews app={app} source={source} label="Orders by the app" rowKey={(row) => String(row.title)} bar="icons" views={PLAIN} today="2026-12-18" table={{ look: 'grid' }} tint={tint} />
      </div>
    </div>
  );
}

export function addColours(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.coloured-orders', name: 'Open view: Coloured orders', paletteOnly: true, run: () => app.openView('coloured-orders') });
  app.views.add({ id: 'coloured-orders', title: 'Coloured orders', glyph: 'table', home: 'main', body: { kind: 'custom', component: () => <Coloured app={app} /> } });
}

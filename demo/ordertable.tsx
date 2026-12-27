// The demo's Order table (from the palette): a table as the classic client draws it (moonglass-209). Its title the widest
// column and one too long for it cut with three dots, a stage a coloured tag in the cells, in its list and in the row opened
// beside it, days in words, totals in the words' letters from the left; a column put in at the left or the right of another
// from its menu.

import { TableViews } from './pageviews.tsx';
import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Cell, Field, Row, TableSource } from '../src/core/windowed.ts';
import { Inspector, PageHead } from '../src/preact/index.ts';

const STAGES = ['new', 'paid', 'sent', 'returned'];
const FIRST: Row[] = [
  { title: 'Order 1001, a present wrapped for a customer who wrote a long reason why it should come early', stage: 'new', due: '2026-12-20', total: 42 },
  { title: 'Order 1002', stage: 'paid', due: '2026-12-19', total: 18.5 },
  { title: 'Order 1003', stage: 'sent', due: '2026-12-12', total: 240 },
  { title: 'Order 1004', stage: 'returned', due: '2026-12-01', total: 12 },
  { title: 'Order 1005', stage: 'paid', due: '2026-12-28', total: 77 },
  { title: 'Order 1006', stage: 'new', due: null, total: 9.9 },
];
const VIEWS = [{ id: 'all', name: 'All', shared: false }, { id: 'paid', name: 'Paid', shared: false, filter: { join: 'all' as const, rules: [{ field: 'stage', op: 'is' as const, value: 'paid' }] } }];

function OrderTable({ app }: { app: MoonGlass }) {
  const [rows, setRows] = useState(FIRST);
  const [more, setMore] = useState<Field[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const write = (index: number, field: string, value: Cell) => setRows((now) => now.map((one, at) => (at === index ? { ...one, [field]: value } : one)));
  const source = useMemo<TableSource>(
    () => ({
      fields: [
        { id: 'title', name: 'Title' },
        { id: 'stage', name: 'Stage', kind: 'choice', options: STAGES, editable: true },
        { id: 'due', name: 'Due', kind: 'date', dayAs: 'words' },
        { id: 'total', name: 'Total', kind: 'number', editable: true },
        ...more,
      ],
      count: () => rows.length,
      read: (from, to) => rows.slice(from, to),
      change: (index, field, value) => write(index, field, value),
    }),
    [rows, more],
  );
  const shown = open === null ? null : rows[open];
  return (
    <div class="demo-ordertable">
      <PageHead look="compact" title="Orders" said="6 orders" where={[{ title: 'shop' }, { title: 'Orders' }]}>
        <TableViews
          sortsMany
          app={app}
          source={source}
          label="Orders kept"
          rowKey={(row) => String(row.title)}
          bar="icons"
          views={VIEWS}
          table={{ look: 'grid', openButton: 'Open', foot: { adding: 'New order', count: '6 orders', onAdd: () => void app.toasts.add('A new order') }, onAddField: () => app.toasts.add('A new field') }}
          onOpen={(row) => setOpen(rows.findIndex((one) => one.title === row.title))}
          columnMenu={{
            look: 'column',
            insert: () => {
              const id = `made-${more.length + 1}`;
              setMore([...more, { id, name: `Column ${more.length + 1}` }]);
              return id;
            },
          }}
        />
      </PageHead>
      {shown && (
        <aside class="demo-ordertable-side" aria-label="The order opened">
          <Inspector
            thing={`order-${open}`}
            look="details"
            parts={[
              {
                title: 'Fields',
                fields: [
                  { id: 'stage', label: 'Stage', value: String(shown.stage ?? ''), kind: 'choice', options: STAGES.map((value) => ({ value })) },
                  { id: 'total', label: 'Total', value: String(shown.total ?? ''), fixed: true },
                ],
              },
            ]}
            onChange={(id, value) => write(open!, id, value)}
          />
        </aside>
      )}
    </div>
  );
}

export function addOrderTable(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.order-table', name: 'Open view: Order table', paletteOnly: true, run: () => app.openView('order-table') });
  app.views.add({ id: 'order-table', title: 'Order table', glyph: 'table', home: 'main', body: { kind: 'custom', component: () => <OrderTable app={app} /> } });
}

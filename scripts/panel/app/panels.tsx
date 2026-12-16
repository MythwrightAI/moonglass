// The panels: each reads the work, is drawn again as it changes (`useHeard`), and asks for every change through it.

import type { Row, TableSource } from '__KIT__/src/core/windowed.ts';
import { Field, Plot, TableView, useHeard } from '__KIT__/src/preact/index.ts';
import type { MoonGlass } from '__KIT__/src/core/app.ts';
import { isLow } from './work.ts';
import type { Work } from './work.ts';

/** The work's items as rows a table reads: only those in sight are asked for, so it may be as long as it likes. */
export const rowsOf = (work: Work): TableSource => ({
  fields: [
    { id: 'name', name: 'Item', width: 320, editable: true },
    { id: 'count', name: 'In stock', kind: 'number', width: 100, editable: true },
    { id: 'least', name: 'Least', kind: 'number', width: 80, editable: true },
    { id: 'says', name: '', width: 80 },
  ],
  count: () => work.items.length,
  read: (from, to) => work.items.slice(from, to).map((one): Row => ({ id: one.id, name: one.name, count: one.count, least: one.least, says: isLow(one) ? 'Low' : '' })),
  listen: work.listen,
  // Yes is nothing; a sentence is why not, said in the cell.
  change: (index, field, value) => {
    if (field !== 'name' && !(Number(value) >= 0)) return 'A number, 0 or more.';
    work.set(work.items[index]!.id, { [field]: field === 'name' ? String(value ?? '') : Number(value) });
  },
});

export function Items({ app, work, rows }: { app: MoonGlass; work: Work; rows: TableSource }) {
  useHeard(work.listen);
  if (!work.items.length) return <p class="__name__-none">Nothing is in stock yet. Alt+N adds an item.</p>;
  const at = work.items.findIndex((one) => one.id === work.chosen);
  // `rowMenu` is the menu main.tsx adds: a right click, or the button at a row's end.
  return <TableView app={app} source={rows} label="Items" chosen={at < 0 ? null : at} onChoose={(index) => work.choose(work.items[index]?.id ?? null)} rowKey={(row) => String(row.id)} rowMenu="item" rowMenuContext={(row) => String(row.id)} />;
}

export function OneItem({ work }: { work: Work }) {
  useHeard(work.listen);
  const { one } = work;
  if (!one) return <p class="__name__-none">Choose an item to see it here.</p>;
  return (
    <div class="__name__-one" key={one.id}>
      <Field label="Item">
        <input class="mg-input" value={one.name} onChange={(event) => work.set(one.id, { name: event.currentTarget.value }, 'Rename an item')} />
      </Field>
      <Field label="In stock" problem={isLow(one) ? `Low: ${one.least} is the least.` : undefined}>
        <input class="mg-input" type="number" min={0} value={one.count} onChange={(event) => work.set(one.id, { count: Math.max(0, Math.round(event.currentTarget.valueAsNumber || 0)) }, 'Count an item')} />
      </Field>
    </div>
  );
}

export function Levels({ work }: { work: Work }) {
  useHeard(work.listen);
  if (!work.items.length) return <p class="__name__-none">Nothing is in stock yet.</p>;
  return (
    <div class="__name__-levels">
      <Plot title="In stock, and the least there should be" kind="bars" width="fill" height="fill" labels={work.items.map((one) => one.name)} series={[{ name: 'In stock', values: work.items.map((one) => one.count) }, { name: 'Least', values: work.items.map((one) => one.least) }]} />
    </div>
  );
}

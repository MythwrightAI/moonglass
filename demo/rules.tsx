// The demo's Rules (from the palette): which orders a table keeps, as rules of three boxes joined by and or by or, in
// groups (gap 105), as Mythwright's filter builder draws them for a table filled from telemetry and an automation's If.
// The rules are kept as the builder hands them back, and the orders they keep are counted and listed under them, newest
// first by their Created, a column of times (gap 109) shown as how long ago and sorted by the moment.

import { TableViews } from './pageviews.tsx';
import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { RuleClause, RuleJoin, ThreeBoxes } from '../src/core/rulegroups.ts';
import type { TableSource } from '../src/core/windowed.ts';
import { FilterBuilder, RuleBoxes, rulesHold } from '../src/preact/index.ts';
import type { RuleOp } from '../src/preact/index.ts';

const STATIONS = ['Frame', 'Drivetrain', 'Body', 'Paint', 'Wheels'];
const SUPPLIERS = ['Northgate Metals', 'Kestrel Drives', 'Roundhouse Wheels'];
/** How long before the page was opened each order was made, in minutes: its words sort otherwise than its moments. */
const AGO = [5, 12, 125, 4320, 40, 1500, 9, 300, 2900, 20, 61, 7000];
const OPENED = Date.now();
export const ORDERS = Array.from({ length: 24 }, (_, at) => ({ station: STATIONS[at % 5]!, supplier: SUPPLIERS[at % 3]!, qty: String(1 + ((at * 7) % 6)), note: at % 4 === 0 ? '' : `batch ${at}`, created: OPENED - (AGO[at % 12]! + at) * 60_000 }));
type Order = (typeof ORDERS)[number];

const FIELDS = [
  { value: 'station', label: 'Station' },
  { value: 'supplier', label: 'Supplier' },
  { value: 'qty', label: 'Quantity' },
  { value: 'note', label: 'Note' },
];

const OPS: RuleOp[] = [
  { id: 'is', said: 'is' },
  { id: 'not', said: 'is not' },
  { id: 'has', said: 'contains' },
  { id: 'more', said: 'is more than' },
  { id: 'empty', said: 'is empty', value: 'none' },
];

/** Whether an order meets a rule; a rule with nothing typed in its value holds nothing back. */
function meets(order: Order, rule: ThreeBoxes): boolean | null {
  const field = String(order[rule.field as keyof Order] ?? '');
  if (rule.op === 'empty') return field === '';
  if (!rule.value.trim()) return null;
  const value = rule.value.trim().toLowerCase();
  if (rule.op === 'is') return field.toLowerCase() === value;
  if (rule.op === 'not') return field.toLowerCase() !== value;
  if (rule.op === 'has') return field.toLowerCase().includes(value);
  return Number(field) > Number(value);
}

export const FIRST_RULES: RuleClause<ThreeBoxes>[] = [
  { field: 'station', op: 'not', value: 'Paint' },
  { any: [{ field: 'supplier', op: 'is', value: 'Kestrel Drives' }, { field: 'qty', op: 'more', value: '4' }] },
];

function Rules({ app }: { app: MoonGlass }) {
  const [join, setJoin] = useState<RuleJoin>('all');
  const [parts, setParts] = useState(FIRST_RULES);
  const keeping = ORDERS.filter((order) => rulesHold(parts, (rule) => meets(order, rule), join));
  const kept = keeping.length;
  const source = useMemo<TableSource>(
    () => ({
      fields: [
        { id: 'station', name: 'Station', width: 140 },
        { id: 'supplier', name: 'Supplier', width: 180 },
        { id: 'qty', name: 'Quantity', width: 100, kind: 'number' },
        { id: 'created', name: 'Created', width: 120, kind: 'time' },
      ],
      count: () => keeping.length,
      stands: () => 'here',
      read: (from, to) => keeping.slice(from, to).map((one) => ({ station: one.station, supplier: one.supplier, qty: Number(one.qty), created: one.created })),
    }),
    [JSON.stringify(keeping)],
  );
  return (
    <div class="demo-rules">
      <h3>Keep the orders where</h3>
      <FilterBuilder<ThreeBoxes>
        join={join}
        parts={parts}
        none="Every order that comes"
        fresh={() => ({ field: 'station', op: 'is', value: '' })}
        rule={(rule, change, at) => <RuleBoxes rule={rule} fields={FIELDS} ops={OPS} at={at} onChange={change} wrong={rule.op === 'more' && rule.value.trim() && !Number.isFinite(Number(rule.value)) ? 'Is more than takes a number: write one, as 4.' : null} />}
        onChange={(nextJoin, next) => {
          setJoin(nextJoin);
          setParts(next);
        }}
      />
      <p class="demo-rules-kept" data-kept={kept}>
        {kept} of {ORDERS.length} orders kept
      </p>
      <div class="demo-rules-table">
        <TableViews key={`${join}:${JSON.stringify(parts)}`} app={app} source={source} label="Orders kept" table="grid" views={[{ id: 'newest', name: 'Newest first', shared: true, sorts: [{ field: 'created', dir: 'down' }] }]} />
      </div>
    </div>
  );
}

/** Registers the Rules, opened from the palette. */
export function addRules(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.rules', name: 'Open view: Rules', paletteOnly: true, run: () => app.openView('rules') });
  app.views.add({ id: 'rules', title: 'Rules', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <Rules app={app} /> } });
}

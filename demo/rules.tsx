// The demo's Rules (from the palette): which orders a table keeps, as rules of three boxes joined by and or by or, in
// groups (gap 105), as Mythwright's filter builder draws them for a table filled from telemetry and an automation's If.
// The rules are kept as the builder hands them back, and the orders they keep are counted under them.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { RuleClause, RuleJoin, ThreeBoxes } from '../src/core/rulegroups.ts';
import { FilterBuilder, RuleBoxes, rulesHold } from '../src/preact/index.ts';
import type { RuleOp } from '../src/preact/index.ts';

const STATIONS = ['Frame', 'Drivetrain', 'Body', 'Paint', 'Wheels'];
const SUPPLIERS = ['Northgate Metals', 'Kestrel Drives', 'Roundhouse Wheels'];
export const ORDERS = Array.from({ length: 24 }, (_, at) => ({ station: STATIONS[at % 5]!, supplier: SUPPLIERS[at % 3]!, qty: String(1 + ((at * 7) % 6)), note: at % 4 === 0 ? '' : `batch ${at}` }));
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
  const field = order[rule.field as keyof Order] ?? '';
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

function Rules() {
  const [join, setJoin] = useState<RuleJoin>('all');
  const [parts, setParts] = useState(FIRST_RULES);
  const kept = ORDERS.filter((order) => rulesHold(parts, (rule) => meets(order, rule), join)).length;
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
    </div>
  );
}

/** Registers the Rules, opened from the palette. */
export function addRules(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.rules', name: 'Open view: Rules', paletteOnly: true, run: () => app.openView('rules') });
  app.views.add({ id: 'rules', title: 'Rules', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <Rules /> } });
}

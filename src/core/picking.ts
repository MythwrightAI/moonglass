// Rows chosen in a table (decision 0034), pure: a click picks one row, Ctrl or Cmd and a click toggles one, Shift and a
// click picks the range from the last row picked; Shift and the arrows stretch the range from the row the keys are on,
// Shift+Space toggles it, Ctrl+A picks every row, Esc lets them go. A row that is not a row (a band's heading) is never
// picked. What an app may do with the rows picked is a `RowAction`, registered on the app (`app.rowActions`), and
// offered in the bar the table shows while rows are picked.

import type { Named } from './registry.ts';
import type { Answer, Row } from './windowed.ts';

export interface Picked {
  rows: ReadonlySet<number>;
  /** Where a range with Shift begins: the row last picked or toggled by itself. */
  anchor: number | null;
}

export const NOTHING_PICKED: Picked = { rows: new Set(), anchor: null };

/** Every row from `a` to `b`, either way round, that may be picked. */
export function rangeOf(a: number, b: number, pickable: (index: number) => boolean = () => true): number[] {
  const [from, to] = a <= b ? [a, b] : [b, a];
  const out: number[] = [];
  for (let i = from; i <= to; i += 1) if (pickable(i)) out.push(i);
  return out;
}

/**
 * A click on a row, as a person picks: `only` picks it alone, `toggle` adds or takes it away (Ctrl or Cmd), `range`
 * picks every row from the anchor to it (Shift), keeping what Ctrl had picked besides.
 */
export function pickClick(was: Picked, index: number, how: 'only' | 'toggle' | 'range', pickable: (index: number) => boolean = () => true): Picked {
  if (!pickable(index)) return was;
  if (how === 'only') return { rows: new Set([index]), anchor: index };
  if (how === 'toggle') {
    const rows = new Set(was.rows);
    if (rows.has(index)) rows.delete(index);
    else rows.add(index);
    return { rows, anchor: index };
  }
  const anchor = was.anchor ?? index;
  return { rows: new Set([...was.rows, ...rangeOf(anchor, index, pickable)]), anchor };
}

/** Shift and an arrow: the range from the anchor (the row the keys were on, if none) to the row they go to. */
export function pickStretch(was: Picked, from: number, to: number, pickable: (index: number) => boolean = () => true): Picked {
  const anchor = was.anchor ?? from;
  return { rows: new Set(rangeOf(anchor, to, pickable)), anchor };
}

/** Every row that may be picked. */
export function pickAll(count: number, pickable: (index: number) => boolean = () => true): Picked {
  return { rows: new Set(rangeOf(0, count - 1, pickable)), anchor: null };
}

/** The rows picked, in order, of those still there. */
export function pickedRows(picked: Picked, count: number): number[] {
  return [...picked.rows].filter((one) => one >= 0 && one < count).sort((a, b) => a - b);
}

/** What the bar says: "1 row chosen", "12 rows chosen". */
export function pickedSaid(n: number): string {
  return `${n.toLocaleString('en')} ${n === 1 ? 'row' : 'rows'} chosen`;
}

/**
 * Something an app does with the rows picked: offered in a table's bar while rows are picked. `run` is given the rows
 * and their places in the source; it answers yes, or no with a sentence, as a table's change does.
 */
export interface RowAction extends Named {
  name: string;
  /** The tables it is offered in, by their label; every table where none is said. */
  tables?: readonly string[];
  /** Drawn as something that cannot be undone. */
  danger?: boolean;
  /** Whether it is offered for these rows; always where none is said. */
  when?(rows: readonly Row[]): boolean;
  run(rows: readonly Row[], at: readonly number[]): Answer | Promise<Answer>;
}

/** The actions offered in table `label` for `rows`, in the order they were registered. */
export function actionsFor(actions: readonly RowAction[], label: string, rows: readonly Row[]): RowAction[] {
  return actions.filter((one) => (!one.tables || one.tables.includes(label)) && (!one.when || one.when(rows)));
}

// Rows chosen in a table (decision 0034), pure: a click picks one row, Ctrl or Cmd and a click toggles one, Shift and a
// click picks the range from the last row picked; Shift and the arrows stretch the range from the row the keys are on,
// Shift+Space toggles it, Ctrl+A picks every row, Esc lets them go. A row that is not a row (a band's heading) is never
// picked. What an app may do with the rows picked is a `RowAction`, registered on the app (`app.rowActions`), and
// offered in the bar the table shows while rows are picked.
//
// Rows come and go while they are chosen (moonglass-207), so a choice is kept with what each row is known by (`keptBy`) and
// put where those rows are now (`placed`) each time it is drawn or acted on: never the rows that came into their places.

import type { Named } from './registry.ts';
import type { Answer, Row, TableSource } from './windowed.ts';

export interface Picked {
  rows: ReadonlySet<number>;
  /** Where a range with Shift begins: the row last picked or toggled by itself. */
  anchor: number | null;
  /** What each row picked, and the anchor, is known by, as the table had them when they were picked. */
  known?: ReadonlyMap<number, string>;
  /** How many rows there were, where they are known by nothing. */
  of?: number;
}

/** What the row at a place is known by now: null for one not come yet, undefined where there is no row of data. */
export type KeyOf = (index: number) => string | null | undefined;

/** What is counted: one, and several (`order`, `orders`). */
export type Called = readonly [string, string];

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

/** How many of the rows that may be picked are: what the box over the rows' boxes says (moonglass-213). */
export function pickedOf(picked: Picked, count: number, pickable: (index: number) => boolean = () => true): 'none' | 'some' | 'all' {
  if (!picked.rows.size) return 'none';
  for (let at = 0; at < count; at += 1) if (pickable(at) && !picked.rows.has(at)) return 'some';
  return 'all';
}

/** A choice just made, kept with what its rows are known by; `was` knows the rows picked before whose page has gone since. */
export function keptBy(next: Picked, count: number, keyOf?: KeyOf, was?: Picked): Picked {
  const { rows, anchor } = next;
  if (!rows.size && anchor === null) return NOTHING_PICKED;
  if (!keyOf) return { rows, anchor, of: count };
  const known = new Map<number, string>();
  for (const at of anchor === null ? rows : [...rows, anchor]) {
    const key = keyOf(at) ?? was?.known?.get(at);
    if (key !== undefined) known.set(at, key);
  }
  return { rows, anchor, known };
}

/**
 * A choice as the rows stand now: each row picked found where it is by what it is known by, one gone no longer picked, and
 * one that cannot be told for rows not come yet let go, never guessed. The choice itself where nothing moved. Rows known by
 * nothing are let go once there are more or fewer of them.
 */
export function placed(picked: Picked, count: number, keyOf?: KeyOf): Picked {
  const { known } = picked;
  if (!known || !keyOf) return picked.of === undefined || picked.of === count ? picked : NOTHING_PICKED;
  const still = [...known].every(([at, key]) => {
    const now = at < count ? keyOf(at) : undefined;
    return now === null || now === key;
  });
  if (still) return picked;
  const wanted = new Set(known.values());
  const found = new Map<string, number>();
  for (let at = 0; at < count && found.size < wanted.size; at += 1) {
    const key = keyOf(at);
    if (typeof key === 'string' && wanted.has(key) && !found.has(key)) found.set(key, at);
  }
  const placeOf = (at: number) => found.get(known.get(at) ?? '') ?? null;
  const rows = new Set([...picked.rows].map(placeOf).filter((at) => at !== null));
  if (!rows.size) return NOTHING_PICKED;
  return { rows, anchor: picked.anchor === null ? null : placeOf(picked.anchor), known: new Map([...found].map(([key, at]) => [at, key])) };
}

/** The rows picked, in order, of those still there. */
export function pickedRows(picked: Picked, count: number): number[] {
  return [...picked.rows].filter((one) => one >= 0 && one < count).sort((a, b) => a - b);
}

/** What the bar says: "1 row chosen", "12 rows chosen", or in the app's word for them ("2 orders chosen"). */
export function pickedSaid(n: number, called: Called = ['row', 'rows']): string {
  return `${n.toLocaleString('en')} ${called[n === 1 ? 0 : 1]} chosen`;
}

/**
 * Something an app does with the rows picked: offered in a table's bar while rows are picked. `run` is given the rows
 * and their places in the source as they are pressed; it answers yes, or no with a sentence, as a table's change does.
 * Where rows may come or go before it is done, act by what the rows are, not by their places.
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

/** Read the selected rows again at the time an action is requested. */
export function bulkRows(source: TableSource, at: number[]): Row[] {
  return at.map((index): Row => source.read(index, index + 1)[0] ?? {});
}

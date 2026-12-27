// A table's views (decision 0031), pure: a view is what a person sees of a table, as data (a filter of rules joined
// by all or any and nested, sorts, a column to group by, columns hidden and their order), private or shared; a change
// to a shared view is a person's own draft until they save it for everyone. The rows a view shows (filtered, searched,
// sorted, grouped into bands) and a table source that shows them, so the windowed table draws a view as it draws any
// source. The binding (`src/preact/views.tsx`) draws the views' tabs, the chips and the draft bar.

import type { RelativeDay } from './filterdays.ts';
import { comparisons } from './filterdays.ts';
import { shownCell } from './cells.ts';
import type { Span } from './calendar.ts';
import type { ColourRule, ViewLayout } from './layouts.ts';
import { cellColourOf, colourOf } from './layouts.ts';
import type { Total } from './totals.ts';
import type { Cell, Field, Row, TableSource } from './windowed.ts';

/** How a rule compares a cell with its value. */
export type Op = 'is' | 'is not' | 'contains' | 'does not contain' | '>' | '<' | '≥' | '≤' | 'is empty' | 'is not empty';
export const OPS: readonly Op[] = ['is', 'is not', 'contains', 'does not contain', '>', '<', '≥', '≤', 'is empty', 'is not empty'];

export interface Rule {
  field: string;
  op: Op;
  /** Durations use the exact number in the field's unit, as a string. Use readRule for typed lengths. */
  value?: string;
  /** Further choices after the first value. */
  also?: readonly string[];
  day?: RelativeDay;
}

/**
 * A condition the kit does not know, the app's own (moonglass-234): "any of several", one of another table's. It is said over
 * the rows in the app's words, taken away as any other and never changed; whether a row keeps to it is the app's to answer
 * (`TableSource.holds`, or its server). Plain data, so a view with one is kept as any is.
 */
export interface OwnRule {
  /** What the app knows it by. */
  own: string;
  /** The condition in words, as its chip says it: "Stage is any of paid, sent". */
  says?: string;
  /** Whatever else the app keeps with it. */
  with?: unknown;
}

/** Rules (and filters within) joined by all of them or any of them. */
export interface Filter {
  join: 'all' | 'any';
  rules: readonly (Rule | Filter | OwnRule)[];
}

/** Whether a source's own condition keeps a row. */
export type Holds = (row: Row, rule: OwnRule) => boolean;

/** Whether a part of a filter is one the kit does not know: anything that is neither a rule of a field nor a filter. */
export const isOwnRule = (one: Rule | Filter | OwnRule): one is OwnRule => !('field' in one) && !('rules' in one);

export interface Sort {
  field: string;
  dir: 'up' | 'down';
}

export interface View {
  pages?: import('./tablepages.ts').SizeChoice;
  id: string;
  name: string;
  /** Seen by everyone (a change is a person's draft until saved for everyone), or by its maker alone. */
  shared: boolean;
  filter?: Filter;
  sorts?: readonly Sort[];
  /** The column rows are grouped into bands by. */
  group?: string | null;
  /** Columns not shown, by id. */
  hidden?: readonly string[];
  /** The columns' order, by id; those not named after, in the table's order. */
  order?: readonly string[];
  /** Columns made wider or narrower by hand, by id; those not named, as wide as their field or the table says (moonglass-219). */
  widths?: Readonly<Record<string, number>>;
  /** How the rows are shown: a table where none is said (decision 0036). */
  layout?: ViewLayout;
  /** A body the app draws in place of a layout (a form), by the name the app gave it (`TableViews`' `bodies`, 0077). */
  body?: string;
  /** The field a card or a line of a list is titled by; the first where none is said. */
  title?: string;
  /** The date a calendar places rows by; the first date where none is said. */
  date?: string;
  /** How much a calendar shows at once: a month where none is said (decision 0063). */
  span?: Span;
  /** What is said under a column, by its id: its sum, its average, how many are filled in (`core/totals.ts`). */
  totals?: Readonly<Record<string, Total>>;
  /** The column it is frozen up to, by its id: that one and those before it stay as the rest are scrolled sideways. */
  frozen?: string;
  /** Colours given to the rows, or to one cell of each, that keep to rules, the first kept to winning. */
  colours?: readonly ColourRule[];
}

const isFilter = (one: Rule | Filter | OwnRule): one is Filter => 'rules' in one;
const text = (value: Cell) => (value === null || value === undefined ? '' : String(value));
const empty = (value: Cell) => value === null || value === undefined || value === '' || value === false;

/** Whether a cell keeps to a rule: text compared without case, numbers and dates by their order. */
export function keeps(value: Cell, rule: Rule): boolean {
  if (rule.also?.length || rule.day) {
    const part = comparisons(rule);
    if ('rules' in part) return matchesFilter({ [rule.field]: value }, part);
  }
  const want = String(rule.value ?? '').toLowerCase();
  const have = text(value).toLowerCase();
  const number = typeof value === 'number' ? value : Number.NaN;
  const wanted = Number(rule.value);
  const order = !Number.isNaN(number) && rule.value !== undefined && rule.value !== '' && !Number.isNaN(wanted) ? number - wanted : have.localeCompare(want);
  switch (rule.op) {
    case 'is':
      return have === want;
    case 'is not':
      return have !== want;
    case 'contains':
      return have.includes(want);
    case 'does not contain':
      return !have.includes(want);
    case '>':
      return order > 0;
    case '<':
      return order < 0;
    case '≥':
      return order >= 0;
    case '≤':
      return order <= 0;
    case 'is empty':
      return empty(value);
    case 'is not empty':
      return !empty(value);
    // A way the kit does not know hides nothing here: who gave it says which rows there are, and it is said over them.
    default:
      return true;
  }
}

/** Duration cells with no finite value are blank, never shorter or longer than a limit. */
export function rowKeeps(row: Row, rule: Rule, fields?: readonly Field[]): boolean {
  const value = row[rule.field] ?? null;
  if (!Number.isFinite(value) && fields?.some((field) => field.id === rule.field && field.kind === 'duration'))
    return rule.op === 'is empty' || rule.op === 'is not';
  return keeps(value, rule);
}

/**
 * Whether a row keeps to a filter: all of its rules, or any (a filter with none keeps every row). The app's own conditions are
 * asked of `holds`; with none, the rows given are taken as those that keep to them.
 */
export function matchesFilter(row: Row, filter: Filter | undefined, holds?: Holds, fields?: readonly Field[]): boolean {
  if (!filter || !filter.rules.length) return true;
  const each = (one: Rule | Filter | OwnRule) => (isFilter(one) ? matchesFilter(row, one, holds, fields) : isOwnRule(one) ? (holds?.(row, one) ?? true) : rowKeeps(row, one, fields));
  return filter.join === 'all' ? filter.rules.every(each) : filter.rules.some(each);
}

/** Whether a row holds every word searched for, in any of its cells. */
export function searched(row: Row, words: string): boolean {
  const all = words.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!all.length) return true;
  const said = Object.values(row).map(text).join(' ').toLowerCase();
  return all.every((word) => said.includes(word));
}

/** The rows in a view's sorts' order, each sort after the one before, empty cells last; ties keep their order. */
export function sortRows<T extends { row: Row }>(rows: readonly T[], sorts: readonly Sort[] | undefined, fields?: readonly Field[]): T[] {
  if (!sorts?.length) return [...rows];
  const durations = new Set(fields?.filter((field) => field.kind === 'duration').map((field) => field.id));
  const sortable = (row: Row, field: string) => {
    const value = row[field] ?? null;
    return Number.isNaN(value) || (durations.has(field) && !Number.isFinite(value)) ? null : value;
  };
  return rows
    .map((one, i) => ({ one, i }))
    .sort((a, b) => {
      for (const sort of sorts) {
        const x = sortable(a.one.row, sort.field);
        const y = sortable(b.one.row, sort.field);
        if (empty(x) !== empty(y)) return empty(x) ? 1 : -1;
        const by = typeof x === 'number' && typeof y === 'number' ? x - y : text(x).localeCompare(text(y), undefined, { numeric: true });
        if (by) return sort.dir === 'up' ? by : -by;
      }
      return a.i - b.i;
    })
    .map(({ one }) => one);
}

/** What a view shows: each row's index in the source, or a band's heading (its value and how many rows it holds). */
export type Shown = { at: number; row: Row } | { band: string; count: number };

/**
 * The rows a view shows of `rows`: filtered, searched, sorted, and where it groups, in bands of the group's value in
 * the order the sorts leave them (empty last), each led by its heading. Where the view groups by nothing and the app
 * says each row's group (`bandBy`, moonglass-105: a gallery's groups the app's, as Mythwright's mockups by the page each
 * is of), the bands are the app's, in the order the rows are given.
 */
export function viewedRows(rows: readonly Row[], view: View, words = '', bandBy?: (row: Row) => string, holds?: Holds, fields?: readonly Field[], folding = false): Shown[] {
  const kept = rows.map((row, at) => ({ at, row })).filter(({ row }) => matchesFilter(row, view.filter, holds, fields) && searched(row, words));
  const sorted = sortRows(kept, view.sorts, fields);
  const group = view.group;
  const field = group && fields?.find((one) => one.id === group);
  const by = !group ? bandBy : (row: Row) =>
    field && field.kind === 'duration' ? shownCell(field, row[group]) : text(row[group] ?? null);
  if (!by) return sorted;
  const bands = new Map<string, { at: number; row: Row }[]>();
  for (const one of sorted) {
    const key = by(one.row);
    bands.set(key, [...(bands.get(key) ?? []), one]);
  }
  if (folding && bands.size === 1 && bands.has('')) return sorted;
  const keys = [...bands.keys()].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : 0));
  return keys.flatMap((key) => [{ band: key || 'Empty', count: bands.get(key)!.length }, ...bands.get(key)!]);
}

/**
 * A view's order with column `id` beside another, at its left or its right (moonglass-209): one the order has goes there, and
 * where the other is not shown it stands last.
 */
export function placedBeside(order: readonly string[], id: string, beside: string, side: 'left' | 'right'): string[] {
  const rest = order.filter((one) => one !== id);
  const at = rest.indexOf(beside);
  const to = at < 0 ? rest.length : side === 'left' ? at : at + 1;
  return [...rest.slice(0, to), id, ...rest.slice(to)];
}

/** The fields a view shows, in its order, those hidden left out. */
export function viewedFields(fields: readonly Field[], view: View): Field[] {
  const order = view.order ?? [];
  const placed = [...fields].sort((a, b) => {
    const x = order.indexOf(a.id);
    const y = order.indexOf(b.id);
    return (x < 0 ? order.length + fields.indexOf(a) : x) - (y < 0 ? order.length + fields.indexOf(b) : y);
  });
  return placed.filter((one) => !(view.hidden ?? []).includes(one.id));
}

/** A way in words: a box is ticked or not (moonglass-237) and a switch on or off, where another column is empty or not. */
export function waySaid(op: Op, field: Field | undefined): string {
  if (field?.kind !== 'checkbox' || (op !== 'is empty' && op !== 'is not empty')) return op;
  const on = op === 'is not empty';
  return field.tickAs === 'switch' ? (on ? 'is on' : 'is off') : on ? 'is ticked' : 'is not ticked';
}

/** A rule said as a chip says it: "Model is Coupe GT", "Due is empty". */
export function ruleSaid(rule: Rule, fields: readonly Field[]): string {
  const field = fields.find((one) => one.id === rule.field);
  const name = field?.name ?? rule.field;
  // A way the kit does not know may have several values.
  const value: unknown = rule.day ?? (rule.also?.length ? [rule.value, ...rule.also] : field?.kind === 'duration' && rule.value && Number.isFinite(Number(rule.value))
    ? shownCell(field, Number(rule.value)) : rule.value);
  return rule.op === 'is empty' || rule.op === 'is not empty' ? `${name} ${waySaid(rule.op, field)}` : `${name} ${rule.op} ${Array.isArray(value) ? value.join(', ') : (value ?? '')}`.trim();
}

/** A view's widths with one column's made `width`, or put back to the usual with `null`; none where no column has one. */
export function withWidth(widths: View['widths'], field: string, width: number | null): View['widths'] {
  const next = { ...widths };
  if (width === null) delete next[field];
  else next[field] = width;
  return Object.keys(next).length ? next : undefined;
}

/** Whether two views show the same rows and columns in the same way but for how wide: their rows need not be read again. */
export function sameRows(one: View, other: View): boolean {
  if (one === other) return true;
  const names = new Set([...Object.keys(one), ...Object.keys(other)]) as Set<keyof View>;
  names.delete('widths');
  names.delete('pages');
  return [...names].every((name) => one[name] === other[name]);
}

/** A change to a view: for a shared one, made as a person's draft; for a private one, made to it. */
export function changed(view: View, draft: View | undefined, change: Partial<View>): { view: View; draft: View | undefined } {
  if (!view.shared) return { view: { ...view, ...change }, draft: undefined };
  return { view, draft: { ...(draft ?? view), ...change } };
}

/** Whether a draft differs from its shared view in what it shows, its figures under the columns, its frozen ones and their widths too (gap 308, moonglass-219). */
export function drafted(view: View, draft: View | undefined): boolean {
  if (!draft) return false;
  // Figures and widths by column, in one order whichever was chosen first; a column with none is as no figure at all.
  const byColumn = (said: Readonly<Record<string, unknown>> | undefined) => Object.entries(said ?? {}).filter(([, one]) => one).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const shape = (one: View) => JSON.stringify([one.filter ?? null, one.sorts ?? [], one.group ?? null, one.hidden ?? [], one.order ?? [], one.layout ?? 'table', one.title ?? null, one.date ?? null, one.colours ?? [], byColumn(one.totals), one.frozen ?? null, byColumn(one.widths), one.pages ?? null]);
  return shape(view) !== shape(draft);
}

/**
 * A table source showing a view of another: the rows it keeps, in its order, a band's heading as a row of its own
 * (`bandAt`), the columns it shows; a change to a cell goes to the source's own row. Read again when the source
 * changes.
 */
/** A table source showing a view: kept on the page (`viewedSource`) or shown by the server (`pagedView`, decision 0064). */
export interface ViewedSource extends TableSource {
  bandAt(index: number): string | null;
  numberAt(index: number): number | null;
  sourceAt(index: number): number | null;
  colourAt(index: number): string | null;
  cellColourAt(index: number, field: string): string | null;
  /** Every row and band the view shows, for the layouts that draw them all; none for a view the server shows. */
  shown(): readonly Shown[];
  /** How many rows the source has. */
  total(): number;
  /** How many rows the view keeps, bands not counted. */
  rows(): number;
  /**
   * What a column of a view the server shows comes to, as it is said, since its rows are never all here; null while it is
   * asked. With none, such a view offers no totals.
   */
  totalled?(field: string, total: Total): string | null;
}

export function viewedSource(source: TableSource, view: View, words = '', bandBy?: (row: Row) => string, folding = false): ViewedSource {
  let shown: Shown[] | null = null;
  // Each row's number among the rows of data, bands not counted.
  let numbers: (number | null)[] | null = null;
  const now = () => (shown ??= viewedRows(source.read(0, source.count()), view, words, bandBy, source.holds && ((row, rule) => source.holds!(row, rule)), source.fields, folding));
  // The number of headings before a row is its place less its data number.
  const starts: number[] = [];
  const numbered = () => {
    if (numbers) return numbers;
    let n = 0;
    starts.length = 0;
    numbers = now().map((one, index) => {
      if (!('band' in one)) return ++n;
      starts.push(index + 1);
      return null;
    });
    return numbers;
  };
  const fields = viewedFields(source.fields, view);
  return {
    fields,
    count: () => now().length,
    groups: () => view.group && (!folding || (now()[0] && 'band' in now()[0]!)) ? now().flatMap((one) => 'band' in one ? [one] : []) : undefined,
    total: () => source.count(),
    // Its rows here, a view that keeps none of them is empty; else it stands as its source does.
    stands: () => (source.count() ? 'here' : source.stands?.()),
    again: source.again ? () => source.again!() : undefined,
    read: (from, to) => now().slice(from, to).map((one) => ('band' in one ? {} : one.row)),
    bandOf: (index) => {
      const one = now()[index];
      return one && 'band' in one ? { band: one.band, count: one.count } : null;
    },
    bandAt: (index) => {
      const one = now()[index];
      return one && 'band' in one ? `${one.band} · ${one.count}` : null;
    },
    indexInBand: (index) => {
      if (!view.group && !bandBy) return index;
      const number = numbered()[index];
      return number == null ? index : index - (starts[index - number] ?? 0);
    },
    numberAt: (index) => numbered()[index] ?? null,
    colourAt: (index) => {
      const one = now()[index];
      return one && !('band' in one) ? colourOf(one.row, view.colours, source.fields) : null;
    },
    cellColourAt: (index, field) => {
      const one = now()[index];
      return one && !('band' in one) ? cellColourOf(one.row, field, view.colours, source.fields) : null;
    },
    shown: () => now(),
    rows: () => now().filter((one) => !('band' in one)).length,
    sourceAt: (index) => {
      const one = now()[index];
      return one && !('band' in one) ? one.at : null;
    },
    listen: source.listen
      ? (heard) =>
          source.listen!(() => {
            shown = null;
            numbers = null;
            heard();
          })
      : undefined,
    change: source.change
      ? (index, field, value) => {
          const one = now()[index];
          if (!one || 'band' in one) return 'A band’s heading is not a row: choose a row to change.';
          return source.change!(one.at, field, value);
        }
      : undefined,
    // A row added goes to the source, and stands where the view puts it once the source says it changed (gap 52).
    add: source.add ? (row) => source.add!(row) : undefined,
    adding: source.adding,
  };
}

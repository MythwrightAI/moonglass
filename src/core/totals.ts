// What a column comes to, under it (moonglass-107): a sum, an average, the least and the most, how many are filled in. Pure:
// which a column may have by what it holds, what its values come to, and how that is said.

import { shownCell } from './cells.ts';
import type { Cell, Field } from './windowed.ts';

export type Total = 'sum' | 'average' | 'least' | 'most' | 'ticked' | 'filled' | 'empty' | 'different';

/** Each total as it is called where it is chosen and beside its figure. */
export const TOTAL_NAMES: Readonly<Record<Total, string>> = { sum: 'Sum', average: 'Average', least: 'Least', most: 'Most', ticked: 'Ticked', filled: 'Filled in', empty: 'Empty', different: 'Different' };

/** Each total as an app calls it, over the kit's words: Mythwright's says `Filled` where the kit says `Filled in` (gap 308). */
export type TotalNames = Partial<Readonly<Record<Total, string>>>;

/** A date's least and most are its first and last, unless the app names them. */
export const totalName = (total: Total, field: Field, names: TotalNames = {}): string =>
  names[total] ?? (dated(field) && total === 'least' ? 'Earliest' : dated(field) && total === 'most' ? 'Latest' : TOTAL_NAMES[total]);

const dated = (field: Field) => field.kind === 'date' || field.kind === 'time';

/** The totals a column may have, by what it holds. */
export function totalsFor(field: Field): Total[] {
  if (field.kind === 'number' || field.kind === 'duration') return ['sum', 'average', 'least', 'most', 'filled', 'empty'];
  if (dated(field)) return ['least', 'most', 'filled', 'empty'];
  if (field.kind === 'checkbox') return ['ticked'];
  return ['filled', 'empty', 'different'];
}

const blank = (value: Cell | undefined) => value === null || value === undefined || value === '';

/** What a column's values come to; null where there is nothing to say it of (an average of none). */
export function totalOf(total: Total, values: readonly (Cell | undefined)[], field?: Field): Cell {
  if (field?.kind === 'duration') values = values.filter((one) => blank(one) || Number.isFinite(one));
  const there = values.filter((one) => !blank(one)) as (string | number | boolean)[];
  if (total === 'filled') return there.length;
  if (total === 'empty') return values.length - there.length;
  if (total === 'ticked') return values.filter((one) => one === true).length;
  if (total === 'different') return new Set(there.map(String)).size;
  // Dates are written so that their order is their words'.
  if (total === 'least' || total === 'most') {
    if (!there.length) return null;
    const before = (a: string | number | boolean, b: string | number | boolean) => (typeof a === 'number' && typeof b === 'number' ? a < b : String(a) < String(b));
    return there.reduce((best, one) => (before(one, best) === (total === 'least') && one !== best ? one : best));
  }
  const numbers = there.map(Number).filter(Number.isFinite);
  if (total === 'average' && !numbers.length) return null;
  const sum = numbers.reduce((all, one) => all + one, 0);
  if (field?.kind === 'duration') return total === 'average' ? sum / numbers.length : sum;
  return tidied(total === 'average' ? sum / numbers.length : sum, total === 'average' ? Math.max(2, placesOf(numbers)) : placesOf(numbers));
}

/** The most decimals any of the numbers is written with, as far as ten. */
const placesOf = (numbers: readonly number[]) => Math.min(10, Math.max(0, ...numbers.map((one) => (String(one).split('.')[1] ?? '').length)));
/** A sum with no dust of its adding left on it: 0.1 and 0.2 come to 0.3. */
const tidied = (value: number, places: number) => Number(value.toFixed(places));

/** The figure as it is said under its column: a number as a reader groups it, a date as its cells are, `3 of 12` ticked. */
export function totalSaid(total: Total, field: Field, values: readonly (Cell | undefined)[]): string {
  const value = totalOf(total, values, field);
  if (value === null) return '–';
  if (field.kind === 'duration' && (total === 'sum' || total === 'average')) return shownCell(field, value);
  if (total === 'ticked') return `${value} of ${values.length}`;
  if ((total === 'least' || total === 'most') && field.kind !== 'number') return shownCell(field, value);
  return typeof value === 'number' ? value.toLocaleString('en-GB', { maximumFractionDigits: 10 }) : String(value);
}

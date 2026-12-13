// A table's data through an interface, read a window at a time (as Mythwright's `ui/src/window.ts` reads rows): a
// schema of fields, how many rows there are, and the rows from one place to another. Any editor feeds a table this
// way; the table draws only the rows in sight and a few around them, so 10,000 rows cost what 40 do.

import type { View, ViewedSource } from './views.ts';

/** What a column holds, which is how it is shown and what it is edited with (`cells.ts`). */
export type FieldKind = 'text' | 'number' | 'choice' | 'checkbox' | 'date';

export interface Field {
  id: string;
  name: string;
  /** Pixels; the table's default where none is said. */
  width?: number;
  /** `text` where none is said. */
  kind?: FieldKind;
  /** Whether a person may change its cells, where the source takes changes (`change`); not where none is said. */
  editable?: boolean;
  /** A `choice` column's options, in the order offered. */
  options?: readonly string[];
}

/** A cell's value: a checkbox's is a boolean, a date's is written `YYYY-MM-DD`, and an empty cell is `null`. */
export type Cell = string | number | boolean | null;
export type Row = Record<string, Cell>;

/**
 * What the app says to a change it was asked for: yes (nothing, or `true`), or no with a sentence that says why (a
 * string, or an error thrown or a promise refused with one). The table changes nothing itself: the app owns the data
 * and tells the table it changed (`listen`).
 */
export type Answer = void | boolean | string;

export interface TableSource {
  fields: Field[];
  count(): number;
  /** The rows from `from` up to but not including `to`. */
  read(from: number, to: number): Row[];
  /** Hears the rows change (rows added, values changed), so a table showing them is drawn again. */
  listen?(heard: () => void): () => void;
  /** Asked to change a cell of an `editable` column; with none, no cell is edited. */
  change?(index: number, field: string, value: Cell): Answer | Promise<Answer>;
  /** Asked to add the row filled in on the New row, which the table shows at its end only where this is given. */
  add?(row: Row): Answer | Promise<Answer>;
  /** What the New row says: `New` where none is said. */
  adding?: string;
  /** A band's heading drawn across row `index` (a view grouped by a column), or null for a row of data. */
  bandAt?(index: number): string | null;
  /** A band's heading as its parts, its value and how many rows it holds, for a table that draws them apart. */
  bandOf?(index: number): { band: string; count: number } | null;
  /** The number row `index` is shown with: its place among the rows of data (bands not counted). `index + 1` where none. */
  numberAt?(index: number): number | null;
  /** Whether row `index` is still being fetched (`paged.ts`): drawn as loading. */
  loading?(index: number): boolean;
  /** Why row `index` could not be had, said in it; null where it was. */
  failed?(index: number): string | null;
  /** The colour a view's rules give row `index` (`layouts.ts`), drawn as a tint; null for none. */
  colourAt?(index: number): string | null;
  /**
   * The source's rows as a view shows them, where its server shows views itself (decision 0064): a table's views read
   * through it and never load the rows. With none, a view is kept on the page (`viewedSource`).
   */
  viewed?(view: View, words: string): ViewedSource;
}

/** Where a table scrolled to its end goes as rows are added: to the new end, if it was at the end before. */
export function followed(scrollTop: number, height: number, rowHeight: number, before: number, after: number): number | null {
  const atEnd = scrollTop + height >= before * rowHeight - rowHeight / 2;
  return atEnd && after > before ? Math.max(0, after * rowHeight - height) : null;
}

/** Column widths after the edge of column `index` is dragged `dx` pixels, none narrower than `least`. */
export function widened(widths: readonly number[], index: number, dx: number, least = 48): number[] {
  return widths.map((width, at) => (at === index ? Math.max(least, Math.round(width + dx)) : width));
}

export interface Window {
  /** The first row drawn. */
  first: number;
  /** One past the last row drawn. */
  last: number;
  /** How far down the first row drawn is, in pixels. */
  top: number;
  /** How tall all the rows are together. */
  height: number;
}

/** The rows to draw for a list scrolled `scrollTop` down, `height` tall, with `over` rows more on each side. */
export function windowOf(scrollTop: number, height: number, rowHeight: number, count: number, over = 8): Window {
  const first = Math.max(0, Math.floor(scrollTop / rowHeight) - over);
  const last = Math.min(count, Math.ceil((scrollTop + height) / rowHeight) + over);
  return { first, last: Math.max(first, last), top: first * rowHeight, height: count * rowHeight };
}

/** Where to scroll so that row `index` is in sight, or `null` where it is already. */
export function scrollFor(index: number, scrollTop: number, height: number, rowHeight: number): number | null {
  const top = index * rowHeight;
  if (top < scrollTop) return top;
  if (top + rowHeight > scrollTop + height) return top + rowHeight - height;
  return null;
}

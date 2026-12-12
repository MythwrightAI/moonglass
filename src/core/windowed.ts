// A table's data through an interface, read a window at a time (as Mythwright's `ui/src/window.ts` reads rows): a
// schema of fields, how many rows there are, and the rows from one place to another. Any editor feeds a table this
// way; the table draws only the rows in sight and a few around them, so 10,000 rows cost what 40 do.

export interface Field {
  id: string;
  name: string;
  /** Pixels; the table's default where none is said. */
  width?: number;
  kind?: 'text' | 'number';
}

export type Cell = string | number;
export type Row = Record<string, Cell>;

export interface TableSource {
  fields: Field[];
  count(): number;
  /** The rows from `from` up to but not including `to`. */
  read(from: number, to: number): Row[];
  /** Hears the rows change (rows added, values changed), so a table showing them is drawn again. */
  listen?(heard: () => void): () => void;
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

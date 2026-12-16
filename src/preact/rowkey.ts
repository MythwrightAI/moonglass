// What a row is known by, whatever its place (moonglass-168): `rowKey`, given to a table, its views, the cards and the
// calendar. Rows come and go above others while they are looked at, and only a row known by what it is keeps its element, and
// the press begun on it.

import type { Row } from '../core/windowed.ts';

/** A row's own key, the same wherever it stands; each row its own. */
export type RowKey = (row: Row, index: number) => string;

/** The row's key, or its place where the app gives none. */
export const keyAt = (rowKey: RowKey | undefined, row: Row | null | undefined, index: number): string | number => (row && rowKey?.(row, index)) ?? index;

const told = new Set<string>();
/** Whether this is a build for working on: what a bundler writes in place of `process.env.NODE_ENV`; not where none does. */
const developing = (): boolean => {
  try {
    return process.env.NODE_ENV !== 'production';
  } catch {
    return false;
  }
};

/** Says once, in a build for working on, that rows which may be pressed have no key, so that a press may go to another. */
export function tellUnkeyed(label: string): void {
  if (!developing() || told.has(label)) return;
  told.add(label);
  console.warn(`${label}: its rows can be pressed and have no rowKey, so a row that comes above one being pressed takes the press. Give what a row is known by: rowKey={(row) => String(row.id)}.`);
}

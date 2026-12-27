// What a row is known by, whatever its place (moonglass-168): `rowKey`, given to a table, its views, the cards and the
// calendar. Rows come and go above others while they are looked at, and only a row known by what it is keeps its element, and
// the press begun on it.

import { useEffect } from 'preact/hooks';
import type { KeyOf, Picked } from '../core/picking.ts';
import { keptBy, placed } from '../core/picking.ts';
import type { Row, TableSource } from '../core/windowed.ts';
import { tellOnce } from './developing.ts';

/** A row's own key, the same wherever it stands; each row its own. */
export type RowKey = (row: Row, index: number) => string;

/** The row's key, or its place where the app gives none. */
export const keyAt = (rowKey: RowKey | undefined, row: Row | null | undefined, index: number): string | number => (row && rowKey?.(row, index)) ?? index;

/** Says once, in a build for working on, that rows which may be pressed have no key, so that a press may go to another. */
export function tellUnkeyed(label: string): void {
  tellOnce(`${label}: its rows can be pressed and have no rowKey, so a row that comes above one being pressed takes the press. Give what a row is known by: rowKey={(row) => String(row.id)}.`);
}

/** What the rows of a source are known by now, for a choice kept by them; nothing where the app gives no key. */
export function keysNow(source: Pick<TableSource, 'count' | 'read' | 'bandAt' | 'loading' | 'failed'>, rowKey: RowKey | undefined): KeyOf | undefined {
  if (!rowKey) return undefined;
  return (index) => {
    if (index < 0 || index >= source.count()) return undefined;
    if (source.loading?.(index) || source.failed?.(index)) return null;
    if (source.bandAt?.(index)) return undefined;
    const row = source.read(index, index + 1)[0];
    return row ? rowKey(row, index) : undefined;
  };
}

/**
 * The rows chosen as they stand now, and how another choice is told: kept by what each row is (moonglass-207). Where rows
 * came or went, the app is told the choice as it stands, once it is drawn.
 */
export function usePlaced(given: Picked, tell: ((next: Picked) => void) | undefined, count: number, keyOf: KeyOf | undefined): [Picked, ((next: Picked) => void) | undefined] {
  const now = tell ? placed(given, count, keyOf) : given;
  useEffect(() => {
    if (now !== given) tell?.(now);
  });
  return [now, tell && ((next) => tell(keptBy(next, count, keyOf, now)))];
}

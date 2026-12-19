// A table of figures (gaps 78 and 82): heads in small capitals, numbers at the right in figures of one width, a bar
// beside a column's values for each one's share of the longest, and heads grouped over the columns they span (a
// value's or a way's Count, Failed and Average side by side), a group of a row said in one cell across it ("not
// measured", moonglass-19). Read only, drawn as a table, every row in the page.
//
//   <FigureTable label="Steps" rows={steps} columns={[{ key: 'step', name: 'Step' }, { key: 'p95', name: '95% within',
//     numeric: true, bar: true, said: (ms) => `${ms}ms` }]} />

import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { useCutEdges } from './cutedges.ts';
import { headGroups, sharesOf } from '../core/figures.ts';
import type { Stands } from '../core/stands.ts';
import { listShows } from '../core/stands.ts';
import { ListStanding } from './liststanding.tsx';

export interface FigureColumn {
  key: string;
  name: string;
  /** A number: written at the right, in figures of one width. */
  numeric?: boolean;
  /** A bar before each value, as long as its share of the longest in the column (numbers only). */
  bar?: boolean;
  /** The head over this column and the next of the same group (78). */
  group?: string;
  /** How a value is written; as it is where not given. */
  said?: (value: unknown, row: Readonly<Record<string, unknown>>) => ComponentChildren;
  /** Written quietly (a "none" in a count of failures). */
  quiet?: (value: unknown) => boolean;
  /** Its words kept on one line even in a narrow table: a name, a date, a button. */
  whole?: boolean;
}

export interface FigureTableProps {
  label: string;
  columns: readonly FigureColumn[];
  rows: readonly Readonly<Record<string, unknown>>[];
  /** A row's key; its place where not given. */
  keyOf?: (row: Readonly<Record<string, unknown>>, at: number) => string;
  /** Said where there are no rows. */
  empty?: ComponentChildren;
  /** How the rows stand (moonglass-214): with nothing said, a table with none is taken as still being read; what Try again asks. */
  stands?: Stands;
  again?: () => void;
  /**
   * What stands in one cell across a whole group of a row's columns, where something does ("not measured" under a way
   * that never ran, as Mythwright's comparisons say it); the group's own cells where it gives nothing (moonglass-19).
   */
  across?: (row: Readonly<Record<string, unknown>>, group: string) => ComponentChildren | undefined;
  /**
   * How tall a row is (gaps 163, 178 and 158): `fixed`, at least 34 px (the usual); `fit`, as tall as what it holds, 7
   * by 10 px in and its words at the top, as Mythwright's plain tables (a grant's row with its Withdraw 43 px); `middle`,
   * as tall as what it holds 6 by 10 px in and its words in the middle, as its table of controls (a flag's row with its
   * on and off 41 px). Words wrap to fit, figures stay whole. `least`: at least 32 px with what it holds in
   * the middle and no room of its own, as Mythwright's tokens table (gap 228). `list`: a plain list of lines 28 px tall
   * with no heads seen and no rules, its first column taking the room and the rest 8 px apart, as its variables (gap 229).
   */
  rowsAs?: 'fixed' | 'fit' | 'middle' | 'least' | 'list';
}

/**
 * A table of figures to read and compare: grouped heads, figures lined up, a bar for each one's share of the
 * longest.
 * @panel
 * @also report, totals, prices, sums, statistics, numbers
 */
export function FigureTable({ label, columns, rows, keyOf, empty, stands, again, across, rowsAs = 'fixed' }: FigureTableProps) {
  const grouped = columns.some((one) => one.group);
  const groups = grouped ? headGroups(columns.map((one) => one.group)) : [];
  const shares = new Map(columns.filter((one) => one.bar).map((one) => [one.key, sharesOf(rows.map((row) => row[one.key]))]));
  const shows = listShows(rows.length, stands);
  const scroll = useRef<HTMLDivElement>(null);
  useCutEdges(scroll);
  const table = (
    <table class={`mg-figures${grouped ? ' is-grouped' : ''}`} aria-label={label} data-rows={rowsAs === 'fixed' ? undefined : rowsAs}>
      <thead>
        {grouped && (
          <tr class="mg-figures-groups">
            {groups.map((group) => (
              <th key={group.from} colSpan={group.span} scope={group.name ? 'colgroup' : undefined} class={group.name ? 'is-named' : undefined}>
                {group.name}
              </th>
            ))}
          </tr>
        )}
        <tr>
          {columns.map((one, i) => (
            <th key={one.key} scope="col" class={`${one.numeric ? 'is-number' : ''}${grouped && one.group && groups.some((g) => g.from === i && g.name) ? ' is-first' : ''}`.trim() || undefined}>
              {one.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {(shows.shows === 'reading' || shows.shows === 'failed') && (
          <tr>
            <td class="mg-figures-empty" colSpan={columns.length}>
              <ListStanding label={label} shows={shows} tall={34} count={4} again={again} />
            </td>
          </tr>
        )}
        {shows.shows === 'empty' && empty !== undefined && (
          <tr>
            <td class="mg-figures-empty" colSpan={columns.length}>
              {empty}
            </td>
          </tr>
        )}
        {rows.map((row, at) => (
          <tr key={keyOf?.(row, at) ?? at}>
            {columns.map((one, i) => {
              // A group said in one cell: drawn at its first column, across all of them; its other columns not at all.
              const group = grouped && one.group ? groups.find((g) => g.name && i >= g.from && i < g.from + g.span) : undefined;
              const said = group && across ? across(row, group.name) : undefined;
              if (group && said !== undefined) {
                return i === group.from ? (
                  <td key={one.key} colSpan={group.span} class="is-number is-quiet is-first is-across">
                    {said}
                  </td>
                ) : null;
              }
              const value = row[one.key];
              const share = shares.get(one.key)?.[at] ?? null;
              const first = grouped && one.group && groups.some((g) => g.from === i && g.name);
              return (
                <td key={one.key} class={`${one.numeric ? 'is-number' : ''}${one.quiet?.(value) ? ' is-quiet' : ''}${first ? ' is-first' : ''}${one.whole ? ' is-whole' : ''}`.trim() || undefined}>
                  {one.bar && (
                    <span class="mg-figures-bar" aria-hidden="true">
                      <span style={{ width: `${((share ?? 0) * 100).toFixed(1)}%` }} />
                    </span>
                  )}
                  {one.said ? one.said(value, row) : value === null || value === undefined ? '' : String(value)}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
  return <div class="mg-figures-scroll" ref={scroll}>{table}</div>;
}

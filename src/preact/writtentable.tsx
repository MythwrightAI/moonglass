// A table in somebody's words, seen as a chart by its reader (moonglass-170): a quiet Chart over its right end where it has a
// column of numbers; pressed, the same columns stand drawn where the table was, with Table in the same place to go back.
// Nothing is written into the words: how a reader sees a table is theirs, and what is remembered of it the app keeps.
// Prose puts it round its tables with `charts`; an app that draws a table of its own puts it round that.
//
//   <WrittenTable head={['Day', 'Cars']} rows={[['Mon', '41'], ['Tue', '44']]} kept={keptStore()}>{table}</WrittenTable>

import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { Kept } from '../core/kept.ts';
import { tooltip } from '../core/tooltip.ts';
import type { WrittenKept } from '../core/written.ts';
import { chartWritten, keptWritten, writtenKey } from '../core/written.ts';
import { Plot } from './plot.tsx';
import { Segmented } from './tabstrip.tsx';

/** Where what a reader chose of a table is kept: `keptStore()`, or the app's own. */
export type ChartsKept = Pick<Kept, 'read' | 'write'>;

export interface WrittenTableProps {
  /** Its headings and its cells, as plain words. */
  head: readonly string[];
  rows: readonly (readonly string[])[];
  /** Where it is remembered that its reader sees it as a chart, by its headings; without it, until the page is left. */
  kept?: ChartsKept;
  /** The table as it is drawn. */
  children: ComponentChildren;
}

const KINDS = { bars: 'Bars', line: 'Lines' } as const;

/**
 * A table with a Chart button at its corner: its columns of numbers drawn as bars or lines in its place, for its reader
 * alone, and back.
 * @also see a table as a chart, chart button on a table, numbers in a table as bars, markdown table to chart
 */
export function WrittenTable({ head, rows, kept, children }: WrittenTableProps) {
  const key = writtenKey(head);
  const chart = useMemo(() => chartWritten(head, rows), [key, JSON.stringify(rows)]);
  const [own, setOwn] = useState<{ key: string; said: WrittenKept } | null>(null);
  if (!chart) return <>{children}</>;
  const now = own?.key === key ? own.said : keptWritten(kept?.read(key) ?? null);
  const change = (next: WrittenKept) => {
    const said = { ...now, ...next };
    setOwn({ key, said });
    kept?.write(key, JSON.stringify(said));
  };
  const kind = now.kind ?? chart.kind;
  // Columns in several units are a panel each, one over another: lower, so that they stand together in sight.
  const units = new Set(chart.series.map((one) => one.unit ?? '')).size;
  // One button for both, in one place, so that the keyboard stays on it.
  return (
    <div class="mg-written" data-shown={now.shown ? 'chart' : 'table'}>
      <div class="mg-written-body">
        {now.shown ? (
          <Plot
            title={chart.title}
            labels={chart.labels}
            series={chart.series}
            kind={kind}
            width="fill"
            height={units > 1 ? 120 : 180}
            labelsAt="thinned"
            tools={<Segmented label="Drawn as" options={['bars', 'line'] as const} names={KINDS} value={kind} onChange={(one) => change({ kind: one })} height={26} />}
          />
        ) : (
          children
        )}
      </div>
      <button type="button" class="mg-written-turn" onClick={() => change({ shown: !now.shown })} {...tooltip(now.shown ? 'See this table as it was written' : 'See this table as a chart: only you see it so')}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path d={now.shown ? 'M2 2.5h10v9H2zM2 5.5h10M2 8.5h10M6 5.5v6' : 'M2 12.5h10.5M3.5 10V6.5M7 10V3M10.5 10V5'} />
        </svg>
        {now.shown ? 'Table' : 'Chart'}
      </button>
    </div>
  );
}

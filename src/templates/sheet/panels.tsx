// The spreadsheet's side panels: the selected cells' format, and a chart of the numbers selected.

import { useState } from 'preact/hooks';
import type { CellAt } from '../../core/formula.ts';
import { cellName } from '../../core/formula.ts';
import { propertyGrid } from '../../core/props.ts';
import type { PropertyGrid } from '../../core/props.ts';
import type { NumberFormat } from '../../core/workbook.ts';
import { isError, shown } from '../../core/workbook.ts';
import { Chart, Segmented, useHeard } from '../../preact/index.ts';
import type { CellStyle, SheetModel } from './model.ts';

const FORMATS: readonly NumberFormat[] = ['general', 'number', 'currency', 'percent'];
const ALIGNS = ['auto', 'left', 'center', 'right'] as const;
const FILLS: Record<string, string | undefined> = { none: undefined, sky: 'rgba(70,160,255,0.18)', mint: 'rgba(60,210,150,0.18)', sun: 'rgba(255,200,70,0.2)', rose: 'rgba(255,90,120,0.18)' };

export function formatGrid(model: SheetModel): PropertyGrid {
  return propertyGrid(
    'Format',
    (g) => {
      const at = model.cursor;
      const style = model.style(at);
      const value = model.value(at);
      const set = (label: string, change: Partial<CellStyle>) => model.restyle(label, (was) => ({ ...was, ...change }));
      g.section(model.rangeName);
      g.read('Value', () => (isError(value) ? `${value.error} (${value.why})` : shown(value, style.format, style.decimals ?? 2) || '(empty)'));
      g.read('Formula', () => model.text(at) || '(empty)');
      g.section('Number');
      g.choice('Format', FORMATS, () => style.format ?? 'general', (format) => set('Number format', { format }));
      g.number('Decimals', () => style.decimals ?? 2, (decimals) => set('Decimals', { decimals }), { min: 0, max: 6, step: 1 });
      g.section('Text');
      g.toggle('Bold', () => Boolean(style.bold), (bold) => set('Bold', { bold }));
      g.toggle('Italic', () => Boolean(style.italic), (italic) => set('Italic', { italic }));
      g.choice('Align', ALIGNS, () => style.align ?? 'auto', (align) => set('Align', { align: align === 'auto' ? undefined : align }));
      g.choice('Fill', Object.keys(FILLS), () => Object.entries(FILLS).find(([, v]) => v === style.fill)?.[0] ?? 'none', (fill) => set('Fill', { fill: FILLS[fill] }));
    },
    { listen: (heard) => model.listen(heard) },
  );
}

/** What the chart draws from the range: the first column of numbers in it, each row named by its first text. */
export function seriesOf(model: SheetModel): { title: string; values: number[]; labels: string[] } | null {
  const { from, to } = model.range;
  if (from.row === to.row && from.col === to.col) return null;
  const column = Array.from({ length: to.col - from.col + 1 }, (_, i) => from.col + i).find((col) => {
    for (let row = from.row; row <= to.row; row += 1) if (typeof model.value({ col, row }) === 'number') return true;
    return false;
  });
  if (column === undefined) return null;
  const values: number[] = [];
  const labels: string[] = [];
  for (let row = from.row; row <= to.row && values.length < 400; row += 1) {
    const v = model.value({ col: column, row });
    if (typeof v !== 'number') continue;
    values.push(v);
    let label = '';
    for (let col = 0; col < column && !label; col += 1) {
      const t = model.value({ col, row } as CellAt);
      if (typeof t === 'string') label = t;
    }
    labels.push(label || String(row + 1));
  }
  const head = from.row > 0 ? model.value({ col: column, row: from.row - 1 }) : null;
  return { title: typeof head === 'string' ? head : cellName({ col: column, row: from.row }), values, labels };
}

export function ChartView({ model }: { model: SheetModel }) {
  useHeard((heard) => model.listen(heard));
  const [kind, setKind] = useState<'bars' | 'line'>('bars');
  const series = seriesOf(model);
  return (
    <div class="sc">
      <div class="sc-head">
        <span>{series ? `${series.title} · ${model.rangeName}` : 'Chart'}</span>
        <Segmented label="Chart kind" options={['bars', 'line'] as const} value={kind} onChange={setKind} names={{ bars: 'Bars', line: 'Line' }} />
      </div>
      {series ? <Chart title={series.title} values={series.values} labels={series.labels} kind={kind} digits={0} /> : <p class="sc-hint">Select a range with numbers in it to chart it.</p>}
    </div>
  );
}

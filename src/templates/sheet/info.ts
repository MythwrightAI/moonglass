// The spreadsheet template as data: its panels, its dock, its options. Its parts are in index.tsx.

import { dock, group, split } from '../../core/dock.ts';
import type { TemplateInfo, TemplateOptions } from '../../core/templates.ts';
import type { NumberFormat } from '../../core/workbook.ts';

export interface SheetData {
  name: string;
  /** Each cell's text by its name: a value, or a formula starting with `=` (`{ "A1": "Region", "F2": "=SUM(B2:E2)" }`). */
  cells: Record<string, string>;
  /** Each cell's number format, by name; ranges as `B2:E6`. */
  formats?: Record<string, NumberFormat>;
  /** Cells set in bold, by name or range. */
  bold?: string[];
  /** Column widths in pixels, by letter. */
  widths?: Record<string, number>;
}

export interface SheetOptions extends TemplateOptions {
  /** How many rows and columns each sheet has. */
  rows: number;
  cols: number;
  /** The sheets and what is in them; the sample's where empty. */
  sheets: SheetData[];
  /** The fills the Format panel offers, by name and CSS colour, in order; `none` is always first. */
  fills: { name: string; colour: string }[];
  /** The chart's kinds, of bars and line, the first shown at the start; `[]` is all. */
  charts: string[];
}

/** The kinds of chart the Chart panel draws. */
export const CHART_KINDS = ['bars', 'line'] as const;
export type ChartKind = (typeof CHART_KINDS)[number];

/** The fills given that are a name and a colour, each name once, in order; one that is not is left out. */
export function fillsOf(given: unknown): { name: string; colour: string }[] {
  const fine = Array.isArray(given) ? given.filter((one) => one && typeof one.name === 'string' && one.name.trim() && one.name !== 'none' && typeof one.colour === 'string' && one.colour.trim()) : [];
  const seen = new Set<string>();
  return fine.filter((one) => !seen.has(one.name) && Boolean(seen.add(one.name)));
}

export const sheetInfo: TemplateInfo<SheetOptions> = {
  id: 'spreadsheet',
  name: 'Spreadsheet',
  description: 'A spreadsheet: a grid of thousands of cells, a formula bar, sheet tabs, formulas that evaluate, formats and a chart of the selection.',
  words: ['spreadsheet', 'sheet', 'sheets', 'excel', 'grid', 'table', 'cells', 'formulas', 'workbook', 'calc', 'numbers', 'budget', 'ledger', 'csv'],
  panels: [
    { id: 'sheet', title: 'Sheet', kind: 'grid', home: 'main' },
    { id: 'format', title: 'Format', kind: 'props', home: 'side' },
    { id: 'chart', title: 'Chart', kind: 'chart', home: 'below' },
  ],
  chrome: { bar: true },
  choices: { charts: CHART_KINDS },
  defaults: {
    title: 'Quarterly budget',
    rows: 1000,
    cols: 26,
    sheets: [],
    fills: [
      { name: 'sky', colour: 'rgba(70,160,255,0.18)' },
      { name: 'mint', colour: 'rgba(60,210,150,0.18)' },
      { name: 'sun', colour: 'rgba(255,200,70,0.2)' },
      { name: 'rose', colour: 'rgba(255,90,120,0.18)' },
    ],
    charts: [...CHART_KINDS],
  },
  dock: () => dock(split('s-main', 'row', { secondPx: 290 }, split('s-grid', 'column', { secondPx: 240 }, group('main', ['sheet']), group('below', ['chart'])), group('side', ['format']))),
};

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
  defaults: { title: 'Quarterly budget', rows: 1000, cols: 26, sheets: [] },
  dock: () => dock(split('s-main', 'row', { secondPx: 290 }, split('s-grid', 'column', { secondPx: 240 }, group('main', ['sheet']), group('below', ['chart'])), group('side', ['format']))),
};

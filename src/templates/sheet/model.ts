// The spreadsheet's state: the sheets (each cell's text and style, column widths), the cell the cursor is on and the
// range selected, the edit under way, and the undo history. Values come from core/workbook.ts, formulas from
// core/formula.ts; a change makes the workbook forget what it worked out.

import type { CellAt } from '../../core/formula.ts';
import { cellName, cellOf, columnIndex, shiftFormula } from '../../core/formula.ts';
import { History } from '../../core/history.ts';
import type { NumberFormat, Value } from '../../core/workbook.ts';
import { isError, Workbook } from '../../core/workbook.ts';
import type { SheetData, SheetOptions } from './info.ts';

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  format?: NumberFormat;
  decimals?: number;
  fill?: string;
}

export interface SheetState {
  name: string;
  cells: Record<string, string>;
  styles: Record<string, CellStyle>;
  widths: Record<number, number>;
}

export const ROW = 24;
export const COLUMN = 96;
export const HEADER = 46;

const SAMPLE: SheetData[] = [
  {
    name: 'Budget',
    cells: {
      A1: 'Region', B1: 'Q1', C1: 'Q2', D1: 'Q3', E1: 'Q4', F1: 'Total', G1: 'Average', H1: 'Growth', I1: 'Target',
      ...Object.fromEntries(
        [
          ['North', 12400, 13150, 14020, 15800],
          ['South', 9800, 10230, 9950, 11400],
          ['East', 15200, 14800, 16300, 17950],
          ['West', 8700, 9400, 10100, 11250],
          ['Online', 21300, 23900, 26750, 31200],
          ['Wholesale', 6400, 6100, 6900, 7300],
        ].flatMap((row, i) => {
          const r = i + 2;
          return [
            [`A${r}`, String(row[0])],
            ...['B', 'C', 'D', 'E'].map((c, j) => [`${c}${r}`, String(row[j + 1])]),
            [`F${r}`, `=SUM(B${r}:E${r})`],
            [`G${r}`, `=AVERAGE(B${r}:E${r})`],
            [`H${r}`, `=(E${r}-B${r})/B${r}`],
            [`I${r}`, `=F${r}*(1+Assumptions!$B$2)`],
          ];
        }),
      ),
      A9: 'Total', B9: '=SUM(B2:B7)', C9: '=SUM(C2:C7)', D9: '=SUM(D2:D7)', E9: '=SUM(E2:E7)', F9: '=SUM(F2:F7)', G9: '=AVERAGE(G2:G7)', H9: '=(E9-B9)/B9', I9: '=SUM(I2:I7)',
      A11: 'Best quarter', B11: '=MAX(B9:E9)',
      A12: 'Online share', B12: '=F6/F9',
      A13: 'On target?', B13: '=IF(F9>Assumptions!B5,"Yes","Not yet")',
    },
    formats: { 'B2:G9': 'currency', 'I2:I9': 'currency', 'H2:H9': 'percent', B11: 'currency', B12: 'percent' },
    bold: ['A1:I1', 'A9:I9'],
    widths: { A: 116 },
  },
  {
    name: 'Assumptions',
    cells: { A1: 'Assumption', B1: 'Value', A2: 'Growth target', B2: '8%', A3: 'Tax rate', B3: '21%', A4: 'EUR per USD', B4: '0.92', A5: 'Year target', B5: '330000', A7: 'Change B2 and watch Target on the Budget sheet follow.' },
    formats: { 'B2:B3': 'percent', B5: 'currency' },
    bold: ['A1:B1'],
    widths: { A: 140 },
  },
];

/** The cells a name or range (`B2:E6`) covers. */
export function cellsIn(range: string): string[] {
  const [a, b] = range.split(':');
  const from = cellOf(a ?? '');
  const to = cellOf(b ?? a ?? '');
  if (!from || !to) return [];
  const out: string[] = [];
  for (let row = Math.min(from.row, to.row); row <= Math.max(from.row, to.row); row += 1) for (let col = Math.min(from.col, to.col); col <= Math.max(from.col, to.col); col += 1) out.push(cellName({ col, row }));
  return out;
}

function sheetOf(data: SheetData): SheetState {
  const styles: Record<string, CellStyle> = {};
  for (const [range, format] of Object.entries(data.formats ?? {})) for (const one of cellsIn(range)) styles[one] = { ...styles[one], format, decimals: format === 'currency' ? 0 : format === 'percent' ? 1 : 2 };
  for (const range of data.bold ?? []) for (const one of cellsIn(range)) styles[one] = { ...styles[one], bold: true };
  const widths: Record<number, number> = {};
  for (const [letters, px] of Object.entries(data.widths ?? {})) if (columnIndex(letters) >= 0) widths[columnIndex(letters)] = px;
  return { name: data.name, cells: { ...data.cells }, styles, widths };
}

type Heard = () => void;

export interface Editing {
  text: string;
  /** Started by typing (arrows end it, as in a spreadsheet) or to change what is there (arrows move in the text). */
  mode: 'enter' | 'edit';
  /** Where it is typed: in the cell or the formula bar. */
  where: 'cell' | 'bar';
}

export class SheetModel {
  sheets: SheetState[];
  readonly history: History<SheetState[]>;
  readonly rows: number;
  readonly cols: number;
  active = 0;
  cursor: CellAt = { col: 0, row: 0 };
  anchor: CellAt = { col: 0, row: 0 };
  editing: Editing | null = null;
  readonly book: Workbook;
  private copied: { from: CellAt; cells: { at: CellAt; text: string; style?: CellStyle }[]; cut: boolean; sheet: number } | null = null;
  private heard = new Set<Heard>();

  constructor(options: SheetOptions) {
    this.rows = Math.max(10, Math.min(100_000, Math.round(options.rows)));
    this.cols = Math.max(2, Math.min(702, Math.round(options.cols)));
    this.sheets = (options.sheets.length ? options.sheets : SAMPLE).map(sheetOf);
    this.history = new History(this.sheets, 'Open');
    this.book = new Workbook({ sheets: () => this.sheets.map((one) => one.name), text: (sheet, cell) => this.sheets.find((one) => one.name === sheet)?.cells[cell] });
    if (!options.sheets.length) {
      this.cursor = { col: 5, row: 1 };
      this.anchor = { col: 5, row: 6 };
    }
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  tell(): void {
    for (const one of this.heard) one();
  }

  get sheet(): SheetState {
    return this.sheets[this.active]!;
  }

  text(at: CellAt): string {
    return this.sheet.cells[cellName(at)] ?? '';
  }

  value(at: CellAt): Value {
    return this.book.value(this.sheet.name, cellName(at));
  }

  style(at: CellAt): CellStyle {
    return this.sheet.styles[cellName(at)] ?? {};
  }

  width(col: number): number {
    return this.sheet.widths[col] ?? COLUMN;
  }

  /** The range selected, its corners in order. */
  get range(): { from: CellAt; to: CellAt } {
    return { from: { col: Math.min(this.cursor.col, this.anchor.col), row: Math.min(this.cursor.row, this.anchor.row) }, to: { col: Math.max(this.cursor.col, this.anchor.col), row: Math.max(this.cursor.row, this.anchor.row) } };
  }

  /** The range's name, `B2` or `B2:E6`. */
  get rangeName(): string {
    const { from, to } = this.range;
    return from.col === to.col && from.row === to.row ? cellName(from) : `${cellName(from)}:${cellName(to)}`;
  }

  /** Every cell selected. */
  selected(): CellAt[] {
    const { from, to } = this.range;
    const out: CellAt[] = [];
    for (let row = from.row; row <= to.row && out.length < 50_000; row += 1) for (let col = from.col; col <= to.col; col += 1) out.push({ col, row });
    return out;
  }

  /** Changes cells (and styles) of the sheet showing: one step in the history. */
  change(label: string, cells: Record<string, string | null>, styles: Record<string, CellStyle | null> = {}, widths: Record<number, number> = {}): void {
    const sheet = this.sheet;
    const nextCells = { ...sheet.cells };
    for (const [name, text] of Object.entries(cells)) {
      if (text === null || text === '') delete nextCells[name];
      else nextCells[name] = text;
    }
    const nextStyles = { ...sheet.styles };
    for (const [name, style] of Object.entries(styles)) {
      if (style === null) delete nextStyles[name];
      else nextStyles[name] = style;
    }
    this.commit(this.sheets.map((one, i) => (i === this.active ? { ...one, cells: nextCells, styles: nextStyles, widths: { ...one.widths, ...widths } } : one)), label);
  }

  commit(sheets: SheetState[], label: string): void {
    this.sheets = sheets;
    this.history.push(sheets, label);
    this.book.forget();
    this.tell();
  }

  undo(): boolean {
    const back = this.history.undo();
    if (!back) return false;
    this.restore(back);
    return true;
  }

  redo(): boolean {
    const again = this.history.redo();
    if (!again) return false;
    this.restore(again);
    return true;
  }

  private restore(sheets: SheetState[]): void {
    this.sheets = sheets;
    this.active = Math.min(this.active, sheets.length - 1);
    this.editing = null;
    this.book.forget();
    this.tell();
  }

  /** Moves the cursor; with `extend`, the range grows from where it was anchored. */
  go(at: CellAt, extend = false): void {
    const held = { col: Math.max(0, Math.min(this.cols - 1, at.col)), row: Math.max(0, Math.min(this.rows - 1, at.row)) };
    this.cursor = held;
    if (!extend) this.anchor = held;
    this.tell();
  }

  /** The cursor moved by `cols`, `rows`; `edge` jumps to the end of the data the way Ctrl and an arrow do. */
  step(cols: number, rows: number, extend = false, edge = false): void {
    if (!edge) return this.go({ col: this.cursor.col + cols, row: this.cursor.row + rows }, extend);
    const filled = (at: CellAt) => Boolean(this.sheet.cells[cellName(at)]);
    let at = { ...this.cursor };
    const next = (p: CellAt) => ({ col: p.col + cols, row: p.row + rows });
    const inside = (p: CellAt) => p.col >= 0 && p.row >= 0 && p.col < this.cols && p.row < this.rows;
    if (filled(at) && inside(next(at)) && filled(next(at))) while (inside(next(at)) && filled(next(at))) at = next(at);
    else {
      at = next(at);
      while (inside(at) && !filled(at) && inside(next(at))) at = next(at);
    }
    this.go(at, extend);
  }

  begin(mode: Editing['mode'], where: Editing['where'], text?: string): void {
    this.editing = { text: text ?? this.text(this.cursor), mode, where };
    this.tell();
  }

  type(text: string): void {
    if (!this.editing) this.begin('edit', 'bar', text);
    else this.editing = { ...this.editing, text };
    this.tell();
  }

  /** Writes what is being typed into the cell, and moves by `cols`, `rows`. */
  commitEdit(cols = 0, rows = 0): void {
    const edit = this.editing;
    if (!edit) return;
    this.editing = null;
    if (edit.text !== this.text(this.cursor)) this.change('Typing', { [cellName(this.cursor)]: edit.text });
    if (cols || rows) this.go({ col: this.cursor.col + cols, row: this.cursor.row + rows });
    else this.tell();
  }

  cancelEdit(): void {
    if (!this.editing) return;
    this.editing = null;
    this.tell();
  }

  clear(): boolean {
    const names = this.selected().map(cellName).filter((one) => this.sheet.cells[one] !== undefined);
    if (!names.length) return false;
    this.change('Clear', Object.fromEntries(names.map((one) => [one, null])));
    return true;
  }

  /** Changes the style of every cell selected. */
  restyle(label: string, change: (was: CellStyle) => CellStyle): void {
    this.change(label, {}, Object.fromEntries(this.selected().map((at) => [cellName(at), change(this.style(at))])));
  }

  copy(cut: boolean): boolean {
    this.copied = { from: this.range.from, cut, sheet: this.active, cells: this.selected().map((at) => ({ at, text: this.text(at), style: this.sheet.styles[cellName(at)] })) };
    return true;
  }

  /** Pastes what was copied at the cursor, formulas moved with it; a cut is taken from where it was. */
  paste(): boolean {
    const held = this.copied;
    if (!held) return false;
    const dc = this.cursor.col - held.from.col;
    const dr = this.cursor.row - held.from.row;
    const cells: Record<string, string | null> = {};
    const styles: Record<string, CellStyle | null> = {};
    if (held.cut && held.sheet === this.active) for (const one of held.cells) cells[cellName(one.at)] = null;
    for (const one of held.cells) {
      const to = { col: one.at.col + dc, row: one.at.row + dr };
      if (to.col >= this.cols || to.row >= this.rows) continue;
      cells[cellName(to)] = held.cut ? one.text : shiftFormula(one.text, dc, dr);
      styles[cellName(to)] = one.style ?? null;
    }
    this.change(held.cut ? 'Move' : 'Paste', cells, styles);
    if (held.cut) this.copied = null;
    return true;
  }

  /** The cell at the top of the range filled down (or across) the range, formulas moved with it. */
  fill(down: boolean): boolean {
    const { from, to } = this.range;
    if (down ? from.row === to.row : from.col === to.col) return false;
    const cells: Record<string, string | null> = {};
    for (let col = from.col; col <= to.col; col += 1)
      for (let row = from.row; row <= to.row; row += 1) {
        const source = down ? { col, row: from.row } : { col: from.col, row };
        if (source.col === col && source.row === row) continue;
        cells[cellName({ col, row })] = shiftFormula(this.text(source), col - source.col, row - source.row);
      }
    this.change(down ? 'Fill down' : 'Fill right', cells);
    return true;
  }

  /** A SUM of the numbers above the cursor (or to its left), as a spreadsheet's AutoSum makes it. */
  autoSum(): boolean {
    const at = this.cursor;
    const isNumber = (p: CellAt) => typeof this.value(p) === 'number';
    let row = at.row - 1;
    while (row >= 0 && isNumber({ col: at.col, row })) row -= 1;
    if (row < at.row - 1) return this.change('AutoSum', { [cellName(at)]: `=SUM(${cellName({ col: at.col, row: row + 1 })}:${cellName({ col: at.col, row: at.row - 1 })})` }), true;
    let col = at.col - 1;
    while (col >= 0 && isNumber({ col, row: at.row })) col -= 1;
    if (col < at.col - 1) return this.change('AutoSum', { [cellName(at)]: `=SUM(${cellName({ col: col + 1, row: at.row })}:${cellName({ col: at.col - 1, row: at.row })})` }), true;
    return false;
  }

  addSheet(): void {
    let n = this.sheets.length + 1;
    while (this.sheets.some((one) => one.name === `Sheet${n}`)) n += 1;
    this.commit([...this.sheets, { name: `Sheet${n}`, cells: {}, styles: {}, widths: {} }], 'New sheet');
    this.show(this.sheets.length - 1);
  }

  renameSheet(index: number, name: string): void {
    const clean = name.trim();
    if (!clean || this.sheets.some((one, i) => i !== index && one.name.toLowerCase() === clean.toLowerCase())) return;
    this.commit(this.sheets.map((one, i) => (i === index ? { ...one, name: clean } : one)), 'Rename sheet');
  }

  show(index: number): void {
    if (index < 0 || index >= this.sheets.length) return;
    this.commitEdit();
    this.active = index;
    this.cursor = { col: 0, row: 0 };
    this.anchor = { col: 0, row: 0 };
    this.tell();
  }

  /** The numbers selected, and their sum, average and count, for the status line. */
  summary(): { sum: number; average: number; count: number; numbers: number } | null {
    const all = this.selected();
    if (all.length < 2) return null;
    const values = all.map((at) => this.value(at));
    const numbers = values.filter((one): one is number => typeof one === 'number');
    const sum = numbers.reduce((a, b) => a + b, 0);
    return { sum, average: numbers.length ? sum / numbers.length : 0, count: values.filter((one) => one !== null && !isError(one)).length, numbers: numbers.length };
  }
}

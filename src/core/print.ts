// Printing (moonglass-165), pure: the paper there is in its sizes, a page's size turned, the rule that tells the browser the paper
// and its margin, how much of a view printed as it is seen fits across the paper, and labels laid on sheets several to a page.
// Printed by `src/preact/print.tsx`; lengths are millimetres, as paper is measured.

export interface Paper {
  id: string;
  name: string;
  /** Upright, in millimetres. */
  width: number;
  height: number;
}

export type Orientation = 'portrait' | 'landscape';

export const PAPERS: readonly Paper[] = [
  { id: 'a4', name: 'A4', width: 210, height: 297 },
  { id: 'a5', name: 'A5', width: 148, height: 210 },
  { id: 'a3', name: 'A3', width: 297, height: 420 },
  { id: 'letter', name: 'Letter', width: 215.9, height: 279.4 },
  { id: 'legal', name: 'Legal', width: 215.9, height: 355.6 },
];

/** A millimetre in CSS pixels: 96 to the inch. */
export const MM = 96 / 25.4;

/** A paper by its id or name, any case; null where there is none such. */
export function paperOf(id: string): Paper | null {
  const asked = id.trim().toLowerCase();
  return PAPERS.find((one) => one.id === asked || one.name.toLowerCase() === asked) ?? null;
}

/** A sheet's width and height as it is turned. */
export function sheetOf(paper: Paper, orientation: Orientation = 'portrait'): { width: number; height: number } {
  const [short, long] = [Math.min(paper.width, paper.height), Math.max(paper.width, paper.height)];
  return orientation === 'landscape' ? { width: long, height: short } : { width: short, height: long };
}

/** The rule that tells the browser the paper, turned, and the margin round what is printed. */
export function pageRule(paper: Paper, orientation: Orientation = 'portrait', margin = 10): string {
  const { width, height } = sheetOf(paper, orientation);
  return `@page { size: ${+width.toFixed(2)}mm ${+height.toFixed(2)}mm; margin: ${+margin.toFixed(2)}mm; }`;
}

/** How much a view `width` CSS pixels wide is drawn at, printed as it is seen across the paper inside its margins: never larger. */
export function printScale(width: number, paper: Paper, orientation: Orientation = 'portrait', margin = 10): number {
  if (width <= 0) return 1;
  const room = (sheetOf(paper, orientation).width - 2 * margin) * MM;
  return Math.min(1, room / width);
}

export interface LabelLayout {
  columns: number;
  rows: number;
  perPage: number;
  /** Where the first label's corner stands on the sheet, so that the labels are in the middle of it, in millimetres. */
  left: number;
  top: number;
}

/**
 * How many labels of `label` go on a sheet, `gap` apart and at least `margin` from its edges, in the middle of it. A label
 * larger than the sheet goes once a page.
 */
export function labelsLaid(sheet: { width: number; height: number }, label: { width: number; height: number }, gap: { x: number; y: number } = { x: 0, y: 0 }, margin = 0): LabelLayout {
  const fit = (room: number, size: number, apart: number) => Math.max(1, Math.floor((room - 2 * margin + apart + 1e-6) / (size + apart)));
  const [columns, rows] = [fit(sheet.width, label.width, gap.x), fit(sheet.height, label.height, gap.y)];
  const [wide, tall] = [columns * label.width + (columns - 1) * gap.x, rows * label.height + (rows - 1) * gap.y];
  return { columns, rows, perPage: columns * rows, left: Math.max(0, (sheet.width - wide) / 2), top: Math.max(0, (sheet.height - tall) / 2) };
}

/** Where the label at `index` of a page stands, in millimetres, along its rows. */
export function labelAt(index: number, laid: LabelLayout, label: { width: number; height: number }, gap: { x: number; y: number } = { x: 0, y: 0 }): { left: number; top: number } {
  const [row, column] = [Math.floor(index / laid.columns), index % laid.columns];
  return { left: laid.left + column * (label.width + gap.x), top: laid.top + row * (label.height + gap.y) };
}

/** Things in pages of `perPage`, the last as full as it comes. */
export function pagesOf<T>(items: readonly T[], perPage: number): T[][] {
  const pages: T[][] = [];
  for (let at = 0; at < items.length; at += Math.max(1, perPage)) pages.push(items.slice(at, at + Math.max(1, perPage)));
  return pages;
}

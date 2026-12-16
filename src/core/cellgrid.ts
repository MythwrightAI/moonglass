// A grid of cells in colours (moonglass-165): how busy each hour of each day was, a year of days, a memory's blocks. Pure:
// how large a cell is in the room there is, which one a point is over, where the arrows go, and how strong a value's colour
// is between the least and the most there are. Drawn on one canvas by `src/preact/cellgrid.tsx`, so ten thousand are as
// cheap as ten.

export interface Cell {
  /** How much: its colour from faint (the least there is) to full (the most). Null or left out: an empty cell. */
  value?: number | null;
  /** One of the look's eight colours, 1 to 8; without a value, the cell is of that kind and drawn at full. */
  tone?: number;
  /** What it says as it is pointed at or walked to: `12 cars`. */
  says?: string;
}

export interface CellPlace {
  row: number;
  column: number;
}

export interface CellLayout {
  /** Each cell's side, the gap round it left out. */
  size: number;
  gap: number;
  width: number;
  height: number;
}

/** The largest cells that fit across `width`, between the least and the most a side may be; a gap of a pixel or two between them. */
export function layCells(rows: number, columns: number, width: number, least = 4, most = 24): CellLayout {
  const whole = Math.max(1, columns);
  const step = Math.max(least + 1, Math.min(most + 2, Math.floor(width / whole)));
  const gap = step >= 10 ? 2 : 1;
  return { size: step - gap, gap, width: whole * step - gap, height: Math.max(0, rows * step - gap) };
}

/** The cell a point is over, the gap after it being its own; null outside the grid. */
export function cellAt(x: number, y: number, rows: number, columns: number, { size, gap }: CellLayout): CellPlace | null {
  const [column, row] = [Math.floor(x / (size + gap)), Math.floor(y / (size + gap))];
  return row >= 0 && column >= 0 && row < rows && column < columns ? { row, column } : null;
}

/** Where a key goes from a cell: the arrows one, Home and End along its row, with Ctrl to the grid's corners, PageUp and PageDown down its column. */
export function cellStep(key: string, { row, column }: CellPlace, rows: number, columns: number, ctrl = false): CellPlace | null {
  const [down, along] = [rows - 1, columns - 1];
  const to: Record<string, CellPlace> = {
    ArrowLeft: { row, column: ctrl ? 0 : column - 1 },
    ArrowRight: { row, column: ctrl ? along : column + 1 },
    ArrowUp: { row: ctrl ? 0 : row - 1, column },
    ArrowDown: { row: ctrl ? down : row + 1, column },
    Home: { row: ctrl ? 0 : row, column: 0 },
    End: { row: ctrl ? down : row, column: along },
    PageUp: { row: 0, column },
    PageDown: { row: down, column },
  };
  const at = to[key];
  return at ? { row: Math.max(0, Math.min(down, at.row)), column: Math.max(0, Math.min(along, at.column)) } : null;
}

/** The least and the most of the values there are; null where there is none. */
export function cellRange(values: Iterable<number | null | undefined>): { least: number; most: number } | null {
  let [least, most] = [Infinity, -Infinity];
  for (const value of values) if (value !== null && value !== undefined && Number.isFinite(value)) [least, most] = [Math.min(least, value), Math.max(most, value)];
  return least > most ? null : { least, most };
}

/** How strong a value's colour is: 0.15 at the least there is, so that it is told from an empty cell, and 1 at the most. Nothing of nothing is empty. */
export function cellStrength(value: number, { least, most }: { least: number; most: number }): number {
  if (value === 0 && least >= 0) return 0;
  const from = least >= 0 ? 0 : least;
  return most <= from ? 1 : 0.15 + 0.85 * Math.max(0, Math.min(1, (value - from) / (most - from)));
}

/** Which of a line of labels are written where each has `step` px: as many as stand clear of one another, the first always. */
export function labelsClear(labels: readonly string[], step: number, letter: number): number[] {
  const shown: number[] = [];
  let free = -Infinity;
  labels.forEach((label, n) => {
    if (!label || n * step < free) return;
    shown.push(n);
    free = n * step + label.length * letter + 6;
  });
  return shown;
}

/** Which rows have their name written, where each is `step` px: all that have one, or as many as a line of words has room for. */
export function rowsClear(labels: readonly string[], step: number, line = 15): number[] {
  const shown: number[] = [];
  let free = -Infinity;
  labels.forEach((label, n) => {
    if (!label || n * step < free) return;
    shown.push(n);
    free = n * step + line;
  });
  return shown;
}

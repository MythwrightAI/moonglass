// A page's blocks in columns (moonglass-126, M8; decision 0169), as plain values: how wide each column is, as shares of
// the row that add up to one, kept as the app's data; an edge between two moved by a handle, neither narrower than the
// least; and when the row is too narrow, the columns standing one over another, as Mythwright's page draws its layout
// blocks (`layoutblocks.css`: two or three equal columns 20 px apart, one under another under 560 px).

/** The fewest and the most columns a row holds. */
export const LEAST_COLUMNS = 2;
export const MOST_COLUMNS = 4;
/** The narrowest a column may be dragged to, as a share of the row. */
export const LEAST_SHARE = 0.15;
/** Under this width (CSS pixels) the columns stand one over another. */
export const STACK_BELOW = 560;
/** The room between two columns, at the look's usual density. */
export const COLUMN_GAP = 20;
/** How far an arrow key moves an edge, as a share of the row; with Shift, four times as far. */
export const EDGE_STEP = 0.02;

/** Equal shares for `count` columns. */
export function evenShares(count: number): number[] {
  const n = Math.max(LEAST_COLUMNS, Math.min(MOST_COLUMNS, Math.round(count)));
  return Array.from({ length: n }, () => 1 / n);
}

/**
 * Shares as the app kept them, held to their shape: as many as `count`, each a number above nought, made to add up to one;
 * the even shares where what is kept does not fit (another count, or nothing kept).
 */
export function sharesOf(kept: readonly unknown[] | null | undefined, count: number): number[] {
  const even = evenShares(count);
  if (!kept || kept.length !== even.length || !kept.every((one) => typeof one === 'number' && Number.isFinite(one) && one > 0)) return even;
  const sum = (kept as number[]).reduce((a, b) => a + b, 0);
  return (kept as number[]).map((one) => one / sum);
}

/**
 * The shares with the edge after column `edge` moved by `by` (a share of the row): the column before it grows as the one
 * after shrinks, neither below `LEAST_SHARE`; the rest as they were.
 */
export function movedEdge(shares: readonly number[], edge: number, by: number): number[] {
  if (edge < 0 || edge >= shares.length - 1 || !Number.isFinite(by)) return [...shares];
  const pair = shares[edge]! + shares[edge + 1]!;
  const before = Math.max(LEAST_SHARE, Math.min(pair - LEAST_SHARE, shares[edge]! + by));
  const next = [...shares];
  next[edge] = before;
  next[edge + 1] = pair - before;
  return next;
}

/** Whether the columns stand one over another in a row `width` CSS pixels wide. */
export const stacked = (width: number): boolean => width > 0 && width < STACK_BELOW;

/** The CSS grid's columns for the shares: each a fraction of what the gaps leave. */
export const gridOf = (shares: readonly number[]): string => shares.map((one) => `minmax(0, ${Math.round(one * 10000) / 100}fr)`).join(' ');

/** The edge's place in words for the keyboard's reader: "Columns at 40% and 60%". */
export const edgeSaid = (shares: readonly number[], edge: number): string => `Columns at ${Math.round(shares[edge]! * 100)}% and ${Math.round(shares[edge + 1]! * 100)}%`;

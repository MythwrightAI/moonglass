// The cells of a table's columns that stay as the rest are scrolled sideways (`core/frozen.ts`): where each stands is a
// variable on the table, so that a column widened moves those after it with one write a frame.

import { heldLefts } from '../core/frozen.ts';

/** The table's variables for where each column that stays stands. */
export const heldStyle = (widths: readonly number[], held: number, numbers: number): Record<string, string> => Object.fromEntries(heldLefts(widths, held, numbers).slice(0, held).map((left, n) => [`--mg-held-${n}`, `${left}px`]));

export const heldClass = (column: number, held: number): string => (column >= held ? '' : column === held - 1 ? ' mg-held mg-held-last' : ' mg-held');

/** Where a cell of one stands; in the head (`over`) each over the next, so that the edge it is widened by is not under that. */
export const heldAt = (column: number, held: number, over = false): Record<string, string | number> | undefined => (column < held ? { left: `var(--mg-held-${column})`, ...(over ? { zIndex: held - column } : {}) } : undefined);

// A table scrolled across so that the column the keys, a press or writing came to is in sight (moonglass-394): beside the
// columns that stay at the left and clear of what is held at the right. The rule is `scrollAcross` (`core/cells.ts`).
// Asked each time somebody comes to a cell, the same column as before too.

import type { RefObject } from 'preact';
import { useRef } from 'preact/hooks';
import type { CameBy } from '../core/cells.ts';
import { scrollAcross } from '../core/cells.ts';
import { heldLefts } from '../core/frozen.ts';
import type { Laid } from './tablewidth.ts';
import { heldRight } from './tablewidth.ts';

/** The fade before what is held at the right, or at the edge where nothing is (table.css). */
const FADE = 28;

export function useAcross(box: RefObject<HTMLDivElement | null>, widths: readonly number[], held: number, laid: Laid, asCards: boolean): (column: number, by?: CameBy) => void {
  // As the table was last drawn, for an answer that comes after it has been drawn again.
  const drawn = useRef({ widths, held, laid, asCards });
  drawn.current = { widths, held, laid, asCards };
  return (column, by = 'keys') => {
    const el = box.current;
    const { widths, held, laid, asCards } = drawn.current;
    // Cards do not scroll across, and a column that stays is always in sight; the rest are seen beside those that do. An
    // answer may come once the table is gone.
    if (!el || asCards || column < held) return;
    const to = scrollAcross(column - held, widths.slice(held), heldLefts(widths, held, laid.number)[held]!, el.scrollLeft, el.clientWidth, { right: heldRight(laid), fade: FADE, by });
    if (to !== null) el.scrollLeft = to;
  };
}

import { exactly, momentOf } from '../core/moments.ts';
import { tooltip } from '../core/tooltip.ts';
import { shownCell } from '../core/cells.ts';
import type { Cell, Field } from '../core/windowed.ts';

/** A time's cell as Mythwright's: how long ago, in the dim ink, and exactly when where it is pointed at (gap 109). */
export function When({ field, value }: { field: Field; value: Cell | undefined }) {
  const ms = momentOf(value);
  if (ms === null) return null;
  return (
    <time class="mg-cell-when" dateTime={new Date(ms).toISOString()} {...tooltip(exactly(ms, field.clock))}>
      {shownCell(field, value)}
    </time>
  );
}

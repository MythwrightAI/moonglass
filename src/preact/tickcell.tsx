// What a `checkbox` column's cell holds: a box to tick, or a switch where its field says `tickAs: 'switch'` (moonglass-247), as the
// classic client's list of agents has them. Either is turned by a press on it or by Space with the cell chosen; the table asks the
// app, and shows it turned while the answer is awaited.

import { shownCell } from '../core/cells.ts';
import type { Cell, Field } from '../core/windowed.ts';

/** What a press has to be on to turn one: the cell round it only chooses the row. */
export const TICKS = '.mg-check, .mg-line-switch';

/** A cell being turned: which it is, and to what. */
export interface Turning {
  at: string;
  to: boolean;
}

/** A box to tick or a switch; `may` is whether it may be turned here, one that may not faint. */
export function TickCell({ field, value, may }: { field: Field; value: Cell | undefined; may: boolean }) {
  const on = Boolean(value);
  if (field.tickAs !== 'switch') return <span class="mg-check" data-on={on ? 'true' : 'false'} role="img" aria-label={shownCell(field, value)} />;
  return (
    <span class="mg-line-switch" role="switch" aria-checked={on} aria-label={field.name} aria-disabled={may ? undefined : true} data-on={on ? 'true' : 'false'}>
      <span />
    </span>
  );
}

// The bar a table shows while rows are chosen (decision 0034): how many, what may be done with them (the app's
// `app.rowActions` for this table and these rows), and × to let them go. An action is asked and answers yes, or no with a
// sentence, said as a toast; done, the rows are let go. It is given the rows that were chosen, wherever they stand as it is
// pressed (moonglass-207). It comes and goes by presence.
//
//   <BulkBar app={app} table="Orders" source={source} picked={picked} onPick={setPicked} />

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { ask } from '../core/cells.ts';
import type { Called, Picked } from '../core/picking.ts';
import { bulkRows, actionsFor, NOTHING_PICKED, pickedRows, pickedSaid, placed } from '../core/picking.ts';
import { tooltip } from '../core/tooltip.ts';
import type { TableSource } from '../core/windowed.ts';
import { Glyph } from './glyphs.tsx';
import { Presence } from './presence.tsx';
import type { RowKey } from './rowkey.ts';
import { keysNow } from './rowkey.ts';
import { useHeard } from './workbench.tsx';

export interface BulkBarProps {
  app: MoonGlass;
  /** The table's label: the actions offered are those for it. */
  table: string;
  source: TableSource & { sourceAt?(index: number): number | null };
  elsewhere?: string;
  picked: Picked;
  onPick: (next: Picked) => void;
  /** What a row is known by, as the table's: the rows chosen are then the same ones as others come and go. */
  rowKey?: RowKey;
  /** What the rows are, one and several (`['order', 'orders']`): "2 orders chosen". */
  called?: Called;
}

/**
 * The bar of what may be done with the rows chosen in a table, and how many they are.
 * @also select many rows, batch actions
 */
export function BulkBar({ elsewhere, app, table, source, picked, onPick, rowKey, called }: BulkBarProps) {
  useHeard((heard) => app.rowActions.listen(heard));
  const [busy, setBusy] = useState<string | null>(null);
  const now = () => {
    const at = pickedRows(placed(picked, source.count(), keysNow(source, rowKey)), source.count());
    return { at, rows: bulkRows(source, at) };
  };
  const { at, rows } = now();
  const offered = at.length ? actionsFor(app.rowActions.list(), table, rows) : [];
  const run = async (id: string) => {
    const action = app.rowActions.get(id);
    if (!action || busy) return;
    // As the rows stand at the press, which may be before what changed is drawn.
    const { at, rows } = now();
    if (!at.length) return void onPick(NOTHING_PICKED);
    if (at.some((index) => source.loading?.(index) || source.failed?.(index))) return void app.toasts.add('Some of the rows chosen have not come yet: try again in a moment.', { kind: 'error' });
    setBusy(id);
    const answer = await ask(() => action.run(rows, at.map((index) => source.sourceAt?.(index) ?? index)));
    setBusy(null);
    if (!answer.ok) return void app.toasts.add(answer.why!, { kind: 'error' });
    app.toasts.add(`${action.name}: ${pickedSaid(at.length, called).replace(' chosen', '')}`, { kind: 'done' });
    onPick(NOTHING_PICKED);
  };
  return (
    <Presence show={at.length > 0} kind="slide-up">
      <div class="mg-bulk" role="toolbar" aria-label={`${pickedSaid(at.length, called)} in ${table}`} aria-busy={busy !== null || undefined}>
        <span class="mg-bulk-said">{pickedSaid(at.length, called)}{elsewhere && ', ' + elsewhere}</span>
        {offered.map((one) => (
          <button key={one.id} type="button" class={`mg-bulk-action${one.danger ? ' mg-danger' : ''}`} disabled={busy !== null} onClick={() => void run(one.id)}>
            {one.name}
          </button>
        ))}
        <button type="button" class="mg-bulk-clear" aria-label="Clear" {...tooltip('Clear', 'Esc')} onClick={() => onPick(NOTHING_PICKED)}>
          <Glyph name="cross" />
        </button>
      </div>
    </Presence>
  );
}

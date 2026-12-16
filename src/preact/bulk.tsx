// The bar a table shows while rows are chosen (decision 0034): how many, what may be done with them (the app's
// `app.rowActions` for this table and these rows), and Clear. An action is asked and answers yes, or no with a
// sentence, said as a toast; done, the rows are let go. It comes and goes by presence.
//
//   <BulkBar app={app} table="Orders" source={source} picked={picked} onPick={setPicked} />

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { ask } from '../core/cells.ts';
import type { Picked } from '../core/picking.ts';
import { actionsFor, NOTHING_PICKED, pickedRows, pickedSaid } from '../core/picking.ts';
import type { Row, TableSource } from '../core/windowed.ts';
import { Presence } from './presence.tsx';
import { useHeard } from './workbench.tsx';

export interface BulkBarProps {
  app: MoonGlass;
  /** The table's label: the actions offered are those for it. */
  table: string;
  source: TableSource & { sourceAt?(index: number): number | null };
  picked: Picked;
  onPick: (next: Picked) => void;
}

/**
 * The bar of what may be done with the rows chosen in a table, and how many they are.
 * @also select many rows, batch actions
 */
export function BulkBar({ app, table, source, picked, onPick }: BulkBarProps) {
  useHeard((heard) => app.rowActions.listen(heard));
  const [busy, setBusy] = useState<string | null>(null);
  const at = pickedRows(picked, source.count());
  const rows: Row[] = at.map((index) => source.read(index, index + 1)[0] ?? {});
  const offered = at.length ? actionsFor(app.rowActions.list(), table, rows) : [];
  const run = async (id: string) => {
    const action = app.rowActions.get(id);
    if (!action || busy) return;
    setBusy(id);
    const answer = await ask(() => action.run(rows, at.map((index) => source.sourceAt?.(index) ?? index)));
    setBusy(null);
    if (!answer.ok) return void app.toasts.add(answer.why!, { kind: 'error' });
    app.toasts.add(`${action.name}: ${pickedSaid(at.length).replace(' chosen', '')}`, { kind: 'done' });
    onPick(NOTHING_PICKED);
  };
  return (
    <Presence show={at.length > 0} kind="slide-up">
      <div class="mg-bulk" role="toolbar" aria-label={`${pickedSaid(at.length)} in ${table}`} aria-busy={busy !== null || undefined}>
        <span class="mg-bulk-said">{pickedSaid(at.length)}</span>
        {offered.map((one) => (
          <button key={one.id} type="button" class={`mg-bulk-action${one.danger ? ' mg-danger' : ''}`} disabled={busy !== null} onClick={() => void run(one.id)}>
            {one.name}
          </button>
        ))}
        <button type="button" class="mg-bulk-clear" onClick={() => onPick(NOTHING_PICKED)}>
          Clear
        </button>
      </div>
    </Presence>
  );
}

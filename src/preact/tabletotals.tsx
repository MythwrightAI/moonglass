// What stands under a table's rows: its line of totals (moonglass-107), each under its own column and in sight however far
// the rows are scrolled, and its foot, with what adds a row and how many there are.

import { tooltip } from '../core/tooltip.ts';
import type { Field } from '../core/windowed.ts';
import { Glyph } from './glyphs.tsx';
import { heldAt, heldClass } from './heldcells.ts';

/** What stands under a column: what it is (Sum), and the figure. */
export interface ColumnTotal {
  name: string;
  said: string;
}

/** `after` is a class for each column the lines have after their fields ('' for the one that only fills). */
export function TableTotals({ all, fields, numbers, after, of, held = 0 }: { all?: string; fields: readonly Field[]; numbers: boolean; after: readonly string[]; of: (field: Field) => ColumnTotal | null; held?: number }) {
  return (
    <div class="mg-table-totals" role="row" aria-label={all ?? "Totals"}>
      {numbers && <div class="mg-cell mg-frozen" role="rowheader" aria-label="Totals" />}
      {fields.map((field, column) => {
        const total = of(field);
        return (
          <div key={field.id} class={`mg-cell mg-total${field.kind === 'number' ? ' mg-number' : ''}${heldClass(column, held)}`} style={heldAt(column, held)} role="gridcell" data-total={total ? field.id : undefined} {...(total ? tooltip(`${total.name} of ${field.name}: ${total.said}`) : {})}>
            {total && (
              <>
                <span class="mg-total-name">{all && all + ' · '}{total.name}</span> <span class="mg-total-said">{total.said}</span>
              </>
            )}
          </div>
        );
      })}
      {after.map((name, at) => (
        <div key={`after-${at}`} class={name ? `mg-cell ${name}` : 'mg-cell'} role="presentation" />
      ))}
    </div>
  );
}

/** The foot: + and what adds a row, where there is something that does, and the count. */
export function TableFoot({ foot, adding, onAdd }: { foot: { adding?: string; count?: string; onAdd?: () => void }; adding: string | null; onAdd: () => void }) {
  return (
    <div class="mg-table-foot">
      {(foot.onAdd || adding !== null) && (
        <button type="button" class="mg-table-foot-add" onClick={onAdd}>
          <Glyph name="plus" />
          {foot.adding ?? adding ?? 'New'}
        </button>
      )}
      {foot.count && <span class="mg-table-foot-count">{foot.count}</span>}
    </div>
  );
}

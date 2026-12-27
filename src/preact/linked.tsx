// A `link` cell (gap 208), as Mythwright's table draws a relation's rows (gap 288): each row it names a chip by its title,
// 21 px tall at 12.5 px, on the faint ink with an edge of it, opening that row where the app says how; the id where it
// has no title. Its press is its own, never the cell's choosing or the row's opening.

import type { Cell, Field } from '../core/windowed.ts';
import { linkedIds } from '../core/cells.ts';

/**
 * A cell's links to rows of another table, as chips that open them.
 * @helper
 */
export function LinkedRows({ field, value, tabIndex = -1 }: { field: Field; value: Cell | undefined; tabIndex?: number }) {
  const ids = linkedIds(value);
  if (!ids.length) return null;
  return (
    <span class="mg-linked">
      {ids.map((id) => {
        const title = field.linkTitle?.(id) || id;
        return field.openLink ? (
          <button
            key={id}
            type="button"
            class="mg-linked-row"
            data-id={id}
            tabIndex={tabIndex}
            aria-label={`Open ${title}`}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => (event.stopPropagation(), field.openLink?.(id))}
            onDblClick={(event) => event.stopPropagation()}
          >
            {title}
          </button>
        ) : (
          <span key={id} class="mg-linked-row" data-id={id}>
            {title}
          </span>
        );
      })}
    </span>
  );
}

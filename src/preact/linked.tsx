// A `link` cell (gap 208), as Mythwright's relation draws one in a table: each row it names a chip by its title, 22 px
// tall on the raised ground, underlined in the strong line's ink, opening that row where the app says how; the id where
// it has no title. Its press is its own, never the cell's choosing or the row's opening.

import type { Cell, Field } from '../core/windowed.ts';
import { linkedIds } from '../core/cells.ts';

/**
 * A cell's links to rows of another table, as chips that open them.
 * @helper
 */
export function LinkedRows({ field, value }: { field: Field; value: Cell | undefined }) {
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
            tabIndex={-1}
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

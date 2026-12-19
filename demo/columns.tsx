// The demo's Columns (from the palette): a board's columns arranged in a dialog drawn as Mythwright's small ones, and a
// list of lines that open what they name (gap 119). Arrange the columns opens a 420 px dialog with no bar at its head:
// its title over the words, the columns a box of pills in their order, each with its ×, typed into to add one and
// dragged by a grip to move it; Apply asks the app, which refuses a board of no columns in a sentence, and takes a name still
// standing in the box with it (moonglass-230). Beside it, What's
// new: the releases as quiet lines, each 28 px tall at least.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { TypedWords } from '../src/preact/index.ts';
import { Dialog, Panel, PillBox } from '../src/preact/index.ts';

const RELEASES = ['Night shift scheduling', 'Paint check reads the panel’s batch', 'Parts feed orders by the hour'];

function Columns({ app }: { app: MoonGlass }) {
  const [columns, setColumns] = useState(['Backlog', 'Ready', 'Doing', 'Review', 'Done']);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(columns);
  const [refused, setRefused] = useState<string | null>(null);
  const [typed, setTyped] = useState<TypedWords | null>(null);
  const close = () => (setOpen(false), setRefused(null));
  const apply = async () => {
    const added = typed ? await typed.add() : { tags: draft, refused: null };
    // Why not is said under the box, and its words are still in it.
    if (added.refused) return;
    if (added.tags.length === 0) return setRefused('A board needs one column at least.');
    setColumns(added.tags);
    close();
    app.toasts.add(`Columns: ${added.tags.join(', ')}`);
  };
  const same = draft.join('\u0000') === columns.join('\u0000');
  return (
    <div class="demo-columns">
      <section class="demo-columns-board" aria-label="The board">
        <div class="demo-columns-row">
          {columns.map((one) => (
            <span key={one} class="demo-columns-column" data-column={one}>
              {one}
            </span>
          ))}
        </div>
        <button type="button" class="mg-control mg-button demo-columns-arrange" onClick={() => (setDraft(columns), setOpen(true))}>
          Arrange the columns
        </button>
      </section>
      <div class="demo-columns-news">
        <Panel look="part" title="What's new">
          <ul class="mg-button-lines">
            {RELEASES.map((one) => (
              <li key={one}>
                <button type="button" class="mg-control mg-button mg-button-line named" onClick={() => app.toasts.add(`Opened ${one}`)}>
                  {one}
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Dialog
        open={open}
        onClose={close}
        label="The board's columns"
        look="plain"
        footer={
          <>
            <span class="demo-columns-grow" />
            <button type="button" class="mg-control mg-button" onClick={close}>
              Cancel
            </button>
            <button type="button" class="mg-control mg-button primary" disabled={same && !typed} onClick={() => void apply()}>
              Apply
            </button>
          </>
        }
      >
        <PillBox
          label="Columns"
          chosen={draft}
          makes
          ordered
          hint="Left to right. Type to add one; drag one by its grip to move it."
          note="They are the board's: a column with cards still in it cannot be removed."
          onTyped={setTyped}
          onChange={(next) => (next.includes('Doing') ? (setDraft(next), setRefused(null)) : 'Doing has cards in it, so it stays.')}
        />
        {refused && <p class="demo-columns-refused">{refused}</p>}
      </Dialog>
    </div>
  );
}

/** Registers the Columns, opened from the palette. */
export function addColumns(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.columns', name: 'Open view: Columns', paletteOnly: true, run: () => app.openView('columns') });
  app.views.add({ id: 'columns', title: 'Columns', glyph: 'board', home: 'main', body: { kind: 'custom', component: () => <Columns app={app} /> } });
}

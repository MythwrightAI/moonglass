// The demo's Stones (from the palette): a grid whose Carts name rows of another table and whose Cut is a day, as
// Mythwright's table draws them (gap 208): each cart a chip by its title opening it, the day in words, Mar 1, 2026. A
// column's menu with Mythwright's lines (gap 226): its mark a button choosing its icon, the kit's lines in its order
// among the app's (Change type, Calculate with what it figures, Freeze up to here, Insert, Duplicate, Delete) and, at
// its foot, what filling it takes and what declares the table, said in the faint ink.

const FIGURES = ['Nothing', 'Count', 'Count empty'] as const;

/** A column's menu as Mythwright's: the kit's lines by their ids, among the app's own. */
function stoneLines(app: MoonGlass, field: Field, kit: readonly MenuItem[], figures: Record<string, string>, setFigure: (field: string, figure: string) => void, frozen: string | null, setFrozen: (field: string | null) => void): MenuItem[] {
  const by = (id: string) => kit.find((one) => one.id === id);
  const kept = (...ids: string[]) => ids.map(by).filter((one): one is MenuItem => Boolean(one));
  const told = (words: string) => () => app.toasts.add(words);
  const figure = figures[field.id] ?? 'Nothing';
  return [
    { id: 'type', label: 'Change type', mark: 'column-type', said: field.kind === 'link' ? 'Link' : field.kind === 'date' ? 'Date' : 'Text', items: [{ id: 'text', label: 'Text', run: told('Kept as text') }] },
    { kind: 'separator' },
    ...kept('filter', 'up', 'down', 'group', 'ungroup'),
    { id: 'figure', label: 'Calculate', mark: 'sigma', said: figure, items: FIGURES.map((one) => ({ id: one, label: one, checked: one === figure, run: () => setFigure(field.id, one) })) },
    { id: 'freeze', label: frozen === field.id ? 'Unfreeze' : 'Freeze up to here', mark: 'freeze', checked: frozen === field.id, run: () => setFrozen(frozen === field.id ? null : field.id) },
    ...kept('hide'),
    { kind: 'separator' },
    ...kept('left', 'right'),
    { id: 'insert-left', label: 'Insert left', mark: 'insert-left', run: told(`A column before ${field.name}`) },
    { id: 'insert-right', label: 'Insert right', mark: 'insert-right', run: told(`A column after ${field.name}`) },
    { id: 'duplicate', label: 'Duplicate column', mark: 'copy', run: told(`${field.name} duplicated`) },
    { kind: 'separator' },
    { id: 'delete', label: 'Delete column', mark: 'bin', danger: true, run: told(`${field.name} would be deleted`) },
    { kind: 'separator' },
    { id: 'takes', label: 'What filling it takes', mark: 'key', items: [{ id: 'anyone', label: 'Anyone in the yard may fill it', run: told('Anyone may fill it') }] },
    { id: 'declares', label: 'Declared by the yard’s stones.toml', quiet: true, said: '›', run: told('Opened stones.toml') },
    { kind: 'heading', note: true, label: 'Its columns are said there; a column added here is the yard’s own.' },
  ];
}

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { MenuItem } from '../src/core/menu.ts';
import type { Field, TableSource } from '../src/core/windowed.ts';
import { TableViews } from '../src/preact/index.ts';

const CARTS: Record<string, string> = { 'yard-carts-1': 'The red cart', 'yard-carts-2': 'The blue cart' };
const STONES = [
  { title: 'Granite', carts: 'yard-carts-1, yard-carts-2', cut: '2026-03-01' },
  { title: 'Marble', carts: 'yard-carts-1, yard-carts-2', cut: '2026-06-01' },
  { title: 'Slate', carts: 'yard-carts-3', cut: null },
];

function Stones({ app }: { app: MoonGlass }) {
  const [figures, setFigures] = useState<Record<string, string>>({});
  const [frozen, setFrozen] = useState<string | null>(null);
  const source = useMemo<TableSource>(
    () => ({
      fields: [
        { id: 'title', name: 'Title', width: 232 },
        { id: 'carts', name: 'Carts', width: 248, kind: 'link', linkTitle: (id) => CARTS[id], openLink: (id) => app.toasts.add(`Opened ${CARTS[id] ?? id}`) },
        { id: 'cut', name: 'Cut', width: 116, kind: 'date', dayAs: 'words' },
      ],
      count: () => STONES.length,
      read: (from, to) => STONES.slice(from, to),
    }),
    [],
  );
  return (
    <div class="demo-stones">
      <TableViews
        app={app}
        source={source}
        label="Stones"
        table={{ look: 'grid' }}
        views={[{ id: 'all', name: 'All', shared: true }]}
        onOpen={(row) => app.toasts.add(`${row.title}`)}
        columnMenu={{
          look: 'column',
          onMark: (field) => (app.menus.hide(), app.toasts.add(`Choose the icon ${field.name} is drawn with`)),
          lines: (field, kit) => stoneLines(app, field, kit, figures, (id, one) => setFigures((now) => ({ ...now, [id]: one })), frozen, setFrozen),
        }}
      />
    </div>
  );
}

export function addStones(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.stones', name: 'Open view: Stones', paletteOnly: true, run: () => app.openView('stones') });
  app.views.add({ id: 'stones', title: 'Stones', glyph: 'table', home: 'main', body: { kind: 'custom', component: () => <Stones app={app} /> } });
}

// The demo's Side lines (from the palette): an outline in a side panel's column whose lines each open a menu (gap 173),
// as Mythwright's side panel does: a ⋯ 22 px at a line's end, shown as the line is pointed at or holds the keyboard,
// opening the line's menu under it; a right press and Shift+F10 on the line open the same. Beside it a table of figures
// whose rows end in the same ⋯ (gap 166), seen as the row is pointed at or holds the keyboard.

import type { MoonGlass } from '../src/core/app.ts';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import { FigureTable, IconButton, Outline } from '../src/preact/index.ts';

const RESOURCES: OutlineNode[] = [
  {
    id: 'shop',
    name: 'Shop',
    kind: 'project',
    children: [
      { id: 'shop-board', name: 'Board', kind: 'board' },
      { id: 'shop-orders', name: 'Orders', kind: 'table' },
      { id: 'shop-notes', name: 'Notes', kind: 'page' },
    ],
  },
  { id: 'paint', name: 'Paint shop', kind: 'project', children: [{ id: 'paint-colours', name: 'Colours', kind: 'table' }] },
  { id: 'readme', name: 'Readme', kind: 'page' },
];

const TOKENS = [
  { name: 'color.ink', light: '#161616', dark: '#e9e9e9' },
  { name: 'color.ground', light: '#f1f1f1', dark: '#0c0c0c' },
  { name: 'space.row', light: '28px', dark: '28px' },
];

const SOURCE: OutlineSource = { nodes: () => RESOURCES };

const nameOf = (id: string | null, nodes: readonly OutlineNode[] = RESOURCES): string | null => {
  for (const one of nodes) {
    if (one.id === id) return one.name;
    const inside = nameOf(id, one.children ?? []);
    if (inside) return inside;
  }
  return null;
};

export function addSideLines(app: MoonGlass): void {
  app.menus.add({
    id: 'demo.resource-line',
    title: 'Resource',
    items: (context) => {
      const name = nameOf(context) ?? 'it';
      const said = (what: string) => () => app.toasts.add(`${name}: ${what}`);
      return [
        { id: 'open', label: 'Open', run: said('opened') },
        { id: 'tab', label: 'Open in a new tab', run: said('opened in a new tab') },
        { id: 'link', label: 'Copy link', run: said('link copied') },
        { id: 'rename', label: 'Rename…', run: said('renamed') },
        { kind: 'separator' },
        { id: 'trash', label: 'Move to Trash', danger: true, run: said('moved to the Trash') },
      ];
    },
  });
  app.menus.add({
    id: 'demo.token-line',
    title: 'Token',
    items: (context) => [
      { id: 'rename', label: 'Rename', run: () => app.toasts.add(`${context}: renamed`) },
      { id: 'copy', label: 'Copy reference', run: () => app.toasts.add(`${context}: reference copied`) },
      { kind: 'separator' },
      { id: 'remove', label: 'Remove', danger: true, run: () => app.toasts.add(`${context}: removed`) },
    ],
  });
  app.commands.add({ id: 'view.open.side-lines', name: 'Open view: Side lines', paletteOnly: true, run: () => app.openView('side-lines') });
  app.views.add({
    id: 'side-lines',
    title: 'Side lines',
    glyph: 'tree',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-sidelines">
          <div class="demo-sidelines-panel" data-side="resources">
            <Outline
              source={SOURCE}
              label="Resources"
              head={{ title: 'Resources' }}
              show={{ pinned: false, recents: false }}
              expanded={['shop']}
              lineMenu="demo.resource-line"
              onOpen={(node) => app.toasts.add(`${node.name}: opened`)}
            />
          </div>
          <div class="demo-sidelines-tokens">
            <FigureTable
              label="Tokens"
              columns={[
                { key: 'name', name: 'Name' },
                { key: 'light', name: 'Light' },
                { key: 'dark', name: 'Dark' },
                { key: 'more', name: '', said: (_one, row) => <IconButton look="more" label={`${String(row.name)}: more`} icon="more" menu="demo.token-line" menuContext={String(row.name)} /> },
              ]}
              rows={TOKENS.map((one) => ({ ...one, more: '' }))}
              keyOf={(row) => String(row.name)}
            />
          </div>
        </div>
      ),
    },
  });
}

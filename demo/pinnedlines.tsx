// The demo's Pinned lines (from the palette): an outline whose Pinned lists what is no line of its tree beside what is
// (gap 184), each pinned line with its ⋯ and the line's menu (gap 214), a ⋯ only on the lines that have a menu (gap 211),
// and lines 30 px tall as a picker's (gap 214).

import type { MoonGlass } from '../src/core/app.ts';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import { Outline } from '../src/preact/index.ts';

const TREE: OutlineNode[] = [
  { id: 'body', name: 'Body line', kind: 'project', children: [{ id: 'body-board', name: 'Board', kind: 'board' }, { id: 'body-notes', name: 'Notes', kind: 'page' }] },
  { id: 'archive', name: 'Archive', kind: 'project', children: [{ id: 'archive-2025', name: '2025', kind: 'page' }] },
];
const SOURCE: OutlineSource = { nodes: () => TREE };
/** Kept with the account, and no line of the tree: a file and a page shown live. */
const OTHERS: OutlineNode[] = [
  { id: 'file:body/jig.svg', name: 'jig.svg', kind: 'file' },
  { id: 'live:body/site', name: 'Body line, live', kind: 'page' },
];

export function addPinnedLines(app: MoonGlass): void {
  app.menus.add({
    id: 'demo.pinned-line',
    title: 'Pinned',
    items: (context) => [
      { id: 'open', label: 'Open', run: () => app.toasts.add(`${context}: opened`) },
      { id: 'link', label: 'Copy link', run: () => app.toasts.add(`${context}: link copied`) },
      { id: 'unpin', label: 'Unpin', run: () => app.toasts.add(`${context}: unpinned`) },
    ],
  });
  app.commands.add({ id: 'view.open.pinned-lines', name: 'Open view: Pinned lines', paletteOnly: true, run: () => app.openView('pinned-lines') });
  app.views.add({
    id: 'pinned-lines',
    title: 'Pinned lines',
    glyph: 'tree',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-sidelines">
          <div class="demo-sidelines-panel" data-side="pinned">
            <Outline
              source={SOURCE}
              label="Pinned lines"
              head={{ title: 'Pages' }}
              show={{ recents: false }}
              pinned={['body-notes']}
              pinnedOthers={OTHERS}
              expanded={['body']}
              lineHeight={30}
              // The archive is read only: it and what is in it have no menu.
              lineMenu={(node) => (node.id.startsWith('archive') ? null : 'demo.pinned-line')}
              onOpen={(node) => app.toasts.add(`${node.name}: opened`)}
            />
          </div>
        </div>
      ),
    },
  });
}

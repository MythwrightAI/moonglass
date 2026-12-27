// The demo's Library (from the palette): a page's icon and a column's, changed where they stand, as Mythwright's client
// changes them (gaps 123 and 124). The Pages tree draws each page's icon as a button of its own beside its name, which
// opens the picker under it (`i` on a line does too), a press on the name still opening the page; the Archive is read
// only, its icon part of its line. The table of the pages has Choose icon… at the top of each column's menu, opening the
// picker under the column's head; the head draws the icon chosen in place of its kind's mark, and Remove puts it back.

import { TableViews } from './pageviews.tsx';
import { useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import type { View } from '../src/core/views.ts';
import type { Field, Row, TableSource } from '../src/core/windowed.ts';
import { GLYPH_NAMES, IconFace, IconPicker, Outline } from '../src/preact/index.ts';

const ICONS = GLYPH_NAMES.map((name) => ({ name }));
const PAGES: Row[] = [
  { title: 'Handbook', owner: 'ana-lima', edited: '2026-12-12' },
  { title: 'Shift rota', owner: 'ben-okafor', edited: '2026-12-13' },
  { title: 'Torque log', owner: 'eli-brandt', edited: '2026-12-14' },
  { title: 'Archive', owner: 'cleo-varga', edited: '2026-11-30' },
];
const VIEWS: View[] = [{ id: 'all', name: 'All pages', layout: 'table', shared: true }];
const NONE = new Set<() => void>();

/** The pages, read only. */
const pagesSource = (): TableSource => ({
  fields: [
    { id: 'title', name: 'Title', width: 220 },
    { id: 'owner', name: 'Owner', width: 140 },
    { id: 'edited', name: 'Edited', width: 120, kind: 'date' },
  ],
  count: () => PAGES.length,
  read: (from, to) => PAGES.slice(from, to),
});

/** What is open: a page's picker under its line's icon, or a column's under its head. */
type Picking = { kind: 'page'; id: string; at: HTMLElement } | { kind: 'column'; id: string; at: HTMLElement };

function Library({ app }: { app: MoonGlass }) {
  const [icons, setIcons] = useState<Record<string, string | null>>({ handbook: 'calendar:blue', rota: null, torque: 'gear', archive: 'pin' });
  const [columns, setColumns] = useState<Record<string, string | null>>({});
  const [picking, setPicking] = useState<Picking | null>(null);
  const source = useMemo(pagesSource, []);
  const nodes = useMemo<OutlineNode[]>(
    () => [
      { id: 'handbook', name: 'Handbook', children: [{ id: 'rota', name: 'Shift rota' }, { id: 'torque', name: 'Torque log' }] },
      { id: 'archive', name: 'Archive' },
    ],
    [],
  );
  const tree = useMemo<OutlineSource>(() => ({ nodes: () => nodes, listen: (one) => (NONE.add(one), () => void NONE.delete(one)) }), [nodes]);
  const said = (what: string, icon: string | null) => app.toasts.add(icon ? `${what}: ${icon}` : `${what}: removed`);
  const back = useRef<HTMLElement | null>(null);
  const close = () => {
    setPicking(null);
    back.current?.focus({ preventScroll: true });
  };
  const open = (next: Picking) => {
    back.current = next.at;
    setPicking(picking && picking.kind === next.kind && picking.id === next.id ? null : next);
  };
  const fieldName = (id: string) => source.fields.find((one) => one.id === id)?.name ?? id;
  const chosen = picking ? (picking.kind === 'page' ? (icons[picking.id] ?? null) : (columns[picking.id] ?? null)) : null;
  return (
    <div class="demo-library">
      <div class="demo-library-tree">
        <Outline
          source={tree}
          label="Pages"
          show={{ tools: false, pinned: false, recents: false }}
          fold="box"
          expanded={['handbook']}
          icon={(node) => <IconFace icon={icons[node.id]} size={14} />}
          onIcon={(node, at) => open({ kind: 'page', id: node.id, at })}
          iconChanges={(node) => node.id !== 'archive'}
          iconOpen={picking?.kind === 'page' ? picking.id : null}
          onOpen={(node) => app.toasts.add(`Opened ${node.name}`)}
        />
      </div>
      <div class="demo-library-table">
        <TableViews
          app={app}
          source={source}
          label="Library"
          views={VIEWS}
          table={{ look: 'grid', headIcon: (field: Field) => (columns[field.id] ? <IconFace icon={columns[field.id]} size={14} /> : undefined) }}
          columnLines={(field, head) => [{ id: 'icon', label: 'Choose icon…', run: () => requestAnimationFrame(() => { const at = head(); if (at) open({ kind: 'column', id: field.id, at }); }) }]}
        />
      </div>
      <IconPicker
        open={picking !== null}
        anchor={() => picking?.at ?? null}
        called={picking ? (picking.kind === 'page' ? (nodes.flatMap((one) => [one, ...(one.children ?? [])]).find((one) => one.id === picking.id)?.name ?? '') : fieldName(picking.id)) : ''}
        icons={ICONS}
        chosen={chosen}
        emoji={picking?.kind === 'page'}
        removeSays={picking?.kind === 'column' ? 'Remove the choice: the column is drawn as its table says' : 'Remove the icon: the page is drawn as a plain page'}
        onChoose={(icon) => {
          if (!picking) return;
          if (picking.kind === 'page') setIcons({ ...icons, [picking.id]: icon });
          else setColumns({ ...columns, [picking.id]: icon });
          said(picking.kind === 'page' ? (nodes.flatMap((one) => [one, ...(one.children ?? [])]).find((one) => one.id === picking.id)?.name ?? '') : fieldName(picking.id), icon);
          close();
        }}
        onClose={close}
      />
    </div>
  );
}

/** Registers the Library, opened from the palette. */
export function addLibrary(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.library', name: 'Open view: Library', paletteOnly: true, run: () => app.openView('library') });
  app.views.add({ id: 'library', title: 'Library', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <Library app={app} /> } });
}

// The demo's Tools (from the palette): a tools panel beside a channel as Mythwright's client draws it (gaps 125 to 127).
// Its row of tabs: » that folds it away at the start, a Thread and the reader's own tab each with its × (Delete on the
// tab too), Docs, Channel and Board that always stay, and + to add one, the row turned along with the wheel where it is
// too narrow. Docs: the channel's documents and what was attached in it as groups, each head a boxed fold with its
// name in capitals and its count after it, Documents' head with Add a document at its right; a document's line its name
// over where it is, with × at its end.

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import { Glyph, IconButton, Outline, ViewTabs } from '../src/preact/index.ts';
import type { ViewTabItem } from '../src/preact/index.ts';
import { CardTypes } from './cardtypes.tsx';

const NONE = new Set<() => void>();
const FIXED: ViewTabItem[] = [
  { id: 'docs', name: 'Docs' },
  { id: 'channel', name: 'Channel' },
  { id: 'board', name: 'Board' },
  // The messages the channel pins, counted after the name (gap 149).
  { id: 'pins', name: 'Pinned', icon: <Glyph name="pin" />, count: 2 },
];

function Docs({ app }: { app: MoonGlass }) {
  const [docs, setDocs] = useState([
    { id: 'spec', name: 'Body line spec', where: 'line-ops · docs/spec.md' },
    { id: 'torque', name: 'Torque log', where: 'line-ops · Torque log' },
    { id: 'rota', name: 'Shift rota', where: 'People · rota.md' },
  ]);
  const nodes = useMemo<OutlineNode[]>(
    () => [
      { id: 'documents', name: 'Documents', line: 'section', count: docs.length, children: docs.map((one) => ({ id: `doc:${one.id}`, name: one.name, said: one.where })) },
      { id: 'media', name: 'Media', line: 'section', count: 2, children: [{ id: 'media:1', name: 'weld-seam.png' }, { id: 'media:2', name: 'booth-cam.mp4' }] },
      { id: 'files', name: 'Files', line: 'section', count: 1, children: [{ id: 'files:1', name: 'torque-2026-12.csv' }] },
    ],
    [docs],
  );
  const source = useMemo<OutlineSource>(() => ({ nodes: () => nodes, listen: (one) => (NONE.add(one), () => void NONE.delete(one)) }), [nodes]);
  const [open, setOpen] = useState(['documents', 'media', 'files']);
  return (
    <div class="demo-tools-docs">
      <Outline
        source={source}
        label="Docs of #body-line"
        tags="words"
        cursorMark="focus"
        fold="box"
        indent="none"
        sections="group"
        two="plain"
        show={{ tools: false, pinned: false, recents: false }}
        expanded={open}
        onExpanded={setOpen}
        onOpen={(node) => node.line !== 'section' && app.toasts.add(`Opened ${node.name}`)}
        endOf={(node) => {
          if (node.id === 'documents') {
            return (
              <button type="button" class="mg-control mg-button ghost small demo-docs-add" onClick={() => app.toasts.add('Add a document')}>
                Add a document
              </button>
            );
          }
          if (!node.id.startsWith('doc:')) return null;
          return (
            <button type="button" class="mg-control mg-button ghost demo-docs-remove" aria-label={`Take ${node.name} out of this channel's documents`} onClick={() => setDocs(docs.filter((one) => `doc:${one.id}` !== node.id))}>
              ×
            </button>
          );
        }}
      />
    </div>
  );
}

function Tools({ app }: { app: MoonGlass }) {
  const [thread, setThread] = useState(true);
  // A page pinned for everyone: its kind's mark before its name and the pin after it (gap 149).
  const [own, setOwn] = useState<ViewTabItem[]>([
    {
      id: 'pinned',
      name: 'Spec',
      icon: <Glyph name="page" />,
      after: (
        <span role="img" aria-label="Pinned for everyone">
          <Glyph name="pin" />
        </span>
      ),
      drop: 'Take the Spec tab away',
    },
  ]);
  const [at, setAt] = useState('docs');
  const [folded, setFolded] = useState(false);
  const tabs = [...(thread ? [{ id: 'thread', name: 'Thread', drop: 'Close the thread' }] : []), ...FIXED, ...own];
  const drop = (id: string) => {
    const left = tabs.filter((one) => one.id !== id);
    if (id === 'thread') setThread(false);
    setOwn(own.filter((one) => one.id !== id));
    if (id === at) setAt(left[Math.max(0, tabs.findIndex((one) => one.id === id) - 1)]?.id ?? 'docs');
    app.toasts.add(`${tabs.find((one) => one.id === id)?.name} closed`);
  };
  return (
    <div class={`demo-tools${folded ? ' is-folded' : ''}`}>
      <section class="demo-tools-channel" aria-label="#body-line">
        <h2 class="demo-tools-title">#body-line</h2>
        <p>ana-lima: the weld seams on the sills are held until the jig is squared again.</p>
        <p>eli-brandt: torque on the wheel nuts is in the log, all within the range.</p>
        {folded && (
          <button type="button" class="mg-control mg-button" onClick={() => setFolded(false)}>
            Open the tools panel
          </button>
        )}
      </section>
      {!folded && (
        <aside class="demo-tools-panel" aria-label="Tools">
          <ViewTabs
            label="Tools"
            look="tools"
            tabs={tabs}
            at={at}
            onPick={setAt}
            onDrop={drop}
            onAdd={() => (setOwn([...own, { id: `own-${own.length + 1}`, name: `Pinned ${own.length + 1}`, drop: `Take the Pinned ${own.length + 1} tab away` }]), app.toasts.add('A tab added'))}
            addLabel="Add a tab"
            start={<IconButton label="Close the tools panel" icon="fold-right" onPress={() => setFolded(true)} />}
          />
          <div class="demo-tools-body" role="tabpanel">
            {at === 'docs' ? <Docs app={app} /> : at === 'board' ? <CardTypes app={app} /> : <p class="demo-tools-says">{tabs.find((one) => one.id === at)?.name}</p>}
          </div>
        </aside>
      )}
    </div>
  );
}

/** Registers the Tools, opened from the palette. */
export function addTools(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.tools', name: 'Open view: Tools', paletteOnly: true, run: () => app.openView('tools') });
  app.views.add({ id: 'tools', title: 'Tools', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <Tools app={app} /> } });
}

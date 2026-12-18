// The demo's Panel outlines (from the palette): an outline in a panel as Mythwright draws it beside a channel. Its Docs, each
// group's head with what the group is for under it (moonglass-195), put away as it is folded, and an act at the head's
// right in plain words; a group with nothing in it yet still saying what it is for. And the side panel's lines, the one shown
// filled (moonglass-196): a channel, a page under another and a project alike, whichever is opened.

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import { Outline } from '../src/preact/index.ts';

const DOCS: OutlineNode[] = [
  { id: 'documents', name: 'Documents', line: 'section', count: 2, children: [{ id: 'spec', name: 'Body line spec', said: 'line-ops · docs/spec.md' }, { id: 'rota', name: 'Shift rota', said: 'People · rota.md' }] },
  { id: 'media', name: 'Media', line: 'section', count: 1, children: [{ id: 'seam', name: 'weld-seam.png' }] },
  { id: 'links', name: 'Links', line: 'section', count: 0 },
];
const SAYS: Readonly<Record<string, string>> = {
  documents: 'Kept to hand for everybody in this channel, and told to its agents.',
  links: 'Nothing here yet: a link said in the channel is kept here.',
};

function Docs({ app }: { app: MoonGlass }) {
  const source = useMemo<OutlineSource>(() => ({ nodes: () => DOCS }), []);
  const [open, setOpen] = useState(['documents', 'media']);
  return (
    <Outline
      source={source}
      label="Docs of #paint"
      cursorMark="focus"
      fold="box"
      indent="none"
      sections="group"
      two="plain"
      show={{ tools: false, pinned: false, recents: false }}
      expanded={open}
      onExpanded={setOpen}
      onOpen={(node) => node.line !== 'section' && app.toasts.add(`Opened ${node.name}`)}
      underOf={(node) => SAYS[node.id]}
      endOf={(node) =>
        node.id === 'documents' && (
          <button type="button" class="mg-control mg-button ghost small" onClick={() => app.toasts.add('Add a document')}>
            Add a document
          </button>
        )
      }
    />
  );
}

const PLACES: OutlineNode[] = [
  { id: 'channels', name: 'Channels', strong: true, children: [{ id: 'paint', name: '#paint' }, { id: 'body-line', name: '#body-line' }] },
  { id: 'guide', name: 'Line guide', children: [{ id: 'jigs', name: 'Jigs' }, { id: 'torque', name: 'Torque' }] },
  { id: 'shop', name: 'shop', strong: true },
];

function Places() {
  const source = useMemo<OutlineSource>(() => ({ nodes: () => PLACES }), []);
  const [shown, setShown] = useState('jigs');
  const [open, setOpen] = useState(['channels', 'guide']);
  return <Outline source={source} label="Places" currentFill cursorMark="focus" show={{ tools: false, pinned: false, recents: false }} current={shown} expanded={open} onExpanded={setOpen} onOpen={(node) => setShown(node.id)} />;
}

function PanelOutlines({ app }: { app: MoonGlass }) {
  return (
    <div class="demo-paneloutlines">
      <div class="demo-paneloutlines-docs" data-part="docs">
        <Docs app={app} />
      </div>
      <div class="demo-paneloutlines-places" data-part="places">
        <Places />
      </div>
    </div>
  );
}

export function addPanelOutlines(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.panel-outlines', name: 'Open view: Panel outlines', paletteOnly: true, run: () => app.openView('panel-outlines') });
  app.views.add({ id: 'panel-outlines', title: 'Panel outlines', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <PanelOutlines app={app} /> } });
}

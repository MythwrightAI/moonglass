// The demo's Docs with pictures (from the palette): what is attached to a channel, as Mythwright's Docs shows it (moonglass-217).
// Media as tiles, each with a × over its corner that takes it off; a group that holds pictures and a file, the file a line; a
// picture that does not come, a line by its name; Files as lines. Drawn at two widths.

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import { Glyph, Outline } from '../src/preact/index.ts';

/** A picture drawn here, so nothing is fetched. */
const drawn = (from: string, to: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="240" height="180" fill="url(#g)"/></svg>`)}`;
const FIRST: OutlineNode[] = [
  { id: 'media', name: 'Media', line: 'section', children: [{ id: 'seam', name: 'weld-seam.png', picture: drawn('#3f66a5', '#c79a5f') }, { id: 'booth', name: 'booth-2.png', picture: drawn('#1f9378', '#3d3f8f') }, { id: 'rim', name: 'wider-rim.png', picture: drawn('#7a4a8c', '#d7a24a') }, { id: 'arch', name: 'arch.png', picture: drawn('#2d3b4f', '#8fb5a0') }] },
  { id: 'mixed', name: 'From the night shift', line: 'section', children: [{ id: 'line', name: 'line-stop.png', picture: drawn('#8c3b2e', '#e0b060') }, { id: 'gone', name: 'gone.png', picture: 'data:image/png;base64,AAAA' }, { id: 'notes', name: 'hand-over.txt' }] },
  { id: 'files', name: 'Files', line: 'section', children: [{ id: 'prices', name: 'prices.csv' }] },
];

function Docs({ app, label }: { app: MoonGlass; label: string }) {
  const [nodes, setNodes] = useState(FIRST);
  const [open, setOpen] = useState(['media', 'mixed', 'files']);
  const source = useMemo<OutlineSource>(() => ({ nodes: () => nodes.map((group) => ({ ...group, count: group.children!.length })), stands: () => 'here' }), [nodes]);
  const takeOff = (id: string) => setNodes((was) => was.map((group) => ({ ...group, children: group.children!.filter((one) => one.id !== id) })));
  return (
    <Outline
      source={source}
      label={label}
      cursorMark="focus"
      several
      onChosen={(ids) => ((window as unknown as { moonglassDocsChosen: string }).moonglassDocsChosen = ids.join(' '))}
      indent="none"
      sections="group"
      show={{ tools: false, pinned: false, recents: false }}
      expanded={open}
      onExpanded={setOpen}
      onOpen={(node) => node.line !== 'section' && app.toasts.add(`Opened ${node.name}`)}
      endOf={(node) =>
        node.line !== 'section' && (
          <button type="button" class="demo-docspictures-off" aria-label={`Take off ${node.name}`} onClick={() => takeOff(node.id)}>
            <Glyph name="cross" />
          </button>
        )
      }
    />
  );
}

export function addDocsPictures(app: MoonGlass): void {
  const body = () => (
    <div class="demo-docspictures">
      <div data-part="wide">
        <Docs app={app} label="Docs, wide" />
      </div>
      <div data-part="narrow">
        <Docs app={app} label="Docs, narrow" />
      </div>
    </div>
  );
  app.commands.add({ id: 'view.open.docs-pictures', name: 'Open view: Docs with pictures', paletteOnly: true, run: () => app.openView('docs-pictures') });
  app.views.add({ id: 'docs-pictures', title: 'Docs with pictures', glyph: 'gallery', home: 'main', body: { kind: 'custom', component: body } });
}

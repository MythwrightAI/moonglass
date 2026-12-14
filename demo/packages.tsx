// The demo's Packages (from the palette): five parts as Mythwright's client draws them (gaps 113 to 117). At the left,
// the extensions as an outline of two-row lines, each its title over what it does, a dot saying whether it is ready or
// an Install button at its end; at the right, the one opened laid as a document; under it, About's panel with what it
// counts beside its title, a project's tiles, and what a new project starts with as rows with their switches.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { OutlineNode } from '../src/core/outline.ts';
import { Badge, DocumentPage, Outline, Panel, SettingsLines, StatTile } from '../src/preact/index.ts';

interface Extension {
  id: string;
  title: string;
  says: string;
  installed: boolean;
  ready: boolean;
}

const EXTENSIONS: Extension[] = [
  { id: 'paint-check', title: 'Paint check', says: 'Looks at every panel under a bright light and says what it finds.', installed: true, ready: true },
  { id: 'torque-log', title: 'Torque log', says: 'Keeps each bolt’s torque as it is turned, by station and shift.', installed: true, ready: false },
  { id: 'parts-feed', title: 'Parts feed', says: 'Orders parts from the suppliers as the line uses them.', installed: false, ready: false },
];

function Packages({ app }: { app: MoonGlass }) {
  const [installed, setInstalled] = useState(() => new Set(EXTENSIONS.filter((one) => one.installed).map((one) => one.id)));
  const [opened, setOpened] = useState('paint-check');
  const [starts, setStarts] = useState({ board: true, fleet: true, docs: false });
  const nodes: OutlineNode[] = EXTENSIONS.map((one) => ({ id: one.id, name: one.title, said: one.says, dot: installed.has(one.id) ? (one.ready ? 'good' : 'off') : undefined }));
  const shown = EXTENSIONS.find((one) => one.id === opened)!;
  const here = installed.has(shown.id);
  return (
    <div class="demo-packages">
      <div class="demo-packages-list">
        <Outline
          source={{ nodes: () => nodes }}
          label="Extensions"
          show={{ tools: false, pinned: false, recents: false }}
          indent="none"
          onOpen={(node) => setOpened(node.id)}
          endOf={(node) =>
            installed.has(node.id) ? null : (
              <button type="button" class="mg-control mg-button primary demo-packages-install" onClick={() => (setInstalled(new Set([...installed, node.id])), app.toasts.add(`Installed ${node.name}`))}>
                Install
              </button>
            )
          }
        />
      </div>
      <div class="demo-packages-main">
        <DocumentPage
          title={shown.title}
          aside={
            <>
              <span>{shown.id}</span>
              <span class="demo-packages-grow" />
              {here ? <Badge tone={shown.ready ? 'good' : 'neutral'}>{shown.ready ? 'ready' : 'program not installed'}</Badge> : <span>not installed</span>}
            </>
          }
        >
          <p>{shown.says}</p>
          <p>It runs on the factory’s own machine and asks nothing of the network unless a person says so.</p>
        </DocumentPage>
        <div class="demo-packages-parts">
          <Panel look="part" title="Extensions installed" count={installed.size === 0 ? 'none' : installed.size}>
            <p class="demo-packages-said">Each is a package of the factory’s, kept with its version.</p>
          </Panel>
          <div class="demo-packages-tiles">
            <StatTile look="tile" label="Cards" value="12" unit="open" sentence="3 waiting for review" onOpen={() => app.toasts.add('Opened the board')} />
            <StatTile look="tile" label="Agents" value="4" unit="working" />
          </div>
          <SettingsLines
            label="Starts with"
            look="rows"
            groups={[
              {
                id: 'starts',
                lines: [
                  { id: 'board', label: 'A board', said: 'Cards in columns, worked by the fleet', on: starts.board, press: () => setStarts({ ...starts, board: !starts.board }) },
                  { id: 'fleet', label: 'A fleet', said: 'An architect and a worker in its channel', on: starts.fleet, press: () => setStarts({ ...starts, fleet: !starts.fleet }) },
                  { id: 'docs', label: 'A library', said: 'Its documents as pages', on: starts.docs, press: () => setStarts({ ...starts, docs: !starts.docs }) },
                ],
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}

/** Registers the Packages, opened from the palette. */
export function addPackages(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.packages', name: 'Open view: Packages', paletteOnly: true, run: () => app.openView('packages') });
  app.views.add({ id: 'packages', title: 'Packages', glyph: 'plug', home: 'main', body: { kind: 'custom', component: () => <Packages app={app} /> } });
}

// The demo's Launch (from the palette): parts Mythwright's start screen and board have (gaps 142, 151 and 161). Lines
// that run a command, bare until pointed at, their keys as caps; small headings with a class and a part of the app's for
// the room it gives them; and a board searched, each column saying how many it shows of how many, the words found marked.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { BoardCard, BoardColumn, BoardSource } from '../src/core/board.ts';
import { Board, KeyCaps, SmallHeading } from '../src/preact/index.ts';

const LINES = [
  { name: 'Open the palette', keys: 'Ctrl+K' },
  { name: 'Search everything', keys: 'Ctrl+Shift+F' },
  { name: 'Go to the inbox', keys: 'G I' },
];

const COLUMNS: BoardColumn[] = [
  { id: 'backlog', name: 'Backlog' },
  { id: 'doing', name: 'Doing' },
  { id: 'done', name: 'Done', done: true },
];

const CARDS: BoardCard[] = [
  { id: 'c1', title: 'Lay the shelves', column: 'backlog' },
  { id: 'c2', title: 'Measure the paint booth', column: 'backlog' },
  { id: 'c3', title: 'Measure the shelves', column: 'doing' },
  { id: 'c4', title: 'Order the jig', column: 'doing' },
  { id: 'c5', title: 'Shim the van door', column: 'done' },
];

const source: BoardSource = {
  columns: () => COLUMNS,
  cards: (column) => CARDS.filter((one) => one.column === column),
  move: () => 'This board is only read.',
};

function Launch({ app }: { app: MoonGlass }) {
  const [query, setQuery] = useState('');
  return (
    <div class="demo-launch">
      <section class="demo-launch-start" data-part="start" aria-label="Start">
        <SmallHeading class="demo-launch-heading" part="start">
          Get going
        </SmallHeading>
        <ul class="mg-button-lines bare">
          {LINES.map((one) => (
            <li key={one.name}>
              <button type="button" class="mg-control mg-button mg-button-line bare" onClick={() => app.toasts.add(`${one.name}: run`)}>
                <span class="mg-button-line-name">{one.name}</span>
                <KeyCaps keys={one.keys} />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section class="demo-launch-board" data-part="board" aria-label="Shelves">
        <SmallHeading class="demo-launch-heading" part="board">
          Shelves
        </SmallHeading>
        <input spellcheck={false} class="mg-input demo-launch-find" aria-label="Find cards" placeholder="Find cards" value={query} onInput={(event) => setQuery(event.currentTarget.value)} />
        <div class="demo-launch-columns">
          <Board source={source} label="Shelves" query={query} count="end" />
        </div>
      </section>
    </div>
  );
}

export function addLaunch(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.launch', name: 'Open view: Launch', paletteOnly: true, run: () => app.openView('launch') });
  app.views.add({ id: 'launch', title: 'Launch', glyph: 'grid', home: 'main', body: { kind: 'custom', component: () => <Launch app={app} /> } });
}

// The demo's List states (from the palette, moonglass-214): a list of each kind, all held back, filled, emptied or refused at
// once, so that what stands in each one's place is seen beside the others. Held back they show faint lines the size of what
// is coming; Empty is said only once it is known; refused, why not, with Try again, which holds them back and then fills them.

import { TableViews } from './pageviews.tsx';
import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { BoardCard, BoardSource } from '../src/core/board.ts';
import type { InboxSource } from '../src/core/inbox.ts';
import type { LogSource } from '../src/core/logs.ts';
import type { MessageSource } from '../src/core/messages.ts';
import type { OutlineSource } from '../src/core/outline.ts';
import type { Stands } from '../src/core/stands.ts';
import type { TableSource } from '../src/core/windowed.ts';
import { Board, InboxLines, LogView, MessageList, openMenuOf, Outline, Segmented, TableView, useHeard } from '../src/preact/index.ts';

const STATES = ['held', 'here', 'empty', 'refused'] as const;
type State = (typeof STATES)[number];
const NAMES: Record<State, string> = { held: 'Held back', here: 'Filled', empty: 'Emptied', refused: 'Refused' };
const WHY = 'The line’s server does not answer.';
const AT = Date.UTC(2026, 11, 12, 18, 27);

/** Where all of the lists stand: one word for them all, heard by each. */
const heard = new Set<() => void>();
let state: State = 'held';
const set = (next: State) => {
  state = next;
  heard.forEach((one) => one());
};
const listen = (one: () => void) => (heard.add(one), () => void heard.delete(one));
const shared = {
  stands: (): Stands => (state === 'held' ? 'reading' : state === 'refused' ? { failed: WHY } : 'here'),
  /** Asked again, they are read for a moment and then come. */
  again: () => {
    set('held');
    setTimeout(() => state === 'held' && set('here'), 600);
  },
  listen,
};
const NONE: readonly never[] = [];
const had = <T,>(all: readonly T[]): readonly T[] => (state === 'here' ? all : NONE);

const PARTS = ['Sill', 'Roof arch', 'Door skin', 'Bracket', 'Wheel arch', 'Bonnet'].map((name, at) => ({ id: `p${at}`, name, count: 12 + at * 7, due: `2026-12-${String(14 + at).padStart(2, '0')}` }));
const parts: TableSource = {
  ...shared,
  fields: [
    { id: 'name', name: 'Part', width: 140 },
    { id: 'count', name: 'In stock', width: 90, kind: 'number' },
    { id: 'due', name: 'Due', width: 110, kind: 'date' },
  ],
  count: () => had(PARTS).length,
  read: (from, to) => had(PARTS).slice(from, to).map((one) => ({ ...one })),
};
const places: OutlineSource = { ...shared, nodes: () => had(PLACES) };
const PLACES = ['Body line', 'Paint', 'Trim', 'Final', 'Yard'].map((name) => ({ id: name, name }));
const CARDS: BoardCard[] = PARTS.slice(0, 4).map((one, at) => ({ id: one.id, title: `${one.name} to fit`, column: at < 2 ? 'next' : 'now' }));
const COLUMNS = [
  { id: 'next', name: 'Next' },
  { id: 'now', name: 'Now' },
];
const board: BoardSource = { ...shared, columns: () => COLUMNS, cards: (column) => had(CARDS).filter((one) => one.column === column), move: () => 'These cards stay where they are.' };
const SAID = PARTS.map((one, at) => ({ id: one.id, author: at % 2 ? 'ana' : 'ben', name: at % 2 ? 'Ana Lima' : 'Ben Okafor', at: AT + at * 600_000, text: `${one.name}: ${one.count} in stock.` }));
const messages: MessageSource = { ...shared, messages: () => had(SAID) };
const LINES = PARTS.map((one) => ({ id: one.id, title: `${one.name} is low`, said: 'Order more', from: 'Stores', when: '10:42', read: true }));
const inbox: InboxSource = { ...shared, lines: () => had(LINES), change: () => 'These lines stay as they are.' };
const WRITTEN = PARTS.map((one, n) => ({ n, text: `${one.name} counted: ${one.count}` }));
const log: LogSource = { ...shared, lines: () => had(WRITTEN) };

function ListStates({ app }: { app: MoonGlass }) {
  useHeard(listen);
  const [cards] = useState(() => [{ id: 'cards', name: 'Cards', shared: true, layout: 'gallery' as const }]);
  return (
    <div class="demo-liststates">
      <div class="demo-liststates-head">
        <Segmented label="How the lists stand" options={STATES} names={NAMES} value={state} onChange={set} />
        <button type="button" class="mg-button" data-menu="demo.places" aria-haspopup="menu" onClick={(event) => openMenuOf(event.currentTarget)}>
          Places
        </button>
      </div>
      <section data-part="outline">
        <Outline source={places} label="Places" show={{ tools: false }} empty="No places yet." />
      </section>
      <section data-part="table">
        <TableView source={parts} label="Parts" look="grid" rowKey={(row) => String(row.id)} empty="No parts yet." />
      </section>
      <section data-part="gallery">
        <TableViews app={app} source={parts} label="Parts as cards" views={cards} table={{ empty: 'No parts yet.' }} rowKey={(row) => String(row.id)} />
      </section>
      <section data-part="board">
        <Board source={board} label="Fitting" />
      </section>
      <section data-part="messages">
        <MessageList source={messages} label="Messages in #stores" now={AT + 7_200_000} />
      </section>
      <section data-part="inbox">
        <InboxLines source={inbox} label="Inbox" dwell={0} />
      </section>
      <section data-part="log">
        <LogView source={log} label="The count’s log" tools={false} />
      </section>
    </div>
  );
}

export function addListStates(app: MoonGlass): void {
  app.menus.add({ id: 'demo.places', title: 'Places', items: () => had(PLACES).map((one) => ({ id: one.id, label: one.name })), ...shared });
  app.commands.add({ id: 'view.open.liststates', name: 'Open view: List states', paletteOnly: true, run: () => app.openView('liststates') });
  app.views.add({ id: 'liststates', title: 'List states', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <ListStates app={app} /> } });
}

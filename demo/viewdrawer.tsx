// The demo's Card drawer (from the palette): a plan's cards, and one's details in a drawer over them (moonglass-145,
// decision 0175), its width kept by the page; another card fades in, the same one again shuts it.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { ViewDrawer } from '../src/preact/index.ts';

const CARDS = [
  { id: 'card-1', title: 'Seal the base coat', said: 'The sealer goes on within forty minutes of the base coat, while it is still open.' },
  { id: 'card-2', title: 'Colour the orders by station', said: 'Each station keeps one colour on the board, the floor plan and the labels.' },
  { id: 'card-3', title: 'Second welder on line 1', said: 'Line 1 waits on its only welder twice a shift; a second one takes the doors.' },
  { id: 'card-4', title: 'Read the booth’s damp', said: 'The booth says how damp it is every minute, and the line slows past sixty in a hundred.' },
];

function CardDrawer() {
  const [at, setAt] = useState<string | null>(null);
  const [size, setSize] = useState(360);
  const card = CARDS.find((one) => one.id === at);
  return (
    <div class="demo-carddrawer">
      <ul class="mg-button-lines bare">
        {CARDS.map((one) => (
          <li key={one.id}>
            <button type="button" class="mg-control mg-button mg-button-line bare named" data-card={one.id} aria-expanded={one.id === at} onClick={() => setAt(one.id)}>
              {one.title}
            </button>
          </li>
        ))}
      </ul>
      <ViewDrawer
        at={at}
        onClose={() => setAt(null)}
        label="The card"
        closes="collapse"
        size={size}
        onSize={setSize}
        head={<h3>{card?.title}</h3>}
        foot={
          <button type="button" class="mg-control mg-button" onClick={() => setAt(null)}>
            Done
          </button>
        }
      >
        <p>{card?.said}</p>
        <p>It waits on nothing, and two cards wait on it.</p>
      </ViewDrawer>
    </div>
  );
}

export function addCardDrawer(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.card-drawer', name: 'Open view: Card drawer', paletteOnly: true, run: () => app.openView('card-drawer') });
  app.views.add({ id: 'card-drawer', title: 'Card drawer', glyph: 'board', home: 'main', body: { kind: 'custom', component: CardDrawer } });
}

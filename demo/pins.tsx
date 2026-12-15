// The demo's Pins (from the palette, moonglass-129, 131): comments pinned on a picture of the line, as ArgoFab pins them
// on a page: two pins with their threads, a third resolved, one on an area (a bay), and Comment, which turns comment mode
// on so a click places a new one there and a drag a new one on an area.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Pin } from '../src/core/pins.ts';
import { nextNumber } from '../src/core/pins.ts';
import { Pins } from '../src/preact/index.ts';

const FIRST: Pin[] = [
  { id: 'p1', number: 1, x: 0.24, y: 0.3, resolved: false, thread: [{ who: 'ada', text: 'The paint booth should stand nearer the frame.' }, { who: 'person', text: 'Moved it a station up.' }] },
  { id: 'p2', number: 2, x: 0.7, y: 0.62, resolved: false, thread: [{ who: 'ada', text: 'Wheels need a second lift here.' }] },
  { id: 'p3', number: 3, x: 0.52, y: 0.2, resolved: true, thread: [{ who: 'ada', text: 'Light the corner.' }] },
  { id: 'p4', number: 4, x: 0.4, y: 0.42, w: 0.18, h: 0.22, resolved: false, thread: [{ who: 'ada', text: 'This whole bay is too dark.' }] },
];

function PinsDemo() {
  const [pins, setPins] = useState<Pin[]>(FIRST);
  const [active, setActive] = useState(false);
  return (
    <div class="demo-pins">
      <button type="button" class="mg-button" aria-pressed={active} onClick={() => setActive(!active)}>
        Comment
      </button>
      <Pins
        pins={pins}
        active={active}
        names={{ ada: 'Ada' }}
        label="The line's comments"
        onCreate={(spot, sent) => {
          setPins((was) => [...was, { id: `p${was.length + 1}`, number: nextNumber(was), ...spot, resolved: false, thread: [{ who: 'person', text: sent.text }] }]);
          setActive(false);
        }}
        onReply={(id, sent) => setPins((was) => was.map((one) => (one.id === id ? { ...one, thread: [...one.thread, { who: 'person', text: sent.text }] } : one)))}
        onResolve={(id, resolved) => setPins((was) => was.map((one) => (one.id === id ? { ...one, resolved } : one)))}
      >
        <div class="demo-pins-surface" role="img" aria-label="The body line from above" />
      </Pins>
    </div>
  );
}

export function addPins(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.pins', name: 'Open view: Pins', paletteOnly: true, run: () => app.openView('pins') });
  app.views.add({ id: 'pins', title: 'Pins', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <PinsDemo /> } });
}

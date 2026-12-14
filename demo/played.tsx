// The demo's Played page (from the palette), as Mythwright's Visual: a page loaded from an address of its own into a
// frame of no origin (PageFrame `src`, moonglass-98) and played from here by its messages (FramedPlayer, moonglass-97),
// its transport bar and Full screen under it, another address drawing a new frame; and what stands while a visual is
// made, or was not (Standing, moonglass-99).

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { StandingStage } from '../src/preact/index.ts';
import { FramedPlayer, Standing } from '../src/preact/index.ts';

const STAGES: StandingStage[] = [
  { id: 'asked', label: 'Asked', state: 'done' },
  { id: 'drawing', label: 'Drawing', state: 'now' },
  { id: 'checked', label: 'Checked', state: 'later' },
];

function Played({ app }: { app: MoonGlass }) {
  const [address, setAddress] = useState('./framedsim.html#played-1');
  const [since] = useState(() => Date.now() - 42_000);
  const [stopped, setStopped] = useState(false);
  return (
    <div class="demo-played">
      <div class="demo-played-acts">
        <button type="button" class="mg-button" onClick={() => setAddress(address.endsWith('1') ? './framedsim.html#played-2' : './framedsim.html#played-1')}>
          Another address
        </button>
        <button type="button" class="mg-button" onClick={() => setAddress(`${address}`)}>
          The same address
        </button>
      </div>
      <FramedPlayer word="moonglass-demo" id={address.split('#')[1]!} label="Cars along the line" src={address} tallest={320} app={app} />
      {stopped ? (
        <Standing tone="failed" act={<button type="button" class="mg-button" onClick={() => setStopped(false)}>Try again</button>}>
          The visual was not made: it was stopped.
        </Standing>
      ) : (
        <Standing stages={STAGES} since={since} act={<button type="button" class="mg-button" onClick={() => setStopped(true)}>Stop</button>}>
          Making a visual of the pace…
        </Standing>
      )}
    </div>
  );
}

export function addPlayed(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.played', name: 'Open view: Played page', paletteOnly: true, run: () => app.openView('played') });
  app.views.add({ id: 'played', title: 'Played page', glyph: 'play', home: 'main', body: { kind: 'custom', component: () => <Played app={app} /> } });
}

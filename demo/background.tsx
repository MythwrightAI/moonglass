// The demo's Background work (from the palette, moonglass-139): a small window with the mark at its foot, work that begins
// and ends by the buttons over it, the three choices, a pause of a length, and the app's own words; and the mark in each
// of its states beside it.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { BackgroundChoice, BackgroundItem } from '../src/core/background.ts';
import { BackgroundWork } from '../src/preact/index.ts';

const WORK: BackgroundItem[] = [
  { id: 'count', name: 'Counting what is kept', said: 'the paint shop', share: 0.08 },
  { id: 'thumbs', name: 'Making small pictures', said: 'about 3 minutes left', share: 0.21 },
  { id: 'index', name: 'Reading new files for search', share: 0.004 },
];
const PAUSES = [
  { id: 'hour', name: 'For an hour' },
  { id: 'tomorrow', name: 'Until tomorrow' },
  { id: 'on', name: 'Until I turn it on' },
];
const nothing = () => undefined;

function Working({ app }: { app: MoonGlass }) {
  const [running, setRunning] = useState(0);
  const [choice, setChoice] = useState<BackgroundChoice>('on');
  const [pause, setPause] = useState('hour');
  return (
    <div class="demo-background-window" data-part="working">
      <div class="demo-doing-acts">
        <button type="button" class="mg-control mg-button" onClick={() => setRunning(Math.min(WORK.length, running + 1))}>
          Begin one
        </button>
        <button type="button" class="mg-control mg-button" onClick={() => setRunning(Math.max(0, running - 1))}>
          End one
        </button>
      </div>
      <footer class="demo-background-foot">
        <span>Saved</span>
        <BackgroundWork items={choice === 'paused' ? [] : WORK.slice(0, running)} choice={choice} onChoose={setChoice} pauses={PAUSES} pause={pause} onPause={setPause} pausedSaid={pause === 'hour' ? 'Paused for an hour, until 4:30 PM.' : pause === 'tomorrow' ? 'Paused until tomorrow morning.' : 'Paused until you turn it on.'} details={{ label: 'All background work…', onPress: () => app.toasts.add('The settings open here') }} />
      </footer>
    </div>
  );
}

const MARKS: { id: string; said: string; items: BackgroundItem[]; choice: BackgroundChoice }[] = [
  { id: 'one', said: 'One thing running', items: WORK.slice(0, 1), choice: 'on' },
  { id: 'several', said: 'Several', items: WORK, choice: 'on' },
  { id: 'quiet', said: 'Waiting while the person works', items: [], choice: 'quiet' },
  { id: 'idle', said: 'Nothing running, the mark kept', items: [], choice: 'on' },
  { id: 'paused', said: 'Paused', items: [], choice: 'paused' },
];

export function addBackground(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.background-work', name: 'Open view: Background work', paletteOnly: true, run: () => app.openView('background-work') });
  app.views.add({
    id: 'background-work',
    title: 'Background work',
    glyph: 'gear',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-background">
          <Working app={app} />
          {MARKS.map((one) => (
            <section key={one.id} data-state-of={one.id}>
              <h4>{one.said}</h4>
              <BackgroundWork items={one.items} choice={one.choice} onChoose={nothing} pauses={PAUSES} pause="hour" onPause={nothing} pausedSaid="Paused for an hour, until 4:30 PM." details={{ label: 'All background work…', onPress: nothing }} always />
            </section>
          ))}
        </div>
      ),
    },
  });
}

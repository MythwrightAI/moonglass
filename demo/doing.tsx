// The demo's Doing (from the palette): what an agent is doing (moonglass-143), as one line beside its name that opens to
// its steps, the list alone with a long line folded, and the buttons that move the work on as an agent would.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { DoingStep } from '../src/core/doing.ts';
import { Doing, DoingList } from '../src/preact/index.ts';

const PLAN = [
  'Reading the brief',
  'Choosing the stack',
  'Drawing the paint shop’s panels, the colours by station and the list of orders beside them, each as the brief says, then going through them once more against what the line’s own people asked for in the interview',
  'Building the first page',
  'Running its checks',
];

const made = (at: number, since: number): DoingStep[] => PLAN.map((text, i) => ({ id: `step-${i}`, text, state: i < at ? 'done' : i === at ? 'doing' : 'waiting', since: i === at ? since : null }));

function Doings() {
  const [at, setAt] = useState(1);
  const [since, setSince] = useState(() => Date.now() - 130_000);
  const [more, setMore] = useState(0);
  const [none, setNone] = useState(false);
  const steps: DoingStep[] = none ? [] : [...made(at, since), ...Array.from({ length: more }, (_, i): DoingStep => ({ id: `more-${i}`, text: `Looking over page ${i + 1}`, state: 'waiting' }))];
  return (
    <div class="demo-smallparts">
      <section class="demo-smallparts-part demo-doing" data-part="short" aria-label="Beside its name">
        <Doing name={<strong>Planner</strong>} steps={steps} label="What the planner is doing" sinceAfter={60_000} />
      </section>
      <section class="demo-smallparts-part demo-doing" data-part="list" aria-label="The list alone">
        <DoingList steps={steps} label="The planner’s steps" sinceAfter={60_000} silent />
      </section>
      <div class="demo-doing-acts">
        <button type="button" class="mg-control mg-button" onClick={() => (setAt(Math.min(PLAN.length, at + 1)), setSince(Date.now()))}>
          Next step
        </button>
        <button type="button" class="mg-control mg-button" onClick={() => setMore(more + 8)}>
          Add eight
        </button>
        <button type="button" class="mg-control mg-button" onClick={() => setNone(!none)}>
          {none ? 'Give the steps' : 'Take the steps away'}
        </button>
      </div>
    </div>
  );
}

export function addDoing(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.doing', name: 'Open view: Doing', paletteOnly: true, run: () => app.openView('doing') });
  app.views.add({ id: 'doing', title: 'Doing', glyph: 'grid', home: 'main', body: { kind: 'custom', component: Doings } });
}

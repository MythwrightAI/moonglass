// The demo's Run (Alt+Shift+R), a run's views (decision 0085): a body line's nightly run of eleven steps, its row of
// boxes with arrows between them over its graph, laid out left to right in the order it ran (three checks side by side,
// a step that failed, two the run never came to), the list beside the graph; choosing in any one chooses in the others.
// A second run, whose steps say what they need, is laid out by that rather than by its times. Over the row, a choice of
// which steps it shows, each with its count.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { RunStep, StepNeed } from '../src/core/runs.ts';
import { RunGraph, Segmented, StepRow } from '../src/preact/index.ts';

/** The run's now, so its times and shots stay as they are: 13 December 2026, 02:10. */
const NOW = new Date(2026, 11, 13, 2, 10).getTime();
const at = (minute: number, second = 0) => NOW - 10 * 60_000 + minute * 60_000 + second * 1000;

const NIGHTLY: RunStep[] = [
  { id: 'fetch', name: 'Fetch the orders', state: 'done', action: 'orders.read', started: at(0), ended: at(0, 4) },
  { id: 'plan', name: 'Plan the shift', state: 'done', action: 'shift.plan', started: at(0, 5), ended: at(0, 41) },
  { id: 'frame', name: 'Check the frame cell', state: 'done', action: 'cell.check', started: at(0, 42), ended: at(2, 10) },
  { id: 'paint', name: 'Check the paint booths', state: 'failed', action: 'cell.check', started: at(0, 43), ended: at(1, 30) },
  { id: 'wheels', name: 'Check the wheel cell', state: 'done', action: 'cell.check', started: at(0, 44), ended: at(1, 58) },
  { id: 'report', name: 'Write the report', state: 'running', action: 'page.write', started: at(2, 12), ended: null },
  { id: 'notify', name: 'Tell the line', state: 'not-run' },
  { id: 'archive', name: 'Archive the night', state: 'not-run' },
];

const BUILD: RunStep[] = [
  { id: 'checkout', state: 'done', action: 'git.checkout', started: at(0), ended: at(0, 3) },
  { id: 'lint', state: 'done', action: 'shell', started: at(0, 4), ended: at(0, 20) },
  { id: 'unit', state: 'done', action: 'shell', started: at(0, 4), ended: at(1, 2) },
  { id: 'browser', state: 'skipped', action: 'shell' },
  { id: 'package', state: 'done', action: 'shell', started: at(1, 3), ended: at(1, 40) },
];
const BUILD_NEEDS: StepNeed[] = [
  { from: 'checkout', to: 'lint' },
  { from: 'checkout', to: 'unit' },
  { from: 'unit', to: 'browser' },
  { from: 'lint', to: 'package' },
  { from: 'unit', to: 'package' },
];

function Run({ app }: { app: MoonGlass }) {
  const [chosen, setChosen] = useState<string | null>('paint');
  const [build, setBuild] = useState<string | null>(null);
  const step = NIGHTLY.find((one) => one.id === chosen);
  // Which of its steps the row shows, each choice with its count beside it.
  const [only, setOnly] = useState<'all' | 'failed' | 'never'>('all');
  const of = { all: NIGHTLY, failed: NIGHTLY.filter((one) => one.state === 'failed'), never: NIGHTLY.filter((one) => one.state === 'not-run') };
  return (
    <div class="demo-run">
      <h2 class="demo-run-head">Nightly run</h2>
      <Segmented label="Which steps" options={['all', 'failed', 'never'] as const} value={only} onChange={setOnly} names={{ all: 'All', failed: 'Failed', never: 'Not run' }} counts={{ all: of.all.length, failed: of.failed.length, never: of.never.length }} />
      <StepRow steps={of[only]} label="The nightly run's steps" chosen={chosen} onChoose={setChosen} />
      <p class="demo-run-chosen" role="status">
        {step ? `Chosen: ${step.name}` : 'Choose a step.'}
      </p>
      <div class="demo-run-graph demo-run-nightly">
        <RunGraph app={app} steps={NIGHTLY} label="The nightly run" now={NOW} chosen={chosen} onChoose={setChosen} />
      </div>
      <h2 class="demo-run-head">Build, by what each step needs</h2>
      <div class="demo-run-graph demo-run-build">
        <RunGraph app={app} steps={BUILD} needs={BUILD_NEEDS} label="The build" now={NOW} chosen={build} onChoose={setBuild} />
      </div>
    </div>
  );
}

/** Registers the Run. */
export function addRun(app: MoonGlass): void {
  app.views.add({ id: 'run', title: 'Run', glyph: 'board', home: 'main', body: { kind: 'custom', component: () => <Run app={app} /> } });
}

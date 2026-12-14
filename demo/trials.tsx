// The demo's Trials (charts batch 2, moonglass-19; opened from the palette, "Open view: Trials"): a chart filling its
// page with its own bar, the body line's trial runs scattered along a time and coloured by their station (seven
// stations and the rest, quiet), a log scale the page keeps, a zoom kept as the range the chart opens to, and runs
// chosen by a box; the runs an hour as bars by the same bar; and the two ways compared, a way that never ran a station
// said "not measured" across its group; and New trial, a dialog as wide as Mythwright's forms (600 px, gap 98). Made
// the same each time.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Point, Series } from '../src/core/plot.ts';
import type { Range } from '../src/core/plotzoom.ts';
import { Dialog, Field, FigureTable, Plot, Segmented, Select } from '../src/preact/index.ts';

const seeded = (n: number) => {
  const x = Math.sin(n * 91.3458 + 7.1) * 47453.5453;
  return x - Math.floor(x);
};

const STATIONS = ['Frame', 'Drivetrain', 'Body', 'Paint', 'Wheels', 'Glass', 'Seats', 'Other'];
const START = Date.UTC(2026, 11, 12, 6, 0);
const HOUR = 3600_000;
const RUNS: Point[] = Array.from({ length: 120 }, (_, i) => ({
  x: START + Math.round(seeded(i) * 36 * 4) * (HOUR / 4),
  y: Math.round(20 + seeded(i + 300) ** 2 * 380),
  series: Math.floor(seeded(i + 600) * STATIONS.length),
  label: `Run ${i + 1}`,
}));
const BY_STATION: Series[] = STATIONS.map((name) => ({ name, values: [], unit: 's' }));
const HOURS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);
const PASSED: Series = { name: 'Passed', values: HOURS.map((_, h) => (h < 6 ? 0 : Math.round(2 + seeded(h + 900) * 6))) };
const FAILED: Series = { name: 'Failed', values: HOURS.map((_, h) => (h < 6 ? 0 : Math.round(seeded(h + 950) * 2))) };

const COMPARED = STATIONS.slice(0, 5).map((station, i) => ({
  station,
  aCount: 10 + i * 3,
  aAverage: Math.round(90 + seeded(i + 40) * 120),
  bCount: i === 1 || i === 4 ? null : 8 + i * 2,
  bAverage: i === 1 || i === 4 ? null : Math.round(80 + seeded(i + 60) * 110),
}));
const seconds = (value: unknown) => `${value}s`;

function Trials({ app }: { app: MoonGlass }) {
  const [shown, setShown] = useState<'runs' | 'hours'>('runs');
  const [log, setLog] = useState(false);
  const [held, setHeld] = useState<{ x?: Range; y?: Range }>({});
  const [chosen, setChosen] = useState(0);
  const holds = held.x !== undefined || held.y !== undefined;
  const [asking, setAsking] = useState(false);
  const [station, setStation] = useState('Frame');
  return (
    <div class="demo-trials">
      <div class="demo-trials-top">
        <Segmented label="Shown" options={['runs', 'hours'] as const} value={shown} onChange={setShown} names={{ runs: 'Runs along the days', hours: 'Runs an hour' }} />
        <span class="demo-trials-said" data-trials-said>
          {chosen ? `${chosen === 1 ? 'One run' : `${chosen} runs`} chosen` : holds ? 'Held to a kept range' : 'Drag over the runs to zoom, or choose them with S'}
        </span>
        <button type="button" class="mg-button demo-trials-new" onClick={() => setAsking(true)}>
          New trial…
        </button>
        {holds && (
          <button type="button" class="mg-button demo-trials-let" onClick={() => setHeld({})}>
            Let go of the range
          </button>
        )}
      </div>
      <div class="demo-trials-chart">
        {shown === 'runs' ? (
          <Plot
            key="runs"
            title="Trial runs, by station"
            kind="scatter"
            xTime
            xName="Started"
            yName="Time"
            colourBy="Station"
            points={RUNS}
            series={BY_STATION}
            width="fill"
            height="fill"
            bar
            app={app}
            log={log}
            onLog={setLog}
            held={held}
            onKeep={setHeld}
            onChoose={(marks) => setChosen(marks.length)}
          />
        ) : (
          <Plot key="hours" title="Runs an hour" kind="bars" labels={HOURS} series={[PASSED, FAILED]} xName="Hour" width="fill" height="fill" labelsAt="thinned" bar app={app} onChoose={(marks) => setChosen(marks.length)} />
        )}
      </div>
      <Dialog
        open={asking}
        onClose={() => setAsking(false)}
        label="New trial"
        width={600}
        footer={
          <>
            <button type="button" class="mg-button" onClick={() => setAsking(false)}>
              Cancel
            </button>
            <button type="button" class="mg-button primary" onClick={() => (setAsking(false), app.toasts.add(`A trial of ${station} asked for`))}>
              Start
            </button>
          </>
        }
      >
        {asking && (
          <Field label="Station">
            <Select label="Station" value={station} options={STATIONS.slice(0, 7)} onChange={setStation} />
          </Field>
        )}
      </Dialog>
      <FigureTable
        label="The ways compared"
        rows={COMPARED}
        across={(row, group) => (group === 'Way B' && row.bCount === null ? 'not measured' : undefined)}
        columns={[
          { key: 'station', name: 'Station' },
          { key: 'aCount', name: 'Count', numeric: true, group: 'Way A' },
          { key: 'aAverage', name: 'Average', numeric: true, group: 'Way A', said: seconds },
          { key: 'bCount', name: 'Count', numeric: true, group: 'Way B' },
          { key: 'bAverage', name: 'Average', numeric: true, group: 'Way B', said: seconds },
        ]}
      />
    </div>
  );
}

/** Registers the Trials, opened from the palette: the demo's keys are all taken. */
export function addTrials(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.trials', name: 'Open view: Trials', paletteOnly: true, run: () => app.openView('trials') });
  app.views.add({ id: 'trials', title: 'Trials', glyph: 'chart', home: 'main', body: { kind: 'custom', component: () => <Trials app={app} /> } });
}

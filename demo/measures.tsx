// The demo's Measures (Alt+Shift+U), the charts batch: figures as tiles on the panel's ground (gap 80); a trend the
// box's whole width with its values in their unit and its window's start and now under it (81); views of each day as
// bars with how many looked as dots over them, whole numbers up the side and a key of words (66); a chart following its
// box with its labels thinned, and a scatter along a time with a row of settings over it (69); a table of figures with
// numbers at the right and a bar for each one's share (82); and the stations compared under heads grouped over their
// columns (78). The figures are made the same each time.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { FigureTable, Panel, Plot, Segmented, StatTile } from '../src/preact/index.ts';

/** A number the same each time, from 0 to 1. */
const seeded = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

const MINUTES = 60;
const TREND = Array.from({ length: MINUTES }, (_, i) => (i % 9 === 4 ? Math.round(14 + seeded(i) * 20) : null));
const TREND_LABELS = Array.from({ length: MINUTES }, (_, i) => (i === 0 ? '2:00 PM' : i === MINUTES - 1 ? 'now' : `${2 + Math.floor(i / 60)}:${String(i % 60).padStart(2, '0')} PM`));
const DAYS = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 10, 14) + i * 86_400_000).toISOString().slice(0, 10));
const VIEWS = DAYS.map((_, i) => (i > 22 ? Math.round(seeded(i + 3) * 5) : i % 6 === 0 ? 1 : 0));
const VIEWERS = VIEWS.map((views, i) => Math.min(views, i % 2 === 0 ? 1 : 2));
const CARS = Array.from({ length: 48 }, (_, i) => Math.round(20 + seeded(i + 40) * 30));
const HOURS = Array.from({ length: 48 }, (_, i) => `${String(6 + Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`);
const START = Date.UTC(2026, 11, 13, 6, 0);
const SCATTER = Array.from({ length: 40 }, (_, i) => ({ x: START + Math.round(seeded(i + 90) * 8 * 3600_000), y: Math.round(30 + seeded(i + 130) * 50), series: i % 2 }));
const timeOf = (ms: number) => new Date(ms).toISOString().slice(11, 16);

const STEPS = [
  { station: 'Frame', step: 'weld', action: 'frame.weld', count: 12, failed: 0, average: 247, typical: 247, p95: 247 },
  { station: 'Body', step: 'panels', action: 'body.fit', count: 9, failed: 1, average: 106, typical: 106, p95: 106 },
  { station: 'Paint', step: 'base', action: 'paint.coat', count: 24, failed: 0, average: 23, typical: 16, p95: 36 },
  { station: 'Paint', step: 'clear', action: 'paint.clear', count: 24, failed: 0, average: 40, typical: 40, p95: 40 },
  { station: 'Wheels', step: 'mount', action: 'wheels.mount', count: 48, failed: 2, average: 20, typical: 8, p95: 33 },
];
const ms = (value: unknown) => `${value}ms`;
const none = (value: unknown) => (value === 0 ? 'none' : String(value));

const COMPARED = [
  { step: 'weld', aCount: 6, aFailed: 0, aAverage: 240, bCount: 6, bFailed: 0, bAverage: 254 },
  { step: 'panels', aCount: 5, aFailed: 1, aAverage: 99, bCount: 4, bFailed: 0, bAverage: 115 },
  { step: 'mount', aCount: 24, aFailed: 0, aAverage: 18, bCount: 24, bFailed: 2, bAverage: 22 },
];

function Measures() {
  const [by, setBy] = useState<'shift' | 'line'>('shift');
  return (
    <div class="demo-measures">
      <div class="demo-measures-tiles">
        <StatTile ground="panel" label="Runs" value={34} sentence="100% succeeded" />
        <StatTile ground="panel" label="Run time, typical" value="8ms" sentence="95% within 248ms" />
        <StatTile ground="panel" label="Steps" value={81} sentence="0 failed" />
        <StatTile ground="panel" label="Cars built" value={0} sentence="none yet" />
      </div>
      <Panel title="Run time" end="average per run">
        <div class="demo-measures-chart">
          <Plot title="Run time, average per run" head={false} width="fill" height={130} kind="line" ticks="halves" tickUnit labelsAt="ends" labels={TREND_LABELS} series={[{ name: 'Run time', values: TREND, unit: 'ms' }]} />
        </div>
      </Panel>
      <Panel title="Views">
        <div class="demo-measures-chart">
          <Plot title="Views per day" legend="words" width="fill" height={140} kind="bars" ticks="halves" whole labelsAt="ends" pad={{ left: 30, right: 10, top: 12, bottom: 22 }} labels={DAYS} series={[{ name: 'views', values: VIEWS }, { name: 'viewers', values: VIEWERS, draw: 'dot' }]} />
        </div>
      </Panel>
      <Panel title="Cars an hour">
        <div class="demo-measures-chart">
          <Plot title="Cars a quarter hour" width="fill" height={160} kind="bars" labelsAt="thinned" labels={HOURS} series={[{ name: 'cars', values: CARS }]} />
          <Plot
            title="Cycle times through the day"
            width="fill"
            height={160}
            kind="scatter"
            xSaid={timeOf}
            points={SCATTER}
            series={[{ name: 'Body line', values: [] }, { name: 'Paint line', values: [] }]}
            tools={<Segmented label="Colour by" options={['shift', 'line'] as const} value={by} onChange={setBy} names={{ shift: 'By shift', line: 'By line' }} />}
          />
        </div>
      </Panel>
      <Panel title="Steps" end="what each step did">
        <FigureTable
          label="Steps"
          rows={STEPS}
          columns={[
            { key: 'station', name: 'Station' },
            { key: 'step', name: 'Step' },
            { key: 'action', name: 'Action' },
            { key: 'count', name: 'Count', numeric: true },
            { key: 'failed', name: 'Failed', numeric: true, said: none, quiet: (value) => value === 0 },
            { key: 'average', name: 'Average', numeric: true, said: ms },
            { key: 'typical', name: 'Typical', numeric: true, said: ms },
            { key: 'p95', name: '95% within', numeric: true, bar: true, said: ms },
          ]}
        />
      </Panel>
      <Panel title="Compared" end="the morning shift and the evening's">
        <FigureTable
          label="The shifts compared"
          rows={COMPARED}
          columns={[
            { key: 'step', name: 'Step' },
            { key: 'aCount', name: 'Count', numeric: true, group: 'morning' },
            { key: 'aFailed', name: 'Failed', numeric: true, group: 'morning', said: none, quiet: (value) => value === 0 },
            { key: 'aAverage', name: 'Average', numeric: true, group: 'morning', said: ms },
            { key: 'bCount', name: 'Count', numeric: true, group: 'evening' },
            { key: 'bFailed', name: 'Failed', numeric: true, group: 'evening', said: none, quiet: (value) => value === 0 },
            { key: 'bAverage', name: 'Average', numeric: true, group: 'evening', said: ms },
          ]}
        />
      </Panel>
    </div>
  );
}

/** Registers the Measures. */
export function addMeasures(app: MoonGlass): void {
  app.views.add({ id: 'measures', title: 'Measures', glyph: 'chart', home: 'main', body: { kind: 'custom', component: () => <Measures /> } });
}

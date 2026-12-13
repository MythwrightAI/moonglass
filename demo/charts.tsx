// The demo's Charts (decision 0039): a day on the body line as charts of several series, made up and the same each
// time: each station's time a car (minutes) beside the cars through it (cars), in panels by their unit; the cars each
// hour stacked by station; and the parts' cost against how many are held, scattered, on a logarithmic scale.

import { useState } from 'preact/hooks';
import type { Point, Series } from '../src/core/plot.ts';
import { Plot } from '../src/preact/index.ts';

const STATIONS = ['Frame', 'Drivetrain', 'Body', 'Paint', 'Wheels'];
const HOURS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);
const wave = (n: number, salt: number) => {
  const s = Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

const TIMES: Series[] = STATIONS.slice(0, 3).map((name, s) => ({ name, unit: 'min', values: HOURS.map((_, h) => Math.round((5 + s + Math.sin((h + s) / 3) * 1.5 + wave(h, s) * 0.8) * 10) / 10) }));
const THROUGH: Series = { name: 'Cars through', unit: 'cars', values: HOURS.map((_, h) => (h < 6 ? 0 : Math.round(7 + wave(h, 9) * 3))) };
const STACKED: Series[] = STATIONS.map((name, s) => ({ name, values: HOURS.map((_, h) => (h < 6 || h > 21 ? 0 : Math.round(1 + wave(h, s + 20) * 3))) }));
const PARTS: Series[] = STATIONS.map((name) => ({ name, values: [] }));
const POINTS: Point[] = Array.from({ length: 60 }, (_, i) => ({ series: i % 5, x: Math.round(2 + wave(i, 31) * 120), y: Math.round(10 ** (0.5 + wave(i, 32) * 3.2)), label: `Part ${i + 1}` }));

/** The Charts view. */
export function ChartsView() {
  const [log, setLog] = useState(true);
  return (
    <div class="demo-charts">
      <Plot title="A car's time at each station, and the cars through the line" labels={HOURS} series={[...TIMES, THROUGH]} kind="line" width={620} height={170} />
      <Plot title="Cars each hour, by station" labels={HOURS} series={STACKED} kind="stacked" width={620} height={190} />
      <div class="demo-charts-scatter">
        <Plot title="Parts: cost against how many are held" series={PARTS} points={POINTS} kind="scatter" log={log} width={620} height={220} />
        <label class="demo-charts-log">
          <input type="checkbox" checked={log} onChange={(event) => setLog(event.currentTarget.checked)} /> A logarithmic scale
        </label>
      </div>
    </div>
  );
}

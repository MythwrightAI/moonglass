// The demo's Values (Alt+Shift+V), a value raw or as a tree and two values' differences (decision 0086): the line's
// state as a run's step gave it (its 2,400 cars a list, drawn a row at a time), shown raw or as a tree with a search
// and Copy; and what a change to the frame cell's settings changed, as one tree with what was added, removed and
// changed marked and what is the same folded.

import type { MoonGlass } from '../src/core/app.ts';
import { ValueDiff, ValueView } from '../src/preact/index.ts';

const STATIONS = ['frame', 'drivetrain', 'body', 'paint', 'wheels'];

/** What the step gave: the line's state, the same each time. */
const GAVE = {
  line: 'Body line',
  shift: { started: '2026-12-13T06:00:00', crew: 23, lead: 'ana-lima' },
  stations: Object.fromEntries(STATIONS.map((name, k) => [name, { crew: 3 + (k % 3), cycle: 38 + k * 4, lamp: k === 3, note: k === 3 ? 'booth 2 humid' : null }])),
  cars: Array.from({ length: 2400 }, (_, n) => ({ vin: `VF-0${1000 + n}`, colour: ['blue', 'red', 'graphite', 'white'][n % 4], at: STATIONS[n % STATIONS.length], passed: n % 17 !== 5 })),
};

const BEFORE = { name: 'frame', crew: 4, cycle: 38, cells: ['weld', 'tip'], lamp: true, limits: { torque: 110, humidity: 60 }, owner: 'ben-okafor' };
const AFTER = { name: 'frame', crew: 5, cycle: 36, cells: ['weld', 'tip', 'dress'], limits: { torque: 110, humidity: 64 }, owner: 'ben-okafor', speed: 3 };

function Values() {
  return (
    <div class="demo-values">
      <h2 class="demo-run-head">What the step gave</h2>
      <ValueView value={GAVE} label="What the step gave" tall="300px" />
      <h2 class="demo-run-head">What it changed</h2>
      <ValueDiff before={BEFORE} after={AFTER} label="What it changed" tall="240px" />
    </div>
  );
}

/** Registers the Values. */
export function addValues(app: MoonGlass): void {
  app.views.add({ id: 'values', title: 'Values', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <Values /> } });
}

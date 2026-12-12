// The demo's views beyond the line itself: the resources tree, the inspector (a property grid over the selection),
// the throughput charts and the log of cars built. Each reads the one line model and the one selection.

import { useMemo } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { propertyGrid } from '../src/core/props.ts';
import { idOf, kindOf } from '../src/core/selection.ts';
import type { TreeNode } from '../src/core/tree.ts';
import { Chart, TreeView, useHeard } from '../src/preact/index.ts';
import { carId, whereIs } from './model.ts';
import type { LineModel } from './model.ts';
import { PAINT_NAMES, paintOf, STATION_KINDS, STATION_NAMES } from './line/scene.ts';
import type { StationKind } from './line/scene.ts';

/** The factory as a tree: its line's stations (each selects its station), the parts and the orders. */
function treeOf(line: LineModel): TreeNode[] {
  return [
    {
      id: 'factory',
      name: 'Factory',
      kind: 'group',
      children: [
        {
          id: 'lines',
          name: 'Lines',
          kind: 'group',
          children: [
            {
              id: 'body-line',
              name: 'Body line',
              kind: 'line',
              pick: 'view:viewport',
              badge: `${line.kinds.length}`,
              children: line.kinds.map((kind) => ({ id: `st-${kind}`, name: STATION_NAMES[kind], kind: 'station', tone: line.setting(kind).lamp ? 'good' : 'dim', badge: `${line.setting(kind).crew}×`, pick: `station:${kind}` })),
            },
            { id: 'paint-line', name: 'Paint line', kind: 'line', pick: 'view:viewport3d' },
          ],
        },
        { id: 'parts', name: 'Parts', kind: 'group', pick: 'view:stations', children: ['Frames', 'Drivetrains', 'Body panels', 'Paint', 'Wheels'].map((name) => ({ id: `part-${name}`, name, kind: 'part', pick: 'view:stations' })) },
        { id: 'orders', name: 'Orders', kind: 'group', pick: 'view:orders' },
        { id: 'log', name: 'Cars built', kind: 'group', pick: 'view:log', badge: `${line.built()}` },
      ],
    },
  ];
}

export function Resources({ app, line }: { app: MoonGlass; line: LineModel }) {
  useHeard((heard) => line.listen(heard));
  const nodes = treeOf(line);
  return (
    <div class="resources">
      <TreeView nodes={nodes} selection={app.selection} label="Resources" open={['factory', 'lines', 'body-line']} filterable onActivate={(pick) => kindOf(pick) === 'station' && app.run('view.open.viewport')} />
    </div>
  );
}

/** The inspector: a property grid over what is selected, reading and writing the line model. */
export function inspectorOf(app: MoonGlass, line: LineModel) {
  return propertyGrid(
    'Inspector',
    (g) => {
      const pick = app.selection.current;
      const kind = pick ? kindOf(pick) : null;
      if (kind === 'station') {
        const station = idOf(pick!) as StationKind;
        if (!STATION_KINDS.includes(station)) return g.empty('That station is not on the line.');
        g.section(`Station · ${STATION_NAMES[station]}`);
        g.read('Position', () => (line.kinds.includes(station) ? `${line.kinds.indexOf(station) + 1} of ${line.kinds.length}` : 'not on the line'));
        g.number('Crew', () => line.setting(station).crew, (crew) => line.change(station, { crew }), { min: 0, max: 6, step: 1, unit: 'people', hint: 'Shown as dots on the gantry' });
        g.number('Cycle', () => line.setting(station).cycle, (cycle) => line.change(station, { cycle }), { min: 10, max: 300, step: 1, unit: 's' });
        g.toggle('Lamp', () => line.setting(station).lamp, (lamp) => line.change(station, { lamp }), 'The gantry lights while it works');
        g.read('Takt', () => `${(line.setting(station).cycle / Math.max(1, line.setting(station).crew)).toFixed(1)} s`, line.setting(station).crew === 0 ? 'bad' : 'good');
      } else if (kind === 'car') {
        const k = Number(idOf(pick!));
        const where = whereIs(line, k);
        g.section(`Car · ${carId(k)}`);
        g.read('Paint', () => PAINT_NAMES[paintOf(k)]!);
        g.read('Where', () => (where.slot > line.kinds.length + 2 ? 'built, off the line' : where.slot < 0 ? 'not yet on the line' : `slot ${Math.floor(where.slot) + 1}`));
        g.read('Parts on', () => `${where.parts} of ${line.kinds.length}`, where.parts === line.kinds.length ? 'good' : undefined);
      } else {
        g.empty('Select a station or a car: in the tree, either viewport, or a table.');
      }
    },
    {
      listen: (heard) => {
        const a = line.listen(heard);
        const b = app.selection.listen(heard);
        return () => {
          a();
          b();
        };
      },
    },
  );
}

/** Live charts: cars built, the cost of a frame against its budget, and each station's crew. */
export function Throughput({ line }: { line: LineModel }) {
  useHeard((heard) => line.listen(heard));
  const budget = useMemo(() => line.frameSamples.map(() => 1000 / 60), [line.frameSamples.length]);
  return (
    <div class="throughput">
      <Chart title="Cars built" values={line.builtSamples} unit="cars" empty="Play the line to sample it" />
      <Chart title="Frame cost (CPU)" values={line.frameSamples} unit="ms" digits={2} reference={{ values: budget, name: '60 Hz' }} empty="Play the line to sample it" />
      <Chart title="Crew by station" kind="bars" values={line.kinds.map((kind) => line.setting(kind).crew)} labels={line.kinds.map((kind) => STATION_NAMES[kind])} unit="people" colour="var(--mg-ember)" />
    </div>
  );
}

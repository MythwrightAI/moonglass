// Curves with points to drag (moonglass-165): the paint shop's heating through a day, its shape chosen, with what was done last
// and the warmth at half past seven read off the curve; and how hard the press pushes along its stroke, its ends held.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { CurvePoint, CurveShape } from '../src/core/curve.ts';
import { CurveEditor, Segmented, curveAt } from '../src/preact/index.ts';

const hour = (value: number) => `${Math.floor(value)}:${String(Math.round((value % 1) * 60)).padStart(2, '0')}`;
const DAY: CurvePoint[] = [
  { x: 0, y: 16 },
  { x: 6, y: 21 },
  { x: 9, y: 18 },
  { x: 17, y: 21 },
  { x: 22, y: 16 },
];
const STROKE: CurvePoint[] = [
  { x: 0, y: 0 },
  { x: 40, y: 20 },
  { x: 80, y: 85 },
  { x: 100, y: 100 },
];
const SHAPES: readonly CurveShape[] = ['smooth', 'straight', 'steps'];

function Curves() {
  const [heat, setHeat] = useState(DAY);
  // The points as a drag has them, kept apart, so that Esc leaves the day as it was.
  const [live, setLive] = useState<CurvePoint[] | null>(null);
  const [shape, setShape] = useState<CurveShape>('smooth');
  const [done, setDone] = useState('Drag a point, or press one and use the arrows.');
  const [stroke, setStroke] = useState(STROKE);
  const [told, setTold] = useState(0);
  return (
    <div class="demo-changes demo-curves">
      <h2 class="demo-run-head">The paint shop's heating through a day</h2>
      <Segmented label="Shape" options={SHAPES} value={shape} onChange={setShape} names={{ smooth: 'Smooth', straight: 'Straight', steps: 'Steps' }} />
      <CurveEditor
        label="The paint shop's heating, temperature against the hour"
        points={heat}
        x={{ min: 0, max: 24, step: 0.25, said: hour, ticks: [0, 6, 12, 18, 24] }}
        y={{ min: 10, max: 30, step: 0.5, said: (value) => `${value} °C` }}
        shape={shape}
        most={12}
        onChange={(next, what) => {
          setHeat(next);
          setDone(what);
          setTold((count) => count + 1);
        }}
        onDragging={setLive}
      />
      <p class="demo-run-chosen demo-curves-done" data-told={told}>
        {done}
      </p>
      <p class="demo-run-chosen demo-curves-at">At 7:30 it is {+curveAt(live ?? heat, 7.5, shape)!.toFixed(1)} °C.</p>
      <h2 class="demo-run-head">How hard the press pushes along its stroke</h2>
      <CurveEditor
        label="The press's force along its stroke"
        points={stroke}
        x={{ min: 0, max: 100, step: 1, said: (value) => `${value} mm` }}
        y={{ min: 0, max: 100, step: 1, said: (value) => `${value}%` }}
        held
        height={200}
        tone={3}
        onChange={setStroke}
      />
    </div>
  );
}

export function addCurves(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.curves', name: 'Open view: Curves', paletteOnly: true, run: () => app.openView('curves') });
  app.views.add({ id: 'curves', title: 'Curves', glyph: 'chart', home: 'main', body: { kind: 'custom', component: Curves } });
}

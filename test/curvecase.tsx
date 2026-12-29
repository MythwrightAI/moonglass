// A page of its own for test/curve.mjs (moonglass-408): one curve whose app writes down all it is told, in order.

import { render } from 'preact';
import { useState } from 'preact/hooks';
import type { CurvePoint } from '../src/core/curve.ts';
import { CurveEditor } from '../src/preact/index.ts';

export interface Told {
  what: 'dragging' | 'over' | 'change';
  points: CurvePoint[] | null;
  index?: number;
  /** Which drawing of the app's gave the function that was called, and which was its newest then. */
  from: number;
  newest: number;
}

const START: CurvePoint[] = [
  { x: 0, y: 2 },
  { x: 4, y: 5 },
  { x: 8, y: 3 },
  { x: 10, y: 6 },
];

const log: Told[] = [];
let drawings = 0;
let show: (shown: boolean) => void = () => {};

/** `fed` puts the dragged points into `points` itself, which the guide says not to do. */
function Case({ fed }: { fed: boolean }) {
  const [kept, setKept] = useState(START);
  const [live, setLive] = useState<CurvePoint[] | null>(null);
  const [shown, setShown] = useState(true);
  show = setShown;
  const from = ++drawings;
  const note = (what: Told['what'], points: CurvePoint[] | null, index?: number) =>
    log.push({ what, points: points && points.map((one) => ({ ...one })), index, from, newest: drawings });
  return (
    <div style={{ width: '600px', padding: '20px' }}>
      {shown && (
        <CurveEditor
          label="A curve"
          points={fed ? (live ?? kept) : kept}
          x={{ min: 0, max: 10, step: 1 }}
          y={{ min: 0, max: 10, step: 1 }}
          height={300}
          onChange={(next) => {
            note('change', next);
            setKept(next);
          }}
          onDragging={(points, index) => {
            note(points ? 'dragging' : 'over', points, index);
            setLive(points);
          }}
        />
      )}
      {/* Drawn anew with each thing told, so that the app gives another function each time. */}
      <p id="read">{JSON.stringify(live ?? kept)}</p>
    </div>
  );
}

Object.assign(window, {
  curveCase: {
    log,
    mount: (fed: boolean) => {
      const root = document.getElementById('root')!;
      render(null, root);
      log.length = 0;
      render(<Case fed={fed} />, root);
    },
    remove: () => show(false),
  },
});

// Every state the panel can be in, for the bench to draw (`node __KIT__/scripts/panel.mjs look .`). Give each a name and
// what draws it, one for each thing that can go wrong. `then` does in the page what a person would to come to it; `keys`
// are pressed, and things dragged, for real in a page of their own, and `look` says where the keyboard went at each.

import { useState } from 'preact/hooks';
import type { State } from '__KIT__/scripts/bench/state.ts';
import { __Name__ } from './panel.tsx';
import { LINE, REFUSED } from './sample.ts';

/** An app round the panel: it holds the data and answers. Exported, so it keeps what it holds as the code is changed. */
export function Sample({ first = LINE, refuses = false }: { first?: typeof LINE | null; refuses?: boolean }) {
  const [points, setPoints] = useState(first);
  return <__Name__ points={points} long={24} most={100} says={({ at, value }) => `${value}% at ${at}:00`} onChange={(next) => (refuses ? REFUSED : setPoints(next))} />;
}

export const states: Record<string, State> = {
  full: { draw: () => <Sample /> },
  empty: { draw: () => <Sample first={[]} /> },
  'not known yet': { draw: () => <Sample first={null} /> },
  'moved by keys': { draw: () => <Sample />, keys: ['Tab', 'Tab', 'Shift+ArrowUp', 'Shift+ArrowUp', 'ArrowLeft'] },
  dragged: { draw: () => <Sample />, keys: [{ drag: '[data-point="3"]', by: [-60, 90] }] },
  refused: { draw: () => <Sample refuses />, keys: ['Tab', 'Shift+ArrowUp'] },
};

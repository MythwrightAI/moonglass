// Every state the panel can be in, for the bench to draw (`node __KIT__/scripts/panel.mjs look .`). Give each a name and
// what draws it, one for each thing that can go wrong. `then` does in the page what a person would to come to it; `keys`
// are pressed for real, in a page of their own, and `look` says where the keyboard went at each.

import { useState } from 'preact/hooks';
import type { State } from '__KIT__/scripts/bench/state.ts';
import { __Name__ } from './panel.tsx';
import { REFUSED, THINGS } from './sample.ts';

/** An app round the panel: it holds the data and answers. Exported, so it keeps what it holds as the code is changed. */
export function Sample({ first = THINGS }: { first?: typeof THINGS | null }) {
  const [things, setThings] = useState(first);
  return <__Name__ things={things} onDone={(thing) => (thing.id === 'guard' ? REFUSED : setThings((was) => was?.filter((one) => one.id !== thing.id) ?? null))} />;
}

export const states: Record<string, State> = {
  full: { draw: () => <Sample /> },
  empty: { draw: () => <Sample first={[]} /> },
  'not known yet': { draw: () => <Sample first={null} /> },
  refused: { draw: () => <Sample />, then: async ({ press }) => (await press('guard door'), await press('Done')) },
  'one finished': { draw: () => <Sample />, keys: ['Tab', 'Tab', 'Tab', 'Enter', 'Tab', 'Tab', 'Enter'] },
};

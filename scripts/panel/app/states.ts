// What `look` pictures besides the app as it opens: a word for each state, and what a person would do to come to it. Name one
// for each thing that can go wrong, and each that is only seen after a press. `keys` are pressed for real.

import type { AppState } from '__KIT__/scripts/bench/state.ts';

export const states: Record<string, AppState> = {
  'one that is low': ({ press }) => press('Gloves, large'),
  'nothing in stock': async ({ app, press }) => {
    for (let n = 0; n < 3; n += 1) {
      await press('Bolts, M8').catch(() => press('Gloves, large').catch(() => press('Filters')));
      app.run('item.remove');
    }
  },
  'every command': { keys: ['Control+k'] },
};

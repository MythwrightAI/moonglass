// The wood drawn on the stage's 2D canvas (decision 0124): the field fitted square in the middle, its trees in the look's
// green and its fires in its orange, the empty ground left to show; a line round it. One path a kind, filled once, so
// cells side by side show no seams at any pixel ratio. It reads the state and changes nothing.

import type { SimStage } from '../../src/core/simstage.ts';
import type { WoodState } from './wood.ts';
import { FIRE, TREE } from './wood.ts';

export const woodStage: SimStage<WoodState> = {
  kind: '2d',
  draw(context, state, view) {
    const room = Math.max(0, Math.min(view.width, view.height) - 24);
    const cell = room / state.side;
    const left = (view.width - room) / 2;
    const top = (view.height - room) / 2;
    const trees = new Path2D();
    const fires = new Path2D();
    state.cells.forEach((one, at) => {
      if (one !== TREE && one !== FIRE) return;
      const x = at % state.side;
      const y = (at - x) / state.side;
      (one === TREE ? trees : fires).rect(left + x * cell, top + y * cell, cell, cell);
    });
    context.fillStyle = view.look.tints.green;
    context.fill(trees);
    context.fillStyle = view.look.tints.orange;
    context.fill(fires);
    context.strokeStyle = view.look.line;
    context.lineWidth = 1;
    context.strokeRect(left - 0.5, top - 0.5, room + 1, room + 1);
  },
  says: (state) => {
    const trees = state.cells.filter((one) => one === TREE).length;
    const fires = state.cells.filter((one) => one === FIRE).length;
    return `A wood of ${state.side} by ${state.side} cells at step ${state.step}: ${Math.round((trees / state.cells.length) * 100)}% trees, ${fires} burning.`;
  },
};

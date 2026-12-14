// A wood: a sample model an app hands the Simulation template (decision 0124), unlike the station's queue. A field of
// cells, each empty, a tree or burning: a fire burns out in a step and takes each tree beside it; lightning now and then
// strikes a tree; an empty cell grows a tree now and then. It keeps to the contract of `src/core/simulation.ts`: plain
// values, its random numbers drawn from the seed it carries, so the same seed replays exactly.

import type { SimModel } from '../../src/core/simulation.ts';
import { drawn } from '../../src/core/simulation.ts';

export const EMPTY = 0;
export const TREE = 1;
export const FIRE = 2;

export interface WoodState {
  step: number;
  random: number;
  /** Cells a side. */
  side: number;
  /** Each cell, row by row: EMPTY, TREE or FIRE. */
  cells: number[];
  growth: number;
  lightning: number;
  /** Whether a fire reaches the cells at its corners too. */
  eight: boolean;
  /** Trees caught by fire since the start. */
  burnt: number;
  /** Strikes of lightning since the start. */
  strikes: number;
}

/** The cells beside cell `at` of a field `side` wide: four, or eight with its corners. */
function besideFire(cells: readonly number[], side: number, at: number, eight: boolean): boolean {
  const x = at % side;
  const y = (at - x) / side;
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if ((!dx && !dy) || (!eight && dx && dy)) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < side && ny < side && cells[ny * side + nx] === FIRE) return true;
    }
  }
  return false;
}

export const woodModel: SimModel<WoodState> = {
  meta: {
    params: [
      { name: 'Growth', kind: 'number', default: 0.02, range: [0, 0.2], says: 'The chance an empty cell grows a tree in a step' },
      { name: 'Lightning', kind: 'number', default: 0.0001, range: [0, 0.01], says: 'The chance a tree is struck in a step' },
      { name: 'Size', kind: 'number', default: 64, range: [16, 128, 8], says: 'Cells a side' },
      { name: 'Reach', kind: 'choice', default: 'Four', options: ['Four', 'Eight'], says: 'The cells a fire reaches: four beside it, or eight with its corners' },
    ],
    measures: [
      { name: 'Trees', unit: '%' },
      { name: 'Burning', unit: 'cells' },
      { name: 'Burnt', unit: 'trees' },
      { name: 'Strikes' },
    ],
  },
  init: (params, seed) => {
    const side = Number(params.Size);
    let random = Math.floor(seed) | 0;
    const cells: number[] = [];
    for (let at = 0; at < side * side; at += 1) {
      const [chance, next] = drawn(random);
      random = next;
      cells.push(chance < 0.55 ? TREE : EMPTY);
    }
    return { step: 0, random, side, cells, growth: Number(params.Growth), lightning: Number(params.Lightning), eight: params.Reach === 'Eight', burnt: 0, strikes: 0 };
  },
  step: (state) => {
    let { random, burnt, strikes } = state;
    const cells = state.cells.map((cell, at) => {
      if (cell === FIRE) return EMPTY;
      if (cell === TREE && besideFire(state.cells, state.side, at, state.eight)) {
        burnt += 1;
        return FIRE;
      }
      const [chance, next] = drawn(random);
      random = next;
      if (cell === TREE) {
        if (chance >= state.lightning) return TREE;
        burnt += 1;
        strikes += 1;
        return FIRE;
      }
      return chance < state.growth ? TREE : EMPTY;
    });
    return { ...state, step: state.step + 1, random, cells, burnt, strikes };
  },
  measures: (state) => {
    let trees = 0;
    let burning = 0;
    for (const cell of state.cells) {
      if (cell === TREE) trees += 1;
      else if (cell === FIRE) burning += 1;
    }
    return { step: state.step, Trees: Math.round((trees / state.cells.length) * 1000) / 10, Burning: burning, Burnt: state.burnt, Strikes: state.strikes };
  },
};

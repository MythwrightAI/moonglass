// The Simulation template's sample model (moonglass-17): a station on a line, cars arriving at random and waiting for
// one of its bays. It keeps to the contract of `simulation.ts`: plain values, its random numbers drawn from the seed it
// carries, so the same seed replays exactly.

import type { SimModel } from './simulation.ts';
import { drawn } from './simulation.ts';

export interface QueueState {
  step: number;
  random: number;
  /** Each car waiting, by the step it came. */
  waiting: number[];
  /** Each bay's car, by the step it began, and the steps it still needs; null where the bay is free. */
  bays: ({ came: number; left: number } | null)[];
  served: number;
  waited: number;
  arrive: number;
  service: number;
}

export const queueWithUnit = (word: string): SimModel<QueueState> => ({
  meta: {
    params: [
      { name: 'Arrivals', kind: 'number', default: 0.45, range: [0, 1], says: word ? `The chance of an arrival per ${word}` : 'The chance a car comes in a step' },
      { name: 'Service', kind: 'number', default: 4, range: [1, 20, 1], says: word ? `Time per car (unit: ${word})` : 'The steps a bay takes over a car' },
      { name: 'Bays', kind: 'number', default: 2, range: [1, 6, 1], says: 'How many cars are worked on at once' },
    ],
    measures: [
      { name: 'Waiting', unit: 'cars' },
      { name: 'Busy', unit: 'bays' },
      { name: 'Served', unit: 'cars' },
      { name: 'Wait', unit: word ? `× ${word}` : 'steps' },
    ],
  },
  init: (params, seed) => ({
    step: 0,
    random: Math.floor(seed) | 0,
    waiting: [],
    bays: Array.from({ length: Number(params.Bays) }, () => null),
    served: 0,
    waited: 0,
    arrive: Number(params.Arrivals),
    service: Number(params.Service),
  }),
  step: (state) => {
    const [chance, random] = drawn(state.random);
    const step = state.step + 1;
    const waiting = chance < state.arrive ? [...state.waiting, step] : [...state.waiting];
    let { served, waited } = state;
    const bays = state.bays.map((bay) => {
      if (bay && bay.left > 1) return { ...bay, left: bay.left - 1 };
      if (bay) served += 1;
      return null;
    });
    for (let at = 0; at < bays.length && waiting.length; at += 1) {
      if (bays[at]) continue;
      const came = waiting.shift()!;
      waited += step - came;
      bays[at] = { came, left: state.service };
    }
    return { ...state, step, random, waiting, bays, served, waited };
  },
  measures: (state) => ({
    step: state.step,
    Waiting: state.waiting.length,
    Busy: state.bays.filter(Boolean).length,
    Served: state.served,
    Wait: state.served ? Math.round((state.waited / Math.max(1, state.served)) * 10) / 10 : 0,
  }),
});

export const queueModel = queueWithUnit('');

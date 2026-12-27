// The Simulation template as data (moonglass-17, decision 0121): its panels, its dock, its options. Its parts are in
// index.tsx; a run's rules (the contract, replays, parameters refused) are the core's (`core/simulation.ts`).

import { dock, group, split } from '../../core/dock.ts';
import type { TemplateInfo, TemplateOptions } from '../../core/templates.ts';

export interface SimulationOptions extends TemplateOptions {
  /** The parameters to begin with, by name; the model's defaults where one is not said or does not fit. */
  params: Record<string, unknown>;
  /** The seed a run begins with. */
  seed: number;
  /** The step the player opens at, so a prototype shows a run under way. */
  at: number;
  /** How long a run is, in steps: where the timeline ends. */
  steps: number;
  /** Singular unit of simulation time, empty for the usual step. */
  stepWord: string;
  /** Steps a second at 1×. */
  rate: number;
  /** The speeds offered, slowest first. */
  speeds: number[];
  /** The measures charted, by name, in their order; all where empty. Waiting and Busy by default. */
  charts: string[];
  /** The host's word for its messages, as a page in a frame is played (`core/simbridge.ts`); none where empty. */
  word: string;
}

export function stepWordOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export const simulationInfo: TemplateInfo<SimulationOptions> = {
  id: 'simulation',
  name: 'Simulation',
  description: 'A player for a simulation model: its stage, a transport to play, step and seek, its parameters and seed, the same seed replaying the same run, and its measures charted step by step.',
  words: ['simulation', 'simulator', 'sim', 'model', 'player', 'queue', 'queueing', 'monte carlo', 'agent based', 'sweep', 'seed', 'parameters', 'measures', 'what if'],
  panels: [
    { id: 'stage', title: 'Stage', kind: 'viewport', home: 'main' },
    { id: 'parameters', title: 'Parameters', kind: 'props', home: 'side' },
    { id: 'measures', title: 'Measures', kind: 'chart', home: 'below' },
  ],
  chrome: { bar: true },
  defaults: {
    title: 'Body line station',
    params: {},
    seed: 1,
    at: 120,
    steps: 400,
    stepWord: '',
    rate: 20,
    speeds: [0.5, 1, 2, 5, 10],
    charts: ['Waiting', 'Busy'],
    word: '',
  },
  main: 'stage',
  dock: () =>
    dock(
      split(
        's-main',
        'row',
        { secondPx: 300 },
        split('s-mid', 'column', { secondPx: 320 }, group('main', ['stage']), group('below', ['measures'])),
        group('side', ['parameters']),
      ),
    ),
};

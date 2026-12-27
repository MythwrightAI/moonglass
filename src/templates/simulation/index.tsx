// The Simulation template (moonglass-17, decision 0121): a player for a model of the contract Mythwright runs
// (`core/simulation.ts`, the spec @-topics-1377). Its data is info.ts; its parts register the stage, the parameters and
// the measures, the transport's commands and keys (wherever nothing is being typed), and the menus. An app hands in its
// own model and stage by code (`mountTemplate`'s `code`, `core/simstage.ts`, decision 0124), each checked first; where
// it hands in none the model is the sample station (`core/simqueue.ts`). Where a host's word is given, the page around
// it plays the run by its messages (`core/simbridge.ts`): steps it back, gives it a seed and sets its parameters too.

import type { MoonGlass } from '../../core/app.ts';
import { bridgeSim } from '../../core/simbridge.ts';
import { queueWithUnit } from '../../core/simqueue.ts';
import { codeOf } from '../../core/simstage.ts';
import type { SimModel, SimValue } from '../../core/simulation.ts';
import { paramsOf } from '../../core/simulation.ts';
import { transportCommands } from '../../core/transport.ts';
import type { Kit, Parts, Template } from '../kit.tsx';
import type { SimulationOptions } from './info.ts';
import { simulationInfo, stepWordOf } from './info.ts';
import { SimPlayer } from './model.ts';
import { MeasuresView, ParametersView, StageView } from './panels.tsx';

const whole = (value: unknown, least: number, most: number, otherwise: number) => (Number.isInteger(value) && (value as number) >= least && (value as number) <= most ? (value as number) : otherwise);

function parts(app: MoonGlass, options: SimulationOptions, kit: Kit): Parts {
  const handed = codeOf(kit.code);
  const stepWord = stepWordOf(options.stepWord);
  const model = handed.model ?? (queueWithUnit(stepWord) as SimModel<unknown>);
  const read = paramsOf(model.meta, options.params ?? {});
  const { params } = read;
  const problems = [...handed.problems, ...read.problems];
  const speeds = (Array.isArray(options.speeds) ? options.speeds : []).filter((one) => typeof one === 'number' && one > 0).sort((a, b) => a - b);
  const player = new SimPlayer(app, model, params, whole(options.seed, 0, 2 ** 31 - 1, 1), whole(options.steps, 1, 100_000, 400), Number(options.rate) > 0 ? Number(options.rate) : 20, speeds.length ? speeds : [1], stepWord);
  player.seek(whole(options.at, 0, player.length, 0));
  for (const one of handed.problems) console.warn(`simulation: ${one}`);
  if (problems.length) requestAnimationFrame(() => kit.say(problems.join(' ')));
  const title = (id: string) => simulationInfo.panels.find((one) => one.id === id)!.title;
  app.views.add({ id: 'stage', title: title('stage'), home: 'main', body: { kind: 'custom', component: () => <StageView app={app} player={player} stage={handed.stage} /> } });
  app.views.add({ id: 'parameters', title: title('parameters'), home: 'side', body: { kind: 'custom', component: () => <ParametersView player={player} /> } });
  app.views.add({ id: 'measures', title: title('measures'), home: 'below', body: { kind: 'custom', component: () => <MeasuresView player={player} charts={options.charts ?? []} /> } });

  transportCommands(app, player, 'sim');
  const focusParams = () => document.querySelector<HTMLElement>('[data-sim-params] :is(input, select)')?.focus();
  const commands: [string, string, () => boolean | void][] = [
    ['sim.restart', 'Back to the start', () => (player.restart(), kit.say(`Back to ${player.unit} 0.`))],
    ['sim.end', 'Run to the end', () => (player.seek(player.length), kit.say(`${player.heading} ${player.length}.`))],
    ['sim.seed', 'Another seed', () => (player.setSeed(player.run.seed + 1), kit.say(`Seed ${player.run.seed}: the run begins again.`))],
    ['sim.params', 'Change the parameters', focusParams],
  ];
  for (const [id, name, run] of commands) app.commands.add({ id, name, run });
  kit.bind({ space: 'sim.play', '.': 'sim.step', ',': 'sim.back', ']': 'sim.faster', '[': 'sim.slower', home: 'sim.restart', end: 'sim.end', n: 'sim.seed', 'mod+g': 'sim.params' }, 'not-typing');
  // The figure a host is told: the station's cars served, or the first a model of its own measures.
  const figured = model.meta.measures.some((one) => one.name === 'Served') ? 'Served' : (model.meta.measures[0]?.name ?? '');
  // The run said beside the transport, as plain values only: a host steps back, gives a seed and sets a parameter by it.
  const run = {
    state: () => ({
      at: player.at(),
      length: player.length,
      seed: player.run.seed,
      params: model.meta.params.map(({ name, kind, default: was, range, options, says }) => ({ name, kind, default: was, ...(range ? { range: [...range] as [number, number] } : {}), ...(options ? { options: [...options] } : {}), ...(typeof says === 'string' ? { says } : {}) })),
      values: { ...player.run.params },
      measures: Object.fromEntries(Object.entries(player.run.history.at(-1) ?? {}).filter(([, value]) => typeof value === 'number' && Number.isFinite(value))),
    }),
    reseed: (seed: number) => player.setSeed(seed),
    set: (name: string, value: SimValue) => player.setParam(name, value),
  };
  const unbridge = options.word ? bridgeSim({ word: options.word, model: player, restart: () => player.restart(), figure: () => player.run.history.at(-1)?.[figured] ?? null, run }) : () => {};
  return {
    menus: [
      { name: 'Run', items: ['sim.play', 'sim.step', 'sim.back', '-', 'sim.restart', 'sim.end', 'sim.seed'] },
      { name: 'Edit', items: ['sim.params', 'sim.seed', 'sim.restart'] },
      { name: 'View', items: ['sim.faster', 'sim.slower'] },
    ],
    dispose: unbridge,
  };
}

export const simulation: Template<SimulationOptions> = { ...simulationInfo, parts };

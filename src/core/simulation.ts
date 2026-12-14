// A simulation's model and its run, pure (moonglass-17, decision 0121). The contract is Mythwright's (the spec
// @-topics-1377, `std/simulate`): a model is plain values and four parts, touching no clock, no randomness but its seed
// and no screen, so the same seed replays exactly and a sweep of many seeds may run headless:
//
//   meta      { params: [{ name, kind, default, range?, options? }], measures: [{ name, unit? }] }
//   init      (params, seed) => state          the starting state, plain values
//   step      (state) => state                 the next state; changes nothing else
//   measures  (state) => { step, ...figures }  plain values
//
// The player keeps the state; moving back or seeking replays from the start, which a deterministic model makes exact.
// The random numbers a model draws are carried in its state (`random`), so a step is still a pure function.

export type SimValue = number | string | boolean;

/** A parameter a model is run with: a number in a range, a choice of words, or a flag. */
export interface SimParam {
  name: string;
  kind: 'number' | 'choice' | 'flag';
  default: SimValue;
  /** A number's least and most, and its step where it moves by one (a whole count). */
  range?: readonly [number, number] | readonly [number, number, number];
  /** A choice's words. */
  options?: readonly string[];
  /** What it means, said beside it. */
  says?: string;
}

export interface SimMeasure {
  name: string;
  unit?: string;
}

export interface SimMeta {
  params: readonly SimParam[];
  measures: readonly SimMeasure[];
}

export type SimParams = Readonly<Record<string, SimValue>>;
export type SimMeasures = Readonly<Record<string, number>>;

export interface SimModel<S = unknown> {
  meta: SimMeta;
  init(params: SimParams, seed: number): S;
  step(state: S): S;
  measures(state: S): SimMeasures;
}

/** Why a value does not fit its parameter, in a sentence; null where it does. */
export function paramRefusal(param: SimParam, value: SimValue): string | null {
  if (param.kind === 'flag') return typeof value === 'boolean' ? null : `${param.name} is on or off.`;
  if (param.kind === 'choice') return typeof value === 'string' && (param.options ?? []).includes(value) ? null : `${param.name} is one of ${(param.options ?? []).join(', ')}.`;
  if (typeof value !== 'number' || !Number.isFinite(value)) return `${param.name} is a number.`;
  const [least, most, by] = param.range ?? [-Infinity, Infinity];
  if (value < least || value > most) return `${param.name} is from ${least} to ${most}.`;
  if (by && Math.abs(value / by - Math.round(value / by)) > 1e-9) return `${param.name} moves by ${by}.`;
  return null;
}

/** A value written as words read for its parameter: a number, a flag's on or off, a choice's word. */
export function paramRead(param: SimParam, written: string): SimValue {
  const words = written.trim();
  if (param.kind === 'flag') return words === 'On' || words === 'true' ? true : words === 'Off' || words === 'false' ? false : words;
  if (param.kind === 'choice') return words;
  return words === '' ? Number.NaN : Number(words);
}

/** The parameters to run with: each the value given where it fits, else its default; each that did not fit, said. */
export function paramsOf(meta: SimMeta, given: Readonly<Record<string, unknown>> = {}): { params: Record<string, SimValue>; problems: string[] } {
  const params: Record<string, SimValue> = {};
  const problems: string[] = [];
  for (const one of meta.params) {
    const value = given[one.name];
    const refused = value === undefined ? 'unsaid' : paramRefusal(one, value as SimValue);
    params[one.name] = refused === null ? (value as SimValue) : one.default;
    if (refused !== null && refused !== 'unsaid') problems.push(refused);
  }
  for (const name of Object.keys(given)) if (!meta.params.some((one) => one.name === name)) problems.push(`The model has no parameter called ${name}.`);
  return { params, problems };
}

/** A run: the parameters and seed it began with, the state now, and the measures of every step from the start. */
export interface SimRun<S = unknown> {
  params: SimParams;
  seed: number;
  state: S;
  /** The measures of each step taken, the start's first: `history.length - 1` steps have been taken. */
  history: SimMeasures[];
}

export function begin<S>(model: SimModel<S>, params: SimParams, seed: number): SimRun<S> {
  const state = model.init(params, seed);
  return { params, seed, state, history: [model.measures(state)] };
}

/** The run `count` steps on. */
export function stepped<S>(model: SimModel<S>, run: SimRun<S>, count = 1): SimRun<S> {
  let state = run.state;
  const history = [...run.history];
  for (let n = 0; n < count; n += 1) {
    state = model.step(state);
    history.push(model.measures(state));
  }
  return { ...run, state, history };
}

/** How many steps a run has taken. */
export const stepsOf = (run: SimRun<unknown>): number => run.history.length - 1;

/** The run at step `at`: on from where it is, or replayed from the start where `at` is behind it. */
export function seekRun<S>(model: SimModel<S>, run: SimRun<S>, at: number): SimRun<S> {
  const target = Math.max(0, Math.floor(at));
  const now = stepsOf(run);
  if (target === now) return run;
  if (target > now) return stepped(model, run, target - now);
  return stepped(model, begin(model, run.params, run.seed), target);
}

/** Whether a model replays its first `count` steps the same from the same seed: what a check of it asks first. */
export function replays<S>(model: SimModel<S>, params: SimParams, seed: number, count: number): boolean {
  const once = stepped(model, begin(model, params, seed), count).history;
  const again = stepped(model, begin(model, params, seed), count).history;
  return JSON.stringify(once) === JSON.stringify(again);
}

/** A seeded random number in [0, 1) and the seed to draw the next from (mulberry32): a model carries it in its state. */
export function drawn(random: number): [number, number] {
  const next = (random + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

const KINDS = ['number', 'choice', 'flag'] as const;
const isPlain = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** What is wrong with a model's `meta`, each in a sentence: its parameters and measures as the contract says. */
function metaProblems(meta: unknown): string[] {
  if (!isPlain(meta)) return ['The model has no meta: an object of its params and measures.'];
  const problems: string[] = [];
  const params = meta.params;
  if (!Array.isArray(params)) problems.push("The model's meta.params is a list of its parameters ([] where it has none).");
  else {
    const names = new Set<string>();
    params.forEach((one: unknown, at) => {
      if (!isPlain(one) || typeof one.name !== 'string' || !one.name.trim()) return void problems.push(`Parameter ${at + 1} has no name.`);
      if (names.has(one.name)) problems.push(`Two parameters are called ${one.name}.`);
      names.add(one.name);
      if (!(KINDS as readonly unknown[]).includes(one.kind)) return void problems.push(`${one.name}'s kind is number, choice or flag.`);
      if (one.kind === 'number' && one.range !== undefined) {
        const range = one.range;
        if (!Array.isArray(range) || range.length < 2 || range.length > 3 || range.some((each) => typeof each !== 'number' || !Number.isFinite(each)) || range[0] > range[1])
          return void problems.push(`${one.name}'s range is its least and most, and its step where it moves by one: [0, 10] or [1, 6, 1].`);
      }
      if (one.kind === 'choice' && (!Array.isArray(one.options) || !one.options.length || one.options.some((each) => typeof each !== 'string')))
        return void problems.push(`${one.name} is a choice with no options: a list of its words.`);
      const refused = paramRefusal(one as unknown as SimParam, one.default as SimValue);
      if (refused) problems.push(`${one.name}'s default does not fit: ${refused}`);
    });
  }
  const measures = meta.measures;
  if (!Array.isArray(measures) || !measures.length) problems.push("The model's meta.measures is a list of what it measures, one at least.");
  else measures.forEach((one: unknown, at) => (!isPlain(one) || typeof one.name !== 'string' || !one.name.trim()) && problems.push(`Measure ${at + 1} has no name.`));
  return problems;
}

/** What a run's measures lack: a number for each the meta names. */
function measuresProblem(meta: SimMeta, said: unknown, step: number): string | null {
  if (!isPlain(said)) return `measures(state) said no object at step ${step}.`;
  const missing = meta.measures.find((one) => typeof said[one.name] !== 'number' || !Number.isFinite(said[one.name] as number));
  return missing ? `measures(state) said no number for ${missing.name} at step ${step}.` : null;
}

/**
 * What is wrong with a model an app hands in, each in a sentence; none where it keeps to the contract. Its meta is read,
 * then it is run `steps` steps from its defaults twice: a step that changes the state it was given, a measure that is no
 * number, or the same seed playing otherwise (a clock read, a random number not drawn from the seed) is said.
 */
export function modelProblems(model: unknown, steps = 12, seed = 1): string[] {
  if (!isPlain(model)) return ['The model is an object of meta, init, step and measures.'];
  const lacking = (['init', 'step', 'measures'] as const).filter((one) => typeof model[one] !== 'function');
  const problems = [...metaProblems(model.meta), ...lacking.map((one) => `The model's ${one} is not a function.`)];
  if (problems.length) return problems;
  const sure = model as unknown as SimModel<unknown>;
  const { params } = paramsOf(sure.meta);
  const play = (): { states: string[]; measures: string } | string => {
    let state: unknown;
    try {
      state = sure.init(params, seed);
    } catch (error) {
      return `init(params, seed) failed: ${message(error)}`;
    }
    const states: string[] = [];
    const measured: SimMeasures[] = [];
    for (let step = 0; step <= steps; step += 1) {
      let written: string;
      try {
        written = JSON.stringify(state);
      } catch (error) {
        return `The state at step ${step} is not plain values: ${message(error)}`;
      }
      if (written === undefined) return `The state at step ${step} is not plain values.`;
      states.push(written);
      try {
        const said = sure.measures(state);
        const refused = measuresProblem(sure.meta, said, step);
        if (refused) return refused;
        measured.push(said);
      } catch (error) {
        return `measures(state) failed at step ${step}: ${message(error)}`;
      }
      if (step === steps) break;
      try {
        const next = sure.step(state);
        if (JSON.stringify(state) !== written) return `step(state) changed the state it was given at step ${step}: it is to make a new one.`;
        state = next;
      } catch (error) {
        return `step(state) failed at step ${step}: ${message(error)}`;
      }
    }
    return { states, measures: JSON.stringify(measured) };
  };
  const once = play();
  if (typeof once === 'string') return [once];
  const again = play();
  if (typeof again === 'string') return [again];
  const differs = once.states.findIndex((one, at) => one !== again.states[at]);
  if (differs >= 0 || once.measures !== again.measures)
    return [`The same seed played otherwise${differs >= 0 ? ` at step ${differs}` : ''}: a model draws its random numbers from its seed (drawn) and reads no clock.`];
  return [];
}

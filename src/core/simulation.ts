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

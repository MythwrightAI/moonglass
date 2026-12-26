// A transport played by the page around it. An editor's simulation embedded in a host's page (a frame of a page of
// Mythwright's, which plays a simulation drawn among its words by the page's keys) is told what to do by messages
// from `window.parent`, and says back how it stands. The protocol is the host's (Mythwright's
// `docs/working/visuals.md`); moon glass has the raw parts (a transport, its bar and commands) and follows it:
//
//   to it    { <word>: 'sim', do: 'toggle' | 'play' | 'pause' | 'step' | 'next' | 'prev' | 'restart' | 'speed' | 'seek', value? }
//            { <word>: 'sim', do: 'back' }                  one step back, where the model can
//            { <word>: 'sim', do: 'seed', value }           a run of the contract begun again with that seed
//            { <word>: 'sim', do: 'set', name, to }         one of its parameters set, the run begun again
//            { <word>: 'sim' }                 said as the host draws it: answer with the state
//   from it  { <word>: 'sim', state: { playing, step, speed, n, steps?, speeds?, at?, run? } }   to window.parent, target '*'
//
// `run` is said by a player of a model of the simulation contract (`simulation.ts`): the step it is at, the run's
// length and seed, the parameters the model names with their values, and its measures now, so a host can step back,
// give another seed and set a parameter as the person does, and read what the run comes to.
//
// `<word>` is the host's id (Mythwright's is its brand id), given by the app as data: no host is named here. Every
// message in the word is answered with the state, one whose `do` is not known too; the state is said again when it
// changes by itself, no more than a few times a second; only messages from the parent are heard, and nothing else is
// done with them. The pure part (what a message is, what it does, the state) is apart from the wiring
// (`bridgeSim`), which a test drives with a stand-in parent.

import type { SimParam, SimValue } from './simulation.ts';
import type { TransportModel } from './transport.ts';

export type SimDo = 'toggle' | 'play' | 'pause' | 'step' | 'next' | 'prev' | 'restart' | 'speed' | 'seek' | 'back' | 'seed' | 'set';
const DOS: readonly SimDo[] = ['toggle', 'play', 'pause', 'step', 'next', 'prev', 'restart', 'speed', 'seek', 'back', 'seed', 'set'];

/** A run of a model of the contract, as it is said to the host beside the transport. */
export interface SimRunState {
  /** The step it is at, from 0. */
  at: number;
  /** How many steps the run has. */
  length: number;
  seed: number;
  /** The parameters the model names, as its meta says them. */
  params: SimParam[];
  /** The value of each parameter the run began with. */
  values: Record<string, SimValue>;
  /** Its measures at the step it is at. */
  measures: Record<string, number>;
}

/** How the simulation stands, as it is said to the host. */
export interface SimState {
  playing: boolean;
  /** The step of its lesson it is at, from 1; `null` with no lesson. */
  step: number | null;
  speed: number;
  /** A figure of its own for whoever reads it, or `null`. */
  n: number | null;
  steps?: number;
  speeds?: number[];
  /** How far through, 0 to 1, where it has a timeline. */
  at?: number;
  /** A run of a model of the contract, where it plays one. */
  run?: SimRunState;
}

/** What a simulation has beyond a transport: a lesson's steps, a start to go back to, a figure of its own. */
export interface SimExtras {
  lesson?: {
    /** The step it is at, from 1. */
    step(): number;
    steps(): number;
    next(): void;
    prev(): void;
  };
  /** Back to its start; where none is given, a timeline is sought to its beginning. */
  restart?(): void;
  /** A figure of its own it says for whoever reads it (how many built, how wide a fan-out). */
  figure?(): number | null;
  /** A run of a model of the contract: how it stands, another seed, a parameter set; each refused in a sentence or null. */
  run?: {
    state(): SimRunState;
    reseed(seed: number): string | null;
    set(name: string, value: SimValue): string | null;
  };
}

/** A message from the host, read: what to do (with its value, or a parameter's name and value), a hello, or `null` for one not in the word. */
export type SimAsked = { do: SimDo | null; value?: number; name?: string; to?: SimValue } | null;

export function simAsked(said: unknown, word: string): SimAsked {
  if (!said || typeof said !== 'object') return null;
  const one = said as Record<string, unknown>;
  if (one[word] !== 'sim' || 'state' in one) return null;
  const what = typeof one.do === 'string' && (DOS as readonly string[]).includes(one.do) ? (one.do as SimDo) : null;
  const value = typeof one.value === 'number' && Number.isFinite(one.value) ? one.value : undefined;
  const asked: { do: SimDo | null; value?: number; name?: string; to?: SimValue } = value === undefined ? { do: what } : { do: what, value };
  if (what === 'set' && typeof one.name === 'string' && ['number', 'string', 'boolean'].includes(typeof one.to)) {
    asked.name = one.name;
    asked.to = one.to as SimValue;
  }
  return asked;
}

const near = (speeds: readonly number[], wanted: number) => speeds.reduce((best, one) => (Math.abs(one - wanted) < Math.abs(best - wanted) ? one : best), speeds[0] ?? wanted);

/** The next speed up from `now`, back to the slowest after the fastest. */
export function speedAfter(speeds: readonly number[], now: number): number {
  if (!speeds.length) return now;
  return speeds.find((one) => one > now + 1e-9) ?? speeds[0]!;
}

/** Does what the host asked; a `do` not known does nothing (and is answered all the same). */
export function simDo(asked: { do: SimDo | null; value?: number; name?: string; to?: SimValue }, model: TransportModel, extras: SimExtras = {}): void {
  const line = model.timeline;
  switch (asked.do) {
    case 'toggle':
      return model.play(!model.playing());
    case 'play':
      return model.play(true);
    case 'pause':
      return model.play(false);
    case 'step':
      return model.step();
    case 'next':
      return extras.lesson?.next();
    case 'prev':
      return extras.lesson?.prev();
    case 'restart':
      if (extras.restart) return extras.restart();
      if (model.restart) return model.restart();
      return line?.seek(line.from(), true);
    case 'speed':
      return model.setSpeed(asked.value === undefined ? speedAfter(model.speeds, model.speed()) : near(model.speeds, asked.value));
    case 'seek': {
      if (!line || asked.value === undefined) return;
      const share = Math.min(1, Math.max(0, asked.value));
      return line.seek(line.from() + share * (line.to() - line.from()), true);
    }
    case 'back':
      return model.back?.();
    case 'seed':
      if (asked.value !== undefined) extras.run?.reseed(asked.value);
      return;
    case 'set':
      if (asked.name !== undefined && asked.to !== undefined) extras.run?.set(asked.name, asked.to);
      return;
    default:
      return;
  }
}

/** How the simulation stands now. */
export function simState(model: TransportModel, extras: SimExtras = {}): SimState {
  const state: SimState = { playing: model.playing(), step: extras.lesson ? extras.lesson.step() : null, speed: model.speed(), n: extras.figure?.() ?? null };
  if (extras.lesson) state.steps = extras.lesson.steps();
  if (model.speeds.length) state.speeds = [...model.speeds];
  const line = model.timeline;
  if (line) {
    const span = line.to() - line.from();
    state.at = span > 0 ? Math.round(Math.min(1, Math.max(0, (line.at() - line.from()) / span)) * 1000) / 1000 : 0;
  }
  if (extras.run) state.run = extras.run.state();
  return state;
}

/** The message that says the state, in the word. */
export const stateMessage = (word: string, state: SimState): Record<string, unknown> => ({ [word]: 'sim', state });

/** Where messages come from and go: the window and its parent, or a stand-in in a test. */
export interface SimHost {
  /** Hears every message the window is sent, with who sent it. */
  listen(heard: (data: unknown, from: unknown) => void): () => void;
  /** The page around this one, or `null` where there is none (a page opened on its own). */
  parent: { postMessage(data: unknown, target: string): void } | null;
}

/** Time and timers, so a test steps time itself. */
export interface SimTimers {
  now(): number;
  later(work: () => void, ms: number): unknown;
  cancel(handle: unknown): void;
}

export interface SimBridgeOptions extends SimExtras {
  /** The host's word for its messages (Mythwright's brand id, read by the app from the host): data, never written here. */
  word: string;
  model: TransportModel;
  /** The window and its parent where none is given. */
  host?: SimHost;
  /** The fewest milliseconds between two states said by themselves: 250 where none is said. */
  every?: number;
  timers?: SimTimers;
}

const windowHost = (): SimHost | null => {
  if (typeof window === 'undefined' || window.parent === window) return null;
  return {
    listen(heard) {
      const hear = (event: MessageEvent) => heard(event.data, event.source);
      window.addEventListener('message', hear);
      return () => window.removeEventListener('message', hear);
    },
    parent: window.parent,
  };
};

const realTimers: SimTimers = { now: () => Date.now(), later: (work, ms) => setTimeout(work, ms), cancel: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>) };

/**
 * Has the page around this one play `model` by its messages, until the function handed back is called. A page not in
 * a frame has no parent, and nothing is heard or said. The state is said once as it starts, so a host that asked
 * before the page was ready learns it.
 */
export function bridgeSim(options: SimBridgeOptions): () => void {
  const host = options.host ?? windowHost();
  if (!host?.parent) return () => {};
  const parent = host.parent;
  const { word, model } = options;
  const every = options.every ?? 250;
  const timers = options.timers ?? realTimers;
  let lastSaid = '';
  let lastAt = -Infinity;
  let waiting: unknown = null;
  const say = () => {
    const state = simState(model, options);
    lastSaid = JSON.stringify(state);
    lastAt = timers.now();
    parent.postMessage(stateMessage(word, state), '*');
  };
  // A change by itself is said once the time since the last is up (at once where it already is), and only where the
  // state is not what was last said: a running simulation tells its model every frame, its host a few times a second.
  const changed = () => {
    if (waiting !== null) return;
    waiting = timers.later(() => {
      waiting = null;
      if (JSON.stringify(simState(model, options)) !== lastSaid) say();
    }, Math.max(0, lastAt + every - timers.now()));
  };
  const stopHearing = host.listen((data, from) => {
    if (from !== parent) return;
    const asked = simAsked(data, word);
    if (!asked) return;
    simDo(asked, model, options);
    say();
  });
  const stopListening = model.listen(changed);
  say();
  return () => {
    stopHearing();
    stopListening();
    if (waiting !== null) timers.cancel(waiting);
    waiting = null;
  };
}

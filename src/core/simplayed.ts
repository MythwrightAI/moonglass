// The host's side of a simulation played in a frame (moonglass-97, gap 254): what `bridgeSim` is the page's side of
// (Mythwright's `docs/working/visuals.md`). The host says hello as the frame loads, hears the state the page says, and
// asks it to play, pause, step, change its speed or go to a share of its timeline, and, where it plays a run of the
// simulation contract, to step back, take another seed or set a parameter. Pure: the hello, reading what the
// page said, and a transport model whose controls ask the page and whose state is what it last said, so the kit's
// `TransportBar` draws it unchanged. The wiring is `FramedPlayer`.

import { panel as controls, type ImmediatePanel } from './immediate.ts';
import { partsHeard } from './simclock.ts';
import type { SimDo, SimRunState, SimState } from './simbridge.ts';
import type { SimParam, SimValue } from './simulation.ts';
import type { TransportModel } from './transport.ts';

/** The hello a host says to the page in its frame, in its word: the page answers with its state. */
export const simHello = (word: string): Record<string, unknown> => ({ [word]: 'sim' });

/** What the host asks the page, in its word. */
export const simAsk = (word: string, what: SimDo, value?: number): Record<string, unknown> => (value === undefined ? { [word]: 'sim', do: what } : { [word]: 'sim', do: what, value });

/** The state a page said, in the word, where it is one: its fields checked, `null` for anything else. */
export function simStateHeard(data: unknown, word: string): SimState | null {
  if (!data || typeof data !== 'object') return null;
  const one = data as Record<string, unknown>;
  if (one[word] !== 'sim' || !one.state || typeof one.state !== 'object') return null;
  const said = one.state as Record<string, unknown>;
  const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null);
  if (typeof said.playing !== 'boolean' || number(said.speed) === null) return null;
  const state: SimState = { playing: said.playing, step: number(said.step), speed: number(said.speed)!, n: number(said.n) };
  if (number(said.steps) !== null) state.steps = number(said.steps)!;
  if (Array.isArray(said.speeds)) state.speeds = said.speeds.map(number).filter((speed): speed is number => speed !== null && speed > 0);
  if (number(said.at) !== null) state.at = Math.min(1, Math.max(0, number(said.at)!));
  const run = runHeard(said.run);
  if (run) state.run = run;
  return state;
}

const plain = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const KINDS = ['number', 'choice', 'flag'];

/**
 * A run of a model of the contract as a page said it, beside its state: its step, length and seed whole numbers, each
 * parameter with a name and a kind (its range and options as said; a host checks a value before it asks), each value a
 * number, a word or a flag, each measure a number. Null where it is not one.
 */
function runHeard(said: unknown): SimRunState | null {
  if (!plain(said)) return null;
  const whole = (value: unknown) => (Number.isInteger(value) && (value as number) >= 0 ? (value as number) : null);
  const [at, length, seed] = [whole(said.at), whole(said.length), whole(said.seed)];
  if (at === null || length === null || seed === null) return null;
  const params: SimParam[] = (Array.isArray(said.params) ? said.params : [])
    .filter((one): one is Record<string, unknown> => plain(one) && typeof one.name === 'string' && KINDS.includes(one.kind as string))
    .slice(0, 48)
    .map((one) => ({
      name: one.name as string,
      kind: one.kind as SimParam['kind'],
      default: one.default as SimValue,
      ...(Array.isArray(one.range) && one.range.every((each) => typeof each === 'number') ? { range: one.range as [number, number] } : {}),
      ...(Array.isArray(one.options) && one.options.every((each) => typeof each === 'string') ? { options: one.options as string[] } : {}),
      ...(typeof one.says === 'string' ? { says: one.says } : {}),
    }));
  const values: Record<string, SimValue> = {};
  for (const [name, value] of Object.entries(plain(said.values) ? said.values : {})) if (['number', 'string', 'boolean'].includes(typeof value)) values[name] = value as SimValue;
  const measures: Record<string, number> = {};
  for (const [name, value] of Object.entries(plain(said.measures) ? said.measures : {})) if (typeof value === 'number' && Number.isFinite(value)) measures[name] = value;
  return { at, length, seed, params, values, measures };
}

/** Which tongue a page speaks (gap 291): the protocol, or the one Mythwright's visuals spoke before it. */
export type SimDialect = 'sim' | 'visual';

/**
 * What a page said, in either tongue: the protocol's state, or the older `{ visual: 'time', at, playing }`, read as a
 * state that plays at one speed along its timeline. Null for anything else.
 */
export function simHeard(data: unknown, word: string): { dialect: SimDialect; state: SimState } | null {
  const state = simStateHeard(data, word);
  if (state) return { dialect: 'sim', state };
  if (!data || typeof data !== 'object') return null;
  const one = data as Record<string, unknown>;
  if (one.visual !== 'time' || typeof one.at !== 'number' || !Number.isFinite(one.at)) return null;
  return { dialect: 'visual', state: { playing: one.playing === true, step: null, speed: 1, n: null, speeds: [1], at: Math.min(1, Math.max(0, one.at)) } };
}

/**
 * What the host asks a page of `dialect`, playing or not as it last said: the protocol's question, or the older tongue's
 * (play, pause, a seek, a restart as a seek to the start; it knows no other), null where it cannot be asked.
 */
export function simAskAs(word: string, dialect: SimDialect, what: SimDo, playing: boolean, value?: number): Record<string, unknown> | null {
  if (dialect === 'sim') return simAsk(word, what, value);
  if (what === 'toggle') return { visual: playing ? 'pause' : 'play' };
  if (what === 'play' || what === 'pause') return { visual: what };
  if (what === 'seek') return value === undefined ? null : { visual: 'seek', at: Math.min(1, Math.max(0, value)) };
  if (what === 'restart') return { visual: 'seek', at: 0 };
  return null;
}

/** A transport played in a frame: its controls ask the page; its state is what the page said last (`heard`). */
export interface PlayedModel extends TransportModel {
  /** The state the page said, heard: the model changes to it. */
  heard(state: SimState): void;
  /** What the page said last, or `null` before it has said anything. */
  state(): SimState | null;
}

/**
 * A model of the page's simulation for a transport bar: playing, speed and where it is on its timeline as it said last,
 * each control a question to it (`ask`), the bar drawn again as the page answers. Its timeline runs 0 to 1, where the
 * page says how far through it is; a seek is asked as a share, as the timeline is dragged and as it is let go.
 */
export function playedModel(ask: (what: SimDo, value?: number) => void): PlayedModel {
  let now: SimState | null = null;
  const heard = new Set<() => void>();
  const model: PlayedModel = {
    playing: () => now?.playing ?? false,
    play: (on) => ask(on ? 'play' : 'pause'),
    step: () => ask('step'),
    restart: () => ask('restart'),
    // A page that plays a run of the contract steps back exactly; any other has no back.
    get back() {
      return now?.run ? () => ask('back') : undefined;
    },
    get speeds() {
      return now?.speeds ?? [now?.speed ?? 1];
    },
    speed: () => now?.speed ?? 1,
    setSpeed: (speed) => ask('speed', speed),
    get timeline() {
      if (now?.at === undefined) return undefined;
      return {
        from: () => 0,
        to: () => 1,
        at: () => now?.at ?? 0,
        seek: (at: number) => ask('seek', at),
        label: (at: number) => `${Math.round(at * 100)}%`,
        step: 0.001,
      };
    },
    listen(one) {
      heard.add(one);
      return () => void heard.delete(one);
    },
    heard(state) {
      if (JSON.stringify(state) === JSON.stringify(now)) return;
      now = state;
      heard.forEach((one) => one());
    },
    state: () => now,
  };
  return model;
}

/** How long a thing has stood so far, in whole seconds as a clock says it: `0 s`, `42 s`, `3 m 05 s`, `1 h 02 m`. */
export function sinceSaid(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} m ${String(seconds % 60).padStart(2, '0')} s`;
  return `${Math.floor(seconds / 3600)} h ${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')} m`;
}

/**
 * The lines a visual's sketch is drawn with while it is written and nothing of it shows yet (gap 295): its plan's
 * sentences, one a line, or three empty lines where it has said no plan, as Mythwright's skeleton.
 */
export function sketchLines(plan: string | null | undefined): string[] {
  const said = (plan ?? '').trim();
  return said ? said.split(/(?<=[.!?])\s+/).filter(Boolean) : ['', '', ''];
}

/** Keep the same controls under the pointer while the page acknowledges changes. */
export function playedControls(send: (name: string, to: SimValue) => void) {
  let panel: ImmediatePanel | null = null;
  let shape = '[]';
  let values: Record<string, SimValue> = {};
  let updating = false;
  return (data: unknown) => {
    const parts = partsHeard(data);
    const { params } = parts;
    values = parts.values;
    const next = JSON.stringify(params);
    if (next !== shape) {
      shape = next;
      panel = params.length ? controls('Controls', (ui) => {
        for (const one of params) {
          if (one.kind === 'flag') ui.toggle(one.name, one.default as boolean);
          else if (one.kind === 'choice') ui.choice(one.name, one.options!, String(one.default));
          else {
            const [min, max, step] = one.range!;
            ui.slider(one.name, min, max, { step, init: one.default as number, reset: one.default as number });
          }
        }
      }) : null;
      const state = panel?.state;
      state?.listen(() => {
        if (updating) return;
        for (const { name } of params) {
          const to = state.get(name, values[name]!);
          if (to === values[name]) continue;
          values[name] = to;
          send(name, to);
        }
      });
    }
    updating = true;
    for (const { name } of params) panel?.state.set(name, values[name]);
    updating = false;
    return panel;
  };
}

// What an app hands the Simulation template by code (decision 0124): its own model of the contract (`simulation.ts`)
// and its own stage, what draws a state into the stage. The model stays pure and seeded; a stage only reads the state
// it is handed, so drawing never changes a run and a replay stays exact. A 2D stage draws on a canvas the player keeps
// at the stage's size; a stage of its own (a three scene, `simIn3d` of the three module) is mounted into the stage and
// told each state. Both draw in the look's colours, read from its tokens as `SimLook`.

import type { Mark } from './scene.ts';
import type { MoonGlass } from './app.ts';
import type { SimModel } from './simulation.ts';
import { modelProblems } from './simulation.ts';

/** The look's colours as a canvas takes them, read from its tokens as a stage is drawn, so a stage follows the look. */
export interface SimLook {
  /** The stage's ground. */
  ground: string;
  ink: string;
  dim: string;
  faint: string;
  line: string;
  accent: string;
  error: string;
  /** The look's eight colours for series, in order (`--mg-cat-1` to `-8`). */
  inks: readonly string[];
  /** The look's named tints (`--mg-tint-red` and the rest): red, orange, yellow, green, teal, blue, violet, grey. */
  tints: Readonly<Record<'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'violet' | 'grey', string>>;
}

const TINTS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'violet', 'grey'] as const;

/** The look read through `read` (a custom property's computed value), each with the moon look's colour where it says nothing. */
export function lookOf(read: (name: string) => string, ground?: string): SimLook {
  const said = (name: string, otherwise: string) => read(name).trim() || otherwise;
  const cats = ['#46e3ff', '#ff9f45', '#a98bff', '#4fd58a', '#f2d04b', '#ff6bb5', '#5b9dff', '#c9d36b'];
  const tints = ['#ff6b6b', '#ff9f45', '#f2d04b', '#4fd58a', '#3fd0c9', '#5b9dff', '#a98bff', '#9aa3b5'];
  return {
    ground: ground?.trim() || said('--mg-bg', '#05070e'),
    ink: said('--mg-text', '#e7ecfb'),
    dim: said('--mg-dim', '#8b96b9'),
    faint: said('--mg-faint', '#5a6488'),
    line: said('--mg-line-strong', 'rgba(130, 160, 255, 0.24)'),
    accent: said('--mg-accent', '#46e3ff'),
    error: said('--mg-error', '#ff8a8a'),
    inks: cats.map((one, at) => said(`--mg-cat-${at + 1}`, one)),
    tints: Object.fromEntries(TINTS.map((one, at) => [one, said(`--mg-tint-${one}`, tints[at]!)])) as SimLook['tints'],
  };
}

/** What a 2D stage is told as it draws: the canvas's size in CSS pixels, its pixel ratio, the step and the look. */
export interface SimStageView {
  width: number;
  height: number;
  ratio: number;
  step: number;
  look: SimLook;
}

/** What a mounted stage is given: the app (its frames, its keys) and the look now. */
export interface SimMountView {
  app: MoonGlass;
  look(): SimLook;
}

/** A stage mounted into the player's stage: told each state shown, its size, and when it goes. */
export interface SimMounted<S> {
  draw(state: S, step: number): void;
  resize(width: number, height: number, ratio: number): void;
  dispose(): void;
}

/** What draws a state into the stage: a 2D drawing on a canvas the player keeps, or a stage of its own mounted into it. */
export type SimStage<S = unknown> =
  | { kind: 'scene'; marks(state: S): readonly Mark[]; says?(state: S): string }
  | {
      kind: '2d';
      /** Draws `state` on `context`, which is scaled to CSS pixels and cleared, the stage's ground showing; reads the state, never changes it. */
      draw(context: CanvasRenderingContext2D, state: S, view: SimStageView): void;
      /** What the stage shows, in words, for whoever cannot see it; the measures where it says nothing. */
      says?(state: S): string;
    }
  | {
      kind: 'mounted';
      mount(into: HTMLElement, view: SimMountView): SimMounted<S>;
      says?(state: S): string;
    };

/** What is wrong with a stage an app hands in, in a sentence; none where it is one. */
export function stageProblems(stage: unknown): string[] {
  if (typeof stage !== 'object' || stage === null) return ['The stage is an object: { kind: "2d", draw }, { kind: "scene", marks } or { kind: "mounted", mount }.'];
  const one = stage as Record<string, unknown>;
  if (one.kind === 'scene') return typeof one.marks === 'function' ? [] : ["Give the scene a marks function."];
  if (one.kind === '2d') return typeof one.draw === 'function' ? [] : ["A 2D stage's draw is not a function."];
  if (one.kind === 'mounted') return typeof one.mount === 'function' ? [] : ["A mounted stage's mount is not a function."];
  return ['The stage is { kind: "2d", draw }, { kind: "scene", marks } or { kind: "mounted", mount }.'];
}

/** What an app hands the Simulation template by code: its model and, where it draws one, its stage. */
export interface SimCode<S = unknown> {
  model?: SimModel<S>;
  stage?: SimStage<S>;
}

/**
 * The model and stage to play from what an app handed in, each checked; what does not keep to the contract is said and
 * left out, the sample played instead. A stage is drawn only for the app's own model, never for the sample in its place.
 */
export function codeOf(code: unknown): { model: SimModel<unknown> | null; stage: SimStage<unknown> | null; problems: string[] } {
  if (code === undefined || code === null) return { model: null, stage: null, problems: [] };
  if (typeof code !== 'object') return { model: null, stage: null, problems: ["The simulation's code is an object of its model and stage."] };
  const given = code as Record<string, unknown>;
  const problems: string[] = [];
  const extra = Object.keys(given).filter((one) => one !== 'model' && one !== 'stage');
  if (extra.length) problems.push(`The simulation's code has model and stage, not ${extra.join(', ')}.`);
  if (given.model === undefined) {
    if (given.stage !== undefined) problems.push('A stage is drawn for its own model: hand in the model with it.');
    return { model: null, stage: null, problems };
  }
  const refused = modelProblems(given.model);
  if (refused.length) return { model: null, stage: null, problems: [...problems, ...refused.map((one) => `${one} The sample is played instead.`)] };
  const staged = given.stage === undefined ? [] : stageProblems(given.stage);
  problems.push(...staged.map((one) => `${one} Its measures are shown instead.`));
  return { model: given.model as SimModel<unknown>, stage: given.stage !== undefined && !staged.length ? (given.stage as SimStage<unknown>) : null, problems };
}

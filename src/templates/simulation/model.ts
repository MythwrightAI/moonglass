// The Simulation template's player (moonglass-17): a run of a model of the contract (`core/simulation.ts`) played as a
// transport. It keeps the run; playing steps it on in the app's frames at the rate and speed chosen, as far as the
// run's length; a step back or a seek replays from the start, which the contract makes exact; a parameter or the seed
// changed begins the run again.

import type { MoonGlass } from '../../core/app.ts';
import type { SimModel, SimParams, SimRun, SimValue } from '../../core/simulation.ts';
import { begin, paramRefusal, seekRun, stepped, stepsOf } from '../../core/simulation.ts';
import type { TransportModel } from '../../core/transport.ts';

type Heard = () => void;

export class SimPlayer<S = unknown> implements TransportModel {
  run: SimRun<S>;
  private running = false;
  private rate: number;
  private owed = 0;
  private last = 0;
  private readonly heard = new Set<Heard>();

  private readonly app: MoonGlass;
  readonly model: SimModel<S>;
  readonly stepWord: string;
  readonly unit: string;
  readonly heading: string;
  readonly length: number;
  private readonly perSecond: number;
  readonly speeds: readonly number[];

  constructor(app: MoonGlass, model: SimModel<S>, params: SimParams, seed: number, length: number, perSecond: number, speeds: readonly number[], stepWord = '') {
    this.stepWord = stepWord;
    this.unit = stepWord || 'step';
    this.heading = this.unit.charAt(0).toUpperCase() + this.unit.slice(1);
    this.app = app;
    this.model = model;
    this.length = length;
    this.perSecond = perSecond;
    this.speeds = speeds;
    this.run = begin(model, params, seed);
    this.rate = speeds.includes(1) ? 1 : (speeds[0] ?? 1);
    app.frames.keepGoing(() => this.tick());
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  tell(): void {
    for (const one of this.heard) one();
  }

  /** The step the run is at. */
  at(): number {
    return stepsOf(this.run);
  }

  playing(): boolean {
    return this.running;
  }

  play(on: boolean): void {
    if (on && this.at() >= this.length) this.run = begin(this.model, this.run.params, this.run.seed);
    this.running = on;
    this.owed = 0;
    this.last = 0;
    if (on) this.app.frames.invalidate();
    this.tell();
  }

  step(): void {
    this.running = false;
    this.seek(this.at() + 1);
  }

  back(): void {
    this.running = false;
    this.seek(this.at() - 1);
  }

  speed(): number {
    return this.rate;
  }

  setSpeed(speed: number): void {
    this.rate = speed;
    this.tell();
  }

  seek(at: number): void {
    this.run = seekRun(this.model, this.run, Math.max(0, Math.min(this.length, at)));
    this.tell();
  }

  /** Back to the start, with the parameters and seed it has. */
  restart(): void {
    this.running = false;
    this.run = begin(this.model, this.run.params, this.run.seed);
    this.tell();
  }

  /** A parameter changed: refused in a sentence where it does not fit, else the run begun again with it. */
  setParam(name: string, value: SimValue): string | null {
    const param = this.model.meta.params.find((one) => one.name === name);
    if (!param) return `The model has no parameter called ${name}.`;
    const refused = paramRefusal(param, value);
    if (refused) return refused;
    this.running = false;
    this.run = begin(this.model, { ...this.run.params, [name]: value }, this.run.seed);
    this.tell();
    return null;
  }

  /** Another seed: a whole number, the run begun again with it. */
  setSeed(seed: number): string | null {
    if (!Number.isInteger(seed) || seed < 0) return 'The seed is a whole number, 0 or more.';
    this.running = false;
    this.run = begin(this.model, this.run.params, seed);
    this.tell();
    return null;
  }

  readonly timeline = {
    from: () => 0,
    to: () => this.length,
    at: () => this.at(),
    seek: (at: number) => this.seek(Math.round(at)),
    label: (at: number) => `${this.heading} ${Math.round(at)}`,
    step: 1,
  };

  /** A frame of playing: the steps owed since the last, as far as the run's length; whether frames are to keep coming. */
  private tick(): boolean {
    if (!this.running) return false;
    const now = performance.now();
    const seconds = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    this.owed += seconds * this.perSecond * this.rate;
    const due = Math.min(Math.floor(this.owed), this.length - this.at());
    if (due > 0) {
      this.owed -= due;
      this.run = stepped(this.model, this.run, due);
    }
    if (this.at() >= this.length) {
      this.running = false;
      this.last = 0;
    }
    this.tell();
    return this.running;
  }
}

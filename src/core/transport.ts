// A transport: play and pause, a step, speeds, and a timeline to scrub; whatever plays (a simulation, an animation,
// a recording) is a model of this shape, and the transport bar (`preact/transport.tsx`) and its commands drive it.

import type { MoonGlass } from './app.ts';

export interface TransportModel {
  /** The name of one step, for example "minute". */
  stepWord?: string;
  playing(): boolean;
  play(on: boolean): void;
  /** One step forward, paused. */
  step(): void;
  /** One step back, where the model can (a rewind). */
  back?(): void;
  /** Start again from the beginning, where supported. */
  restart?(): void;
  /** The speeds offered, slowest first, and the one chosen. */
  speeds: readonly number[];
  speed(): number;
  setSpeed(speed: number): void;
  /** A span to scrub: from where it may go back to, to now. */
  timeline?: {
    from(): number;
    to(): number;
    at(): number;
    /** Goes to `at`; `done` once the scrubbing is let go. */
    seek(at: number, done: boolean): void;
    /** How a time on it reads. */
    label?(at: number): string;
    step?: number;
  };
  /** Hears the model change, so the bar is drawn again. */
  listen(heard: () => void): () => void;
}

/** The same words on the buttons and in the commands. */
export function stepNames(word?: string) {
  const one = word?.trim() ? `One ${word.trim()}` : 'Step';
  return { forward: `${one} forward`, back: `${one} back` };
}

/** The next speed up (or down) from `now`, held to the ends. */
export function nextSpeed(speeds: readonly number[], now: number, up: boolean): number {
  if (!speeds.length) return now;
  if (up) return speeds.find((one) => one > now + 1e-9) ?? speeds.at(-1)!;
  return [...speeds].reverse().find((one) => one < now - 1e-9) ?? speeds[0]!;
}

/** Registers `transport.play`, `transport.step`, `transport.back`, `transport.faster` and `transport.slower`. */
export function transportCommands(app: MoonGlass, model: TransportModel, prefix = 'transport'): void {
  const names = stepNames(model.stepWord);
  app.commands.add({ id: `${prefix}.play`, name: 'Play or pause', run: () => model.play(!model.playing()) });
  app.commands.add({ id: `${prefix}.step`, name: names.forward, run: () => model.step() });
  if (model.back) app.commands.add({ id: `${prefix}.back`, name: names.back, run: () => model.back!() });
  app.commands.add({ id: `${prefix}.faster`, name: 'Faster', run: () => model.setSpeed(nextSpeed(model.speeds, model.speed(), true)) });
  app.commands.add({ id: `${prefix}.slower`, name: 'Slower', run: () => model.setSpeed(nextSpeed(model.speeds, model.speed(), false)) });
}

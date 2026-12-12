// A simulation's clock, for a transport bar to drive: real time times the speed chosen, turned into whole fixed steps
// (a simulation stays the same run whatever the frame rate), at most so many a frame so a slow frame never runs away,
// and whoever draws panels told at most ten times a second while it plays, so the HTML around a viewport costs
// little. It is told each frame by the app's frame scheduler, and keeps it going while it plays.

import type { FrameScheduler } from './frames.ts';
import type { TransportModel } from './transport.ts';

export interface ClockOptions {
  /** Steps a second at speed 1. */
  rate: number;
  /** Steps a frame may take at most. */
  most?: number;
  /** The speeds offered, slowest first. */
  speeds?: readonly number[];
  speed?: number;
  /** How often panels are told while it plays, in milliseconds. */
  tellEvery?: number;
}

type Heard = () => void;

export class SimClock {
  private on = false;
  private chosen: number;
  private owed = 0;
  private lastTold = -Infinity;
  private dirty = false;
  private heard = new Set<Heard>();
  readonly rate: number;
  readonly most: number;
  readonly speeds: readonly number[];
  readonly tellEvery: number;
  /** Moves the simulation on by `steps` fixed steps. */
  private readonly advance: (steps: number) => void;

  constructor(advance: (steps: number) => void, options: ClockOptions) {
    this.advance = advance;
    this.rate = options.rate;
    this.most = options.most ?? 240;
    this.speeds = options.speeds ?? [1, 2, 5, 10, 30, 60];
    this.chosen = options.speed ?? this.speeds[0] ?? 1;
    this.tellEvery = options.tellEvery ?? 100;
  }

  get playing(): boolean {
    return this.on;
  }

  get speed(): number {
    return this.chosen;
  }

  play(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    this.owed = 0;
    this.tell();
  }

  setSpeed(speed: number): void {
    if (speed === this.chosen) return;
    this.chosen = speed;
    this.tell();
  }

  /** Steps forward by `steps`, paused. */
  step(steps = 1): void {
    this.play(false);
    this.advance(steps);
    this.tell();
  }

  /**
   * A frame of `dt` real seconds at `now` (milliseconds): the steps owed are taken, up to the cap, and the rest is
   * carried to the next frame; panels are told if they were last told long enough ago.
   */
  frame(dt: number, now: number): number {
    let steps = 0;
    if (this.on) {
      this.owed += dt * this.rate * this.chosen;
      steps = Math.min(this.most, Math.floor(this.owed));
      this.owed = steps === this.most ? 0 : this.owed - steps;
      if (steps > 0) {
        this.advance(steps);
        this.dirty = true;
      }
    }
    if (this.dirty && now - this.lastTold >= this.tellEvery) this.tell(now);
    return steps;
  }

  /** Something changed that panels show (an edit, a rewind): they are told now. */
  tell(now = typeof performance === 'undefined' ? 0 : performance.now()): void {
    this.lastTold = now;
    this.dirty = false;
    for (const one of this.heard) one();
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  /** Drives it from the app's frame scheduler: told each frame, and frames kept coming while it plays. */
  drive(frames: FrameScheduler): () => void {
    const unframe = frames.onFrame((dt, now) => this.frame(dt, now));
    const unkeep = frames.keepGoing(() => this.on);
    const unlisten = this.listen(frames.invalidate);
    return () => {
      unframe();
      unkeep();
      unlisten();
    };
  }

  /** The clock as a transport bar drives it; `back` and `timeline` where the simulation can go back. */
  transport(extra: Pick<TransportModel, 'back' | 'timeline'> = {}): TransportModel {
    return {
      playing: () => this.on,
      play: (on) => this.play(on),
      step: () => this.step(),
      speeds: this.speeds,
      speed: () => this.chosen,
      setSpeed: (speed) => this.setSpeed(speed),
      listen: (heard) => this.listen(heard),
      ...extra,
    };
  }
}

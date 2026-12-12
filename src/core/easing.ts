// A value easing towards a target, and the frame rule that goes with it: while anything eases, frames keep coming,
// and once everything has arrived the loop rests. A camera gliding to a selection, a car settling into its slot, a
// panel's figure counting up.

import type { FrameScheduler } from './frames.ts';

export class Eased {
  private now: number;
  private goal: number;
  /** How quickly it closes on its target: the share of the way left that remains after a second is e^-rate. */
  readonly rate: number;
  /** Closer than this, it has arrived. */
  readonly near: number;

  constructor(value: number, rate = 12, near = 1e-3) {
    this.now = value;
    this.goal = value;
    this.rate = rate;
    this.near = near;
  }

  get value(): number {
    return this.now;
  }

  get target(): number {
    return this.goal;
  }

  get arrived(): boolean {
    return this.now === this.goal;
  }

  /** A new target; `jump` goes there at once. */
  set(target: number, jump = false): void {
    this.goal = target;
    if (jump) this.now = target;
  }

  /** Moves on by `dt` seconds; whether it is still on its way. */
  step(dt: number): boolean {
    if (this.arrived) return false;
    this.now = this.goal + (this.now - this.goal) * Math.exp(-this.rate * dt);
    if (Math.abs(this.now - this.goal) < this.near) this.now = this.goal;
    return !this.arrived;
  }
}

/** Values that ease in one frame loop: each is stepped every frame, and frames keep coming until all have arrived. */
export class Easing {
  private all = new Set<Eased>();
  private readonly frames: FrameScheduler;
  private readonly removers: (() => void)[];

  constructor(frames: FrameScheduler) {
    this.frames = frames;
    this.removers = [
      frames.onFrame((dt) => {
        for (const one of this.all) one.step(dt);
      }),
      frames.keepGoing(() => [...this.all].some((one) => !one.arrived)),
    ];
  }

  /** Stops easing in the frame loop (the surface that eased was taken down). */
  dispose(): void {
    for (const remove of this.removers) remove();
    this.all.clear();
  }

  /** A value that eases in this loop. */
  value(initial: number, rate?: number, near?: number): Eased {
    const made = new Eased(initial, rate, near);
    this.all.add(made);
    return made;
  }

  /** Sets a target and asks for frames until it is reached. */
  to(eased: Eased, target: number): void {
    eased.set(target);
    this.frames.invalidate();
  }

  forget(eased: Eased): void {
    this.all.delete(eased);
  }
}

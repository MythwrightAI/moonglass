// One frame loop for an editor's surfaces: a frame is drawn only when something asked for one (`invalidate`), and
// the loop goes on only while something says to keep going (a simulation playing, a camera moving) or a burst of
// frames is owed (a renderer just made, which compiles behind its first frames). Otherwise it rests, and a still
// editor asks the browser for no frame at all.

import { FrameCost } from './tiers.ts';

export type Drawer = (dt: number, now: number) => void;

export interface Clock {
  frame(work: (now: number) => void): number;
  cancel(asked: number): void;
}

const browserClock: Clock = {
  frame: (work) => requestAnimationFrame(work),
  cancel: (asked) => cancelAnimationFrame(asked),
};

export class FrameScheduler {
  /** What frames cost and the gaps between them, for the tier's headroom. */
  readonly cost = new FrameCost();
  private asked: number | null = null;
  private last = 0;
  private owed = 0;
  private drawers = new Set<Drawer>();
  private goers = new Set<() => boolean>();
  private readonly clock: Clock;

  constructor(clock: Clock = browserClock) {
    this.clock = clock;
  }

  /** Asks for one frame; asking twice before it comes is one frame. */
  invalidate = (): void => {
    if (this.asked === null) this.asked = this.clock.frame(this.tick);
  };

  /** The same as `invalidate`, by the name Motorworks gave it. */
  want = (): void => this.invalidate();

  /** Owes `count` more frames whatever else is so: a renderer just made, or a transition to finish. */
  burst(count: number): void {
    this.owed = Math.max(this.owed, count);
    this.invalidate();
  }

  /** Draws in every frame, until the function handed back is called. */
  onFrame(draw: Drawer): () => void {
    this.drawers.add(draw);
    return () => this.drawers.delete(draw);
  }

  /** Keeps frames coming while `going` says so; asked after each frame. */
  keepGoing(going: () => boolean): () => void {
    this.goers.add(going);
    this.invalidate();
    return () => this.goers.delete(going);
  }

  /** Whether a frame is asked for. */
  get pending(): boolean {
    return this.asked !== null;
  }

  /** Stops asking for frames, as when the editor is taken down. */
  stop(): void {
    if (this.asked !== null) this.clock.cancel(this.asked);
    this.asked = null;
  }

  private tick = (now: number): void => {
    this.asked = null;
    // A frame after a rest counts as a sixtieth of a second, not the whole rest.
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60;
    this.cost.frame(now);
    this.last = now;
    if (this.owed > 0) this.owed -= 1;
    const began = performance.now();
    for (const draw of this.drawers) draw(dt, now);
    this.cost.add(performance.now() - began);
    if (this.owed > 0 || [...this.goers].some((going) => going())) this.invalidate();
    else {
      this.last = 0;
      this.cost.rest();
    }
  };
}

// Visual tiers (decision 0001): the look degrades on purpose, the layout never does.
//
// full: blur, glow, trails, animated gradients, where the GPU has headroom.
// reduced: the same layout with lighter effects, on WebGL2, a low battery or slow frames.
// flat: no costly effect, on Canvas 2D or where the system asks for reduced motion.
//
// Motion is held apart from the tier as well: a person who asks the system for reduced motion gets calm motion
// (nothing drifts or slides; changes are instant) on whatever tier they then choose by hand. The canvas reports its path; moon glass chooses from it and
// never talks to WebGPU or WebGL itself.

export type Tier = 'full' | 'reduced' | 'flat';
export type Path = 'webgpu' | 'webgl2' | 'canvas2d';
export const TIERS: readonly Tier[] = ['full', 'reduced', 'flat'];

export interface Signals {
  /** The path the canvas got. */
  path: Path;
  /** The system asks for reduced motion. */
  reducedMotion: boolean;
  /** Running on a battery that is low. */
  lowPower?: boolean;
  /** How much of the frame's budget is left, from 0 to 1, as the canvas measured it. */
  headroom?: number;
}

/** Below this much of the frame left, full drops to reduced. */
export const LEAST_HEADROOM = 0.3;

/** The tier the signals allow. */
export function chooseTier(signals: Signals): Tier {
  if (signals.path === 'canvas2d' || signals.reducedMotion) return 'flat';
  if (signals.path === 'webgl2' || signals.lowPower || (signals.headroom ?? 1) < LEAST_HEADROOM) return 'reduced';
  return 'full';
}

/** The tier drawn: the person's choice where they made one, which wins, or else what the signals allow. */
export function tierOf(chosen: Tier | 'auto', signals: Signals): Tier {
  return chosen === 'auto' ? chooseTier(signals) : chosen;
}

/** Puts the tier and the motion on the root, where the stylesheet reads them. */
export function applyTier(root: { dataset: Record<string, string | undefined> }, tier: Tier, calm: boolean): void {
  if (root.dataset.tier !== tier) root.dataset.tier = tier;
  const motion = calm ? 'calm' : 'eased';
  if (root.dataset.motion !== motion) root.dataset.motion = motion;
}

/** Frame cost kept over the last frames, for the headroom the tier reads. */
export class FrameCost {
  private kept: number[] = [];
  private readonly budgetMs: number;
  private readonly over: number;

  constructor(budgetMs = 1000 / 60, over = 60) {
    this.budgetMs = budgetMs;
    this.over = over;
  }

  add(ms: number): void {
    this.kept.push(ms);
    if (this.kept.length > this.over) this.kept.shift();
  }

  /** The mean cost of the frames kept, in milliseconds. */
  mean(): number {
    return this.kept.length ? this.kept.reduce((a, b) => a + b, 0) / this.kept.length : 0;
  }

  /** How much of the budget is left, from 0 to 1; 1 before anything was measured. */
  headroom(): number {
    return Math.max(0, Math.min(1, 1 - this.mean() / this.budgetMs));
  }
}

// Visual tiers (decision 0001): the look degrades on purpose, the layout never does.
//
// full: blur, glow, trails, animated gradients, where the GPU has headroom.
// reduced: the same layout with lighter effects, on WebGL2, a low battery or slow frames.
// flat: no costly effect, on Canvas 2D or where the system asks for reduced motion.
//
// Motion is held apart from the tier as well: a person who asks the system for reduced motion gets calm motion
// (nothing drifts or slides; changes are instant) on whatever tier they then choose by hand. The canvas reports its
// path (the rung it got on the ladder, `src/gpu`); the tier is chosen from it and is a separate thing: the rung is
// what the machine allows, fixed when a device is acquired, the tier what is drawn with it (decision 0008).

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

/**
 * How much detail each tier asks of a canvas, as a share of its full resolution: a photo's preview drawn from a copy
 * a quarter the size at flat, a viewport's backing store at half at reduced. A canvas reads it; moon glass draws
 * nothing with it itself.
 */
export const DETAIL: Readonly<Record<Tier, number>> = { full: 1, reduced: 0.5, flat: 0.25 };

/** The share of full resolution the tier asks of a canvas. */
export function detailOf(tier: Tier): number {
  return DETAIL[tier];
}

/**
 * The looks, each a set of tokens over the one set of tier rules (`styles/tiered.css`), each dark and light
 * (`applyLight`, in `looks.ts`; decision 0158): system (the system's own neutral greys and a quiet accent, every
 * template's and app's first look), moon glass's own glow (blue-tinted, glass and light at full), neutral (grey,
 * nothing glows or blurs on any tier) and calm (slate, a soft depth at full, no glass or glow); and Mythwright's
 * client's three (decision 0061), the same at every tier: grid iron (greys and a burnt orange), rosé pine and tokyo
 * midnight.
 */
export type Theme = 'system' | 'moon' | 'neutral' | 'calm' | 'grid-iron' | 'rose-pine' | 'tokyo-midnight';
export const THEMES: readonly Theme[] = ['system', 'moon', 'neutral', 'calm', 'grid-iron', 'rose-pine', 'tokyo-midnight'];

/** The sheet each look is in, under `styles/looks/`: an app imports those of the looks it offers. */
export const LOOK_SHEETS: Readonly<Record<Theme, string>> = { system: 'system.css', moon: 'glow.css', neutral: 'neutral.css', calm: 'calm.css', 'grid-iron': 'mythwright.css', 'rose-pine': 'mythwright.css', 'tokyo-midnight': 'mythwright.css' };

/**
 * What is wrong where a look is named and `worn` is what the page's sheets say is worn (`--mg-worn`, which every look's
 * sheet sets): another's colours are then shown with nothing said. Null where nothing is.
 */
export function lookMissing(theme: string, worn: string): string | null {
  const sheet = LOOK_SHEETS[theme as Theme];
  if (!sheet || worn.trim() === theme) return null;
  return `The look ${theme} is asked for and its sheet is not on the page, so it is drawn in ${worn.trim() ? `${worn.trim()}'s` : 'no look\'s own'} colours: import moonglass/src/styles/looks/${sheet} after moonglass.css.`;
}

/** Puts a theme on the root, where the stylesheet reads it. Where its sheet is not on the page, the console is told so. */
export function applyTheme(root: { dataset: Record<string, string | undefined> }, theme: Theme): void {
  if (root.dataset.theme === theme) return;
  root.dataset.theme = theme;
  const page = (root as Partial<Element>).ownerDocument?.defaultView;
  if (!page) return;
  // Once the page's own sheets are in: an app may put its look on before they are.
  const see = () =>
    page.requestAnimationFrame(() => {
      const why = root.dataset.theme === theme ? lookMissing(theme, page.getComputedStyle(root as unknown as Element).getPropertyValue('--mg-worn')) : null;
      if (why) console.error(why);
    });
  if (page.document.readyState === 'complete') see();
  else page.addEventListener('load', see, { once: true });
}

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

/** Puts the tier, its detail and the motion on the root, where the stylesheet and a canvas read them. */
export function applyTier(root: { dataset: Record<string, string | undefined> }, tier: Tier, calm: boolean): void {
  if (root.dataset.tier !== tier) root.dataset.tier = tier;
  const detail = String(DETAIL[tier]);
  if (root.dataset.detail !== detail) root.dataset.detail = detail;
  // What the app says of motion wins over what it is handed here (decision 0048).
  const choice = root.dataset.motionChoice;
  const motion = (choice === 'on' ? false : choice === 'off' ? true : calm) ? 'calm' : 'eased';
  if (root.dataset.motion !== motion) root.dataset.motion = motion;
}

/**
 * Frame cost kept over the last frames, for the headroom the tier reads: the time a frame's own work took (`add`),
 * and the gaps between frames drawn one after another (`frame`), which show what the page as a whole costs (glass,
 * glows, layout) and the work timed does not.
 */
export class FrameCost {
  private kept: number[] = [];
  private gaps: number[] = [];
  private last: number | null = null;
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

  /** A frame was drawn at `now` (a frame's time stamp): the gap since the frame before is kept. */
  frame(now: number): void {
    if (this.last !== null) {
      this.gaps.push(now - this.last);
      if (this.gaps.length > this.over) this.gaps.shift();
    }
    this.last = now;
  }

  /** The frames stopped on purpose (paused, hidden): the next frame begins afresh and its gap is not counted. */
  rest(): void {
    this.last = null;
  }

  /** How many gaps are kept: few, and the headroom says little yet. */
  gapsKept(): number {
    return this.gaps.length;
  }

  /** The mean gap between frames, in milliseconds; 0 before two frames. */
  meanGap(): number {
    return this.gaps.length ? this.gaps.reduce((a, b) => a + b, 0) / this.gaps.length : 0;
  }

  /**
   * How much of the budget is left, from 0 to 1; 1 before anything was measured. Of the work timed and the gaps, the
   * worse: a gap of one budget leaves all of it, of one and a half half of it, of two none.
   */
  headroom(): number {
    const worked = Math.max(0, Math.min(1, 1 - this.mean() / this.budgetMs));
    const gap = this.meanGap();
    const gapped = gap ? Math.max(0, Math.min(1, 2 - gap / this.budgetMs)) : 1;
    return Math.min(worked, gapped);
  }
}

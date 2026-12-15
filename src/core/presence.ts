// Presence: a thing appearing and leaving (a dialog, a drawer, a menu, a popover, a toast), and kept in the page until
// it has left (decision 0009). Four phases: gone (not in the page), entering, shown, leaving. Whether it moves at all
// is decided here, from the motion the person asked for and the tier drawn: calm motion (the system asked for reduced
// motion) and the flat tier make it instant; the reduced tier makes every kind a shorter fade; full plays the kind.
// How long it takes and how it eases are tokens (`--mg-motion-*` in styles/moonglass.css), read by the binding and
// handed in here; the defaults below are those tokens' values, for where they are not set.
//
// Pure: the binding (`src/preact/presence.tsx`) keeps the phase, sets the classes and the style this says, and ends a
// phase when its time is up.

import type { Tier } from './tiers.ts';
import { TIERS } from './tiers.ts';

export type Phase = 'gone' | 'entering' | 'shown' | 'leaving';

/**
 * How it comes and goes. `pop`: a small rise and grow from its origin (a menu or a popover from its anchor); `fade`;
 * `scale`: a grow from its middle (a dialog); `slide-left`, `slide-right`, `slide-up`, `slide-down`: it moves that way
 * as it comes, by `--mg-presence-distance` (all of its width or height unless given), and back as it leaves, so a
 * toast from below is `slide-up`. `drawer`: what stands at an edge (`Edge`), all of it sliding in from that edge and out to it,
 * by its place alone, at the reduced tier too, and turned round on its way it goes back from where it is (decision 0175).
 */
export type PresenceKind = 'drawer' | 'pop' | 'fade' | 'scale' | 'slide-left' | 'slide-right' | 'slide-up' | 'slide-down';
export const PRESENCE_KINDS: readonly PresenceKind[] = ['pop', 'fade', 'scale', 'slide-left', 'slide-right', 'slide-up', 'slide-down', 'drawer'];

/** The edge a drawer stands at, comes in from and goes out to. */
export type Edge = 'left' | 'right' | 'top' | 'bottom';

/** What changed: asked to show, asked to hide, or the phase's time is up. */
export type PresenceEvent = 'show' | 'hide' | 'ended';

/** Milliseconds to come in and to go. */
export interface Durations {
  enter: number;
  leave: number;
}

/** The tokens' values: `--mg-motion-enter` and `--mg-motion-leave`. Leaving is quicker than coming. */
export const MOTION: Readonly<Durations> = { enter: 180, leave: 130 };

/** At the reduced tier every kind but a drawer is a fade, and each takes this share of the time. */
export const REDUCED_SHARE = 0.75;

/** The motion asked for: the tier drawn, and whether motion is calm (reduced motion asked of the system). */
export interface Motion {
  tier: Tier;
  calm: boolean;
}

/** What a presence will do: whether it moves, as which kind, and for how long each way. */
export interface PresencePlan {
  animate: boolean;
  kind: PresenceKind;
  enter: number;
  leave: number;
}

/** The plan for a kind under the motion asked for, with the durations the tokens (or the app) give. */
export function planOf(kind: PresenceKind, motion: Motion, durations: Durations = MOTION): PresencePlan {
  if (motion.calm || motion.tier === 'flat') return { animate: false, kind, enter: 0, leave: 0 };
  if (motion.tier === 'reduced') {
    return { animate: true, kind: kind === 'drawer' ? kind : 'fade', enter: Math.round(durations.enter * REDUCED_SHARE), leave: Math.round(durations.leave * REDUCED_SHARE) };
  }
  const enter = Math.max(0, durations.enter);
  const leave = Math.max(0, durations.leave);
  return { animate: enter > 0 || leave > 0, kind, enter, leave };
}

/** The phase to begin in: shown, entering (`appear` and it moves), or gone. */
export function startOf(show: boolean, plan: PresencePlan, appear = true): Phase {
  if (!show) return 'gone';
  return appear && plan.animate && plan.enter > 0 ? 'entering' : 'shown';
}

/**
 * The phase after an event. Asked to show while leaving, it comes back; asked to hide while entering, it leaves from
 * there. A phase whose time is zero is skipped.
 */
export function nextPhase(phase: Phase, event: PresenceEvent, plan: PresencePlan): Phase {
  const enters = plan.animate && plan.enter > 0;
  const leaves = plan.animate && plan.leave > 0;
  switch (event) {
    case 'show':
      return phase === 'gone' || phase === 'leaving' ? (enters ? 'entering' : 'shown') : phase;
    case 'hide':
      return phase === 'shown' || phase === 'entering' ? (leaves ? 'leaving' : 'gone') : phase;
    case 'ended':
      return phase === 'entering' ? 'shown' : phase === 'leaving' ? 'gone' : phase;
  }
}

/** Whether it is in the page: every phase but gone. */
export function rendered(phase: Phase): boolean {
  return phase !== 'gone';
}

/** How long a phase lasts before it ends by itself, or null for one that waits on an event. */
export function lastsOf(phase: Phase, plan: PresencePlan): number | null {
  return phase === 'entering' ? plan.enter : phase === 'leaving' ? plan.leave : null;
}

/** The classes the stylesheet reads: `mg-presence`, the kind (a drawer's edge with it), and the phase. */
export function classOf(plan: PresencePlan, phase: Phase, edge: Edge = 'right'): string {
  return `mg-presence mg-presence-${plan.kind}${plan.kind === 'drawer' ? ` mg-presence-at-${edge}` : ''} is-${phase}`;
}

/** An easing as its two points, as CSS's `cubic-bezier` writes it. */
export type Curve = readonly [number, number, number, number];

/** The easing a token says, or a plain one where it is not a `cubic-bezier`. */
export function curveOf(written: string | null | undefined): Curve {
  const found = /cubic-bezier\(\s*([^)]+)\)/.exec(written ?? '')?.[1]?.split(',').map(Number);
  return found?.length === 4 && found.every(Number.isFinite) ? (found as unknown as Curve) : [0.25, 0.1, 0.25, 1];
}

/** How far an easing has come after a share of its time, 0 to 1. */
export function easedAt([x1, y1, x2, y2]: Curve, share: number): number {
  if (share <= 0) return 0;
  if (share >= 1) return 1;
  const along = (a: number, b: number, t: number) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
  let [low, high] = [0, 1];
  for (let k = 0; k < 24; k += 1) {
    const t = (low + high) / 2;
    if (along(x1, x2, t) < share) low = t;
    else high = t;
  }
  return along(y1, y2, (low + high) / 2);
}

/**
 * How much of a drawer is still out past its edge, 0 (all in) to 1 (all out): `from` is how much was as its phase began,
 * `share` how much of the phase's time has gone.
 */
export function outAt(phase: Phase, from: number, share: number, curve: Curve): number {
  if (phase === 'shown') return 0;
  if (phase === 'gone') return 1;
  const eased = easedAt(curve, share);
  return phase === 'entering' ? from * (1 - eased) : from + (1 - from) * eased;
}

/** A plan for a drawer begun with `from` of it out: the way it has to go takes its own share of the time. */
export function planFrom(plan: PresencePlan, from: number): PresencePlan {
  if (!plan.animate || plan.kind !== 'drawer') return plan;
  return { ...plan, enter: Math.round(plan.enter * from), leave: Math.round(plan.leave * (1 - from)) };
}

/**
 * The style a phase is drawn with: its duration, where it grows from (`origin`, as CSS's `transform-origin`: `top
 * right` for a popover from a button at the top right), which way a pop rises (up from an origin at the bottom), and
 * how far a slide goes (`distance`, a length or a share, as `24px` or `100%`).
 */
export function styleOf(plan: PresencePlan, phase: Phase, origin?: string, distance?: string, from?: number): Record<string, string> {
  const style: Record<string, string> = {};
  const lasts = lastsOf(phase, plan);
  if (lasts !== null) style['--mg-presence-ms'] = `${lasts}ms`;
  if (origin) {
    style['transform-origin'] = origin;
    if (/\bbottom\b/.test(origin)) style['--mg-presence-nudge'] = '4px';
  }
  if (distance) style['--mg-presence-distance'] = distance;
  // Where a drawer sets out from, where that is not its edge (or its place, leaving): it was turned round on its way.
  if (from !== undefined && plan.kind === 'drawer' && lasts !== null && from !== (phase === 'entering' ? 1 : 0)) style['--mg-presence-from'] = String(Math.round(from * 1000) / 1000);
  return style;
}

/** A duration as CSS writes it (`180ms`, `0.2s`) in milliseconds, or null where it is not one. */
export function msOf(written: string | null | undefined): number | null {
  const found = /^\s*(-?\d*\.?\d+)(ms|s)\s*$/.exec(written ?? '');
  if (!found) return null;
  const value = Number(found[1]) * (found[2] === 's' ? 1000 : 1);
  return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

/** The durations the tokens say, each falling back to moon glass's own where it is not set or not a duration. */
export function durationsOf(enter: string | null | undefined, leave: string | null | undefined, fallback: Durations = MOTION): Durations {
  return { enter: msOf(enter) ?? fallback.enter, leave: msOf(leave) ?? fallback.leave };
}

/**
 * What the app says of motion (decision 0048): `system`, the system's wish (the default); `on`, moving whatever the
 * system says; `off`, at once whatever it says. The root carries it as `data-motion-choice` (`app.setMotion`).
 */
export type MotionChoice = 'system' | 'on' | 'off';

/** Whether motion is calm: the app's `on` and `off` say so outright; `system` is the system's wish or the root's calm. */
export function calmOf(choice: string | undefined, reducedMotion: boolean, rootCalm = false): boolean {
  if (choice === 'on') return false;
  if (choice === 'off') return true;
  return reducedMotion || rootCalm;
}

/**
 * The motion the root says (`data-tier`, `data-motion`, as `applyTier` puts them, and the app's `data-motion-choice`),
 * and the system's own wish, which an app that says `on` or `off` does not take in.
 */
export function motionFrom(dataset: { tier?: string; motion?: string; motionChoice?: string }, reducedMotion: boolean): Motion {
  const tier = (TIERS as readonly string[]).includes(dataset.tier ?? '') ? (dataset.tier as Tier) : 'full';
  return { tier, calm: calmOf(dataset.motionChoice, reducedMotion, dataset.motion === 'calm') };
}

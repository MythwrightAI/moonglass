// A backdrop's manners (decision 0010), as pure functions: how much of a scene the tier and the motion allow (how many
// of its things, how fast, whether anything breaks), how often it may draw, and whether it draws at all (the tab
// hidden, the window left for a while, the flat tier). The layer (`src/backdrop/layer.ts`) reads the page and asks these.

import type { Tier } from './tiers.ts';

/** What the page asks of a backdrop: the tier drawn, and whether motion is calm (reduced motion asked for). */
export interface Manners {
  tier: Tier;
  calm: boolean;
}

/** What a scene may spend under the manners. */
export interface Pace {
  /** Whether it draws at all: off at flat. */
  on: boolean;
  /** Its things, as a share of what it would draw at full (bubbles, say). */
  count: number;
  /** Its time, as a share of the page's: near nought when calm, so it is near still. */
  speed: number;
  /** Whether its things may break (a bubble pop): at full only, and never when calm. */
  breaks: boolean;
  /** The most frames a second it draws. */
  fps: number;
  /** The share of the device's pixels it draws at (the tier's detail, never below a half). */
  detail: number;
}

/** The frame rates a backdrop keeps: a background never needs the display's whole rate. */
export const BACKDROP_FPS: Readonly<Record<'full' | 'reduced' | 'calm', number>> = { full: 30, reduced: 24, calm: 4 };

/** When calm, a scene's time runs at this share of the page's: it is near still, not frozen dead. */
export const CALM_SPEED = 0.015;

/** The pace the manners allow; `fps` caps the rate (the app's own cap, under the tier's). */
export function paceOf(manners: Manners, fps: number = BACKDROP_FPS.full): Pace {
  if (manners.tier === 'flat') return { on: false, count: 0, speed: 0, breaks: false, fps: 0, detail: 0 };
  const full = manners.tier === 'full';
  const rate = manners.calm ? BACKDROP_FPS.calm : full ? BACKDROP_FPS.full : BACKDROP_FPS.reduced;
  return {
    on: true,
    count: full ? 1 : 0.55,
    speed: (full ? 1 : 0.5) * (manners.calm ? CALM_SPEED : 1),
    breaks: full && !manners.calm,
    fps: Math.max(1, Math.min(fps, rate)),
    detail: full ? 1 : 0.6,
  };
}

/** Why a backdrop is not drawing, or `running`. */
export type LayerState = 'running' | 'off' | 'hidden' | 'away';

/** What the layer knows of the page at a moment. */
export interface Seen {
  pace: Pace;
  /** The tab is hidden (`document.hidden`). */
  hidden: boolean;
  /** Milliseconds since the window lost the keyboard, or null while it has it. */
  blurredFor: number | null;
  /** After this long without the keyboard, it rests. */
  restAfter: number;
}

/** Whether it draws: off at flat, resting while the tab is hidden or the window was left for a while. */
export function stateOf(seen: Seen): LayerState {
  if (!seen.pace.on) return 'off';
  if (seen.hidden) return 'hidden';
  if (seen.blurredFor !== null && seen.blurredFor >= seen.restAfter) return 'away';
  return 'running';
}

/** Milliseconds until the next frame is due, from when the last was drawn (0: now). */
export function waitOf(fps: number, sinceLast: number): number {
  if (fps <= 0) return Infinity;
  // A frame a little early is drawn: a display's frames do not fall exactly on the cap's.
  const gap = 1000 / fps - 2;
  return Math.max(0, gap - sinceLast);
}

/**
 * The frames the GPU may be behind by before a layer draws another (decision 0051). Given frames faster than it finishes
 * them (a weak GPU, or one busy with the page's own composition), it would fall further behind each frame, and
 * everything else on it (the page's composition, a context made or let go, a read) would wait behind them all: a
 * software GPU under load was 0.6 s behind with the layer alone, and 1.5 s with a dialog's blur over it.
 */
export const IN_FLIGHT = 2;

/** How long a device let go may wait for the GPU to finish the frames it was given before it goes anyway. */
export const LET_GO_WITHIN_MS = 2000;

/** Whether a frame due now is drawn: not while the GPU has `IN_FLIGHT` frames of the layer's still to finish. */
export function mayDraw(inFlight: number): boolean {
  return inFlight < IN_FLIGHT;
}

/**
 * Whether a device let go is disposed now: once the GPU has finished every frame it was given, or once it has waited
 * `LET_GO_WITHIN_MS`. Let go with frames still on it, the browser's GPU process waits for them before it takes anything
 * else, so no context could be made and no frame of the page shown meanwhile.
 */
export function letGoNow(inFlight: number, waited: number): boolean {
  return inFlight === 0 || waited >= LET_GO_WITHIN_MS;
}

/** The pixels a canvas of a CSS size is drawn at: the device's ratio (at most two) at the pace's detail. */
export function pixelsOf(width: number, height: number, ratio: number, detail: number): { width: number; height: number } {
  const scale = Math.min(2, Math.max(0.5, ratio)) * Math.max(0.5, detail);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

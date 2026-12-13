// A slide stage (decision 0023), pure: one box of a fixed size in which one slide of several is shown at a time, laid
// out top-aligned, so the first line starts at the same height on every slide. Going to another is a crossfade and a
// short drift inside the stage alone, the slow motion; a new go while one is under way turns from where it is; a far
// jump is one move (the slides between are never shown). The binding (`src/preact/stage.tsx`) draws it.

/** How long a go takes, in milliseconds, and how (the `--mg-motion-slow` tokens). */
export const SLIDE_MS = 560;
export const SLIDE_EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';
/** How far a slide drifts as it comes and goes, in pixels. */
export const SLIDE_DRIFT = 24;

/** Where a slide stands against the one shown: it, before it, or after it. */
export type SlidePlace = 'here' | 'before' | 'after';

export function placeOf(index: number, at: number): SlidePlace {
  return index === at ? 'here' : index < at ? 'before' : 'after';
}

/**
 * How a slide is drawn: shown (opacity 1) only where it is the one at `at`, and drifted `drift` pixels to its side
 * otherwise, so the one going drifts away and the one coming drifts in, however far apart they are.
 */
export function slideLook(index: number, at: number, drift: number = SLIDE_DRIFT): { opacity: number; x: number } {
  const place = placeOf(index, at);
  return { opacity: place === 'here' ? 1 : 0, x: place === 'here' ? 0 : place === 'before' ? -drift : drift };
}

/** The slide a key goes to from `at` of `count`: ← and → one along (not round), Home and End to the ends. */
export function slideKey(key: string, at: number, count: number): number | null {
  if (!count) return null;
  const to = key === 'ArrowLeft' ? at - 1 : key === 'ArrowRight' ? at + 1 : key === 'Home' ? 0 : key === 'End' ? count - 1 : null;
  if (to === null) return null;
  const kept = Math.max(0, Math.min(count - 1, to));
  return kept === at ? null : kept;
}

/**
 * The key a slide is kept by: its own, where the app gave it one, so a slide keeps its state (a half-done edit) as
 * others come and go before it; its place where it has none.
 */
export function slideKeyOf(own: string | number | null | undefined, index: number): string | number {
  return own ?? `at-${index}`;
}

/**
 * How a slide too tall for its stage is fitted (decision 0052): 0 as it is, 1 its fitted text a step smaller
 * (`--mg-fit-cramped`), 2 that text cut to a few lines (`--mg-fit-lines`) with "more"; past that it scrolls in the stage.
 */
export type FitLevel = 0 | 1 | 2;

/** The next level for a slide measured `over` the stage at `level`: one step further, never past the last. */
export function fitNext(level: FitLevel, over: boolean): FitLevel {
  return over && level < 2 ? ((level + 1) as FitLevel) : level;
}

/** The ‹ and › of a stage at `at` of `count`: the slide each goes to, or null at an end (the button is then put away). */
export function navOf(at: number, count: number): { before: number | null; after: number | null } {
  return { before: at > 0 ? at - 1 : null, after: at < count - 1 ? at + 1 : null };
}

/**
 * Where a framed stage's first line is measured from (0.35.1): a share of the window's height, and a gap counted down
 * from an element above the stage (a header, a pill's foot), the lower of the two; without `from`, the gap is counted
 * from the stage's own top. `share` is in hundredths, `gap` in pixels.
 */
export interface FirstLine {
  share?: number;
  gap?: number;
  /** What the gap is counted from: an element, or a selector for one, above the stage. */
  from?: string | (() => Element | null);
}

/**
 * The first line's inset inside the stage, in whole pixels: the lower of the gap under `fromBottom` (or under the stage's
 * top) and the share of the window, never above the stage's top. All positions are the window's (`getBoundingClientRect`).
 */
export function firstLineAt(at: { stageTop: number; windowHeight: number; fromBottom?: number | null; share?: number; gap?: number }): number {
  const fromGap = (at.fromBottom ?? at.stageTop) + (at.gap ?? 0);
  const fromShare = (at.windowHeight * (at.share ?? 0)) / 100;
  return Math.max(0, Math.round(Math.max(fromGap, fromShare) - at.stageTop));
}

/** Whether a stage's keys may answer a press: not one something inside it answered already, nor one typed in a box. */
export function stageHears(press: { defaultPrevented: boolean; inBox: boolean }): boolean {
  return !press.defaultPrevented && !press.inBox;
}

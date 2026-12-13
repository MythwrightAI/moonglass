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

// The gliding mark of a row of choices (decision 0023), pure: where the one mark stands for the chosen segment, and
// whether a move glides. The binding (`src/preact/glide.tsx`) keeps the mark on the chosen one as it changes, the way
// Mythwright's client slides its tabs' one mark.

/** A box, in pixels. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The row as the mark inside it reckons from: where it is drawn, its border, and how far it is scrolled. */
export interface RowBox extends Box {
  clientLeft: number;
  clientTop: number;
  scrollLeft: number;
}

/** Where the mark stands for a segment drawn at `tab`: from the row's padding edge, as wide and tall as the segment. */
export function glideTo(tab: Box, row: RowBox): Box {
  return { left: tab.left - row.left - row.clientLeft + row.scrollLeft, top: tab.top - row.top - row.clientTop, width: tab.width, height: tab.height };
}

/**
 * Whether a move glides or is put at once: it glides where it was shown before and may move, to another segment, or
 * to the same one changed while a glide to it is under way (it changed size mid-move): that glide goes on, retargeted
 * from where it is drawn, never started again from the old segment nor jumped.
 */
export function glides(ask: { shown: boolean; other: boolean; still: boolean; moving?: boolean }): boolean {
  return ask.shown && !ask.still && (ask.other || Boolean(ask.moving));
}

/** How long a glide retargeted `elapsed` ms into one takes: what was left of it, and never less than a third of one. */
export function glideLeft(elapsed: number): number {
  return Math.max(GLIDE_MS / 3, GLIDE_MS - Math.max(0, elapsed));
}

/** How long the mark glides, in milliseconds, and how: the slow motion's curve, quicker. */
export const GLIDE_MS = 280;
export const GLIDE_EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';

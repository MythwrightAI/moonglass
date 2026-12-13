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
  /** How far a list that runs down is scrolled (none where it runs across). */
  scrollTop?: number;
  /**
   * How much an ancestor's transform scales the row as drawn: its drawn width over its laid-out width. A row in a dialog
   * still coming in at 96% is measured at 96%, and the mark, placed in the row's own pixels, is put where it will rest.
   */
  scale?: number;
}

/**
 * Which way the mark stands on the chosen one: `box`, the whole of it (a segment's surface, a tab's, a section's); `x`,
 * a line along its foot as wide as it (an underline, as tall as the mark's own height); `y`, a bar down its left side
 * as tall as it (as wide as the mark's own width).
 */
export type GlideAxis = 'box' | 'x' | 'y';

/** Where the mark stands for a segment drawn at `tab`: from the row's padding edge, as wide and tall as the segment. */
export function glideTo(tab: Box, row: RowBox): Box {
  const scale = row.scale && row.scale > 0 ? row.scale : 1;
  return { left: (tab.left - row.left) / scale - row.clientLeft + row.scrollLeft, top: (tab.top - row.top) / scale - row.clientTop + (row.scrollTop ?? 0), width: tab.width / scale, height: tab.height / scale };
}

/** The mark's own box on a chosen one at `at`: all of it, a line along its foot, or a bar down its left side. */
export function markBox(axis: GlideAxis, at: Box, mark: { width: number; height: number }): Box {
  if (axis === 'x') return { left: at.left, top: at.top + at.height - mark.height, width: at.width, height: mark.height };
  if (axis === 'y') return { left: at.left, top: at.top, width: mark.width, height: at.height };
  return at;
}

/** A length held to whole pixels of the screen (`ratio` of them a CSS pixel), so the mark is drawn sharp where it rests. */
export function snapped(length: number, ratio: number): number {
  const grain = ratio > 0 ? ratio : 1;
  return Math.round(length * grain) / grain;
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

/**
 * How long the mark glides, in milliseconds, and how: Mythwright's tab mark's (`SLIDE_MS`, `SLIDE_EASE` in its
 * `slidemark.ts`), quickly away and slowing as it comes to the one chosen (decision 0047).
 */
export const GLIDE_MS = 180;
export const GLIDE_EASE = 'cubic-bezier(0.2, 0, 0, 1)';

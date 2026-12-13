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

/** Whether a move glides or is put at once: only where it was shown before, goes to another segment, and may move. */
export function glides(ask: { shown: boolean; other: boolean; still: boolean }): boolean {
  return ask.shown && ask.other && !ask.still;
}

/** How long the mark glides, in milliseconds, and how: the slow motion's curve, quicker. */
export const GLIDE_MS = 280;
export const GLIDE_EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';

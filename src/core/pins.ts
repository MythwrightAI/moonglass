// Pinned comments on any surface, as plain values: a pin is a spot on the surface (fractions of its width and height,
// so it stays where it was put as the surface is resized), a number, a thread of what was said there, and whether it
// is resolved. An editor feeds the pins it keeps; the binding (preact/pins.tsx) draws them over its surface.

export interface PinSaid {
  /** Who said it: `person` (the one looking at the surface), or anyone else, as the editor names them. */
  who: string;
  text: string;
  /** When, as the editor keeps it (ISO text), to show if it likes. */
  at?: string;
}

export interface Pin {
  id: string;
  /** What the pin is called on the surface: 1, 2, 3, … */
  number: number;
  /** The spot, from 0 to 1 across and down the surface. */
  x: number;
  y: number;
  resolved: boolean;
  thread: PinSaid[];
  /** A line under the thread, as "made on version 1" where the surface has changed since. */
  note?: string;
}

/** A spot on a surface from where it was clicked: fractions of its box, held inside it. */
export function spotOf(clientX: number, clientY: number, box: { left: number; top: number; width: number; height: number }): { x: number; y: number } {
  const held = (value: number) => Math.max(0, Math.min(1, value));
  return { x: box.width ? held((clientX - box.left) / box.width) : 0, y: box.height ? held((clientY - box.top) / box.height) : 0 };
}

/** The number the next pin is given: one more than the highest, so a number is never given twice. */
export function nextNumber(pins: readonly Pin[]): number {
  return pins.reduce((most, one) => Math.max(most, one.number), 0) + 1;
}

/** Which way a pin's dialogue opens from its spot, so it stays on the surface: away from the nearer edges. */
export function sideOf(x: number, y: number): { across: 'left' | 'right'; down: 'up' | 'down' } {
  return { across: x > 0.6 ? 'left' : 'right', down: y > 0.65 ? 'up' : 'down' };
}

/** The pins to draw: the open ones, and the resolved ones too where asked. */
export function shownPins(pins: readonly Pin[], resolvedToo: boolean): Pin[] {
  return pins.filter((one) => resolvedToo || !one.resolved);
}

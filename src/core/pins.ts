// Pinned comments on any surface, as plain values: a pin is a spot on the surface or an area of it (fractions of its
// width and height, so it stays where it was put as the surface is resized), a number, a thread of what was said there, and whether it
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
  /** The spot, from 0 to 1 across and down the surface; on an area, its top left corner. */
  x: number;
  y: number;
  /** On an area (a box), its width and height in the same fractions; none on a spot. */
  w?: number;
  h?: number;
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

/** An area of a surface, in fractions of it: its top left corner, its width and its height. */
export interface PinArea {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How far a press must move to draw an area rather than place a spot, in pixels. */
export const AREA_DRAG_PX = 6;
/** How far an arrow moves the keys' cursor, as a fraction of the surface. */
export const AREA_STEP = 0.02;
/** The least an area is across and down, as a fraction: smaller, it is a spot. */
export const LEAST_AREA = 0.01;

/** The area two corners make, either way round, held inside the surface. */
export function areaOf(from: { x: number; y: number }, to: { x: number; y: number }): PinArea {
  const held = (value: number) => Math.max(0, Math.min(1, value));
  const [ax, ay, bx, by] = [held(from.x), held(from.y), held(to.x), held(to.y)];
  return { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) };
}

/** Whether a pin (or what was drawn) is on an area: wide and tall enough to be one. */
export function isArea(one: { w?: number; h?: number }): boolean {
  return (one.w ?? 0) >= LEAST_AREA && (one.h ?? 0) >= LEAST_AREA;
}

/** The keys' cursor moved by an arrow, held inside the surface; the same cursor for any other key. */
export function cursorMoved(at: { x: number; y: number }, key: string): { x: number; y: number } {
  const by = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[key];
  if (!by) return at;
  const held = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 1e6) / 1e6;
  return { x: held(at.x + by[0] * AREA_STEP), y: held(at.y + by[1] * AREA_STEP) };
}

// The dock's main viewport under its panels (decision 0164): what it is drawn over, the room no panel covers, and the
// room it was fitted into, kept while panels move. Pure: boxes in, boxes out, so it is tested without a screen. The
// workbench (`src/preact/workbench.tsx`) measures and writes them; a surface reads them (`src/nav/room.ts`).
//
//   over     the viewport fills the whole dock; panels lie over it, and resizing, folding, opening or closing one
//            changes nothing in it (its scale and the point at its centre stay)
//   beside   the viewport takes only the room the panels leave, and refits as it changes (as before 0164)

import type { View2D, Zoomed } from './navigate.ts';
import { fitBox } from './navigate.ts';

/** How the dock's panels lie against its main viewport. */
export type PanelsLie = 'over' | 'beside';
export const PANELS_LIE: readonly PanelsLie[] = ['over', 'beside'];

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The insets of a room from the edges of what holds it, in pixels: what the CSS variables say. */
export interface Insets {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Where the viewport's body goes and the room in it, from the boxes on the page: `dock` the whole dock, `group` the
 * main group, `strip` the bottom of its tab strip (its top where it has none). The body is placed in the group's own
 * coordinates (it is positioned inside the group) so that it covers the dock; the room is in the body's.
 */
export function underlay(dock: Box, group: Box, stripBottom: number = group.y): { body: Box; room: Box } {
  const body = { x: dock.x - group.x, y: dock.y - group.y, width: dock.width, height: dock.height };
  const top = Math.max(group.y, Math.min(group.y + group.height, stripBottom));
  const room = clipped({ x: group.x - dock.x, y: top - dock.y, width: group.width, height: group.y + group.height - top }, dock.width, dock.height);
  return { body, room };
}

/** A box held inside `width` by `height`, never negative. */
export function clipped(box: Box, width: number, height: number): Box {
  const x = Math.max(0, Math.min(width, box.x));
  const y = Math.max(0, Math.min(height, box.y));
  return { x, y, width: Math.max(0, Math.min(width, box.x + box.width) - x), height: Math.max(0, Math.min(height, box.y + box.height) - y) };
}

/** A room as its insets from the edges of a body `width` by `height`. */
export function insetsOf(room: Box, width: number, height: number): Insets {
  return { left: room.x, top: room.y, right: Math.max(0, width - room.x - room.width), bottom: Math.max(0, height - room.y - room.height) };
}

/**
 * The room the viewport was fitted into, kept while the panels move (`over`): taken again only when the whole body
 * changes size (the window resized) or where there was none. `was` is what was kept, with the body's size then.
 */
export function keptRoom(was: { room: Box; width: number; height: number } | null, room: Box, width: number, height: number): { room: Box; width: number; height: number } {
  if (was && was.width === width && was.height === height && was.room.width > 0 && was.room.height > 0) return was;
  return { room, width, height };
}

/** The room as written on the body (`data-room`, "x y width height"), read back; the whole `width` by `height` where
 *  nothing is written or what is written is not four numbers. */
export function roomFrom(said: string | null | undefined, width: number, height: number): Box {
  const numbers = (said ?? '').trim().split(/\s+/).map(Number);
  if (numbers.length !== 4 || numbers.some((one) => !Number.isFinite(one))) return { x: 0, y: 0, width, height };
  const [x, y, w, h] = numbers as [number, number, number, number];
  return clipped({ x, y, width: w, height: h }, width, height);
}

/** A room written as `data-room` says it. */
export const roomText = (room: Box): string => [room.x, room.y, room.width, room.height].map((one) => String(Math.round(one * 100) / 100)).join(' ');

/**
 * The view (the content point at the surface's top left, and its scale) that shows `box` whole in `room`, a part of a
 * surface: fitted to the room's size, then moved so the room's top left is where the surface's would have been.
 */
export function fitInRoom(box: Box, room: Box, margin = 24, limits?: Zoomed): View2D {
  const view = fitBox(box, Math.max(1, room.width), Math.max(1, room.height), margin, limits);
  return { scale: view.scale, x: view.x - room.x / view.scale, y: view.y - room.y / view.scale };
}

/** The content point at the middle of `room` in `view`: what stays put as panels move. */
export function centreOf(view: View2D, room: Box): { x: number; y: number } {
  return { x: view.x + (room.x + room.width / 2) / view.scale, y: view.y + (room.y + room.height / 2) / view.scale };
}

/**
 * Whether a box in content units stands whole inside the room in `view`; where not, the view moved the least that
 * brings it in (a thing chosen under a panel scrolled into the room), its scale kept.
 */
export function intoRoom(view: View2D, box: Box, room: Box, margin = 16): View2D {
  const left = (box.x - view.x) * view.scale;
  const top = (box.y - view.y) * view.scale;
  const right = left + box.width * view.scale;
  const bottom = top + box.height * view.scale;
  const shift = (low: number, high: number, from: number, to: number) => {
    if (high - low > to - from - 2 * margin) return (low + high) / 2 - (from + to) / 2;
    if (low < from + margin) return low - (from + margin);
    if (high > to - margin) return high - (to - margin);
    return 0;
  };
  const dx = shift(left, right, room.x, room.x + room.width);
  const dy = shift(top, bottom, room.y, room.y + room.height);
  return dx === 0 && dy === 0 ? view : { scale: view.scale, x: view.x + dx / view.scale, y: view.y + dy / view.scale };
}

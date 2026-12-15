// The room a surface may fit into (decision 0164): where the dock's panels lie over its main viewport, the part of the
// surface no panel covers, as the workbench wrote it on the viewport's body; the whole surface where they lie beside it.

import type { Box } from '../core/room.ts';
import { clipped, roomFrom } from '../core/room.ts';

/** The body under the panels that holds `element`, where it is one. */
export const underBody = (element: Element): HTMLElement | null => element.closest<HTMLElement>('.mg-body[data-room]');

/** The room no panel covers, in `element`'s own pixels: the whole of it where nothing lies over it. */
export const roomOf = (element: Element): Box => measured(element, 'room');

/**
 * The room the viewport was first fitted into, in `element`'s own pixels, kept while panels move and taken again only
 * as the whole dock changes size: the whole of it where nothing lies over it. A drawing fitted into it stays put.
 */
export const keptOf = (element: Element): Box => measured(element, 'roomKept');

function measured(element: Element, said: 'room' | 'roomKept'): Box {
  const own = element.getBoundingClientRect();
  const body = underBody(element);
  // Nothing over it: the whole of it inside its border, as a surface measures itself.
  if (!body) return { x: 0, y: 0, width: (element as HTMLElement).clientWidth || own.width, height: (element as HTMLElement).clientHeight || own.height };
  const at = body.getBoundingClientRect();
  const room = roomFrom(body.dataset[said], at.width, at.height);
  return clipped({ x: room.x + at.left - own.left, y: room.y + at.top - own.top, width: room.width, height: room.height }, own.width, own.height);
}

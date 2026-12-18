// Which of a board's GPU layers have a canvas set up, which are let go of and which are drawn, and when (decision 0111,
// moonglass-12's second part), pure. A board may hold thousands of layers and the window shows a few: only those in
// sight hold a picture, so what is held is bounded by the window. A layer with no picture is drawn at once, for nothing
// shows in its place. One whose picture is of another size, as a zoom leaves it, keeps the old one, scaled by the page,
// until the zoom rests, and is drawn again then, a slice a frame (`settling.ts`). While a zoom moves, a layer coming into
// sight is drawn small, which keeps a zoom out from filling the GPU's memory.
//
// At rest a picture has a pixel for each of the screen's, and is never held to a step between sizes: on a screen at 150%
// a step would leave every layer a little soft for as long as the board stands still.

import type { View2D } from './navigate.ts';
import type { Due } from './settling.ts';
import type { Box } from './snapping.ts';

/** A layer drawn on the GPU: its box on the board, in the board's pixels. */
export interface BoardLayer {
  id: string;
  box: Box;
}

/** The size of the picture a layer holds, in pixels. */
export interface Picture {
  w: number;
  h: number;
}

/**
 * The most pixels a picture has a side; the most one coming into sight has while a zoom moves; and how many milliseconds
 * a zoom is still before it is taken to rest (decision 0111).
 */
export const LAYERS = { most: 4096, preview: 512, rest: 150 } as const;

/** The picture of `box` at `scale` (the zoom by the screen's ratio), at most `most` pixels a side with its shape kept. */
export function pictureOf(box: Box, scale: number, most: number = LAYERS.most): Picture {
  const [w, h] = [box.width * scale, box.height * scale];
  const fit = Math.min(1, most / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * fit)), h: Math.max(1, Math.round(h * fit)) };
}

export interface LayersAsk {
  layers: readonly BoardLayer[];
  view: View2D;
  /** The window's room, in the page's pixels, and the screen's pixels to each of them. */
  width: number;
  height: number;
  ratio: number;
  /** The picture each layer holds now. */
  held: ReadonlyMap<string, Picture>;
  /** Whether a zoom is moving: until it has been still for `LAYERS.rest`. */
  moving: boolean;
  /** The layers whose drawing changed (an animation, an edit), drawn again at once where they are in sight. */
  changed?: ReadonlySet<string>;
  most?: number;
}

export interface LayersPlan {
  /** Let go of: out of sight, or off the board. */
  gone: string[];
  /** Drawn this frame: those with no picture, set up first, and those whose drawing changed. */
  now: Due[];
  /** Drawn in the frames after, as many each as fit (`sliceOf`): those whose picture is of another size. */
  later: Due[];
}

/** What is to be let go of and drawn for the board as it is seen. A board that stands still and is drawn asks nothing. */
export function planLayers({ layers, view, width, height, ratio, held, moving, changed, most = LAYERS.most }: LayersAsk): LayersPlan {
  const seen = layers.filter(({ box }) => {
    const [left, top] = [(box.x - view.x) * view.scale, (box.y - view.y) * view.scale];
    return left < width && top < height && left + box.width * view.scale > 0 && top + box.height * view.scale > 0;
  });
  const inSight = new Set(seen.map((one) => one.id));
  const plan: LayersPlan = { gone: [...held.keys()].filter((id) => !inSight.has(id)), now: [], later: [] };
  for (const { id, box } of seen) {
    const has = held.get(id);
    const full = pictureOf(box, view.scale * ratio, most);
    if (!has) plan.now.push({ id, ...(moving ? pictureOf(box, view.scale * ratio, Math.min(most, LAYERS.preview)) : full) });
    else if (changed?.has(id)) plan.now.push({ id, ...(moving ? has : full) });
    else if (!moving && (has.w !== full.w || has.h !== full.h)) plan.later.push({ id, ...full });
  }
  return plan;
}

// A GPU layer larger than the WebGL2 rung's target drawn in pieces cropped to what is seen (decision 0111,
// moonglass-137), pure. The rung draws through one context into a target of a fixed size (2,048 a side) and copies each
// picture out cropped into its layer's 2D canvas; a picture larger than the target, drawn smaller to fit, would be
// blurred when scaled up again. So only the part of a layer in sight is drawn, cut on a grid of the target's side
// anchored at the layer's own corner, and each piece is drawn at its own size, one pixel for one: nothing is scaled, so
// nothing blurs, and a piece's place on the grid stays put as the board pans. The pieces due are packed into the target
// in shelves, a pass at a time; each is drawn under a scissor and a viewport of its own box, so nothing one layer draws
// reaches another's, and the painter sets its state again before each layer.

/** A box in whole pixels. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The side of the WebGL2 rung's fixed target, in pixels (decision 0111; 4,096 held 800 MB of the GPU process). */
export const TARGET_SIDE = 2048;

/**
 * The part of a layer's picture in sight, in the picture's own pixels: `picture` is its size in pixels, `shown` where
 * its box lies on the screen and `view` the screen's box, both in device pixels. Rounded outward to whole pixels, so an
 * edge half in sight is drawn; null where none of it is in sight.
 */
export function seenPart(picture: { w: number; h: number }, shown: Box, view: Box): Box | null {
  if (!(picture.w > 0 && picture.h > 0 && shown.w > 0 && shown.h > 0)) return null;
  const left = Math.max(shown.x, view.x);
  const top = Math.max(shown.y, view.y);
  const right = Math.min(shown.x + shown.w, view.x + view.w);
  const bottom = Math.min(shown.y + shown.h, view.y + view.h);
  if (!(right > left && bottom > top)) return null;
  const sx = picture.w / shown.w;
  const sy = picture.h / shown.h;
  const x = Math.max(0, Math.floor((left - shown.x) * sx));
  const y = Math.max(0, Math.floor((top - shown.y) * sy));
  const x2 = Math.min(picture.w, Math.ceil((right - shown.x) * sx));
  const y2 = Math.min(picture.h, Math.ceil((bottom - shown.y) * sy));
  return x2 > x && y2 > y ? { x, y, w: x2 - x, h: y2 - y } : null;
}

/**
 * `seen` cut into pieces at most `side` pixels a side, on a grid of that side anchored at the picture's corner (0, 0),
 * left to right and then down. The pieces cover `seen` exactly, none over another.
 */
export function piecesOf(seen: Box, side = TARGET_SIDE): Box[] {
  const out: Box[] = [];
  if (!(seen.w > 0 && seen.h > 0 && side > 0)) return out;
  for (let y = Math.floor(seen.y / side) * side; y < seen.y + seen.h; y += side) {
    for (let x = Math.floor(seen.x / side) * side; x < seen.x + seen.w; x += side) {
      const x1 = Math.max(x, seen.x);
      const y1 = Math.max(y, seen.y);
      const x2 = Math.min(x + side, seen.x + seen.w);
      const y2 = Math.min(y + side, seen.y + seen.h);
      out.push({ x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
    }
  }
  return out;
}

/** A piece of a layer's picture asked to be drawn. */
export interface Asked {
  layer: string;
  /** The piece, in the layer picture's pixels: what the layer draws, offset by its corner. */
  from: Box;
}

/**
 * A piece's place in the target: `at` is the box it is drawn into, and the box of its scissor and its viewport, and
 * the box it is copied out of into its layer's canvas at `from`'s place, one pixel for one.
 */
export interface Placed extends Asked {
  at: Box;
}

/**
 * The pieces asked, packed into a target of `side` by `side` in shelves, in the order asked: a pass is what one
 * target holds before it is copied out and begun again. A piece larger than the target is never asked (`piecesOf`); one
 * that is, is cut to it, so nothing is ever scaled.
 */
export function packed(asked: readonly Asked[], side = TARGET_SIDE): Placed[][] {
  const passes: Placed[][] = [];
  let pass: Placed[] = [];
  let [x, y, row] = [0, 0, 0];
  for (const one of asked) {
    const w = Math.min(one.from.w, side);
    const h = Math.min(one.from.h, side);
    if (!(w > 0 && h > 0)) continue;
    if (x + w > side) [x, y, row] = [0, y + row, 0];
    if (y + h > side) {
      passes.push(pass);
      [pass, x, y, row] = [[], 0, 0, 0];
    }
    pass.push({ layer: one.layer, from: { ...one.from, w, h }, at: { x, y, w, h } });
    x += w;
    row = Math.max(row, h);
  }
  if (pass.length) passes.push(pass);
  return passes;
}

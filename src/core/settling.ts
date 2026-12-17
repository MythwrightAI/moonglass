// A settle bounded by time, not by a count of layers (decision 0111, moonglass-137), pure. After a zoom rests, the
// layers in sight are drawn again at their size, the largest first, a slice a frame. A slice takes layers until what
// they are guessed to cost would pass the budget (about 8 ms, so the frame keeps its vsync with room for the page's
// own work), and always at least one: a layer larger than the budget alone (4,096 by 2,048) is drawn by itself. The
// guess is learned from the slices drawn, as their time measured to when the GPU had done them: a fixed cost a slice
// (the wait in the GPU process, or the WebGL2 target's picture taken) and a cost a megapixel.

/** A layer due to be drawn again, and its picture's size in pixels. */
export interface Due {
  id: string;
  w: number;
  h: number;
}

/** What a slice is guessed to cost, in milliseconds: `fixed` for the slice, and `mega` for each megapixel drawn. */
export interface Pace {
  fixed: number;
  mega: number;
}

/**
 * The budget of a slice in milliseconds; where the guess begins (the RTX's WebGPU figures: a wait of about 3 ms, and a
 * layer of 4,096 by 2,048, 8.4 megapixels, in about 9 ms); and how much of each slice measured goes into the guess.
 */
export const SETTLE = { budget: 8, start: { fixed: 3, mega: 0.7 }, learn: 0.3 } as const;

const megaOf = (one: Due): number => (one.w * one.h) / 1e6;

/** What the layers would cost drawn in one slice, as `pace` guesses. */
export function guessed(layers: readonly Due[], pace: Pace): number {
  return pace.fixed + pace.mega * layers.reduce((sum, one) => sum + megaOf(one), 0);
}

/** The layers due, the largest first; those as large keep the order they came in. */
export function largestFirst(due: readonly Due[]): Due[] {
  return due.map((one, i) => ({ one, i })).sort((a, b) => megaOf(b.one) - megaOf(a.one) || a.i - b.i).map(({ one }) => one);
}

/**
 * The next slice of a settle: `now` the layers to draw this frame, the largest first, as many as `pace` guesses fit in
 * `budget` milliseconds and never none while any is due; `left` the rest, for the frames after.
 */
export function sliceOf(due: readonly Due[], pace: Pace = SETTLE.start, budget: number = SETTLE.budget): { now: Due[]; left: Due[] } {
  const order = largestFirst(due);
  let taken = 0;
  let cost = pace.fixed;
  while (taken < order.length) {
    const more = pace.mega * megaOf(order[taken]!);
    if (taken > 0 && cost + more > budget) break;
    cost += more;
    taken += 1;
  }
  return { now: order.slice(0, taken), left: order.slice(taken) };
}

/**
 * The guess after a slice of `drawn` layers took `ms` milliseconds to when the GPU had done it: its cost a megapixel
 * moved `learn` of the way to what this slice says, its fixed cost kept as the rung gives it. A slice that drew nothing,
 * or that says less than nothing, leaves it as it was.
 */
export function paceAfter(pace: Pace, drawn: readonly Due[], ms: number, learn: number = SETTLE.learn): Pace {
  const mega = drawn.reduce((sum, one) => sum + megaOf(one), 0);
  if (!(mega > 0 && Number.isFinite(ms))) return pace;
  const said = Math.max(0, ms - pace.fixed) / mega;
  return { fixed: pace.fixed, mega: pace.mega + learn * (said - pace.mega) };
}

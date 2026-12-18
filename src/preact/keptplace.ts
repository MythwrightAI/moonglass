// A list that follows its foot kept there as its box changes height (moonglass-216): a composer growing under it, a panel
// pulled, a keyboard coming up on a phone. Whether it was at its foot is what it knew before the box changed; asked after, the
// foot has gone down and the answer is no. A box out of sight (a tab not shown) measures nothing and is no change; seen again, what
// was read is put back. The rule is `resizedTo` in core/messages.ts.

import { resizedTo } from '../core/messages.ts';

/**
 * Puts `box` where it should stand now that it has another height. `last` keeps its height between calls; `whole` is how tall all
 * it holds is. Whether it is in sight, and so worth reading.
 */
export function keepPlace(box: HTMLElement, last: { current: number | null }, whole: number, following: boolean, kept: () => number | null): boolean {
  const unseen = last.current === 0;
  last.current = box.clientHeight;
  const to = resizedTo({ height: box.clientHeight, whole }, following, unseen ? kept() : null);
  if (to !== null && Math.abs(box.scrollTop - to) > 0.5) box.scrollTop = to;
  return box.clientHeight > 0;
}

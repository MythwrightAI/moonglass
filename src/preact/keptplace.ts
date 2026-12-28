// A list that follows its foot kept there as its box changes height (moonglass-216): a composer growing under it, a panel
// pulled, a keyboard coming up on a phone. Whether it was at its foot is what it knew before the box changed; asked after, the
// foot has gone down and the answer is no. A box out of sight (a tab not shown) measures nothing and is no change; seen again, what
// was read is put back. The rule is `resizedTo` in core/messages.ts.

import { atFoot, resizedTo } from '../core/messages.ts';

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

/** Where somebody last wrote, for the few frames in which a box written in comes to the height of its words. */
let writtenIn: Node | null = null;
let frames = 0;
let heard = false;
const pass = () => {
  frames -= 1;
  if (frames > 0) requestAnimationFrame(pass);
  else writtenIn = null;
};
const onInput = (event: Event) => {
  if (!frames) requestAnimationFrame(pass);
  frames = 3;
  writtenIn = event.target instanceof Node ? event.target : null;
};

/**
 * Whether a scroll just heard is the list's box and no person's, and the list kept at its foot. An app's own box written in may
 * be measured by making it one line and then as tall as its words (the kit's composer keeps its room meanwhile,
 * moonglass-401): in between, the list over it is taller, and the browser draws its foot up to it, so that it stands above its
 * foot once the box is tall again. Where that leaves the list another height, what hears its height puts it back
 * (`keepPlace`); where it leaves it the same one, nothing does, and it is put back here.
 */
export function heldByItsBox(box: HTMLElement, last: { current: number | null }, whole: number, following: boolean): boolean {
  // To the pixel while somebody writes: a line of the box under it is less than what counts as near the foot, and would stay lost.
  const from = whole - box.clientHeight - box.scrollTop;
  if (!following || !box.clientHeight || from <= 0.5) return false;
  if (last.current !== null && last.current !== box.clientHeight && !atFoot(box.scrollTop, box.clientHeight, whole)) return true;
  if (!writtenIn || box.contains(writtenIn)) return false;
  box.scrollTop = whole - box.clientHeight;
  return true;
}

/** Has writing heard, once for the page, by whatever keeps a list at its foot. */
export function hearWriting(): void {
  if (heard || typeof document === 'undefined') return;
  heard = true;
  document.addEventListener('input', onInput, { capture: true, passive: true });
}

// The one mark of a row of choices that glides from the segment chosen before to the one chosen now (decision 0023),
// as Mythwright's client slides its tabs' mark. One element at the row's start, placed by its transform and as wide as
// the chosen segment: the segments are never drawn again to move it. It is told, never looking: the chosen segment
// changing (`aria-checked`, `aria-selected`, `aria-pressed`), a segment changing size and the window moving it; on
// first paint it is put in place at once. With calm motion, or at the flat tier, it moves at once.

import { useLayoutEffect, useRef } from 'preact/hooks';
import { GLIDE_EASE, GLIDE_MS, glideLeft, glides, glideTo } from '../core/glide.ts';
import { motionNow } from './presence.tsx';

const CHOSEN = '[aria-checked="true"], [aria-selected="true"], [aria-pressed="true"]';

/** Whether the page asks for no motion now. */
const still = () => {
  const now = motionNow();
  return now.calm || now.tier === 'flat';
};

/** The mark, first in the row it glides in (the row is `position: relative`); `chosen` finds the chosen segment. */
export function Glide({ chosen = CHOSEN, class: own = 'mg-glide' }: { chosen?: string; class?: string }) {
  const mark = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const at = mark.current;
    const row = at?.parentElement;
    if (!at || !row) return;
    return follow(row, at, chosen);
  }, [chosen]);
  return <span class={own} aria-hidden="true" ref={mark} />;
}

/** Keeps `mark` on the segment of `row` that `chosen` finds, until what this answers is called. */
function follow(row: HTMLElement, mark: HTMLElement, chosen: string): () => void {
  let under: Element | null = null;
  let moving: Animation | null = null;
  const place = () => {
    const tab = [...row.querySelectorAll(chosen)].find((one) => one !== mark && one.parentElement === row);
    if (!tab) {
      mark.style.display = 'none';
      under = null;
      return;
    }
    const frame = row.getBoundingClientRect();
    const to = glideTo(tab.getBoundingClientRect(), { left: frame.left, top: frame.top, width: frame.width, height: frame.height, clientLeft: row.clientLeft, clientTop: row.clientTop, scrollLeft: row.scrollLeft });
    const shown = mark.style.display === 'block';
    const other = tab !== under;
    under = tab;
    const transform = `translate(${to.left}px, ${to.top}px)`;
    const width = `${to.width}px`;
    if (shown && !other && mark.style.transform === transform && mark.style.width === width) return;
    // Where it is drawn now, part of the way along a glide: the next goes on from there.
    const wasMoving = moving !== null;
    const elapsed = moving ? Number(moving.currentTime ?? 0) : 0;
    const from = moving ? { transform: getComputedStyle(mark).transform, width: getComputedStyle(mark).width } : { transform: mark.style.transform, width: mark.style.width };
    moving?.cancel();
    moving = null;
    Object.assign(mark.style, { display: 'block', transform, width, height: `${to.height}px` });
    if (!glides({ shown, other, still: still(), moving: wasMoving }) || typeof mark.animate !== 'function') return;
    // A new segment glides the whole way; the same one, changed mid-move, for what was left of the glide.
    const going = mark.animate([from, { transform, width }], { duration: other ? GLIDE_MS : glideLeft(elapsed), easing: other ? GLIDE_EASE : 'ease-out' });
    moving = going;
    going.onfinish = () => {
      if (moving === going) moving = null;
    };
  };
  const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(() => place()) : null;
  for (const one of [row, ...row.children]) if (one !== mark) sizes?.observe(one);
  const changes = new MutationObserver(() => {
    for (const one of row.children) if (one !== mark) sizes?.observe(one);
    place();
  });
  changes.observe(row, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-checked', 'aria-selected', 'aria-pressed'] });
  place();
  return () => {
    sizes?.disconnect();
    changes.disconnect();
    moving?.cancel();
  };
}

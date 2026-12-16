// The one mark of a row of choices that glides from the segment chosen before to the one chosen now (decision 0023),
// as Mythwright's client slides its tabs' mark. One element at the row's start, placed by its transform and as wide as
// the chosen segment: the segments are never drawn again to move it. It is told, never looking: the chosen segment
// changing (`aria-checked`, `aria-selected`, `aria-pressed`), a segment changing size and the window moving it; on
// first paint it is put in place at once. With calm motion, or at the flat tier, it moves at once.

import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { GlideAxis } from '../core/glide.ts';
import { GLIDE_EASE, GLIDE_MS, glideLeft, glides, glideTo, markBox, snapped } from '../core/glide.ts';
import { motionNow } from './presence.tsx';

const CHOSEN = '[aria-checked="true"], [aria-selected="true"], [aria-pressed="true"]';

/** Whether the page asks for no motion now. */
const still = () => {
  const now = motionNow();
  return now.calm || now.tier === 'flat';
};

export interface GlideAsk {
  /** What finds the chosen one among the row's children. */
  chosen?: string;
  /** The whole of it (the default), a line along its foot (`x`), or a bar down its left side (`y`). */
  axis?: GlideAxis;
  /**
   * Whether the keyboard's focus follows the choice in this row (the arrows choose, as a dialog's sections do): then
   * focus is drawn on the mark and glides with it, the one with the keyboard drawing none of its own (decision 0162).
   */
  focus?: boolean;
}

/**
 * The mark, in the row it glides in (the row is `position: relative`); `chosen` finds the chosen one.
 * @helper
 */
export function Glide({ chosen = CHOSEN, class: own = 'mg-glide', axis = 'box', focus = false }: GlideAsk & { class?: string }) {
  const mark = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const at = mark.current;
    const row = at?.parentElement;
    if (!at || !row) return;
    return follow(row, at, chosen, axis, focus);
  }, [chosen, axis, focus]);
  return <span class={own} aria-hidden="true" data-glide={axis} ref={mark} />;
}

/**
 * The same for a row the part draws itself: a mark of class `own` is put at the row's end (it is placed by its
 * transform, so where it is among the children draws nothing differently) and kept on the chosen one. Every tab or
 * section list of the kit has one, so a new part gets the glide by passing its row.
 */
export function useGlide(row: RefObject<HTMLElement>, own: string, ask: GlideAsk = {}): void {
  const { chosen = CHOSEN, axis = 'box', focus = false } = ask;
  useLayoutEffect(() => {
    const into = row.current;
    if (!into) return;
    const mark = document.createElement('span');
    mark.className = own;
    mark.setAttribute('aria-hidden', 'true');
    mark.dataset.glide = axis;
    into.append(mark);
    const stop = follow(into, mark, chosen, axis, focus);
    return () => {
      stop();
      mark.remove();
    };
  }, [own, chosen, axis, focus]);
}

/** Keeps `mark` on the one of `row` that `chosen` finds, until what this answers is called. */
function follow(row: HTMLElement, mark: HTMLElement, chosen: string, axis: GlideAxis, focus: boolean): () => void {
  if (focus) row.setAttribute('data-glide-focus', '');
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
    // Measured as drawn, in the row's own pixels: a dialog coming in scaled would otherwise leave the mark short of its place.
    const scale = row.offsetWidth > 0 ? frame.width / row.offsetWidth : 1;
    const at = glideTo(tab.getBoundingClientRect(), { left: frame.left, top: frame.top, width: frame.width, height: frame.height, clientLeft: row.clientLeft, clientTop: row.clientTop, scrollLeft: row.scrollLeft, scrollTop: row.scrollTop, scale });
    const shown = mark.style.display === 'block';
    if (!shown) mark.style.display = 'block';
    // The mark's own thickness (an underline's height, a bar's width) is its style sheet's.
    const own = axis === 'box' ? { width: 0, height: 0 } : { width: mark.offsetWidth, height: mark.offsetHeight };
    const ratio = window.devicePixelRatio || 1;
    const box = markBox(axis, at, own);
    const to = { left: snapped(box.left, ratio), top: snapped(box.top, ratio), width: snapped(box.width, ratio), height: snapped(box.height, ratio) };
    const other = tab !== under;
    under = tab;
    const transform = `translate(${to.left}px, ${to.top}px)`;
    const width = `${to.width}px`;
    const height = `${to.height}px`;
    if (shown && !other && mark.style.transform === transform && mark.style.width === width && mark.style.height === height) return;
    // Where it is drawn now, part of the way along a glide: the next goes on from there.
    const wasMoving = moving !== null;
    const elapsed = moving ? Number(moving.currentTime ?? 0) : 0;
    const drawn = getComputedStyle(mark);
    const from = moving ? { transform: drawn.transform, width: drawn.width, height: drawn.height } : { transform: mark.style.transform, width: mark.style.width, height: mark.style.height };
    moving?.cancel();
    moving = null;
    const sized = axis === 'x' ? { width } : axis === 'y' ? { height } : { width, height };
    Object.assign(mark.style, { transform, ...sized });
    if (!glides({ shown, other, still: still(), moving: wasMoving }) || typeof mark.animate !== 'function') return;
    // A new one glides the whole way; the same one, changed mid-move, for what was left of the glide.
    const keyed = (one: { transform: string; width: string; height: string }) => (axis === 'x' ? { transform: one.transform, width: one.width } : axis === 'y' ? { transform: one.transform, height: one.height } : one);
    const going = mark.animate([keyed(from), keyed({ transform, width, height })], { duration: other ? GLIDE_MS : glideLeft(elapsed), easing: other ? GLIDE_EASE : 'ease-out' });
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
    if (focus) row.removeAttribute('data-glide-focus');
    sizes?.disconnect();
    changes.disconnect();
    moving?.cancel();
  };
}

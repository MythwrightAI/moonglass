// What a list of an app's own things has in common wherever it is edited a line at a time (`OptionsList` and `SwatchList`,
// moonglass-450): the grip a line is dragged by, or moved by with Alt and an arrow, and the small Rename and Remove at a
// line's end. Each line is an `.mg-option` that says its id in `data-option`; the order is the app's, asked for once.

import type { RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { dragging, dragPace, moveItem, reorderKey } from '../core/drag.ts';
import { focusLater } from '../core/keyboard.ts';
import { keptInSight } from '../core/outline.ts';
import { tooltip } from '../core/tooltip.ts';
import { showWhole } from './litseen.ts';
import { sightOf } from './sight.ts';

/** The nearest box from `list` up that scrolls. */
function scrollerOf(list: HTMLElement): HTMLElement | null {
  for (let one: HTMLElement | null = list; one; one = one.parentElement) if (one.scrollHeight > one.clientHeight && /auto|scroll/.test(getComputedStyle(one).overflowY)) return one;
  return null;
}

/**
 * The lines of `list` put in order by their grips: the order as it is carried, which line is, and what a grip does with a
 * press and a key. `onOrder` is told once, as the line is let go or a key moves it. With `follows`, for a list that may be
 * long, the list scrolls while a line is held at its edge, and the line lands by where the others truly stand.
 */
export function useOrdered(list: RefObject<HTMLElement | null>, ids: readonly string[], onOrder: (ids: string[]) => void, follows = false) {
  const [carried, setCarried] = useState<{ order: string[]; at: number } | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  // A grip dragged: the row follows the pointer a row at a time, the order asked for once it is let go.
  const drag = (event: PointerEvent, from: number) => {
    const rows = list.current;
    if (!rows || ids.length < 2) return;
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    const begun = { x: event.clientX, y: event.clientY };
    let y = event.clientY;
    let at = from;
    let order = [...ids];
    setCarried({ order, at });
    const under = () => {
      if (!follows) {
        const height = rows.querySelector<HTMLElement>('.mg-option')?.getBoundingClientRect().height || 1;
        return (y - rows.getBoundingClientRect().top + rows.scrollTop) / height;
      }
      const [first, second] = rows.querySelectorAll('.mg-option');
      const top = first!.getBoundingClientRect().top;
      return (keptInSight(y, sightOf(rows)) - top) / (second!.getBoundingClientRect().top - top || 1);
    };
    const follow = () => {
      const to = Math.max(0, Math.min(order.length - 1, Math.floor(under())));
      if (to === at) return;
      order = moveItem(order, at, to);
      at = to;
      setCarried({ order, at });
    };
    // Held at an edge, the list goes on under it: by the time between frames, what is less than a pixel kept for the next.
    let frame = 0;
    let last = 0;
    let rest = 0;
    const roll = (now: number) => {
      const pace = dragPace(y, sightOf(rows));
      rest = pace ? rest + (pace * Math.min(50, last ? now - last : 0)) / 1000 : 0;
      last = now;
      const whole = Math.trunc(rest);
      const box = whole ? scrollerOf(rows) : null;
      if (box) {
        rest -= whole;
        box.scrollTop += whole;
        follow();
      }
      frame = requestAnimationFrame(roll);
    };
    const onMove = (now: PointerEvent) => {
      if (now.pointerId !== event.pointerId) return;
      y = now.clientY;
      if (follows && !frame && dragging(begun, { x: now.clientX, y })) frame = requestAnimationFrame(roll);
      follow();
    };
    const over = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
      stop.current = null;
    };
    const onUp = (ended: PointerEvent) => {
      if (ended.pointerId !== event.pointerId) return;
      over();
      setCarried(null);
      if (order.join('\n') !== ids.join('\n')) onOrder(order);
    };
    // Heard on the window: a line drawn in another place lets go of the pointer its grip had caught.
    stop.current?.();
    stop.current = over;
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
  };

  /** Alt and an arrow on the grip of the line at `at`, which keeps the keyboard. */
  const step = (event: KeyboardEvent, at: number) => {
    const to = event.altKey ? reorderKey(at, ids.length, event.key) : null;
    if (to === null) return;
    event.preventDefault();
    event.stopPropagation();
    onOrder(moveItem(ids, at, to));
    const line = `[data-option="${CSS.escape(ids[at]!)}"]`;
    // Moved past the edge of a long list, it is brought back into sight.
    const then = (grip: HTMLElement) => void (follows && list.current && showWhole(list.current, grip.closest<HTMLElement>(line)!));
    focusLater(() => list.current?.querySelector<HTMLElement>(`${line} .mg-option-grip`), { then });
  };
  return { order: carried?.order ?? null, at: carried?.at ?? null, drag, step };
}

/**
 * What a line is put in order by: dragged, or moved with Alt and an arrow.
 * @helper
 */
export function OrderGrip({ name, at, count, ordered }: { name: string; at: number; count: number; ordered: Pick<ReturnType<typeof useOrdered>, 'drag' | 'step'> }) {
  return (
    <button
      type="button"
      class="mg-option-grip"
      aria-label={`Move ${name}`}
      {...tooltip('Drag to put it somewhere else in the order; or Alt and an arrow')}
      disabled={count < 2}
      onPointerDown={(event) => ordered.drag(event, at)}
      onKeyDown={(event) => ordered.step(event, at)}
    >
      ⠿
    </button>
  );
}

const ACTS = {
  rename: { said: 'Rename', tip: 'Call it something else', d: 'M10.5 3.5l2 2-7 7H3.5v-2zM9 5l2 2' },
  remove: { said: 'Remove', tip: 'Remove it', d: 'M4 4l8 8M12 4l-8 8' },
};

/**
 * Rename or Remove at a line's end, as its sign.
 * @helper
 */
export function LineAct({ does, name, disabled, onPress }: { does: keyof typeof ACTS; name: string; disabled?: boolean; onPress: () => void }) {
  const { said, tip, d } = ACTS[does];
  return (
    <button type="button" class={`mg-option-act mg-option-${does}`} aria-label={`${said} ${name}`} {...tooltip(tip)} disabled={disabled} onClick={onPress}>
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d={d} />
      </svg>
    </button>
  );
}

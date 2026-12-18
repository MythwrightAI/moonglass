// A press ends on what it began on (moonglass-168). A browser gives a click to what is under both the press and its end: where
// a line came above the one pressed in between and moved it on, that is neither, and the press was lost with nothing said. So
// where the pointer stood still, what was pressed is still there and has moved from under it, the click is given to that.
//
// It holds for every list whose lines keep their elements as they are drawn anew: give each a key of its own, never its
// place. Heard once for the page, whoever asks; `AppMenus`, which `Workbench` draws, asks.

import { dragging } from '../core/drag.ts';

const PRESSED = 'button, a[href], summary, label, [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="treeitem"], [role="tab"], [role="radio"], [role="switch"], [role="checkbox"], [role="gridcell"], [role="rowheader"], .mg-board-card';

/** The way down from one element to another inside it, by each one's place; and what stands there in another like it. */
const wayTo = (from: Element, to: Element): number[] => (from === to || !to.parentElement ? [] : [...wayTo(from, to.parentElement), [...to.parentElement.children].indexOf(to)]);
const atEnd = (from: Element, way: readonly number[]): Element => way.reduce((at, n) => at.children[n] ?? at, from);

let held: { on: Element; way: number[]; key: string | null; at: { x: number; y: number }; left: number; top: number } | null = null;

const down = (event: PointerEvent) => {
  const on = event.isPrimary && event.button === 0 && event.target instanceof Element ? event.target.closest(PRESSED) : null;
  if (!on) return void (held = null);
  const { left, top } = on.getBoundingClientRect();
  held = { on, way: wayTo(on, event.target as Element), key: on.closest<HTMLElement>('[data-press]')?.dataset.press ?? null, at: { x: event.clientX, y: event.clientY }, left, top };
};

/** A card that went to another line was made anew there, and a browser gives no click to what is gone: found by its key. */
const up = (event: PointerEvent) => {
  const was = held;
  if (!was?.key || was.on.isConnected || dragging(was.at, { x: event.clientX, y: event.clientY })) return;
  held = null;
  const on = document.querySelector(`[data-press="${CSS.escape(was.key)}"]`);
  const { clientX, clientY, ctrlKey, shiftKey, altKey, metaKey, view } = event;
  // After the browser's own, so that what it would do with this press is done.
  setTimeout(() => on && atEnd(on, was.way).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, clientX, clientY, ctrlKey, shiftKey, altKey, metaKey, detail: 1, view })), 0);
};

const click = (event: MouseEvent) => {
  const was = held;
  held = null;
  // One a program or a key made, one on what was pressed, and one whose pointer went elsewhere are as they are.
  if (!was || !event.isTrusted || event.detail === 0 || !(event.target instanceof Element) || was.on.contains(event.target)) return;
  if (!was.on.isConnected || was.on.closest('[inert]') || dragging(was.at, { x: event.clientX, y: event.clientY })) return;
  const { left, top, width } = was.on.getBoundingClientRect();
  if (!width || (Math.abs(left - was.left) < 1 && Math.abs(top - was.top) < 1)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const { clientX, clientY, ctrlKey, shiftKey, altKey, metaKey, detail, view } = event;
  atEnd(was.on, was.way).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, clientX, clientY, ctrlKey, shiftKey, altKey, metaKey, detail, view }));
};

let heard = 0;

/** Hears the page's presses; the function handed back stops once nobody else asks. */
export function hearHeldPresses(): () => void {
  if ((heard += 1) === 1) {
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('click', click, true);
  }
  return () => {
    if ((heard -= 1) > 0) return;
    window.removeEventListener('pointerdown', down, true);
    window.removeEventListener('pointerup', up, true);
    window.removeEventListener('click', click, true);
  };
}

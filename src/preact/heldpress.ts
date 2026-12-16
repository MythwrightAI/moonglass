// A press ends on what it began on (moonglass-168). A browser gives a click to what is under both the press and its end: where
// a line came above the one pressed in between and moved it on, that is neither, and the press was lost with nothing said. So
// where the pointer stood still, what was pressed is still there and has moved from under it, the click is given to that.
//
// It holds for every list whose lines keep their elements as they are drawn anew: give each a key of its own, never its
// place. Heard once for the page, whoever asks; `AppMenus`, which `Workbench` draws, asks.

import { dragging } from '../core/drag.ts';

const PRESSED = 'button, a[href], summary, label, [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="treeitem"], [role="tab"], [role="radio"], [role="switch"], [role="checkbox"], [role="gridcell"], [role="rowheader"]';

let held: { on: Element; at: { x: number; y: number }; left: number; top: number } | null = null;

const down = (event: PointerEvent) => {
  const on = event.isPrimary && event.button === 0 && event.target instanceof Element ? event.target.closest(PRESSED) : null;
  if (!on) return void (held = null);
  const { left, top } = on.getBoundingClientRect();
  held = { on, at: { x: event.clientX, y: event.clientY }, left, top };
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
  was.on.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, clientX, clientY, ctrlKey, shiftKey, altKey, metaKey, detail, view }));
};

let heard = 0;

/** Hears the page's presses; the function handed back stops once nobody else asks. */
export function hearHeldPresses(): () => void {
  if ((heard += 1) === 1) {
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('click', click, true);
  }
  return () => {
    if ((heard -= 1) > 0) return;
    window.removeEventListener('pointerdown', down, true);
    window.removeEventListener('click', click, true);
  };
}

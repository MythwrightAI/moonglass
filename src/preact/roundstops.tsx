// The ends of a window that keeps the keyboard (moonglass-461): a stop nobody sees before it and one after it, in its
// scrim. The one after, given the keyboard, hands it to the first stop in the window and the one before to the last.
// The browser does every other step, so a frame, a player and a box that scrolls are reached as anywhere, and a key
// pressed in a frame, which the page never hears, is kept in too. While the window leaves its scrim is inert, and so
// are they.
//
//   <RoundStop of={panel} to="last" /> <div ref={panel}>…</div> <RoundStop of={panel} to="first" />

import type { RefObject } from 'preact';

/** What Tab reaches by its `tabIndex` of 0 or more, a player's controls, and a box that scrolls with no stop in it. */
function takes(one: HTMLElement): boolean {
  if (one.matches(':disabled') || one.closest('[inert]') || !one.getClientRects().length || getComputedStyle(one).visibility === 'hidden') return false;
  if (one.matches('video[controls], audio[controls]')) return true;
  if (one.hasAttribute('tabindex') || one.matches('a[href], button, input, select, textarea, iframe, object, summary')) return one.tabIndex >= 0;
  const style = getComputedStyle(one);
  const scrolls = (/auto|scroll/.test(style.overflowY) && one.scrollHeight > one.clientHeight) || (/auto|scroll/.test(style.overflowX) && one.scrollWidth > one.clientWidth);
  return scrolls && ![...one.querySelectorAll<HTMLElement>('*')].some((within) => within.tabIndex >= 0 && takes(within));
}

export function RoundStop({ of, to }: { of: RefObject<HTMLElement | null>; to: 'first' | 'last' }) {
  const onFocus = () => {
    const window = of.current;
    if (!window) return;
    const all = [...window.querySelectorAll<HTMLElement>('*')].filter(takes);
    if (to === 'last') all.reverse();
    // The first that takes it; where none does, the window itself.
    for (const one of [...all, window]) {
      one.focus();
      if (document.activeElement === one) return;
    }
  };
  return <span class="mg-round-stop" tabIndex={0} aria-hidden="true" onFocus={onFocus} />;
}

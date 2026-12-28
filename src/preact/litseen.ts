// In a long list of choices the line the keys light stays in sight (moonglass-395). The list scrolls as it opens and at
// each key that lights a line, never as the pointer lights one; and it is the list alone that scrolls, by its
// `scrollTop`, never what stands round it as `scrollIntoView` would.
//
//   const seen = useLitSeen(open);
//   … seen.keys() beside each setAt() a key makes …
//   <ul ref={seen.list} class="mg-listbox">

import { useLayoutEffect, useRef, useState } from 'preact/hooks';

/** Scrolls `list` just far enough to show `line` whole, and the heading over it where it is the first of its group. */
export function showWhole(list: HTMLElement, line: HTMLElement): void {
  const before = line.previousElementSibling;
  const top = before instanceof HTMLElement && before.classList.contains('mg-listbox-head') ? before : line;
  // By the layout's own measures, which a pane still growing as it opens does not change.
  const at = (one: HTMLElement) => one.offsetTop - (one.offsetParent === list ? 0 : list.offsetTop + list.clientTop);
  const over = at(top) - list.scrollTop;
  const under = at(line) + line.offsetHeight - list.scrollTop - list.clientHeight;
  if (over < 0) list.scrollTop += over;
  else if (under > 0) list.scrollTop += Math.min(under, over);
}

/**
 * A list that shows its lit line (`lit`, a selector) whole as it opens (`open`), and again once `keys` says a key has
 * lit one. A line the pointer lights is not said, so the list does not move under it.
 */
export function useLitSeen<T extends HTMLElement = HTMLUListElement>(open: boolean, lit = '[data-current]') {
  const list = useRef<T>(null);
  const [keyed, setKeyed] = useState(0);
  useLayoutEffect(() => {
    const line = open ? list.current?.querySelector<HTMLElement>(lit) : null;
    if (list.current && line) showWhole(list.current, line);
  }, [open, keyed]);
  return { list, keys: () => setKeyed((count) => count + 1) };
}

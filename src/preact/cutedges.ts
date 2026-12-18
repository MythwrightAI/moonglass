// A row of tabs that does not fit fades at the edge it is cut at (moonglass-212): `data-fade-left` and `data-fade-right` on
// the row, as it scrolls, as its room changes and as it is drawn again; `smalllooks.css` draws them. Written on the element,
// so that a scroll draws nothing anew.

import type { RefObject } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { cutEdges } from '../core/cutedges.ts';

const mark = (row: HTMLElement) => {
  const cut = cutEdges({ left: row.scrollLeft, width: row.clientWidth, whole: row.scrollWidth });
  for (const edge of ['left', 'right'] as const) {
    const name = `data-fade-${edge}`;
    if (cut[edge] === row.hasAttribute(name)) continue;
    if (cut[edge]) row.setAttribute(name, '');
    else row.removeAttribute(name);
  }
};

/** Keeps `row` told at which of its edges it is cut. */
export function useCutEdges(row: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    if (row.current) mark(row.current);
  });
  useLayoutEffect(() => {
    const into = row.current;
    if (!into) return;
    const look = () => mark(into);
    const watch = typeof ResizeObserver === 'function' ? new ResizeObserver(look) : null;
    watch?.observe(into);
    into.addEventListener('scroll', look, { passive: true });
    return () => {
      watch?.disconnect();
      into.removeEventListener('scroll', look);
    };
  }, []);
}

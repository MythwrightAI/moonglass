// The places a backdrop keeps clear, from the page (decision 0012): the boxes of the elements that are the page's
// content, with their own rounded corners, and a watch that tells the layer when one of them changes size, so the
// scene reads them again at once instead of at its next read, about a second later.
//
//   const content = () => document.querySelectorAll('.question, .choices, .field');
//   const layer = mountBackdrop({ scene: bubbles({ keepClear: () => rectsOf(content()) }) });
//   const watch = watchClear(layer, content);   // watch.refresh() after a new slide; watch.stop() when done

import type { Rect } from '../core/flow.ts';

/** The radius an element's corners are drawn with, in pixels: the largest of its four, as CSS computes them. */
function radiusOf(element: Element): number {
  const style = getComputedStyle(element);
  const corners = [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomLeftRadius, style.borderBottomRightRadius];
  return Math.max(0, ...corners.map((one) => parseFloat(one) || 0));
}

/**
 * The boxes of elements in the viewport, in CSS pixels, with their corners' radius, `pad` pixels bigger all round;
 * an element not drawn (no box) is left out.
 */
export function rectsOf(elements: Iterable<Element | null | undefined>, pad = 0): Rect[] {
  const out: Rect[] = [];
  for (const element of elements) {
    if (!element) continue;
    const box = element.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) continue;
    out.push({ x: box.x - pad, y: box.y - pad, width: box.width + 2 * pad, height: box.height + 2 * pad, radius: radiusOf(element) + pad });
  }
  return out;
}

export interface ClearWatch {
  /** Watches the elements the function gives now (after a new slide) and tells the layer at once. */
  refresh(): void;
  stop(): void;
}

export interface WatchAsk {
  /**
   * Milliseconds of quiet before the layer is told: a box that changes many times as content animates (a slide's
   * crossfade) is told once, after it has settled. 0 (the default) tells at once.
   */
  settle?: number;
}

/** Tells the layer whenever one of the elements changes size, the window does, or the app says (`refresh`). */
export function watchClear(layer: { clearChanged(): void }, elements: () => Iterable<Element | null | undefined>, ask: WatchAsk = {}): ClearWatch {
  const settle = Math.max(0, ask.settle ?? 0);
  let quiet: ReturnType<typeof setTimeout> | null = null;
  const told = () => {
    if (!settle) return layer.clearChanged();
    if (quiet !== null) clearTimeout(quiet);
    quiet = setTimeout(() => ((quiet = null), layer.clearChanged()), settle);
  };
  const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(told) : null;
  const watch = () => {
    sizes?.disconnect();
    for (const element of elements()) if (element) sizes?.observe(element);
  };
  window.addEventListener('resize', told);
  window.addEventListener('scroll', told, { passive: true, capture: true });
  watch();
  return {
    refresh() {
      watch();
      told();
    },
    stop() {
      if (quiet !== null) clearTimeout(quiet);
      sizes?.disconnect();
      window.removeEventListener('resize', told);
      window.removeEventListener('scroll', told, { capture: true });
    },
  };
}

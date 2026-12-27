import { useLayoutEffect } from 'preact/hooks';
import { windowHeight } from '../core/windowed.ts';

/** Also guard reads before the parent's layout effect or a resize notification. */
export function roomHeight(box: HTMLElement): number {
  return windowHeight(box.clientHeight, box.ownerDocument.defaultView!.innerHeight);
}

/** Measure the part without its contents contributing to its size. A percentage height in an
 * auto-height parent then leaves only padding. Restore the contents before the browser paints. */
export function useWindowHeight(ref: { current: HTMLElement | null }, enabled = true) {
  useLayoutEffect(() => {
    const part = ref.current;
    if (!enabled || !part) return;
    const win = part.ownerDocument.defaultView!;
    const measure = () => {
      if (!part.getClientRects().length) return;
      const { contain, maxHeight } = part.style;
      part.style.contain = 'size';
      part.style.maxHeight = 'none';
      const style = win.getComputedStyle(part);
      const height = part.clientHeight;
      const empty = height <= Math.round(parseFloat(style.paddingTop) + parseFloat(style.paddingBottom));
      // Asked below without its limit, a list is as tall as all it holds and the browser takes it back to its start.
      const scrolled = !empty && part.hasAttribute('data-window-limited')
        ? [...part.querySelectorAll('*')].filter((one) => one.scrollTop).map((one) => ({ one, top: one.scrollTop })) : [];
      part.style.contain = contain;
      // A flex item with an automatic minimum can have room when empty, yet grow
      // to the entire stack when filled. Compare before restoring any previous cap.
      const grows = empty || part.clientHeight > height;
      part.style.maxHeight = maxHeight;
      part.toggleAttribute('data-window-limited', grows || height !== windowHeight(height, win.innerHeight));
      for (const { one, top } of scrolled) one.scrollTop = top;
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(part);
    if (part.parentElement) watch.observe(part.parentElement);
    win.addEventListener('resize', measure);
    return () => {
      watch.disconnect();
      win.removeEventListener('resize', measure);
      part.removeAttribute('data-window-limited');
    };
  }, [enabled]);
}

// A look's scales as the page has them (decision 0061): `--mg-size` and `--mg-density` read from the root, and read
// again as the root's style or look changes (the tokens set them there), so what is laid out by number (a windowed
// table's rows) is as tall as the stylesheet draws it.

import { useEffect, useState } from 'preact/hooks';
import { rowHeight, scaleOf } from '../core/looks.ts';

interface Scale {
  size: number;
  density: number;
}

function read(): Scale {
  if (typeof document === 'undefined') return { size: 1, density: 1 };
  const style = getComputedStyle(document.documentElement);
  return { size: scaleOf(style.getPropertyValue('--mg-size')), density: scaleOf(style.getPropertyValue('--mg-density')) };
}

/** The smallest words are drawn (`--mg-least`, 12 where the page says nothing), for what is written on a canvas or laid out by number. */
export function leastWords(at: Element = document.documentElement): number {
  const said = Number.parseFloat(getComputedStyle(at).getPropertyValue('--mg-least'));
  return Number.isFinite(said) ? said : 12;
}

/** The look's size and density, kept as they change. */
export function useScale(): Scale {
  const [scale, setScale] = useState(read);
  useEffect(() => {
    const again = () => setScale((was) => {
      const now = read();
      return now.size === was.size && now.density === was.density ? was : now;
    });
    const watch = new MutationObserver(again);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme', 'data-light', 'class'] });
    again();
    return () => watch.disconnect();
  }, []);
  return scale;
}

/** A height laid out by number at the look's size and density, in whole pixels. */
export function useRowHeight(base: number): number {
  const { size, density } = useScale();
  return rowHeight(base, size, density);
}

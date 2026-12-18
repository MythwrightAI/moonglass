// Tooltips (decision 0023), pure: where one stands beside what it names, flipped at the window's edges, and the props
// that name something with one. The binding (`src/preact/tooltip.tsx`) shows one, after a rest, for whatever carries
// `data-tip`; never the browser's own `title`.

/** How long the pointer rests on (or the keyboard reaches) a thing before its tip shows, in milliseconds. */
export const TIP_WAIT_MS = 400;

/** The side of its thing a tip stands on. */
export type TipSide = 'below' | 'above' | 'right' | 'left';

export interface TipBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where a tip stands: its side and its top-left corner, in the window's pixels. */
export interface TipPlace {
  side: TipSide;
  x: number;
  y: number;
}

const OPPOSITE: Record<TipSide, TipSide> = { below: 'above', above: 'below', right: 'left', left: 'right' };

/**
 * Where a tip of `size` stands beside `thing` in a window of `view`: on `prefer`'s side where it fits, else the opposite
 * side, else whichever of the other two fits, else `prefer`'s side; `gap` pixels off the thing, centred on it along that
 * side, and kept `margin` pixels inside the window.
 */
export function tipPlace(thing: TipBox, size: { width: number; height: number }, view: { width: number; height: number }, prefer: TipSide = 'below', gap = 6, margin = 8): TipPlace {
  const fits = (side: TipSide) =>
    side === 'below'
      ? thing.top + thing.height + gap + size.height <= view.height - margin
      : side === 'above'
        ? thing.top - gap - size.height >= margin
        : side === 'right'
          ? thing.left + thing.width + gap + size.width <= view.width - margin
          : thing.left - gap - size.width >= margin;
  const across: TipSide[] = prefer === 'below' || prefer === 'above' ? ['right', 'left'] : ['below', 'above'];
  const side = [prefer, OPPOSITE[prefer], ...across].find(fits) ?? prefer;
  const clamp = (v: number, most: number) => Math.round(Math.max(margin, Math.min(v, most - margin)));
  if (side === 'below' || side === 'above') {
    const x = clamp(thing.left + thing.width / 2 - size.width / 2, view.width - size.width);
    const y = side === 'below' ? thing.top + thing.height + gap : thing.top - gap - size.height;
    return { side, x, y: Math.round(y) };
  }
  const y = clamp(thing.top + thing.height / 2 - size.height / 2, view.height - size.height);
  const x = side === 'right' ? thing.left + thing.width + gap : thing.left - gap - size.width;
  return { side, x: Math.round(x), y };
}

/** The props that give a thing a tip: its label, its key shown as a chip, and the key said to a screen reader. */
export function tooltip(label: string, key?: string | null, side?: TipSide): Record<string, string> {
  const props: Record<string, string> = { 'data-tip': label };
  if (key) {
    props['data-tip-key'] = key;
    props['aria-keyshortcuts'] = key;
  }
  if (side) props['data-tip-side'] = side;
  return props;
}

/**
 * The words a native `title` gives a thing's tip, or null where they stay as they are. One is taken up where the thing has no
 * tip of its own, and again whenever the app writes another over one `taken` before (moonglass-241); an empty one says nothing.
 */
export const tipOfTitle = (title: string | null, tip: string | undefined, taken: boolean): string | null => (title !== null && (tip === undefined ? title !== '' : taken) ? title : null);

/** What a tip may be put away by: the pointer or the keyboard leaving, Esc, a click, the page scrolling. */
export type TipAway = 'leave' | 'escape' | 'press' | 'scroll';

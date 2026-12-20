// The kit's tooltips (decision 0023), in place of the browser's own `title`: a small pane in the page's type, the label
// and its key as a chip, shown about 400 ms after the pointer rests on (or the keyboard reaches) anything that says
// `data-tip` (and `data-tip-key`; `tooltip(label, key)` gives the props), or a native `title`, which is moved to
// `data-tip` as the pointer comes so the browser's own never shows; by presence. It stands below its thing, or
// where it fits (`tipPlace`), and goes as the pointer or the keyboard leaves, on Esc, on a press or as the page scrolls.
// Open, it says what its thing says now: its words, key and side are followed as they change (moonglass-241).
// The thing keeps its own name for a screen reader (its text, or aria-label) and says its key in aria-keyshortcuts.
// One `<Tips />` for the whole page; `Workbench` draws one.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { TipSide } from '../core/tooltip.ts';
import { TIP_WAIT_MS, tipOfTitle, tipPlace } from '../core/tooltip.ts';
import { presenceProps, usePresence } from './presence.tsx';

interface Asked {
  label: string;
  key: string;
  box: { left: number; top: number; width: number; height: number };
  prefer: TipSide;
}

let drawn = 0;

/** Things whose tip was a native `title`, and whether it named them for a screen reader too. */
const TITLED = new WeakMap<Element, { names: boolean }>();

const tabTitle = (thing: HTMLElement) => thing.matches('.mg-tab') ? thing.querySelector<HTMLElement>('.mg-tab-title') : null;

/** What a thing says now, and where it stands; null where it says nothing. */
function askedOf(thing: HTMLElement): Asked | null {
  const { tip, tipKey, tipSide } = thing.dataset;
  if (!tip || !thing.isConnected) return null;
  const title = tabTitle(thing);
  if (title && title.scrollWidth <= title.clientWidth) return null;
  const { left, top, width, height } = thing.getBoundingClientRect();
  return { label: tip, key: tipKey ?? '', box: { left, top, width, height }, prefer: (tipSide as TipSide | undefined) ?? 'below' };
}

/**
 * The page's one tooltip, for everything that says `data-tip`. A second drawn while one is there draws nothing.
 * @helper
 * @also tooltip, hint, hover text
 */
export function Tips({ wait = TIP_WAIT_MS }: { wait?: number }) {
  const [tip, setTip] = useState<Asked | null>(null);
  const [kept, setKept] = useState<Asked | null>(null);
  const [first, setFirst] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pane = useRef<HTMLDivElement>(null);
  const shown = usePresence(Boolean(tip), { kind: 'fade' });
  useEffect(() => {
    drawn += 1;
    setFirst(drawn === 1);
    return () => void (drawn -= 1);
  }, []);
  useEffect(() => {
    if (tip) setKept(tip);
  }, [tip]);
  useEffect(() => {
    if (!first) return;
    // The thing a tip is asked of, watched until it is left: what it says is followed while its tip is open.
    let asked: HTMLElement | null = null;
    let open = false;
    const watch = new MutationObserver(() => {
      if (!asked) return;
      adopt(asked);
      if (open) setTip(askedOf(asked));
    });
    // A tab can gain or lose room even with the pointer still over it.
    const size = new ResizeObserver(() => {
      if (asked && open) setTip(askedOf(asked));
    });
    const leave = () => {
      size.disconnect();
      if (timer.current) clearTimeout(timer.current);
      watch.disconnect();
      asked = null;
      open = false;
    };
    const later = (target: Element) => {
      const thing = target.closest<HTMLElement>('[data-tip]');
      // Over another part of what its tip is open of, it stays as it is.
      if (thing && thing === asked && open) return;
      leave();
      if (!thing) return;
      asked = thing;
      const title = tabTitle(thing);
      if (title) size.observe(title);
      watch.observe(thing, { attributes: true, attributeFilter: ['data-tip', 'data-tip-key', 'data-tip-side', 'title'] });
      timer.current = setTimeout(() => {
        open = true;
        setTip(askedOf(thing));
      }, wait);
    };
    const away = () => {
      leave();
      setTip(null);
    };
    // A native `title` is moved to data-tip as the pointer comes, so the browser's own tooltip never shows (an element
    // with no name of its own keeps the words as its aria-label), and again as the app writes another.
    const adopt = (target: Element) => {
      for (let thing = target.closest<HTMLElement>('[title]'); thing; thing = thing.parentElement?.closest<HTMLElement>('[title]') ?? null) {
        const was = TITLED.get(thing);
        const words = tipOfTitle(thing.getAttribute('title'), thing.dataset.tip, Boolean(was));
        if (words === null) continue;
        const names = was?.names ?? (!thing.hasAttribute('aria-label') && !thing.hasAttribute('aria-labelledby') && !thing.textContent?.trim());
        TITLED.set(thing, { names });
        // A frame's title names the embedded document. Keep that name without a tip over the page.
        if (!(thing instanceof HTMLIFrameElement)) thing.dataset.tip = words;
        thing.removeAttribute('title');
        if (names) thing.setAttribute('aria-label', words);
        return;
      }
    };
    const over = (event: Event) => {
      // Never while a button is held: a tab dragged over the others would have one's name come up under it.
      if (!(event.target instanceof Element) || ((event as PointerEvent).buttons ?? 0) !== 0) return away();
      adopt(event.target);
      return event.target.closest('[data-tip]') ? later(event.target) : away();
    };
    const focus = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLElement) || !event.target.matches(':focus-visible')) return;
      adopt(event.target);
      if (event.target.closest('[data-tip]')) later(event.target);
    };
    const key = (event: KeyboardEvent) => event.key === 'Escape' && away();
    // The page scrolled (not a panel inside it, which may scroll by itself as content arrives): the tip would float.
    const scrolled = (event: Event) => (event.target === document || event.target === document.documentElement) && away();
    document.addEventListener('pointerover', over);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', away);
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', key, true);
    window.addEventListener('scroll', scrolled, true);
    return () => {
      leave();
      document.removeEventListener('pointerover', over);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('focusout', away);
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('scroll', scrolled, true);
    };
  }, [first, wait]);
  const now = tip ?? kept;
  // Placed before it is painted, from its own size: below its thing, or where it fits.
  useLayoutEffect(() => {
    const at = pane.current;
    if (!at || !now) return;
    // Measured at the window's corner: where it stood, longer words would have only the room to the window's edge.
    at.style.left = at.style.top = '0px';
    const place = tipPlace(now.box, { width: at.offsetWidth, height: at.offsetHeight }, { width: innerWidth, height: innerHeight }, now.prefer);
    at.style.left = `${place.x}px`;
    at.style.top = `${place.y}px`;
    at.dataset.side = place.side;
  });
  if (!first || !shown.rendered || !now) return null;
  return (
    <div {...presenceProps(shown, 'mg-tip')} ref={pane} role="tooltip">
      <span>{now.label}</span>
      {now.key && <kbd>{now.key}</kbd>}
    </div>
  );
}

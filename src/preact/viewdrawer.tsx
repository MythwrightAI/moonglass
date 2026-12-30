// A drawer over a view (decision 0175): what one thing of it says (a card's details) beside the rest, with a head, a body
// that scrolls and a foot. It stands over its nearest positioned element, whatever that is, and shifts nothing under it;
// it slides in from its edge and out again, and turned round on the way goes back from where it is. Another thing shown
// while it is open (`at`) fades in with no second slide, and a press on what opened it closes it (decision 0174). Its
// width is dragged by its edge or moved by the arrows there, and told, so the app keeps it. In a narrow room it is a sheet
// from the bottom. The page's own menus and sheets are `Drawer`; one more place beside a tab is the side peek.
//
//   <ViewDrawer at={card?.id ?? null} label="The card" onClose={() => setCard(null)} size={size} onSize={keep}
//     head={<h3>{card?.title}</h3>} foot={<Composer … />}>{card && <Details card={card} />}</ViewDrawer>

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { focusLater } from '../core/keyboard.ts';
import type { Edge } from '../core/presence.ts';
import { DRAWER_LEAST, drawerDragged, drawerEdge, drawerKeyed, drawerSize } from '../core/viewdrawer.ts';
import type { DrawerCloses } from './drawer.tsx';
import { DrawerCloser } from './drawer.tsx';
import { usePressedAgain } from './opener.ts';
import { presenceProps, useChanged, usePresence } from './presence.tsx';

export interface ViewDrawerProps {
  /** What it shows, by a name of its own, or null where it is shut: another name fades in, in place. */
  at: string | null;
  /** Asked to close: Esc, its ×, or a press on what opened it. The app gives `at` null. */
  onClose: () => void;
  /** Its name, for those who cannot see it. */
  label: string;
  /** The edge it stands at: `right` unless given. */
  edge?: Edge;
  /** Its width at a side, its height at the top or bottom, in pixels; the room decides the most. */
  size?: number;
  /** Told its size once a drag ends or a key moves it; without it its edge is not to be moved. */
  onSize?: (size: number) => void;
  least?: number;
  /** Its button as `Drawer`'s: the × or `collapse`, and the app's own key for it, said in its tip. */
  closes?: DrawerCloses;
  closeKey?: string;
  head?: ComponentChildren;
  foot?: ComponentChildren;
  /** No head, no × and no room round what it holds, which has its own: a panel of the dock put away (`narrow.ts`). */
  bare?: boolean;
  /** In a room narrower than this it comes up from the bottom (560); 0 keeps it at its edge however narrow. */
  sheetBelow?: number;
  class?: string;
  /**
   * Given, a drawer that has been open stays on the page as it shuts, hidden and inert, with what it holds, which goes
   * on being drawn: nothing in it is moved, so the browser's undo goes on there (decision 0221). Told once it is so.
   */
  keptShut?: () => void;
  children?: ComponentChildren;
}

const PLAIN_SIZE = 380;

/**
 * A drawer over a view with one thing's details: it slides in from an edge beside the rest, its width dragged.
 * @also detail panel, details of one thing, record opened beside a list, side panel, inspector, open a row
 */
export function ViewDrawer({ at, onClose, label, edge = 'right', size = PLAIN_SIZE, onSize, least = DRAWER_LEAST, closes, closeKey, head, foot, bare = false, sheetBelow, class: own, keptShut, children }: ViewDrawerProps) {
  const panel = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  // What it last showed goes out with it.
  const last = useRef<{ at: string; head: ComponentChildren; foot: ComponentChildren; children: ComponentChildren } | null>(null);
  if (at !== null) last.current = { at, head, foot, children };
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [dragged, setDragged] = useState<number | null>(null);
  const stands = drawerEdge(edge, room.width, sheetBelow);
  const across = stands === 'left' || stands === 'right';
  const shown = usePresence(at !== null, { kind: 'drawer', edge: stands });
  const changed = useChanged(at);
  const anchor = useRef<HTMLSpanElement>(null);
  const shut = Boolean(keptShut) && !shown.rendered && last.current !== null;
  useLayoutEffect(() => {
    if (shut) keptShut!();
  }, [shut]);

  // The room it stands in: its nearest positioned element, followed as it changes.
  useLayoutEffect(() => {
    const held = anchor.current?.offsetParent ?? anchor.current?.parentElement;
    if (!held) return;
    const measure = () => setRoom((was) => (was.width === held.clientWidth && was.height === held.clientHeight ? was : { width: held.clientWidth, height: held.clientHeight }));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(held);
    return () => watch.disconnect();
  }, []);
  // The keyboard goes in as it opens or shows another, and back to what opened it as it shuts, unless it has gone
  // somewhere chosen meanwhile.
  useLayoutEffect(() => {
    if (at === null) {
      // The dock's panel put away because something was opened: the keyboard is that's, not what opened this (0186).
      if (panel.current?.hasAttribute('data-handed')) return;
      const now = document.activeElement;
      if (opener.current?.isConnected && (!now || now === document.body || panel.current?.contains(now))) opener.current.focus();
      return;
    }
    panel.current?.removeAttribute('data-handed');
    const now = document.activeElement;
    if (now instanceof HTMLElement && now !== document.body && !panel.current?.contains(now)) opener.current = now;
    // openView can already have focused a control in this drawer in the same frame.
    // The panel itself is only a fallback (0186, moonglass-182).
    focusLater(() => panel.current?.contains(document.activeElement) ? null : panel.current, { still: true });
  }, [at]);
  usePressedAgain(at, () => panel.current, onClose);

  const whole = across ? room.width : room.height;
  const wide = drawerSize(dragged ?? (across || edge === stands ? size : whole * 0.6), whole || Infinity, least);
  const movable = Boolean(onSize) && stands === edge;
  const press = (event: PointerEvent) => {
    if (!movable || event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget as HTMLElement;
    handle.setPointerCapture(event.pointerId);
    const from = across ? event.clientX : event.clientY;
    let latest = wide;
    let frame = 0;
    const move = (moved: PointerEvent) => {
      latest = drawerSize(drawerDragged(stands, wide, (across ? moved.clientX : moved.clientY) - from), whole, least);
      frame ||= requestAnimationFrame(() => ((frame = 0), setDragged(latest)));
    };
    const finish = (keep: boolean) => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', off);
      window.removeEventListener('keydown', escape, true);
      cancelAnimationFrame(frame);
      setDragged(null);
      if (keep && latest !== wide) onSize?.(latest);
    };
    const up = () => finish(true);
    const off = () => finish(false);
    const escape = (key: KeyboardEvent) => {
      if (key.key !== 'Escape') return;
      key.preventDefault();
      key.stopPropagation();
      finish(false);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', off);
    window.addEventListener('keydown', escape, true);
  };
  // What stays on the page is what it is given now, shut or going: what stands in it is placed by that.
  const drawn = keptShut && last.current ? { ...last.current, children } : last.current;
  return (
    <>
      <span ref={anchor} class="mg-viewdrawer-room" aria-hidden="true" />
      {(shown.rendered || shut) && drawn && (
        <aside
          {...presenceProps(shown, `mg-viewdrawer mg-viewdrawer-${stands}${own ? ` ${own}` : ''}`)}
          ref={panel}
          hidden={shut}
          inert={shut || shown.inert}
          style={{ ...shown.style, '--mg-viewdrawer-size': `${wide}px` }}
          aria-label={label}
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || event.defaultPrevented) return;
            event.preventDefault();
            event.stopPropagation();
            onClose();
          }}
        >
          {movable && (
            <div
              class="mg-viewdrawer-edge"
              role="separator"
              aria-orientation={across ? 'vertical' : 'horizontal'}
              aria-label={`${across ? 'Width' : 'Height'} of ${label}`}
              aria-valuenow={wide}
              aria-valuemin={drawerSize(0, whole, least)}
              aria-valuemax={drawerSize(Infinity, whole, least)}
              tabIndex={0}
              onPointerDown={press}
              onKeyDown={(event) => {
                const to = drawerKeyed(stands, wide, event.key, event.shiftKey);
                if (to === null) return;
                event.preventDefault();
                event.stopPropagation();
                onSize?.(drawerSize(to, whole, least));
              }}
            />
          )}
          {!bare && (
            <header class="mg-viewdrawer-head">
              <div class="mg-viewdrawer-heading" key={drawn.at} data-changed={changed || undefined}>
                {drawn.head}
              </div>
              <DrawerCloser closes={closes} closeKey={closeKey} name={label} edge={stands} onPress={onClose} />
            </header>
          )}
          <div class={`mg-viewdrawer-body${bare ? ' mg-viewdrawer-bare' : ''}`} key={drawn.at} data-changed={changed || undefined}>
            {drawn.children}
          </div>
          {drawn.foot && <footer class="mg-viewdrawer-foot">{drawn.foot}</footer>}
        </aside>
      )}
    </>
  );
}

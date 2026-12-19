// What opened a menu, a list or a popover closes it again (decision 0174), held here for every part that opens one: a
// press on the button that opened it, while it is open, closes it and leaves it closed. Most buttons turn their own state
// over as they are pressed, and are left to; one that only ever opens is closed for. `app.menus` has the rule in the core
// (`Menus.show`), told here which element was pressed.
//
// By the keys: ↓ on a button that says `aria-haspopup` opens it as a press does, its first line lit. Opened by Enter or
// Space nothing is lit yet, so Enter or Space again closes it and runs nothing.

import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';

/** The press in hand: what was pressed, and by what. */
export interface Press {
  element: HTMLElement;
  by: 'pointer' | 'enter' | 'arrow';
}

const OPENERS = 'button, [role="button"], a, summary, [aria-haspopup], [data-menu]';
let last: Press | null = null;
let arrow = false;
let hearing = false;

/** What was pressed last, until the next press or key: what a thing opened now was opened from. */
export function pressed(): Press | null {
  return last;
}

/** Hears presses for the whole page, once. */
export function hearOpeners(): void {
  if (hearing || typeof window === 'undefined') return;
  hearing = true;
  // A synthetic key (`openMenuOf`'s) is part of the press it comes from.
  const clear = (event: Event) => void (event.isTrusted && (last = null));
  window.addEventListener('pointerdown', clear, true);
  window.addEventListener('keydown', clear, true);
  window.addEventListener(
    'click',
    (event) => {
      const element = event.target instanceof Element ? event.target.closest<HTMLElement>(OPENERS) : null;
      last = element ? { element, by: arrow ? 'arrow' : event.isTrusted && event.detail === 0 ? 'enter' : 'pointer' } : null;
    },
    true,
  );
  // Heard after the parts on the page, so a list or a grid whose arrows mean something else keeps them, and before the
  // app's keymap (on the window), so a button that opens something has its ↓ where the app binds that key.
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    const at = document.activeElement;
    if (!(at instanceof HTMLElement) || !at.matches('button[aria-haspopup]:not([role="combobox"]), [role="button"][aria-haspopup]') || at.getAttribute('aria-expanded') === 'true') return;
    event.preventDefault();
    arrow = true;
    at.click();
    arrow = false;
  });
}

/**
 * Closes what is open on a press outside `pane`, and on a press on what opened it. `holds` is what belongs to it without
 * being in it (a text box with its offers under it): a press there does nothing. `by` is what it was opened from, where
 * whoever opened it knows; the last press otherwise.
 */
export function usePutAway(open: boolean, pane: () => Element | null | undefined, close: () => void, holds?: () => Element | null | undefined, by?: () => unknown): void {
  const from = useRef<HTMLElement | null>(null);
  const now = useRef({ open: false, close });
  const opening = useRef(0);
  if (open && !now.current.open) {
    const known = by?.();
    from.current = known instanceof HTMLElement ? known : by ? null : (last?.element ?? null);
    opening.current += 1;
  }
  now.current = { open, close };
  useEffect(hearOpeners, []);
  // The button says so, where it says that it opens something.
  useLayoutEffect(() => {
    const button = from.current;
    if (!open || !button?.matches('[aria-haspopup]')) return;
    button.setAttribute('aria-expanded', 'true');
    return () => button.setAttribute('aria-expanded', 'false');
  }, [open]);
  // Heard from the very render that opened it, so the second of a quick double press is.
  useLayoutEffect(() => {
    if (!open) return;
    const on = (event: Event) => event.target instanceof Node && !pane()?.contains(event.target) && Boolean(from.current?.contains(event.target));
    const away = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!on(event) && !pane()?.contains(target) && !holds?.()?.contains(target)) now.current.close();
    };
    // Its own press is left to do its work first; what is open after it is closed, unless it was opened anew meanwhile.
    const which = opening.current;
    const again = (event: MouseEvent) => void (on(event) && setTimeout(() => now.current.open && opening.current === which && now.current.close()));
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('click', again, true);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('click', again, true);
    };
  }, [open]);
}

/**
 * The same rule for what stays as the page is used beside it (a drawer over a view): only a press on what opened it, or on
 * what it shows now (`at`), closes it.
 */
export function usePressedAgain(at: string | null, pane: () => Element | null | undefined, close: () => void): void {
  const from = useRef<{ at: string | null; element: HTMLElement | null }>({ at: null, element: null });
  const opening = useRef(0);
  if (from.current.at !== at) {
    from.current = { at, element: at === null ? null : (last?.element ?? null) };
    opening.current += 1;
  }
  const now = useRef({ at, close });
  now.current = { at, close };
  useEffect(hearOpeners, []);
  useLayoutEffect(() => {
    if (at === null) return;
    const again = (event: MouseEvent) => {
      const { element } = from.current;
      if (!(event.target instanceof Node) || pane()?.contains(event.target) || !element?.contains(event.target)) return;
      const which = opening.current;
      setTimeout(() => now.current.at !== null && opening.current === which && now.current.close());
    };
    window.addEventListener('click', again, true);
    return () => window.removeEventListener('click', again, true);
  }, [at]);
}

/**
 * What of a list just opened is to have the keyboard: its checked line, else its first; opened by Enter or Space with none
 * checked, the list itself, nothing lit. For `focusLater`, where the list is drawn a frame later (moonglass-182).
 */
export function openedStop(list: HTMLElement | null | undefined, lines: string): HTMLElement | null {
  const line = list?.querySelector<HTMLElement>('[aria-checked="true"]') ?? null;
  if (line || last?.by !== 'enter' || !list) return line ?? list?.querySelector<HTMLElement>(lines) ?? null;
  list.tabIndex = -1;
  return list;
}

/** Gives a list just opened the keyboard at once, where `openedStop` says. */
export function focusOpened(list: HTMLElement | null | undefined, lines: string): void {
  openedStop(list, lines)?.focus({ preventScroll: true });
}

/** Whether a key is Enter or Space again on a list with nothing lit: it closes. */
export function pressedAgain(event: KeyboardEvent, list: HTMLElement | null | undefined): boolean {
  return (event.key === 'Enter' || event.key === ' ') && Boolean(list) && document.activeElement === list;
}

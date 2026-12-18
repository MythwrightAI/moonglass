// The keyboard given a frame later (decision 0056). A view opened by a command is drawn in the next frame, so the
// keyboard is given to it then; but on a page drawing slowly that frame can come half a second on, after the person
// (or a check) has opened the palette or a search and begun to type. A focus asked for a frame ago is given only where
// the keyboard is still where it was when it was asked, or nowhere (what held it left the page), and never out of a
// modal: keys already going somewhere chosen since are never taken.

/** Whether a focus asked for when the keyboard was at `was` may be given now that it is at `now`. */
export function mayFocusLater(was: unknown, now: unknown, nowhere: unknown, modalOpen: boolean): boolean {
  if (modalOpen) return false;
  return now === was || now === null || now === undefined || now === nowhere;
}

/** Whether a modal (a palette, a search, a dialog) is open and not leaving, which a focus asked for earlier is kept out of. */
function modalOpenOutside(target: Element | null): boolean {
  const modal = document.querySelector('[aria-modal="true"]:not([inert])');
  return modal !== null && !(target && modal.contains(target));
}

/** Whether text is typed into what has the keyboard: a text box, a text area, an editable page; not a slider, a checkbox or a button. */
export function typesText(at: Element | null): boolean {
  if (!at) return false;
  if ((at as HTMLElement).isContentEditable || at.tagName === 'TEXTAREA') return true;
  return at.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes((at as HTMLInputElement).type);
}

const BUTTONS = 'button, summary, input[type="button"], [role="button"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"], input[type="checkbox"], input[type="radio"]';
const LISTS = 'select, [role="listbox"], [role="option"], [role="menu"], [role="combobox"], [role="tree"], [role="treeitem"]';
const MOVES = ['up', 'down', 'left', 'right', 'home', 'end', 'pageup', 'pagedown'];

/**
 * Whether what has the keyboard uses a press itself (as `pressOf` keeps it), so that no key bound to an app's work may take it: Space and
 * Enter on a button, Enter on a link, and on a list or a menu those, the arrows and any letter, which goes to the line it begins.
 */
export function usesPress(at: Element | null, press: string): boolean {
  if (!at) return false;
  const bare = press.startsWith('shift+') ? press.slice(6) : press;
  if (bare.includes('+') && bare !== '+') return false;
  const pressed = bare === 'space' || bare === 'enter';
  if (at.closest(LISTS)) return pressed || MOVES.includes(bare) || bare.length === 1;
  if (at.closest(BUTTONS)) return pressed;
  if (at.closest('a[href]')) return bare === 'enter';
  if (at.closest('[role="slider"], input[type="range"]')) return MOVES.includes(bare);
  return false;
}

/**
 * Gives the keyboard to what `find` finds in the next frame, if nothing has taken it meanwhile (`mayFocusLater`).
 * `still` gives it without scrolling anything to it: for a part that slides in from outside its box, which the
 * browser would otherwise scroll a box that hides its overflow to show, leaving it scrolled once it has come in.
 * `opened` says that it comes with a view just opened and not by a key pressed to reach it: until it is left, what only
 * scrolls is drawn with no line round it (`data-opened`, moonglass-201), since nobody asked where the keyboard is.
 */
export function focusLater(find: () => HTMLElement | null | undefined, how: { still?: boolean; opened?: boolean } = {}): void {
  if (typeof document === 'undefined') return;
  const was = document.activeElement;
  requestAnimationFrame(() => {
    const target = find() ?? null;
    if (!target || !mayFocusLater(was, document.activeElement, document.body, modalOpenOutside(target))) return;
    if (how.opened) {
      target.setAttribute('data-opened', '');
      target.addEventListener('blur', () => target.removeAttribute('data-opened'), { once: true });
    }
    target.focus(how.still ? { preventScroll: true } : undefined);
  });
}

/**
 * The first of `selector` inside `root` that can be given the keyboard as it stands: shown (not hidden, nor in a box
 * that is not drawn), not disabled, not inert; null where none is (moonglass-132: a view's first button may be one shown
 * only in full screen).
 */
export function firstShownStop(root: Element | null | undefined, selector: string): HTMLElement | null {
  if (!root) return null;
  for (const one of root.querySelectorAll<HTMLElement>(selector)) {
    if ((one as HTMLButtonElement).disabled || one.closest('[inert]')) continue;
    const shown = typeof one.checkVisibility === 'function' ? one.checkVisibility({ visibilityProperty: true }) : one.getClientRects().length > 0;
    if (shown) return one;
  }
  return null;
}
